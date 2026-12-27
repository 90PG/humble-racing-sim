"""Build 8Y road-car loops using the game's logarithmic 8-bit PCM format."""
import base64
from math import sin, pi, log1p, copysign, expm1


def encode(samples):
    data = bytearray()
    for x in samples:
        if abs(x) >= 1:
            raise ValueError('Audi loop clipped')
        data.append(round(copysign(log1p(255*abs(x))*127/log1p(255), x)) % 256)
    return base64.b64encode(data).decode()


def four_cylinder(pack, donor, sport):
    # Keep the source firing cadence. Circular filtering avoids a startup
    # transient when a clip is looped or crossfaded with its neighbours.
    clips = []
    for rpm, load, audio in pack['engines'][donor]['clips']:
        raw = (b if b < 128 else b-256 for b in base64.b64decode(audio))
        samples = [copysign(expm1(abs(b)*log1p(255)/127)/255, b) for b in raw]
        out = []
        for i, x in enumerate(samples):
            body = (samples[i-3]+2*x+samples[(i+3) % len(samples)])/4
            if sport:
                # Progressively open up the upper exhaust harmonics on load.
                drive = load*min(1, rpm/4000)
                out.append(x*(.94+.14*drive)+(x-body)*.48*drive)
            else:
                out.append((.82+.06*load)*(.72*body+.28*x))
        clips.append([rpm, load, encode(out)])
    return {'clips': clips}


def sportback_audio(pack):
    pack['vehicles'].update(a3='EA211-1.5-8Y', s3='EA888-S3-8Y', rs3='EA855-2.5')
    engines = pack['engines']
    engines['EA211-1.5-8Y'] = four_cylinder(pack, 'EA211-1.4', False)
    engines['EA888-S3-8Y'] = four_cylinder(pack, 'EA888-R', True)
    clips = []
    for rpm in (800, 2250, 3500, 4750, 6000, 7200):
        cycles = max(2, int(.24*rpm/120))
        n = round(pack['sampleRate']*120*cycles/rpm)
        speed = (rpm-800)/6400
        for load in (.15, .5, 1):
            # Five pulses per 720 degrees. Keep the low exhaust orders at
            # idle and add brighter harmonics as gas flow increases.
            gain = (.019+.107*min(1, (rpm-800)/2350))*(.25+.75*load)
            rolloff = 1.65-.42*speed-.34*load
            samples = []
            for i in range(n):
                t = 2*pi*i*cycles/n
                pulse = sum(sin(5*h*t+.18*h*h)/h**rolloff for h in range(1, 11))
                growl = .36*sin(2*t)+.29*sin(3*t)+(.12+.16*load)*sin(7*t)
                samples.append(gain*(pulse+growl))
            clips.append([rpm, load, encode(samples)])
    engines['EA855-2.5'] = {'clips': clips, 'phaseAligned': True}
