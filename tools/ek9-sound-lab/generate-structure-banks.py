"""Render all calibrated engine structures as actual Revforge PCM grids.
The previous engine banks remain available for matched A/B audition.
"""
import concurrent.futures
import hashlib
from math import gcd
import json
from pathlib import Path
import re
import subprocess
import numpy as np
from scipy.signal import resample_poly

HERE=Path(__file__).resolve().parent
ROOT=HERE/'generated'
CAT=json.loads((ROOT/'detail-catalog.json').read_text())
EXE=Path('/tmp/ek9-audio-lab/rev-detail-render')
RATE=24000
KEYS=['intakePulse','intakeFlow','exhaustPulse','exhaustFlow','mechanical']
LOADS=[.15,.5,1.]
DEFAULT=np.array([1.48,.17,1.,.08,.01])

def encode_loop(x,rpm,aligned=False):
    parts=resample_poly(x.T,1,2,axis=1).astype(np.float32)
    period=RATE*120/rpm
    if aligned:
        # Exact integer frames AND engine cycles keep adjacent loops in sync.
        unit=RATE*120//gcd(RATE*120,rpm)
        n=unit*max(1,round(.40*RATE/unit))
    else:
        n=round(period*max(2,int(.40*RATE/period)))
    fade=min(round(.025*RATE),n//5)
    parts=parts[:,-(n+fade):]
    result=parts[:,:n].copy()
    t=np.linspace(0,1,fade,dtype=np.float32)
    result[:,:fade]=parts[:,n:n+fade]*(1-t)+parts[:,:fade]*t
    return result-result.mean(axis=1,keepdims=True)

def capture(profile,rpm,load,valved,aligned=False):
    args=[str(EXE),str(profile),str(rpm),str(load),'/dev/stdout']
    if valved:args.append('valved')
    result=subprocess.run(args,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    raw=np.frombuffer(result.stdout,'<f4').reshape(-1,10 if valved else 6)
    if not np.all(np.isfinite(raw)) or np.max(abs(raw[:,:5].sum(axis=1)-raw[:,5]))>1e-5:
        raise ValueError(f'Invalid synchronized capture: {profile.name} {rpm} {load}')
    info=None
    match=re.search(r'turbo stage=(\d+) primary_rpm=([\d.e+-]+) secondary_rpm=([\d.e+-]+) boost=([\d.e+-]+)',result.stderr.decode())
    if match:info=dict(stage=int(match[1]),primaryRpm=float(match[2]),secondaryRpm=float(match[3]),boostShare=float(match[4]))
    return encode_loop(raw[:,[0,1,6,7,4,8,9]] if valved else raw[:,:5],rpm,aligned),info

def generate(engine):
    item=CAT['engines'][engine];profile=HERE/item['structureProfile']
    settings=json.loads(profile.read_text());valved=item['valved']
    dest=ROOT/'engines-detail'/engine;dest.mkdir(parents=True,exist_ok=True)
    manifest=dest/'bank.json'
    aligned=engine=='B48-CooperS'
    calibration=b''
    if aligned:
        import cooper_s
        calibration=Path(cooper_s.__file__).read_bytes()
    if 'referenceTrim' in item:
        calibration+=json.dumps({'referenceTrim':item['referenceTrim']}).encode()
    profile_hash=hashlib.sha256(profile.read_bytes()+EXE.read_bytes()+json.dumps(item['rpms']).encode()+calibration).hexdigest()
    if manifest.exists():
        previous=json.loads(manifest.read_text())
        if previous.get('profileSha256')==profile_hash and all((dest/(c.get('valveStems') or c['stems5'])['file']).is_file() for c in previous['clips']):return engine
    if engine in ('M54B30','M54B25'):gains=np.array([1.97,0.,1.,.08,.23])
    elif valved:gains=np.array([2.,.04,1.,.05,0.])
    elif aligned:gains=np.ones(5)
    elif settings['fuel']=='diesel':gains=np.array([.95,.42,1.,.07,.20])
    elif settings['aspiration']=='turbo':gains=np.array([1.30,.31,1.,.07,.035])
    elif settings['aspiration']=='supercharger':gains=np.array([1.25,.38,1.,.07,.03])
    else:gains=DEFAULT
    clips=[]
    for rpm in item['rpms']:
        for load in LOADS:
            # Aligned clips keep their phase origin through game packing.
            parts,info=capture(profile,rpm,load,valved,aligned)
            if aligned:parts=cooper_s.calibrate(parts,rpm,load,RATE)
            clips.append((rpm,load,parts,info))
    # Match a single gain across the grid. Preserve load differences; for
    # Ferrari keep the open bypass separately attenuated to a plausible level.
    if valved:
        high=[parts for rpm,load,parts,_ in clips if rpm>=item['rpms'][-2] and load==1]
        open_gain=float(np.median([np.std(gains@p[:5])*2.3/max(np.std(gains[2:4]@p[5:7]),1e-8) for p in high]))
        open_gain=min(open_gain,.2)
        for _,_,parts,_ in clips:parts[5:]*=open_gain
    def mixed(p):return gains@p[:5]
    def opened(p):return gains@p[[0,1,5,6,4]] if valved else mixed(p)
    ref=next(p for rpm,load,p,_ in clips if rpm==min(item['rpms'],key=lambda r:abs(r-item['rpms'][-1]*.52)) and load==1)
    peak=max(max(float(np.max(abs(mixed(p)))),float(np.max(abs(opened(p))))) for _,_,p,_ in clips)
    # An audition with a fixed reference gain still observes the peak limit.
    target=item.get('referenceTrim',.12/max(float(np.std(mixed(ref))),1e-8))
    trim=min(target,.90/max(peak,1e-8))
    entries=[]
    for rpm,load,parts,info in clips:
        parts*=trim;scale=max(1.,float(np.max(abs(parts))))
        name=f'{rpm}-{round(load*100)}.pcm';pcm=np.round(parts/scale*32767).astype('<i2')
        (dest/name).write_bytes(pcm.tobytes())
        entry=dict(rpm=rpm,load=load,measured=rpm,**{'valveStems' if valved else 'stems5':dict(file=name,frames=parts.shape[1],scale=scale)})
        if info:entry['turboState']=info
        entries.append(entry)
    data=dict(system='revforge',engine=engine,variant='detail',profileSha256=profile_hash,trim=trim,clips=entries,
              tuning=dict(values=dict(zip(KEYS,[round(float(x)*100) for x in gains]))))
    if valved:
        data['valveMix']=dict(format='pcm16le-planar',sampleRate=RATE,channels=KEYS+['bypassPulse','bypassFlow'],openGain=open_gain,
            control=dict(openRpm=3500,closeRpm=3000,openThrottle=.65,closeThrottle=.45,fullThrottle=.85,fullThrottleRpm=2200,openSeconds=.11,closeSeconds=.24))
    else:data['mix5']=dict(format='pcm16le-planar',sampleRate=RATE,channels=KEYS)
    if aligned:data['phaseAligned']=True
    manifest.write_text(json.dumps(data,indent=2)+'\n')
    return engine


def generate_b16b_mods():
    engine='B16B';item=CAT['engines'][engine]
    root=ROOT/'engines-detail'/engine
    bank=json.loads((root/'bank.json').read_text())
    original=json.loads((HERE/item['structureProfile']).read_text())
    for variant in ('intake','exhaust','both'):
        settings=dict(original)
        if variant in ('intake','both'):
            settings['airFilter']='cone'
            settings['referenceIntakeM']=.43
        if variant in ('exhaust','both'):
            settings['exhaust']='sport'
            settings['referenceHeaderM']=[.43]*4
            settings['referencePipeM']=[2.65,2.65]
        file=HERE/'profiles/engines-detail'/f'B16B-{variant}.json'
        file.write_text(json.dumps(settings,indent=2)+'\n')
        dest=root/variant;dest.mkdir(exist_ok=True)
        entries=[]
        for rpm in item['rpms']:
            for load in LOADS:
                parts,_=capture(file,rpm,load,False)
                parts*=bank['trim'];scale=max(1.,float(np.max(abs(parts))))
                name=f'{rpm}-{round(load*100)}.pcm'
                (dest/name).write_bytes(np.round(parts/scale*32767).astype('<i2').tobytes())
                entries.append(dict(rpm=rpm,load=load,measured=rpm,stems5=dict(file=name,frames=parts.shape[1],scale=scale)))
        manifest={**bank,'variant':variant,'clips':entries}
        (dest/'bank.json').write_text(json.dumps(manifest,indent=2)+'\n')
        print('READY B16B',variant,len(entries),flush=True)

if __name__=='__main__':
    errors=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        jobs={pool.submit(generate,key):key for key in CAT['engines']}
        for n,job in enumerate(concurrent.futures.as_completed(jobs),1):
            try: print(f'{n}/{len(jobs)} READY {job.result()}',flush=True)
            except Exception as e:errors.append(jobs[job]);print('FAILED',jobs[job],str(e),flush=True)
    if errors:raise RuntimeError(errors)
    generate_b16b_mods()
