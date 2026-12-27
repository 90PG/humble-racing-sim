"""Capture synchronized Revforge exterior stems; verify unity against the original audition."""
import importlib.util
import json
from pathlib import Path
import subprocess
from concurrent.futures import ThreadPoolExecutor
import numpy as np

HERE=Path(__file__).resolve().parent
ROOT=HERE/'generated'
TMP=Path('/tmp/ek9-audio-lab')
spec=importlib.util.spec_from_file_location('banks', HERE/'generate-banks.py')
banks=importlib.util.module_from_spec(spec)
spec.loader.exec_module(banks)
FLEET=json.loads((ROOT/'fleet/fleet.json').read_text())
RATE=48000

def capture(folder, profile, clip, trim, case=None, executable=TMP/'rev-mix-render'):
    rpm,load=clip['rpm'],clip['load']
    boost=0.0
    if case and case['boostBar']:
        lo,hi=case['spool'] or (1000,2500)
        t=max(0,min(1,(rpm-lo)/(hi-lo)))
        boost=t*t*(3-2*t)*load
    run=subprocess.run([str(executable),str(profile),str(rpm),str(load),'/dev/stdout',str(boost)],
                       check=True,stdout=subprocess.PIPE)
    raw=np.frombuffer(run.stdout,'<f4').reshape(-1,6)
    if len(raw)<RATE or not np.all(np.isfinite(raw)):raise ValueError(f'invalid capture {profile} {rpm} {load}')
    # Five groups use precisely the same crank-period trim and crossfade as the existing full mix.
    parts=np.stack([banks.loop(raw[:,i],rpm,RATE)*trim for i in range(5)])
    full=banks.loop(raw[:,5],rpm,RATE)*trim
    reference,rate=banks.readwav(folder/clip['file'])
    if rate!=RATE or parts.shape[1]!=len(reference):raise ValueError('loop length changed')
    error=float(np.max(np.abs(np.clip(full,-.999,.999)-reference)))
    if error>0.0002:raise ValueError(f'baseline mismatch {profile}: {rpm}/{load}: {error}')
    if np.max(np.abs(parts.sum(axis=0)-full))>1e-5:raise ValueError('stem sum mismatch')
    # Compensate only the reference's final PCM quantization to preserve the published baseline.
    parts[4]=reference-parts[0]-parts[1]-parts[2]-parts[3]
    scale=max(1.,float(np.max(abs(parts))))
    encoded=np.round(parts/scale*32767).astype('<i2')
    reconstructed=encoded.astype(np.float32)*(scale/32767)
    unity_error=float(np.max(np.abs(reconstructed.sum(axis=0)-reference)))
    if unity_error>0.0002:raise ValueError('encoded baseline mismatch')
    filename=Path(clip['file']).stem+'.stems5.pcm'
    tmp=folder/(filename+'.tmp')
    tmp.write_bytes(encoded.tobytes())
    tmp.replace(folder/filename)
    return {**clip,'stems5':{'file':filename,'frames':parts.shape[1],'scale':scale,
                            'unityError':unity_error,
                            'rms':[float(np.sqrt(np.mean(ch*ch))) for ch in reconstructed]}}

def prepare_bank(folder,profile,case=None,executable=TMP/'rev-mix-render'):
    path=folder/'bank.json';data=json.loads(path.read_text())
    with ThreadPoolExecutor(max_workers=6) as pool:
        clips=list(pool.map(lambda clip:capture(folder,profile,clip,data['trim'],case,executable),data['clips']))
    data['clips']=clips
    data['mix5']={'format':'pcm16le-planar','channels':['intakePulse','intakeFlow','exhaustPulse','exhaustFlow','mechanical'],
                 'sampleRate':RATE,'listener':'outside','unityError':max(c['stems5']['unityError'] for c in clips)}
    tmp=folder/'bank.json.tmp'
    tmp.write_text(json.dumps(data,indent=2));tmp.replace(path)
    print('READY',folder.relative_to(ROOT),len(clips),'unity error',data['mix5']['unityError'],flush=True)

if __name__=='__main__':
    for variant in ['stock','intake','exhaust','both']:
        prepare_bank(ROOT/'revforge'/variant,HERE/'profiles'/f'{variant}.rev.json')
    # Generate every vehicle already available in the comparison fleet.
    for case in FLEET:
        if case['id']=='ek9':continue
        id=case['id']
        prepare_bank(ROOT/'fleet'/id/'revforge/stock',HERE/'profiles/fleet'/f'{id}.rev.json',case)
