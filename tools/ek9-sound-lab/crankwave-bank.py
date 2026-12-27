"""Crankwave's supported hand-authored VTEC model, adapted to B16B dimensions for this diagnostic."""
from pathlib import Path
import copy, json, hashlib, subprocess
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import importlib.util
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('banks',HERE/'generate-banks.py')
banks=importlib.util.module_from_spec(spec);spec.loader.exec_module(banks)
ROOT=Path('/tmp/ek9-audio-lab/crankwave')
BASE=ROOT/'data/engines/honda-b18c5-cleanroom'
TRIAL=Path('/tmp/ek9-audio-lab/crank-trials')
TRIAL.mkdir(exist_ok=True)
VARIANTS={'stock':(False,False),'intake':(True,False),'exhaust':(False,True),'both':(True,True)}

def make_profile(variant):
    intake,exhaust=VARIANTS[variant]
    data=json.loads((BASE/'engine.json').read_text())
    e=data['engine']
    e['identity'].update(id='ek9-'+variant,display_name='Honda B16B EK9 '+variant,description='Diagnostic B16B approximation derived from Crankwave Honda B18C5 clean-room VTEC example. Stock and modified dimensional assumptions shared with lab.')
    e['limits']['redline']['value']=8700
    e['crankshafts'][0]['throw_radius']['value']=38.7
    e['connecting_rods'][0]['length']={'value':142.4,'unit':'mm'}
    e['banks'][0]['deck_height']['value']=38.7+142.4+25.4
    e['heads'][0]['chamber_volume']['value']=40.7
    e['valvetrains'][0]['activation']['minimum_engine_speed']['value']=6200
    e['valvetrains'][0]['activation']['minimum_throttle_linkage_opening_01']=.45
    i=e['intakes'][0]
    i['plenum_volume']['value']=1.5 if intake else 2.1
    i['runner_length']={'value':430 if intake else 310,'unit':'mm'}
    i['main_restriction']['rated_flow']['value']=1050 if intake else 800
    for ex in e['exhausts']:
        ex['collector_volume']['value']=8 if exhaust else 12
        ex['primary_tube_length']={'value':430 if exhaust else 330,'unit':'mm'}
        ex['primary_restriction']['rated_flow']['value']=265 if exhaust else 200
        ex['outlet_restriction']['rated_flow']['value']=1400 if exhaust else 1000
    for asset in e['accessory_configurations']:
        asset['uri']='data/profiles/honda-b18c5-cleanroom/accessory-configurations/honda-b18c5-cleanroom-warm-generic-accessories-v1.json'
    p=data['presentation']
    asset=p['assets'][0]
    # Use exact MIT upstream impulse responses; compiler verifies their hashes.
    asset['uri']='reference/fixtures/crankwave-ir-library/presentation/'+('minimal_muffling_01.wav' if exhaust else 'mild_exhaust.wav')
    asset['sha256']=hashlib.sha256((ROOT/asset['uri']).read_bytes()).hexdigest()
    asset['id']='ek9-exhaust-ir'
    for route in p['routes']:
        route['impulse_response']=asset['id']
        route['impulse_response_gain_linear']=.01
    (HERE/'profiles'/f'{variant}.crankwave.json').write_text(json.dumps(data,indent=2))
    return HERE/'profiles'/f'{variant}.crankwave.json'

def capture(variant,rpm,load):
    config=HERE/'profiles'/f'{variant}.crankwave.json'
    scenario=json.loads((BASE/'scenarios/held-above-vtec-7000rpm.json').read_text())
    scenario['id']=f'ek9-{variant}-{rpm}-{round(load*100)}'
    scenario['engine']='ek9-'+variant
    scenario['initial_state']['engine_speed']['value']=rpm
    scenario['mode']['target_engine_speed']['value']=rpm
    scenario['mode']['throttle_01']['points'][0]['value']=load
    warm=round(max(1.5,8*120/rpm+.2)*50)/50
    scenario['preparation']['preparation_duration']['value']=warm
    scenario['preparation']['trailing_complete_cycle_count']=8
    scenario['audible_start']['value']=warm
    scenario['audible_duration']['value']=1.6
    scenario['total_duration']['value']=warm+1.6
    # Use the native supported rates and preserve the model's raw un-faded bus.
    scenario['output']['buses']=['master-engine-raw','master-engine-audition']
    sid=scenario['id'];path=TRIAL/(sid+'.json');path.write_text(json.dumps(scenario))
    out=TRIAL/(sid+'.f32')
    ir=ROOT/'reference/fixtures/crankwave-ir-library/presentation'/('minimal_muffling_01.wav' if VARIANTS[variant][1] else 'mild_exhaust.wav')
    accessory=ROOT/'data/profiles/honda-b18c5-cleanroom/accessory-configurations/honda-b18c5-cleanroom-warm-generic-accessories-v1.json'
    result=subprocess.run(['docker','exec','ek9-crankwave-render','/out/crank-render-linux',
                           '/lab/profiles/'+config.name,'/out/crank-trials/'+path.name,
                           '/out/crankwave/'+str(ir.relative_to(ROOT)),
                           '/out/crankwave/'+str(accessory.relative_to(ROOT)),
                           '/out/crank-trials/'+out.name],capture_output=True,text=True)
    if result.returncode:raise RuntimeError(result.stdout+result.stderr)
    rate,measured=map(float,result.stdout.split())
    if not .9*rpm<=measured<=1.1*rpm:raise RuntimeError(f'Invalid measured RPM {measured} at {rpm}')
    raw=subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(int(rate)),'-ac','1','-i',str(out),'-ar','48000','-f','f32le','-'])
    x=banks.loop(np.frombuffer(raw,'<f4'),measured,48000)
    print('CAPTURE',sid,len(x),float(np.sqrt(np.mean(x*x))),flush=True)
    return rpm,load,measured,x,48000

if __name__=='__main__':
    import sys
    for variant in VARIANTS:make_profile(variant)
    if len(sys.argv)>1:
        print(capture('stock',4000,1)[:3])
    else:
        tasks=[(v,r,l) for v in VARIANTS for r in banks.RPMS for l in banks.LOADS]
        variants={v:[] for v in VARIANTS}
        with ThreadPoolExecutor(max_workers=5) as pool:
            for (v,r,l),entry in zip(tasks,pool.map(lambda t:capture(*t),tasks)):
                variants[v].append(entry)
        banks.save('crankwave',variants)
