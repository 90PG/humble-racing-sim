"""Build four additional Open Engine Simulator engine presets and capture stock banks."""
from concurrent.futures import ThreadPoolExecutor
import importlib.util
import json
import math
from pathlib import Path
import subprocess

import numpy as np

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('fleet_banks',HERE/'fleet-banks.py')
fleet_banks=importlib.util.module_from_spec(spec)
spec.loader.exec_module(fleet_banks)
TMP=fleet_banks.TMP
CASES={c['id']:c for c in fleet_banks.FLEET}
# Valve flow/cam/pipe dimensions are acoustic starting estimates. Bore, stroke,
# compression, firing topology and maximum operating RPM describe each engine.
MODELS={
    'gryaris':dict(name='Toyota G16E-GTS (turbine restriction approximation)',bore=87.5,stroke=89.7,
                  banks=[(0,[1,2,3])],tdc=90,order=[1,2,3],angles=[0,240,480],
                  rod=146,rod_mass=450,piston=330,pin=30,crank=13,flywheel=6,inertia=.14,friction=4,starter=85,
                  intake_cfm=330,runner_cfm=180,idle=.997,plenum=2.0,port=12,header=10,flow=240,exflow=190,
                  lift=10.0,duration=225,center=112,primary=.25,pipe=2.8,diameter=63,outflow=400,primaryflow=160,
                  impulse='default_0',frequency=14000,hf=.012,noise=.28,jitter=.18,volume=.0008),
    'vipervx':dict(name='Dodge Viper 8.4L odd-fire V10',bore=103,stroke=100.8,
                  banks=[(-45,[1,3,5,7,9]),(45,[2,4,6,8,10])],tdc=45,
                  order=[1,10,9,4,3,6,5,8,7,2],angles=[0,54,144,198,288,342,432,486,576,630],
                  rod=157,rod_mass=570,piston=500,pin=31,crank=32,flywheel=12,inertia=.34,friction=10,starter=200,
                  intake_cfm=1100,runner_cfm=270,idle=.997,plenum=4.5,port=20,header=18,flow=315,exflow=245,
                  lift=13.2,duration=226,center=114,primary=.58,pipe=2.1,diameter=70,outflow=1100,primaryflow=450,
                  impulse='mild_exhaust_0_reverb',frequency=10000,hf=.008,noise=.4,jitter=.22,volume=.0008),
    'monkey125':dict(name='Honda Monkey 125 JC92 single',bore=50,stroke=62.6,
                  banks=[(0,[1])],tdc=90,order=[1],angles=[0],
                  rod=100,rod_mass=115,piston=90,pin=19,crank=2.3,flywheel=1.1,inertia=.022,friction=.6,starter=9,
                  intake_cfm=55,runner_cfm=45,idle=.996,plenum=.24,port=3.5,header=3,flow=48,exflow=35,
                  lift=6.1,duration=192,center=108,primary=.38,pipe=.95,diameter=26,outflow=85,primaryflow=65,
                  impulse='mild_exhaust_0_reverb',frequency=20000,hf=.004,noise=.24,jitter=.22,volume=.00005),
    'cf450sr':dict(name='CFMoto 450SR 270 degree parallel twin',bore=72,stroke=55.2,
                  banks=[(0,[1,2])],tdc=90,order=[1,2],angles=[0,270],
                  rod=108,rod_mass=180,piston=145,pin=22,crank=5,flywheel=2.1,inertia=.038,friction=1.2,starter=22,
                  intake_cfm=140,runner_cfm=100,idle=.997,plenum=.65,port=6.5,header=5.5,flow=110,exflow=85,
                  lift=8.8,duration=228,center=111,primary=.44,pipe=1.1,diameter=44,outflow=220,primaryflow=140,
                  impulse='mild_exhaust_0_reverb',frequency=22000,hf=.008,noise=.3,jitter=.18,volume=.000025),
}


def make_preset(car):
    case=CASES[car]; m=MODELS[car]
    angles=dict(zip(m['order'],m['angles']))
    bank_for={c:(i,a) for i,(a,cs) in enumerate(m['banks']) for c in cs}
    n=len(angles)
    journals={}
    journal_for={}
    for c in range(1,n+1):
        _,bank_angle=bank_for[c]
        angle=(90+bank_angle-m['tdc']+angles[c])%360
        if angle not in journals: journals[angle]=len(journals)
        journal_for[c]=journals[angle]
        assert (m['tdc']-angles[c]+angle-90-bank_angle)%360==0
    if car=='vipervx':
        assert len(journals)==5 and all(journal_for[i]==journal_for[i+1] for i in range(1,10,2))
    swept=math.pi/4*m['bore']**2*m['stroke']/1000
    chamber=swept/(case['compression']-1)
    lines=['import "engine_sim.mr"','units units()','constants constants()','impulse_response_library ir_lib()',
           'private node wires {']
    lines += [f'    output wire{c}: ignition_wire();' for c in range(1,n+1)]
    lines += ['}', 'public node main_engine {','    alias output __out: engine;',
        f'''    engine engine(
        name: "{m['name']}", starter_torque: {m['starter']} * units.lb_ft,
        starter_speed: 350 * units.rpm, redline: {round(case['maxRpm']*1.03)} * units.rpm,
        throttle_gamma: 2.0, fuel: fuel(max_burning_efficiency: 1.0),
        hf_gain: {m['hf']}, noise: {m['noise']}, jitter: {m['jitter']}, simulation_frequency: {m['frequency']}
    )
    wires wires()
    crankshaft crank(
        throw: {m['stroke']/2} * units.mm, flywheel_mass: {m['flywheel']} * units.kg,
        mass: {m['crank']} * units.kg, friction_torque: {m['friction']} * units.lb_ft,
        moment_of_inertia: {m['inertia']}, position_x: 0.0, position_y: 0.0, tdc: {m['tdc']} * units.deg
    )''']
    lines += [f'    rod_journal j{i}(angle: {angle} * units.deg)' for angle,i in journals.items()]
    lines += ['    crank'+''.join(f'.add_rod_journal(j{i})' for i in journals.values()),
        f'''    piston_parameters piston_params(mass: {m['piston']} * units.g, compression_height: {m['pin']} * units.mm, wrist_pin_position: 0.0, displacement: 0.0)
    connecting_rod_parameters rod_params(mass: {m['rod_mass']} * units.g, moment_of_inertia: rod_moment_of_inertia(mass: {m['rod_mass']} * units.g, length: {m['rod']} * units.mm), center_of_mass: 0.0, length: {m['rod']} * units.mm)
    cylinder_bank_parameters bank_params(bore: {m['bore']} * units.mm, deck_height: {(m['stroke']/2+m['rod']+m['pin']):.4f} * units.mm)
    intake intake(
        plenum_volume: {m['plenum']} * units.L, plenum_cross_section_area: {m['port']*2} * units.cm2,
        intake_flow_rate: k_carb({m['intake_cfm']}), runner_flow_rate: k_carb({m['runner_cfm']}),
        runner_length: 0.12 * units.m, idle_flow_rate: k_carb(0.0),
        idle_throttle_plate_position: {m['idle']}, velocity_decay: 0.5
    )''',
        f'''    exhaust_system_parameters exhaust_params(
        outlet_flow_rate: k_carb({m['outflow']}), primary_tube_length: {m['primary']} * units.m,
        primary_flow_rate: k_carb({m['primaryflow']}), velocity_decay: 0.5,
        collector_cross_section_area: circle_area({m['diameter']/2} * units.mm)
    )''',
        f'''    harmonic_cam_lobe in_lobe(duration_at_50_thou: {m['duration']} * units.deg, gamma: 1.0, lift: {m['lift']} * units.mm, steps: 128)
    harmonic_cam_lobe ex_lobe(duration_at_50_thou: {m['duration']-2} * units.deg, gamma: 1.0, lift: {m['lift']*.94:.3f} * units.mm, steps: 128)
    camshaft_parameters cam_params(advance: 0 * units.deg, base_radius: 15 * units.mm)
    function intake_flow(1 * units.mm)
    function exhaust_flow(1 * units.mm)''']
    for name,peak in [('intake_flow',m['flow']),('exhaust_flow',m['exflow'])]:
        lines+=['    '+name]+[f'        .add_sample({lift:.3f} * units.mm, k_28inH2O({peak*share:.3f}))' for lift,share in
                               [(0,0),(m['lift']*.15,.19),(m['lift']*.3,.39),(m['lift']*.45,.58),(m['lift']*.6,.76),(m['lift']*.8,.92),(m['lift'],1),(m['lift']*1.2,1)]]
    for i,(bank_angle,cyls) in enumerate(m['banks']):
        lines += [f'''    exhaust_system exhaust{i}(exhaust_params, audio_volume: 1.0, length: {m['pipe']+i*.08} * units.m, impulse_response: ir_lib.{m['impulse']})
    camshaft int_cam{i}(cam_params, lobe_profile: in_lobe)
    camshaft exh_cam{i}(cam_params, lobe_profile: ex_lobe)''',
        f'    int_cam{i}'+''.join(f'.add_lobe({(360+m["center"]+angles[c])%720} * units.deg)' for c in cyls),
        f'    exh_cam{i}'+''.join(f'.add_lobe({(360-m["center"]+angles[c])%720} * units.deg)' for c in cyls),
        f'    cylinder_bank bank{i}(bank_params, angle: {bank_angle} * units.deg)',f'    bank{i}']
        for j,c in enumerate(cyls):
            lines += [f'''        .add_cylinder(
            piston: piston(piston_params, blowby: k_28inH2O(0.0)),
            connecting_rod: connecting_rod(rod_params), rod_journal: j{journal_for[c]},
            intake: intake, exhaust_system: exhaust{i}, ignition_wire: wires.wire{c},
            sound_attenuation: 1.0, primary_length: {0.01+j*.015:.3f} * units.m
        )''']
        lines += [f'''        .set_cylinder_head(generic_cylinder_head(
            chamber_volume: {chamber:.5f} * units.cc,
            intake_runner_volume: {max(swept*.17,15):.3f} * units.cc, intake_runner_cross_section_area: {m['port']} * units.cm2,
            exhaust_runner_volume: {max(swept*.08,8):.3f} * units.cc, exhaust_runner_cross_section_area: {m['header']} * units.cm2,
            intake_port_flow: intake_flow, exhaust_port_flow: exhaust_flow,
            valvetrain: standard_valvetrain(intake_camshaft: int_cam{i}, exhaust_camshaft: exh_cam{i})
        ))
    engine.add_cylinder_bank(bank{i})''']
    lines += ['    engine.add_crankshaft(crank)',
        '''    function timing(1000 * units.rpm)
    timing.add_sample(0 * units.rpm, 10 * units.deg)
          .add_sample(1000 * units.rpm, 12 * units.deg)
          .add_sample(3000 * units.rpm, 26 * units.deg)
          .add_sample(6000 * units.rpm, 32 * units.deg)
          .add_sample(12000 * units.rpm, 30 * units.deg)''',
        f'    ignition_module ign(timing_curve: timing, rev_limit: {round(case["maxRpm"]*1.045)} * units.rpm, limiter_duration: 0.1)',
        '    ign'+''.join(f'.connect_wire(wires.wire{c}, {angles[c]} * units.deg)' for c in m['order']),
        '    engine.add_ignition_module(ign)','}']
    path=HERE/'profiles/fleet'/f'{car}.open.mr'
    path.write_text('\n'.join(lines)+'\n')
    return path


def capture(car, pilot=False, volume=None):
    case=CASES[car];m=MODELS[car];path=make_preset(car)
    rpms=case['rpms']
    if pilot:target=TMP/f'pilot-open-{car}-{volume or m["volume"]}'
    else:target=TMP/f'fleet-open-{car}-v1'
    target.mkdir(exist_ok=True)
    cmd=[str(TMP/'native-open/renderer'),'--preset',str(path),'--entry','main_engine',
         '--runtime-root',str(fleet_banks.MR_ROOT.parent),'--output',str(target),
         '--module-id','fleet-'+car, '--name',case['engine'],'--force-idle-rpm',str(case['idle']),
         '--rpms',','.join(map(str,[rpms[0],rpms[2],rpms[-1]] if pilot else rpms)),
         '--loads','1' if pilot else '.15,.5,1','--stabilize','.55','--capture','1.8',
         '--start-settle','1','--capture-volume',str(volume or m['volume'])]
    with (target/'capture.log').open('w') as log:
        subprocess.run(cmd,check=True,stdout=log,stderr=subprocess.STDOUT)
    data=json.loads((target/'EngineAudioBank.json').read_text())
    entries=[]
    for c in data['states']:
        x,rate=fleet_banks.banks.readwav(target/c['clip'])
        raw=x/data['globalGain']
        print(car,c['rpm'],c['load'],'actual',round(c['measuredRpm'],1),'peak',round(float(np.max(abs(raw))),5),
              'rms',round(float(np.sqrt(np.mean(raw*raw))),5),flush=True)
        if not .9*c['rpm']<=c['measuredRpm']<=1.1*c['rpm']:raise ValueError(f'{car}: RPM mismatch')
        entries.append((c['rpm'],c['load'],c['measuredRpm'],raw,rate))
    if not pilot:
        if len(entries)!=18 or any(np.max(abs(x))>.995 for _,_,_,x,_ in entries):
            raise ValueError(f'{car}: incomplete or clipped capture')
        fleet_banks.store(case,'open',entries)


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser();parser.add_argument('--pilot',action='store_true')
    parser.add_argument('--car',choices=MODELS);parser.add_argument('--volume',type=float)
    parser.add_argument('--presets-only',action='store_true');args=parser.parse_args()
    cars=[args.car] if args.car else list(MODELS)
    if args.presets_only:
        for car in cars: print(make_preset(car))
    else:
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda car:capture(car,args.pilot,args.volume),cars))
