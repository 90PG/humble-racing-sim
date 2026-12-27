"""Create original Revforge captures with parameters mapped from the local ES presets."""
import importlib.util
import json
import math
from pathlib import Path
import subprocess

import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('stems', HERE/'generate-revforge-stems.py')
stems = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stems)
INCH = .0254
THOU = .0254


def duration_at_1mm(duration, lift, gamma):
    # Same raised-cosine lobe relationship used by Engine Simulator.
    angle = lambda height: math.acos(2 * (height/lift)**(1/gamma) - 1)
    return duration * angle(1) / angle(1.27)


def settings():
    ls_offsets = [.1724, .1624, .1116, .1516, .0808, .1208, .05, 0.]
    ferrari_offsets = [.02,.01,.03,.05,.01,.05,.07,0.]
    return {
        'e46330ci': dict(base='dual', order=[1,5,3,6,2,4], groups=[0,0,0,1,1,1],
                         header=[20*INCH]*6, gains=[1]*6,
                         # ES's default 50 L / 2 inch collector gives 24.67 m effective delay on BOTH
                         # banks. It is not a physical pipe dimension. Retain the coupe's native
                         # stock acoustic length; the equal common delay does not change steady timbre.
                         pipes=[3.73,3.73], bank_gain=[1,.5], ex=210, inc=210, lift=9., gamma=.8,
                         ex_center=105, in_center=110),
        'c6z06': dict(base='stock', order=[1,8,7,2,6,5,4,3], groups=[0,1,0,1,0,1,0,1],
                      header=[29*INCH+x for x in ls_offsets], gains=[1]*8,
                      pipes=[100*INCH,172*INCH],
                      bank_gain=[1,((100+29)/(172+29))**2], ex=235, inc=234, lift=551*THOU, gamma=1.1,
                      ex_center=116,in_center=116),
        'f458italia': dict(base='stock', order=[1,5,3,7,4,8,2,6], groups=[0,0,0,0,1,1,1,1],
                           header=[29*INCH+x for x in ferrari_offsets], gains=[.9,.8,1.1,1,1,.8,.9,.7],
                           pipes=[100*INCH,100*INCH], bank_gain=[1,.9], ex=230,inc=230,lift=551*THOU,gamma=.9,
                           ex_center=116,in_center=116)
    }


def generate(car, cfg, response=0):
    profiles = HERE/'profiles/fleet'
    base_name = car+'-dual.rev.json' if cfg['base']=='dual' else car+'.rev.json'
    config = json.loads((profiles/base_name).read_text())
    ex = duration_at_1mm(cfg['ex'],cfg['lift'],cfg['gamma'])
    inc = duration_at_1mm(cfg['inc'],cfg['lift'],cfg['gamma'])
    variant='reference_ir' if response else 'reference'
    config.update(
        id=car+'-'+variant,
        description='Engine Simulator 参数映射 实验版',
        camDurationDeg=round((ex+inc)/2),
        camLiftMm=cfg['lift'],
        lobeSeparationDeg=round((cfg['ex_center']+cfg['in_center'])/2),
        referenceFiringOrder=cfg['order'], referenceExhaustGroups=cfg['groups'],
        referenceHeaderM=cfg['header'], referencePulseGain=cfg['gains'],
        referencePipeM=cfg['pipes'], referenceBankGain=cfg['bank_gain'],
        referenceValveTiming=[ex,inc,cfg['ex_center'],cfg['in_center']],referenceResponse=response)
    profile = profiles/(car+'-'+variant+'.rev.json')
    profile.write_text(json.dumps(config,ensure_ascii=False,indent=2)+'\n')

    root = stems.ROOT/'fleet'/car/'revforge'
    original = json.loads((root/cfg['base']/'bank.json').read_text())
    destination = root/variant
    destination.mkdir(parents=True,exist_ok=True)
    recordings=[]
    for c in original['clips']:
        raw=subprocess.check_output([str(stems.TMP/'rev-reference-render'),str(profile),str(c['rpm']),str(c['load']),'/dev/stdout'])
        samples=stems.banks.loop(np.frombuffer(raw,'<f4'),c['rpm'],stems.RATE)
        recordings.append((c,samples))
    rpms=sorted({c['rpm'] for c,_ in recordings})
    base_rpm=rpms[2]
    reference_c,reference_x=next((c,x) for c,x in recordings if c['rpm']==base_rpm and c['load']==1)
    # A single gain for every condition. Match the previous variant's reference-condition RMS,
    # subject to clipping headroom; keep the natural load and RPM changes.
    trim=min(reference_c['rms']/float(np.sqrt(np.mean(reference_x**2))),.95/max(float(np.max(abs(x))) for _,x in recordings))
    clips=[]
    for c,x in recordings:
        x=x*trim
        stems.banks.writewav(destination/c['file'],x,stems.RATE)
        clips.append(dict(rpm=c['rpm'],load=c['load'],measured=c['rpm'],file=c['file'],rms=float(np.sqrt(np.mean(x*x)))))
    bank=dict(system='revforge',car=car,variant=variant,trim=trim,clips=clips)
    (destination/'bank.json').write_text(json.dumps(bank,indent=2))
    stems.prepare_bank(destination, profile, executable=stems.TMP/'rev-reference-mix-render')
    print(car,variant,'reference trim',trim, 'valve duration',ex,inc,flush=True)


if __name__=='__main__':
    for car,cfg in settings().items():
        generate(car,cfg)
        generate(car,cfg,2 if car=='f458italia' else 1)
