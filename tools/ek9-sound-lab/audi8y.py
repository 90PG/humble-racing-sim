"""Road Audi banks. Reuse EA211/EA888 and synthesize a five-cylinder loop."""
import base64
from math import sin, pi, log1p, copysign

def sportback_audio(pack):
    pack['vehicles'].update(a3='EA211-1.4',s3='EA888-R',rs3='EA855-2.5')
    clips=[]
    for rpm in (800,2250,3500,4750,6000,7200):
        cycles=max(2,int(.24*rpm/120))
        n=round(pack['sampleRate']*120*cycles/rpm)
        for load in (.15,.5,1):
            data=bytearray()
            for i in range(n):
                t=2*pi*i*cycles/n
                # Five firings per 720 degrees, with unequal exhaust paths.
                pulse=sum(sin(5*h*t+.18*h*h)/h for h in range(1,10))
                value=(.024+.063*load)*(pulse+.31*sin(2*t)+.22*sin(3*t)+.24*sin(7*t))
                data.append(round(copysign(log1p(255*abs(value))*127/log1p(255),value))%256)
            clips.append([rpm,load,base64.b64encode(data).decode()])
    pack['engines']['EA855-2.5']={'clips':clips}
