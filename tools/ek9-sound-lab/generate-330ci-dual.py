"""Render the grouped M54 exhaust variant at the original 330Ci test-bench gain."""
import importlib.util
import json
from pathlib import Path
import subprocess

import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('stems', HERE/'generate-revforge-stems.py')
stems = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stems)

root = stems.ROOT/'fleet/e46330ci/revforge'
stock = json.loads((root/'stock/bank.json').read_text())
profile = HERE/'profiles/fleet/e46330ci-dual.rev.json'
destination = root/'dual'
destination.mkdir(parents=True, exist_ok=True)
trim = stock['trim']
clips = []
for clip in stock['clips']:
    rpm, load = clip['rpm'], clip['load']
    raw = subprocess.check_output([str(stems.TMP/'rev-group-render'), str(profile), str(rpm), str(load), '/dev/stdout'])
    samples = stems.banks.loop(np.frombuffer(raw, '<f4'), rpm, stems.RATE) * trim
    if np.max(np.abs(samples)) > .999:
        raise ValueError(f'Grouped exhaust clips at existing reference gain: {rpm}/{load}')
    stems.banks.writewav(destination/clip['file'], samples, stems.RATE)
    clips.append(dict(rpm=rpm, load=load, measured=rpm, file=clip['file'],
                      rms=float(np.sqrt(np.mean(samples*samples)))))
bank = dict(system='revforge', car='e46330ci', variant='dual', trim=trim, clips=clips)
(destination/'bank.json').write_text(json.dumps(bank, indent=2))
stems.prepare_bank(destination, profile)
