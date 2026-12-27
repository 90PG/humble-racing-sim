"""Generate provisional vehicle-specific tuning using local simulation references."""
import importlib.util
import json
from pathlib import Path
import subprocess
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.optimize import minimize

HERE = Path(__file__).resolve().parent
def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, HERE / filename)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result

stems = module('stems', 'generate-revforge-stems.py')
fit = module('fit', 'fit-revforge-open.py')
ROOT = stems.ROOT / 'fleet'
COMMON = np.array([1.48, .17, 1., .08, .01])

def read(path):
    return json.loads(path.read_text())

def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')

def bmw_bank():
    car = 'e46330ci'
    parent = ROOT / car / 'revforge'
    baseline = read(parent / 'reference_ir/bank.json')
    profile = read(HERE / 'profiles/fleet/e46330ci-reference_ir.rev.json')
    profile.update(id=car+'-tuned', description='双三缸等权重声学试验', referenceBankGain=[1., 1.])
    path = HERE / 'profiles/fleet/e46330ci-tuned.rev.json'
    write(path, profile)
    dest = parent / 'tuned'
    dest.mkdir(exist_ok=True)
    def capture(clip):
        raw = subprocess.check_output([str(stems.TMP/'rev-reference-render'), str(path),
                                       str(clip['rpm']), str(clip['load']), '/dev/stdout'])
        samples = stems.banks.loop(np.frombuffer(raw, '<f4'), clip['rpm'], stems.RATE)
        return clip, samples
    with ThreadPoolExecutor(max_workers=4) as pool:
        captures = list(pool.map(capture, baseline['clips']))
    trim = min(baseline['trim'], .95 / max(float(np.max(abs(x))) for _, x in captures))
    clips = []
    for clip, samples in captures:
        samples = samples * trim
        stems.banks.writewav(dest / clip['file'], samples, stems.RATE)
        clips.append(dict(rpm=clip['rpm'],load=clip['load'],measured=clip['measured'],
                          file=clip['file'],rms=float(np.sqrt(np.mean(samples**2)))))
    write(dest/'bank.json', dict(system='revforge',car=car,variant='tuned',trim=trim,clips=clips))
    stems.prepare_bank(dest, path, executable=stems.TMP/'rev-reference-mix-render')
    return dest

def optimize(car, variant, minimum_flow):
    pairs = fit.paired(ROOT / car, variant, 'stock')
    def gains(x): return np.insert(x, 2, 1.)
    def objective(x): return fit.error(pairs, gains(x))
    bounds = [(0,2),(0,1),(minimum_flow,1),(0,1)]
    result = min((minimize(objective, start, bounds=bounds, method='L-BFGS-B')
                  for start in ([1.,.2,.1,.05], [2.,0.,minimum_flow,0.], [0.,.3,.3,.3])),
                 key=lambda item:item.fun)
    values = np.round(gains(result.x)*100).astype(int)
    before = fit.paired(ROOT/car, 'reference_ir', 'stock')
    return dict(values=dict(zip(fit.KEYS, map(int,values))),
                reference='Open Engine Simulator stock (simulation proxy, no real recording measurement)',
                conditions=len(pairs),previousSharedDb=round(fit.error(before,COMMON)**.5,2),
                tunedDb=round(fit.error(pairs,values/100)**.5,2))

def main():
    dest = bmw_bank()
    bank = read(dest/'bank.json')
    bank['tuning'] = optimize('e46330ci','tuned',0.)
    write(dest/'bank.json',bank)
    print('BMW',bank['tuning'],flush=True)
    parent = ROOT/'f458italia/revforge'
    dest = parent/'tuned'
    dest.mkdir(exist_ok=True)
    bank = read(parent/'valved/bank.json')
    bank['variant']='tuned'
    # Preserve both synchronized physical routes and the original valve map.
    # Fit the reference response as a proxy; do not fit away the bypass effect.
    bank['tuning'] = optimize('f458italia','reference_ir',.05)
    for clip in bank['clips']:
        clip['file']='../valved/'+clip['file']
        clip['valveStems']['file']='../valved/'+clip['valveStems']['file']
    write(dest/'bank.json',bank)
    print('Ferrari',bank['tuning'],flush=True)

if __name__ == '__main__':
    main()
