"""Build documented approximate B16B profiles from the actual upstream VTEC and inline-four models."""
import json
from pathlib import Path
ROOT=Path('/tmp/ek9-audio-lab')
OUT=Path(__file__).resolve().parent/'profiles'
OUT.mkdir(exist_ok=True)
VARIANTS={'stock':(False,False),'intake':(True,False),'exhaust':(False,True),'both':(True,True)}
for variant,(intake,exhaust) in VARIANTS.items():
    src=(ROOT/'open-engine-sim/assets/engines/atg-video-1/05_honda_vtec.mr').read_text()
    edits={
        'Honda B18C5 [VTEC, I4]':'Honda B16B EK9 [VTEC, I4]',
        '41.6 * units.cc':'40.7 * units.cc',
        '87.2 * units.mm':'77.4 * units.mm',
        '5.430 * units.inch':'142.4 * units.mm',
        'redline: 8400':'redline: 8700',
        'rev_limit: 9400':'rev_limit: 8700',
        'lift: 6.9 * units.mm':'lift: 8.6 * units.mm',
        'lift: 6.5 * units.mm':'lift: 7.8 * units.mm',
        'vtec_intake_camshaft: camshaft_set.vtec_intake_cam,':'min_rpm: 6200 * units.rpm,\n            min_throttle_position: 0.45,\n            vtec_intake_camshaft: camshaft_set.vtec_intake_cam,',
        'plenum_volume: 1.325 * units.L':f'plenum_volume: {1.5 if intake else 2.1} * units.L',
        'intake_flow_rate: k_carb(800.0)':f'intake_flow_rate: k_carb({1050 if intake else 800}.0)',
        'runner_length: 7.0 * units.inch':f'runner_length: {430 if intake else 310} * units.mm',
        'primary_tube_length: 10.0 * units.inch':f'primary_tube_length: {430 if exhaust else 330} * units.mm',
        'primary_flow_rate: k_carb(200.0)':f'primary_flow_rate: k_carb({265 if exhaust else 200}.0)',
        'outlet_flow_rate: k_carb(1000.0)':f'outlet_flow_rate: k_carb({1400 if exhaust else 1000}.0)',
        'volume: 100.0 * units.L':f'volume: {8 if exhaust else 12}.0 * units.L',
        'ir_lib.mild_exhaust_0':'ir_lib.minimal_muffling_01' if exhaust else 'ir_lib.mild_exhaust_0',
    }
    for a,b in edits.items(): src=src.replace(a,b)
    (OUT/f'{variant}.mr').write_text(src)
    rev=dict(id='ek9-'+variant,name='Honda B16B EK9',description='EK9 acoustic approximation',cylinders=4,layout='inline',displacementCc=1595,boreMm=81,redlineRpm=8700,compressionRatio=10.8,camshaft='dohc',valveTiming='two_step',camLiftMm=8.6,airFilter='cone' if intake else 'stock',exhaust='sport' if exhaust else 'stock',pops='off',body='compact',massKg=1070,rimInch=15,drive='front',placement='front',insulation='standard')
    (OUT/f'{variant}.rev.json').write_text(json.dumps(rev,indent=2))
