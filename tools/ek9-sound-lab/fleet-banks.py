"""Representative fleet, stock only. Each available bank is a genuine simulator render."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse, importlib.util, json, subprocess, re
import numpy as np
HERE=Path(__file__).resolve().parent
TMP=Path('/tmp/ek9-audio-lab')
OUT=HERE/'generated/fleet'
spec=importlib.util.spec_from_file_location('banks',HERE/'generate-banks.py')
banks=importlib.util.module_from_spec(spec);spec.loader.exec_module(banks)
FLEET=json.loads((OUT/'fleet.json').read_text())
LOADS=[.15,.5,1.]
RATE=48000
MR_ROOT=TMP/'open-engine-sim/assets/engines'
MR_PROFILES={
'e46330ci':('bmw/M52B28.mr','M52B28'),
'wrxsti':('atg-video-1/06_subaru_ej25.mr','main'),
'c6z06':('atg-video-2/07_gm_ls.mr','main'),
'f458italia':('atg-video-2/08_ferrari_f136_v8.mr','main'),
}
def rev_capture(case,rpm,load):
    car=case['id']
    lo,hi=case['spool'] or [1000,2500]
    t=max(0,min(1,(rpm-lo)/(hi-lo)))
    boost=(t*t*(3-2*t))*load if case['boostBar'] else 0
    p=TMP/f'fleet-rev-{car}-{rpm}-{load}.f32'
    subprocess.run([str(TMP/'rev-render'),str(HERE/'profiles/fleet'/f'{car}.rev.json'),str(rpm),str(load),str(p),str(boost)],check=True)
    x=banks.loop(np.fromfile(p,'<f4'),rpm,RATE)
    return rpm,load,rpm,x,RATE
def prepare_mr(case):
    car=case['id'];source,entry=MR_PROFILES[car]
    text=(MR_ROOT/source).read_text()
    if car=='e46330ci':
        text=text.replace('name: "BMW M52B28"','name: "BMW M54B30 approximate"').replace('throw: 84 * units.mm / 2','throw: 89.6 * units.mm / 2').replace('input chamber_volume: 34.0 * units.cc','input chamber_volume: 42.0 * units.cc')
        # Maintain the parent engine's deck clearance when lengthening the stroke.
        text=text.replace('deck_height: (210.0 + 1) * units.mm','deck_height: (212.8 + 1) * units.mm')
    elif car=='wrxsti':
        text=text.replace('name: "Subaru EJ25"','name: "EJ207 naturally aspirated acoustic approximation"').replace('label stroke(79 * units.mm)','label stroke(75 * units.mm)').replace('label bore(99.5 * units.mm)','label bore(92 * units.mm)').replace('input chamber_volume: 67 * units.cc','input chamber_volume: 71.2 * units.cc')
    elif car=='c6z06':
        text=text.replace('name: "GM LS"','name: "GM LS7 approximate"').replace('label stroke(3.622 * units.inch)','label stroke(101.6 * units.mm)').replace('label bore(3.78 * units.inch)','label bore(104.8 * units.mm)').replace('input chamber_volume: 90 * units.cc','input chamber_volume: 87.5 * units.cc')
    elif car=='f458italia':
        text=text.replace('name: "Ferrari F136"','name: "Ferrari F136 458 approximate"')
    # Allow a held test at 95.5% of the project's mechanical limit while avoiding ignition cutoff.
    text=re.sub(r'redline: [\d.]+ \* units.rpm',f'redline: {round(case["maxRpm"]*1.02)} * units.rpm',text,count=1)
    text=re.sub(r'rev_limit: [\d.]+ \* units.rpm',f'rev_limit: {round(case["maxRpm"]*1.04)} * units.rpm',text)
    path=HERE/'profiles/fleet'/f'{car}.mr';path.write_text(text)
    return path,entry
def engine_capture(case,system):
    car=case['id'];dir=TMP/f'fleet-{system}-{car}'
    path,entry=prepare_mr(case)
    exe=TMP/('native-open/renderer' if system=='open' else 'engine-baker/bin/EngineAudioGenerator')
    runtime=TMP/('open-engine-sim/assets' if system=='open' else 'engine-baker/ThirdParty/engine-sim-runtime')
    manifest=dir/'EngineAudioBank.json'
    if not manifest.exists():
        cmd=[str(exe),'--preset',str(path),'--entry',entry,'--runtime-root',str(runtime),'--output',str(dir),'--module-id','fleet-'+car,'--name',case['engine'],'--force-idle-rpm',str(case['idle']),'--rpms',','.join(map(str,case['rpms'])),'--loads',','.join(map(str,LOADS)),'--stabilize','.55','--capture','1.8','--start-settle','.5']
        log=TMP/f'{system}-{car}-fleet.log'
        with log.open('w') as f: subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT,check=True)
    data=json.loads(manifest.read_text());entries=[]
    for c in data['states']:
        x,rate=banks.readwav(dir/c['clip']);rpm=c['rpm'];load=c['load'];measured=c['measuredRpm']
        if not .9*rpm<=measured<=1.1*rpm: raise ValueError(f'RPM mismatch {car}: {measured} vs {rpm}')
        entries.append((rpm,load,measured,x/data['globalGain'],rate))
    return entries

def store(case,system,entries):
    ref_rpm=case['rpms'][2]
    ref=next(x for rpm,load,measured,x,rate in entries if rpm==ref_rpm and load==1)
    rms=float(np.sqrt(np.mean(ref*ref)));peak=max(float(np.max(abs(x))) for *_,x,rate in entries)
    if rms<1e-6 or peak<1e-6:raise ValueError(f'{system} {case["id"]} silent')
    trim=min(.2/rms,.95/peak)
    dest=OUT/case['id']/system/'stock'
    grid=[]
    for rpm,load,measured,x,rate in entries:
        if np.sqrt(np.mean(x*x))<1e-6:raise ValueError('silent cell')
        file=f'{rpm}-{round(load*100)}.wav';banks.writewav(dest/file,x*trim,rate)
        grid.append(dict(rpm=rpm,load=load,measured=measured,file=file,rms=float(np.sqrt(np.mean(x*x))*trim)))
    (dest/'bank.json').write_text(json.dumps(dict(system=system,car=case['id'],variant='stock',trim=trim,clips=grid),indent=2))
    print('READY',system,case['id'],len(grid),'RMS',rms,flush=True)
def main():
    parser=argparse.ArgumentParser();parser.add_argument('system',choices=['original','open','revforge']);args=parser.parse_args()
    cases=[c for c in FLEET if c['id']!='ek9' and (args.system=='revforge' or c['id'] in MR_PROFILES)]
    if args.system=='revforge':
        with ThreadPoolExecutor(max_workers=6) as pool:
            for c in cases:
                try:
                    jobs=[(r,l) for r in c['rpms'] for l in LOADS]
                    entries=list(pool.map(lambda t:rev_capture(c,*t),jobs))
                    store(c,args.system,entries)
                except Exception as e: print('FAILED',args.system,c['id'],e,flush=True)
    else:
        for c in cases:
            try: store(c,args.system,engine_capture(c,args.system))
            except Exception as e: print('FAILED',args.system,c['id'],e,flush=True)
if __name__=='__main__':main()
