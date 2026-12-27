"""F56 stock B48. Shape the five Revforge stems offline, before PCM packing.

Approximate ratios from stock 2014/15 Cooper S pulls and coast-downs. These
are smoothed listening targets, not SPL measurements or imported samples.
See README for the clips, time windows and limitations.
"""
import numpy as np

# dB relative to firing (shaft order 2). Include the off-beat orders audible
# on lift. The 220–250 Hz body moves from H3 to H2 as rpm climbs.
# RPM    H2   H3   H4   H5   H6  EO3  EO5  EO7  liftH2 liftH3 liftEO3
ORDERS = [
    [ 800, -12,  -4,  -5,  -6, -18, -24, -23, -23, -12, -4, -24],
    [1250,  -2,  -3,  -9,  -8, -14, -19, -15, -20,   0, -4, -23],
    [1800,   0,  -4,  -4, -15, -19, -18, -14, -16,  -3,  0, -22],
    [2250,   2,   1, -11, -19, -23, -15, -13, -12, -12,  1, -17],
    [2500,  -3,   2, -14, -18, -24, -16, -13, -18, -12, -5, -19],
    [3000,  -2,  -5, -13, -17, -23, -14,  -9, -16,  -8,-15, -18],
    [3500,   0, -11, -14, -18, -22, -14, -13, -17,  -6,-14, -10],
    [4000,  -1, -11, -10, -16, -22, -14, -13, -13, -10,-16,  -8],
    [4500,  -4, -11, -13, -18, -21, -15, -14, -13, -13,-17,  -7],
    [5000,  -4,  -9, -14, -18, -21, -13, -11, -14, -10,-16, -10],
    [5625,  -6,  -4, -13, -15, -18, -11,  -8, -13,  -9,-14, -14],
    [6500,  -7,  -5, -11, -14, -16, -11,  -9, -12,  -9,-14, -14],
]


def calibrate(parts, rpm, load, rate):
    n = parts.shape[1]
    cycles = round(n * rpm / (rate * 120))
    if n * rpm != cycles * rate * 120:
        raise ValueError('F56 requires an integer number of 720-degree cycles')
    firing = 4 * cycles
    freq = np.fft.rfftfreq(n, 1/rate)
    stems = np.fft.rfft(parts)
    # Time-align all five stems together, keeping Revforge's within-cycle timing.
    stems *= np.exp(-1j * np.angle(stems[2, firing]) * np.arange(len(freq)) / firing)
    pressure = stems[2]
    drive = (load - .15) / .85
    rev = (rpm - 800) / 5700
    levels = next(row[1:] for row in ORDERS if row[0] == rpm)
    h2, h3, h4, h5, h6, eo3, eo5, eo7, coast2, coast3, coast_odd = levels
    off = 1 - drive
    gains = [-23, 0, eo3 + off*(coast_odd-eo3), h2 + off*(coast2-h2),
             eo5-5*off, h3 + off*(coast3-h3), eo7-5*off, h4-5*off,
             -20-5*off, h5-4*off, -23-4*off, h6-4*off]
    if rpm == 800:
        # The seventh and ninth harmonics carry the idle on small speakers.
        gains.extend([-25, -11, -26, -22, -27, -15])
    # Restore the direct pressure pulse lost in the stock silencer model.
    # Preserve the simulated sidebands. Keep the dominant orders in phase
    # across adjacent load / speed knots so a crossfade cannot cancel them.
    bins = 2 * cycles * np.arange(1, len(gains)+1)
    pulse = pressure[bins].copy()
    pressure[bins] = 0
    residual = np.linalg.norm(pressure)
    pressure *= (.12 + .065*rev) * abs(pulse[1]) / max(residual, 1e-9)
    phase = .33 * np.sin(np.angle(pulse)) - np.arctan((freq[bins]-235)/95)
    pressure[bins] = abs(pulse[1]) * 10**(np.array(gains)/20) * np.exp(1j*phase)
    # A modest amount of induction and turbine wash increases with load.
    # Limit hiss from the compressor, retain the original mechanical texture.
    stems[1] /= 1+(freq/3500)**2
    stems[3] /= 1+(freq/(1350+1050*rev))**2
    audio = np.fft.irfft(stems, n=n)
    idle = max(0, 1 - (rpm-800)/900)
    mix = np.array([.055+.07*drive, .012+.018*drive, 1,
                    .15+.08*drive+.29*rev**2+.08*idle, .085+.04*rev+.085*idle])
    audio *= (mix / np.maximum(audio.std(axis=1), 1e-8))[:, None]
    level = np.interp(rpm, [800,1250,1800,2500,3500,5000,6500], [.36,.59,.80,.94,1,1.04,1.06])
    return audio * (level * (.33+.67*drive**.75) / audio.sum(axis=0).std())
