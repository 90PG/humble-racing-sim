"""Fit a shared five-stem Revforge mix to Open Engine Simulator's spectral balance."""
import json
from pathlib import Path
import wave

import numpy as np
from scipy.optimize import minimize

ROOT = Path(__file__).resolve().parent / 'generated'
KEYS = ['intakePulse', 'intakeFlow', 'exhaustPulse', 'exhaustFlow', 'mechanical']
SIZE = 4096
WINDOW = np.hanning(SIZE)
FREQUENCIES = np.fft.rfftfreq(SIZE, 1 / 48000)
EDGES = 40 * 2 ** (np.arange(27) / 3)
BANDS = [(FREQUENCIES >= a) & (FREQUENCIES < b) for a, b in zip(EDGES, EDGES[1:])]


def spectrum(samples):
    # Cross spectra retain the phase-dependent interaction of the synchronized stems.
    frames = np.lib.stride_tricks.sliding_window_view(samples, SIZE, axis=-1)[:, ::SIZE//2, :]
    fft = np.fft.rfft(frames * WINDOW, axis=-1)
    return np.stack([
        np.einsum('itf,jtf->ij', fft[:, :, mask], fft[:, :, mask].conj()).real
        for mask in BANDS
    ])


def read_wav(path):
    with wave.open(str(path), 'rb') as f:
        assert f.getframerate() == 48000 and f.getsampwidth() == 2
        return np.frombuffer(f.readframes(f.getnframes()), '<i2').reshape(-1, f.getnchannels()).mean(axis=1) / 32767


def describe(power):
    # Compare spectral shape independently of overall loudness.
    power = np.maximum(power, 0)
    relative = power / np.maximum(power.sum(axis=-1, keepdims=True), 1e-20)
    return 10 * np.log10(np.maximum(relative, 10 ** -5))


def paired(root, variant='stock', target_variant=None):
    rev_dir, open_dir = root/'revforge'/variant, root/'open'/(target_variant or variant)
    if not (open_dir/'bank.json').exists():
        return []
    rev = json.loads((rev_dir/'bank.json').read_text())
    target = json.loads((open_dir/'bank.json').read_text())
    targets = {(c['rpm'], c['load']): c for c in target['clips']}
    pairs = []
    for c in rev['clips']:
        other = targets.get((c['rpm'], c['load']))
        if other is None:
            continue
        info = c['stems5']
        samples = np.fromfile(rev_dir/info['file'], '<i2').reshape(5, -1) * info['scale']/32767
        target_samples = read_wav(open_dir/other['file'])
        pairs.append((spectrum(samples), describe(spectrum(target_samples[None, :])[:, 0, 0])))
    return pairs


def error(pairs, gains):
    covariances, targets = map(np.stack, zip(*pairs))
    power = np.einsum('i,nbij,j->nb', gains, covariances, gains)
    # Weight perceptually prominent target bands; still penalize excess broadband noise.
    weights = .35 + .65 * np.clip((targets+45)/35, 0, 1)
    return np.average((describe(power)-targets)**2, weights=weights)


def main():
    groups = {'ek9': paired(ROOT)}
    for folder in sorted((ROOT/'fleet').iterdir()):
        if folder.is_dir():
            pairs = paired(folder)
            if pairs:
                groups[folder.name] = pairs
    # Keep combustion pulses at unity and fit one set of gains for all supported cars.
    def gains(x):
        return np.insert(x, 2, 1.)
    def objective(x):
        g = gains(x)
        return np.mean([error(pairs, g) for pairs in groups.values()])
    starts = [[1]*4, [1, .25, .25, 0], [.5, .5, .5, .5], [2, 0, 0, 0]]
    best = min((minimize(objective, x, bounds=[(0, 2)]*4, method='L-BFGS-B') for x in starts), key=lambda r:r.fun)
    percentages = np.round(gains(best.x)*100).astype(int)
    fitted = percentages/100
    original = np.ones(5)
    metrics = {name: {'conditions':len(pairs), 'originalDb':round(error(pairs,original)**.5,2),
                      'fittedDb':round(error(pairs,fitted)**.5,2)} for name,pairs in groups.items()}
    validation = {variant: paired(ROOT, variant) for variant in ['intake','exhaust','both']}
    for variant,pairs in validation.items():
        if pairs:
            metrics['ek9-'+variant] = {'conditions':len(pairs), 'originalDb':round(error(pairs,original)**.5,2),
                                     'fittedDb':round(error(pairs,fitted)**.5,2)}
    result = {'values':dict(zip(KEYS, map(int,percentages))),
              'conditions':sum(map(len,groups.values())), 'vehicles':list(groups),
              'originalDb':round(objective([1]*4)**.5,2),
              'fittedDb':round(objective(np.delete(fitted,2))**.5,2), 'metrics':metrics}
    (ROOT/'revforge-open-fit.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))

def fit_reference():
    groups = {car: paired(ROOT/'fleet'/car, 'reference_ir', 'stock')
              for car in ['e46330ci', 'c6z06', 'f458italia']}
    def gains(x):
        return np.insert(x, 2, 1.)
    def objective(x):
        return np.mean([error(pairs, gains(x)) for pairs in groups.values()])
    starts = [[1]*4, [1, 0, 0, 0], [0, 0, .2, .2], [2, .1, .1, 0]]
    bounds = [(0, 2), (0, 1), (0, 1), (0, 1)]
    best = min((minimize(objective, x, bounds=bounds, method='L-BFGS-B') for x in starts),
               key=lambda result: result.fun)
    percentages=np.round(gains(best.x)*100).astype(int)
    fitted=percentages/100
    metrics={car: {'originalDb':round(error(pairs,np.ones(5))**.5,2),
                   'fittedDb':round(error(pairs,fitted)**.5,2)} for car,pairs in groups.items()}
    result={'values':dict(zip(KEYS,map(int,percentages))), 'conditions':sum(map(len,groups.values())),
            'vehicles':list(groups), 'originalDb':round(objective([1]*4)**.5,2),
            'fittedDb':round(objective(np.delete(fitted,2))**.5,2), 'metrics':metrics}
    (ROOT/'revforge-reference-fit.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--reference',action='store_true')
    args=parser.parse_args()
    if args.reference:
        fit_reference()
    else:
        main()
