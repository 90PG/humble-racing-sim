"""GC8 exhaust approximation from the project's EJ207 Revforge loops."""
import base64
import numpy as np


def gc8_audio(pack):
    source = pack['engines']['EJ207']
    for car, key, resonance, delay in [('gc8wrx','EJ207-GC8-WRX',145,.0018), ('gc8sti','EJ207-GC8',138,.0022)]:
        clips = []
        for rpm, load, pcm in source['clips']:
            b = np.frombuffer(base64.b64decode(pcm), dtype='i1').astype(float)
            loop = np.sign(b)*np.expm1(abs(b)*np.log(256)/127)/255
            # Approximate unequal header paths with a delayed contribution.
            # Circular filtering preserves the loop boundary at each grid point.
            hz = np.fft.rfftfreq(len(loop), 1/pack['sampleRate'])
            path = .78 + .22*np.exp(-2j*np.pi*hz*delay)
            body = np.exp(-.5*((hz-resonance)/85)**2)
            gain = (.96 + .34*load*body) if car=='gc8wrx' else (1.04 + .42*load*body)
            wave = np.fft.irfft(np.fft.rfft(loop)*path*gain, n=len(loop))
            if not np.isfinite(wave).all() or np.max(abs(wave))>=1:
                raise ValueError((car,rpm,load))
            encoded = np.sign(wave)*np.log1p(255*abs(wave))/np.log(256)
            clips.append([rpm, load, base64.b64encode(np.round(127*encoded).astype('i1')).decode()])
        pack['engines'][key] = {**source,'clips':clips}
        pack['vehicles'][car] = key
    pack['vehicles']['gc8r'] = pack['vehicles']['gc8sti']
