"""Capture two 458 exhaust routes simultaneously using the same Revforge combustion samples."""
import importlib.util
import json
from pathlib import Path
import subprocess

import numpy as np

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('banks',HERE/'generate-banks.py')
banks=importlib.util.module_from_spec(spec)
spec.loader.exec_module(banks)
ROOT=HERE/'generated/fleet/f458italia/revforge'
SOURCE=ROOT/'reference_ir'
DEST=ROOT/'valved'
RATE=48000
REFERENCE=json.loads((SOURCE/'bank.json').read_text())
PROFILE=HERE/'profiles/fleet/f458italia-reference_ir.rev.json'
FIT=np.array([1.48,.17,1,.08,.01])
ORDER=['intakePulse','intakeFlow','exhaustPulse','exhaustFlow','mechanical','bypassPulse','bypassFlow']

def capture(clip):
    raw=np.frombuffer(subprocess.check_output([str(banks.TMP/'rev-valved-render'),str(PROFILE),
                                              str(clip['rpm']),str(clip['load']),'/dev/stdout']),'<f4').reshape(-1,10)
    # Both paths originate in one simulation and use the exact same loop trim.
    samples=np.stack([banks.loop(raw[:,i],clip['rpm'],RATE)*REFERENCE['trim'] for i in range(10)])
    baseline,rate=banks.readwav(SOURCE/clip['file'])
    assert rate==RATE and samples.shape[1]==len(baseline)
    assert np.max(abs(np.clip(samples[5],-.999,.999)-baseline))<.0002
    assert np.max(abs(samples[:5].sum(axis=0)-samples[5]))<1e-5
    return samples

def rms(x):
    return float(np.sqrt(np.mean(x*x)))

def endpoints(parts,gain):
    shared=parts[0]+parts[1]+parts[4]
    return shared+parts[6]+parts[7], shared+gain*(parts[8]+parts[9])

def generate():
    samples=[capture(c) for c in REFERENCE['clips']]
    # Match a plausible 10 dB open-vs-closed level increase at high full throttle,
    # with the existing clean reference mix. Calibrate one fixed branch gain per car.
    high=[p for c,p in zip(REFERENCE['clips'],samples) if c['load']==1 and c['rpm']>=7450]
    closed=np.array([rms(FIT@p[[0,1,6,7,4]]) for p in high])
    opened=np.array([rms(p[8]*FIT[2]+p[9]*FIT[3]) for p in high])
    open_gain=float(np.median(closed*10**(.5)/opened))
    # Bound the actual combined waveform, not the sum of unrelated peak magnitudes.
    # A floating-point peak of 1.45 still stays below unity at the maximum master
    # gain (.65) before interpolation and the existing browser limiter.
    low,high_gain=0.,open_gain
    for _ in range(24):
        candidate=(low+high_gain)/2
        peak=max(float(np.max(abs(endpoints(p,candidate)[1]))) for p in samples)
        if peak<=1.45:
            low=candidate
        else:
            high_gain=candidate
    open_gain=low
    if not 0<open_gain<1:raise ValueError('invalid bypass calibration')
    DEST.mkdir(parents=True,exist_ok=True)
    clips=[]
    for c,p in zip(REFERENCE['clips'],samples):
        parts=p[[0,1,6,7,4,8,9]].copy()
        parts[5:]*=open_gain
        closed,opened=endpoints(p,open_gain)
        scale=max(1.,float(np.max(abs(parts))))
        pcm=np.round(parts/scale*32767).astype('<i2')
        reconstructed=pcm.astype(np.float32)*scale/32767
        filename=Path(c['file']).stem+'.valved.pcm'
        (DEST/filename).write_bytes(pcm.tobytes())
        rec_closed=reconstructed[:5].sum(axis=0)
        rec_open=reconstructed[[0,1,4,5,6]].sum(axis=0)
        errors=[float(np.max(abs(rec_closed-closed))),float(np.max(abs(rec_open-opened)))]
        if max(errors)>.0002:raise ValueError('valve stem reconstruction mismatch')
        # Reference WAV is a safe closed-path preview; the browser uses the aligned floating-point stems.
        banks.writewav(DEST/c['file'],closed,RATE)
        clips.append(dict(rpm=c['rpm'],load=c['load'],measured=c['measured'],file=c['file'],rms=rms(closed),
                          valveStems=dict(file=filename,frames=parts.shape[1],scale=scale,unityError=max(errors),
                                          rms=[rms(x) for x in reconstructed],
                                          closedRms=rms(closed),openRms=rms(opened))))
        if c['load']==1:
            print(c['rpm'],'closed / open dBFS',round(20*np.log10(rms(closed)),2),round(20*np.log10(rms(opened)),2),
                  'optimized',round(20*np.log10(rms(FIT@parts[:5])),2),
                  round(20*np.log10(rms(FIT@parts[[0,1,5,6,4]])),2),flush=True)
    data=dict(system='revforge',car='f458italia',variant='valved',trim=REFERENCE['trim'],clips=clips,
              valveMix=dict(format='pcm16le-planar',channels=ORDER,sampleRate=RATE,openGain=open_gain,
                            unityError=max(c['valveStems']['unityError'] for c in clips),
                            listener='outside',
                            control=dict(openRpm=3500,closeRpm=3000,openThrottle=.65,closeThrottle=.45,
                                         fullThrottle=.85,fullThrottleRpm=2200,openSeconds=.11,closeSeconds=.24)))
    (DEST/'bank.json').write_text(json.dumps(data,indent=2)+'\n')
    print('READY',len(clips),'open gain',open_gain,'unity error',data['valveMix']['unityError'],flush=True)

if __name__=='__main__':
    generate()
