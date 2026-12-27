"""Check capture integrity and compare physical firing frequencies without subjective claims."""
import json, wave
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parent/'generated'
systems=['original','open','revforge','crankwave']
for system in systems:
    for variant in ['stock','intake','exhaust','both']:
        folder=ROOT/system/variant
        manifest=folder/'bank.json'
        if not manifest.exists():
            print(system,variant,'PENDING')
            continue
        data=json.loads(manifest.read_text())
        assert len(data['clips'])==27,(system,variant,'grid size')
        minimum=1.
        for clip in data['clips']:
            with wave.open(str(folder/clip['file'])) as f:
                assert f.getnchannels()==1 and f.getsampwidth()==2
                samples=np.frombuffer(f.readframes(f.getnframes()),'<i2').astype(float)/32768
                rate=f.getframerate()
            assert len(samples)>rate*.25 and np.isfinite(samples).all()
            rms=float(np.sqrt(np.mean(samples**2)))
            assert rms>1e-6 and np.max(abs(samples))<1
            assert abs(clip['measured']-clip['rpm'])/clip['rpm']<.15
            minimum=min(minimum,rms)
            if clip['rpm']==4000 and clip['load']==1:
                spec=abs(np.fft.rfft((samples-np.mean(samples))*np.hanning(len(samples))))
                freq=np.fft.rfftfreq(len(samples),1/rate)
                firing=4000/30
                band=(freq>firing*.98)&(freq<firing*1.02)
                assert spec[band].max()>0.01,(system,variant,'firing band silent')
                print(system,variant,'4000 RPM full load RMS',round(rms,4),'firing band',round(float(spec[band].max()),3),flush=True)
        assert minimum>0
