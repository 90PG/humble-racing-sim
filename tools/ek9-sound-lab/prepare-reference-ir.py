"""Generate short convolution coefficients from the local Open ES acoustic IR library."""
from pathlib import Path
import wave

import numpy as np
from scipy.signal import resample_poly

TMP = Path('/tmp/ek9-audio-lab')
LIBRARY = TMP/'open-engine-sim/assets/es/sound-library'
OUTPUT = TMP/'revforge-stem-src/core/src/reference_ir_data.inc'
arrays = []
for name, path in [('kSmoothReferenceIr','smooth/smooth_39.wav'),
                   ('kMildReferenceIr','new/mild_exhaust_reverb.wav')]:
    with wave.open(str(LIBRARY/path),'rb') as file:
        assert file.getframerate()==44100 and file.getnchannels()==1 and file.getsampwidth()==2
        x=np.frombuffer(file.readframes(file.getnframes()),'<i2').astype(float)/32767
    x=resample_poly(x,160,147)[:4096]
    x[-128:]*=np.linspace(1,0,128)
    x/=max(abs(np.fft.rfft(x)))
    lines=[', '.join(f'{v:.8e}f' for v in x[i:i+8]) for i in range(0,len(x),8)]
    arrays.append(f'constexpr std::array<float, {len(x)}> {name}{{{{\n'+',\n'.join(lines)+'\n}};')
OUTPUT.write_text('// Acoustic impulse responses from the local Engine Simulator library.\n'+'\n'.join(arrays)+'\n')
