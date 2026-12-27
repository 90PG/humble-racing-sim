"""Representative stock models through the same Crankwave C API used by the EK9 rig."""
from pathlib import Path
import json, subprocess, hashlib, importlib.util
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('fleet',HERE/'fleet-banks.py')
fleet=importlib.util.module_from_spec(spec);spec.loader.exec_module(fleet)
ROOT=Path('/tmp/ek9-audio-lab/crankwave').resolve()
TRIAL=ROOT.parent/'fleet-crank-trials';TRIAL.mkdir(exist_ok=True)
MODELS={'e46330ci':'bmw-m52tub28-cleanroom','wrxsti':'subaru-ej25-cleanroom','c6z06':'raspy-muscle-620-cleanroom'}

def mm(value):
    return value['value']*({'mm':1,'in':25.4,'m':1000}[value['unit']])
def prepare(c):
    source=ROOT/'data/engines'/MODELS[c['id']]
    data=json.loads((source/'engine.json').read_text());e=data['engine']
    e['identity'].update(id=c['id'],display_name=c['engine']+' stock approximation',description='Fleet comparison geometry adapted from upstream '+MODELS[c['id']])
    e['limits']['redline']['value']=c['maxRpm']
    old=mm(e['crankshafts'][0]['throw_radius']);new=c['stroke']/2
    e['crankshafts'][0]['throw_radius']={'value':new,'unit':'mm'}
    for b in e['banks']:
        b['bore']={'value':c['bore'],'unit':'mm'}
        b['deck_height']={'value':mm(b['deck_height'])+new-old,'unit':'mm'}
    for h in e['heads']:
        h['chamber_volume']['value']=c['litres']*1000/c['cylinders']/(c['compression']-1)
    def adjust_limits(obj):
        if isinstance(obj,dict):
            for k,v in obj.items():
                if k=='activation_speed' and isinstance(v,dict) and v.get('unit')=='rpm':v['value']=c['maxRpm']+100
                elif k=='maximum_engine_speed' and isinstance(v,dict) and v.get('unit')=='rpm':v['value']=c['maxRpm']
                elif k=='minimum_engine_speed' and isinstance(v,dict) and v.get('unit')=='rpm':v['value']=min(v['value'],c['idle'])
                else:adjust_limits(v)
        elif isinstance(obj,list):
            for v in obj:adjust_limits(v)
    adjust_limits(e)
    p=data['presentation'];asset=p['assets'][0];ir=(source/asset['uri']).resolve();asset['uri']=str(ir.relative_to(ROOT));asset['id']='ek9-exhaust-ir'
    for route in p['routes']:route['impulse_response']=asset['id']
    accessory=e['accessory_configurations'][0];ap=(source/accessory['uri']).resolve();accessory['uri']=str(ap.relative_to(ROOT))
    assert hashlib.sha256(ir.read_bytes()).hexdigest()==asset['sha256']
    assert hashlib.sha256(ap.read_bytes()).hexdigest()==accessory['sha256']
    config=HERE/'profiles/fleet'/f'{c["id"]}.crankwave.json';config.write_text(json.dumps(data,indent=2))
    return config,ir,ap

def capture(c,params,rpm,load):
    config,ir,accessory=params
    name=f'{c["id"]}-{rpm}-{round(load*100)}'
    scenario=json.loads((ROOT/'data/engines/honda-b18c5-cleanroom/scenarios/held-above-vtec-7000rpm.json').read_text())
    scenario['id']=name;scenario['engine']=c['id']
    model_source=ROOT/'data/engines'/MODELS[c['id']]
    example=json.loads(next((model_source/'scenarios').glob('inertial-dyno*.json')).read_text())
    scenario['fuel']=example['fuel']
    scenario['initial_state']['crank_angle']=example['initial_state']['crank_angle']
    scenario['initial_state']['engine_speed']['value']=rpm
    scenario['mode']['target_engine_speed']['value']=rpm
    scenario['mode']['throttle_01']['points'][0]['value']=load
    warm=round(max(1.5,8*120/rpm+.2)*50)/50
    scenario['preparation']['preparation_duration']['value']=warm;scenario['preparation']['trailing_complete_cycle_count']=8
    scenario['audible_start']['value']=warm;scenario['audible_duration']['value']=1.6;scenario['total_duration']['value']=warm+1.6
    path=TRIAL/(name+'.json');path.write_text(json.dumps(scenario))
    out=TRIAL/(name+'.f32')
    result=subprocess.run(['docker','exec','ek9-crankwave-render','/out/crank-render-linux','/lab/profiles/fleet/'+config.name,'/out/fleet-crank-trials/'+path.name,'/out/crankwave/'+str(ir.relative_to(ROOT)),'/out/crankwave/'+str(accessory.relative_to(ROOT)),'/out/fleet-crank-trials/'+out.name],capture_output=True,text=True)
    if result.returncode: raise RuntimeError(result.stdout+result.stderr)
    rate,measured=map(float,result.stdout.split())
    if not .9*rpm<=measured<=1.1*rpm:raise RuntimeError(f'{name} measured RPM {measured}')
    raw=subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(int(rate)),'-ac','1','-i',str(out),'-ar','48000','-f','f32le','-'])
    x=fleet.banks.loop(np.frombuffer(raw,'<f4'),measured,48000)
    print('CAPTURE',name,float(np.sqrt(np.mean(x*x))),flush=True)
    return rpm,load,measured,x,48000

if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=5) as pool:
        for c in fleet.FLEET:
            if c['id'] not in MODELS:continue
            try:
                params=prepare(c)
                jobs=[(r,l) for r in c['rpms'] for l in fleet.LOADS]
                entries=list(pool.map(lambda t:capture(c,params,*t),jobs))
                fleet.store(c,'crankwave',entries)
            except Exception as e:print('FAILED',c['id'],e,flush=True)
