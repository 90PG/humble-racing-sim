"""Run genuine simulator captures. No musical or prerecorded engine audio is used."""
import argparse, json, math, subprocess, wave
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE=Path(__file__).resolve().parent
TMP=Path('/tmp/ek9-audio-lab')
OUT=HERE/'generated'
VARIANTS=['stock','intake','exhaust','both']
RPMS=[900,1500,2600,4000,5400,6100,6500,7500,8300]
LOADS=[.15,.5,1.]
RATE=48000

def readwav(p):
    with wave.open(str(p),'rb') as w:
        assert w.getsampwidth()==2
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(np.float32)/32768,w.getframerate()

def loop(samples,rpm,rate):
    samples=np.asarray(samples,dtype=np.float32)
    assert len(samples)>rate*.25 and np.all(np.isfinite(samples))
    # Hold a complete number of crank cycles and crossfade the adjacent edges.
    period=rate*120/rpm
    length=round(period*max(2,int(min(rate*.85,len(samples)-rate*.06)/period)))
    fade=min(round(rate*.025),length//5)
    x=samples[-(length+fade):].copy()
    y=x[:length].copy()
    t=np.linspace(0,1,fade,dtype=np.float32)
    y[:fade]=x[length:length+fade]*(1-t)+x[:fade]*t
    y-=np.mean(y)
    return y

def writewav(p,x,rate):
    p.parent.mkdir(parents=True,exist_ok=True)
    with wave.open(str(p),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate)
        w.writeframes(np.round(np.clip(x,-.999,.999)*32767).astype('<i2').tobytes())

def rev(variant):
    entries=[]
    for rpm in RPMS:
        for load in LOADS:
            p=TMP/f'rev-{variant}-{rpm}-{load}.f32'
            subprocess.run([str(TMP/'rev-render'),str(HERE/'profiles'/f'{variant}.rev.json'),str(rpm),str(load),str(p)],check=True)
            x=loop(np.fromfile(p,'<f4'),rpm,RATE)
            entries.append((rpm,load,rpm,x,RATE))
    return entries

def engine(variant,system):
    directory=TMP/f'{system}-{variant}'
    executable=TMP/('native-open/renderer' if system=='open' else 'engine-baker/bin/EngineAudioGenerator')
    runtime=TMP/('open-engine-sim/assets' if system=='open' else 'engine-baker/ThirdParty/engine-sim-runtime')
    manifest=directory/'EngineAudioBank.json'
    if not manifest.exists():
        cmd=[str(executable),'--preset',str(HERE/'profiles'/f'{variant}.mr'),'--entry','main','--runtime-root',str(runtime),'--output',str(directory),'--module-id',variant,'--name','Honda B16B EK9','--force-idle-rpm','900','--rpms',','.join(map(str,RPMS)),'--loads',','.join(map(str,LOADS)),'--stabilize','.6','--capture','1.8','--start-settle','.6']
        subprocess.run(cmd,check=True)
    data=json.loads(manifest.read_text())
    print('manifest',list(data),flush=True)
    entries=[]
    for item in data['states']:
        rpm=item['rpm']; load=item['load']; measured=item['measuredRpm']
        x,rate=readwav(directory/item['clip'])
        if not (.85*rpm<=measured<=1.15*rpm):
            raise ValueError(f'{system} captured {measured} instead of {rpm}')
        capture_gain_ratio=4 if variant in ('exhaust','both') else 1
        entries.append((rpm,load,measured,x/data['globalGain']*capture_gain_ratio,rate))
    return entries

def save(system,variants):
    # One trim for all hardware configurations of a solver. Keep the load and modification differences.
    stock=variants['stock']
    ref=next(x for rpm,load,measured,x,rate in stock if rpm==4000 and load==1)
    rms=float(np.sqrt(np.mean(ref**2)))
    peak=max(float(np.max(np.abs(x))) for entries in variants.values() for _,_,_,x,_ in entries)
    trim=min(.2/max(rms,1e-8),.95/max(peak,1e-8))
    for variant,entries in variants.items():
        grid=[]
        for rpm,load,measured,x,rate in entries:
            if np.sqrt(np.mean(x*x))<1e-6: raise ValueError(f'silent {system} {variant} {rpm} {load}')
            filename=f'{rpm}-{round(load*100)}.wav'
            writewav(OUT/system/variant/filename,x*trim,rate)
            grid.append({'rpm':rpm,'load':load,'measured':measured,'file':filename,'rms':float(np.sqrt(np.mean(x*x))*trim)})
        dest=OUT/system/variant/'bank.json'
        dest.write_text(json.dumps({'system':system,'variant':variant,'trim':trim,'clips':grid},indent=2))
    print('READY',system,'reference',rms,'gain',trim,flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('system',choices=['revforge','open','original'])
    args=parser.parse_args()
    if args.system=='revforge':
        with ThreadPoolExecutor(max_workers=4) as pool:
            variants=dict(zip(VARIANTS,pool.map(rev,VARIANTS)))
    else:
        variants={v:engine(v,args.system) for v in VARIANTS}
    save(args.system,variants)
