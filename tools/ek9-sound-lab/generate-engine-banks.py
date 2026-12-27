"""Render each engine only once, with separated Revforge source tracks."""
import argparse
import concurrent.futures
import hashlib
import json
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import resample_poly

HERE=Path(__file__).resolve().parent
OUT=HERE/'generated'
CAT=json.loads((OUT/'engine-catalog.json').read_text())
EXE=Path('/tmp/ek9-audio-lab/rev-reference-mix-render')
RATE=24000
KEYS=['intakePulse','intakeFlow','exhaustPulse','exhaustFlow','mechanical']
DEFAULT=[1.48,.17,1.,.08,.01]
LOADS=[.15,.5,1.]

def read(path): return json.loads(path.read_text())
def save(path,data): path.write_text(json.dumps(data,indent=2)+'\n')

def capture(profile,rpm,load,spool):
    boost=0.
    if spool:
        lo,hi=spool;t=np.clip((rpm-lo)/(hi-lo),0,1);boost=t*t*(3-2*t)*load
    raw=np.frombuffer(subprocess.check_output([str(EXE),str(profile),str(rpm),str(load),'/dev/stdout',str(boost)]),'<f4').reshape(-1,6)
    assert np.isfinite(raw).all() and np.max(abs(raw[:,:5].sum(axis=1)-raw[:,5]))<1e-5
    x=resample_poly(raw[:,:5].T,1,2,axis=1).astype(np.float32)
    period=RATE*120/rpm
    n=round(period*max(2,int(.40*RATE/period)))
    fade=min(round(.025*RATE),n//5);x=x[:,-(n+fade):]
    result=x[:,:n].copy();t=np.linspace(0,1,fade,dtype=np.float32)
    result[:,:fade]=x[:,n:n+fade]*(1-t)+x[:,:fade]*t
    result-=result.mean(axis=1,keepdims=True)
    return result

def render(engine):
    item=CAT['engines'][engine]; dest=OUT/'engines'/engine;dest.mkdir(parents=True,exist_ok=True)
    path=dest/'bank.json'
    if item['reuse']:
        car,variant=item['reuse'];base=OUT/'revforge'/variant if car=='ek9' else OUT/'fleet'/car/'revforge'/variant
        data=read(base/'bank.json')
        for clip in data['clips']:
            for k in ['stems5','valveStems']:
                if k in clip: clip[k]['file']=str((base/clip[k]['file']).resolve().relative_to(OUT.resolve()))
            clip['file']=str((base/clip['file']).resolve().relative_to(OUT.resolve()))
        data['assetRoot']='generated/'
        data['engine']=engine
        data.setdefault('tuning',{'values':dict(zip(KEYS,[round(x*100) for x in DEFAULT]))})
        save(path,data);return engine
    profile=HERE/item['profile']
    profile_hash=hashlib.sha256(profile.read_bytes()).hexdigest()
    if path.exists():
        data=read(path)
        if data.get('engine')==engine and data.get('profileSha256')==profile_hash and len(data.get('clips',[]))==len(item['rpms'])*len(LOADS) and all((dest/c['stems5']['file']).is_file() for c in data['clips']):
            return engine
    clips=[]
    for rpm in item['rpms']:
        for load in LOADS:
            parts=capture(profile,rpm,load,item['spool'])
            clips.append((rpm,load,parts))
    # One gain per engine, preserving all load/RPM changes.
    gains=[1.97,0.,1.,.08,.23] if engine=='M54B25' else DEFAULT
    ref=next(parts for rpm,load,parts in clips if rpm==item['rpms'][2] and load==1)
    def mixed(parts):return np.array(gains)@parts
    trim=min(.12/max(float(np.std(mixed(ref))),1e-8),.90/max(float(np.max(abs(mixed(parts)))) for _,_,parts in clips))
    entries=[]
    for rpm,load,parts in clips:
        parts*=trim;scale=max(1.,float(np.max(abs(parts))));name=f'{rpm}-{round(load*100)}.pcm'
        (dest/name).write_bytes(np.round(parts/scale*32767).astype('<i2').tobytes())
        entries.append(dict(rpm=rpm,load=load,measured=rpm,stems5=dict(file=name,frames=parts.shape[1],scale=scale)))
    save(path,dict(system='revforge',engine=engine,variant='stock',profileSha256=profile_hash,trim=trim,clips=entries,
          mix5=dict(format='pcm16le-planar',sampleRate=RATE,channels=KEYS),tuning=dict(values=dict(zip(KEYS,[round(x*100) for x in gains])))))
    return engine

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--workers',type=int,default=8);args=parser.parse_args()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures={pool.submit(render,e):e for e in CAT['engines']}
        failures=[]
        for i,future in enumerate(concurrent.futures.as_completed(futures),1):
            try: print(f'{i}/{len(futures)} READY {future.result()}',flush=True)
            except Exception as e: failures.append(futures[future]);print('FAILED',futures[future],e,flush=True)
        if failures: raise RuntimeError(failures)
