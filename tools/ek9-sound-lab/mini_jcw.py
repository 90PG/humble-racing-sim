"""Derive the three hatchback Works exhausts from packed Revforge I4 loops.

Keep the original order, induction texture and phase. The broad resonances
are listening choices, not measured transfer functions. The R56 uses the
Prince 1.6T as its acoustic proxy. Blower and turbo voices run separately.
"""
import base64

import numpy as np
from scipy.signal import resample

# model, bank, donor, exhaust resonance (Hz), upper orders on load
WORKS = (
    ('r53jcw', 'W11B16-JCW', 'W11B16', 275, .30),
    ('r56jcw', 'N14B16-JCW', 'N18B16', 235, .39),
    ('f56jcw', 'B48-JCW-Hatch', 'B48-CooperS', 185, .26),
)


def works_audio(pack):
    rate = pack['sampleRate']
    for car, key, donor, centre, edge in WORKS:
        source = pack['engines'][donor]
        clips = []
        for rpm, load, pcm in source['clips']:
            b = np.frombuffer(base64.b64decode(pcm), dtype='i1').astype(float)
            loop = np.sign(b)*np.expm1(abs(b)*np.log(256)/127)/255
            if car == 'r53jcw' and rpm == 6800:
                # Same number of complete ignition cycles at the higher limiter.
                rpm = 7000
                loop = resample(loop, round(len(loop)*6800/rpm))
            # Real, circular EQ avoids clicks and preserves the synchronous
            # crossfades of the F56 grid. No extra oscillator or firing pulses.
            hz = np.fft.rfftfreq(len(loop), 1/rate)
            drive = load*min(1, rpm/3800)
            body = np.exp(-.5*((hz-centre)/110)**2)
            presence = hz**2/(hz**2+420**2)/(1+(hz/3600)**2)
            gain = .97+(.11+.12*load)*body+edge*drive*presence
            out = np.fft.irfft(np.fft.rfft(loop)*gain, n=len(loop))
            if not np.isfinite(out).all() or np.max(abs(out)) >= 1:
                raise ValueError(f'{car} {rpm} rpm outside PCM range')
            encoded = np.sign(out)*np.log1p(255*abs(out))/np.log(256)
            clips.append([rpm, load, base64.b64encode(np.round(127*encoded).astype('i1')).decode()])
        pack['engines'][key] = {**source, 'clips': clips}
        pack['vehicles'][car] = key
