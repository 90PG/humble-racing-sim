"""Pack the same audition banks into compact, self-contained game assets.

Companding preserves low-level detail and avoids shipping five redundant PCM
channels to the game; the editable synchronized stems remain in the test bench.
"""
import base64
import json
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
from math import gcd

HERE=Path(__file__).resolve().parent
ROOT=HERE/'generated'
CAT=json.loads((ROOT/'detail-catalog.json').read_text())
RATE=24000
KEYS=['intakePulse','intakeFlow','exhaustPulse','exhaustFlow','mechanical']

def compact(samples,rate,rpm,aligned=False):
    ratio=gcd(RATE,rate)
    samples=resample_poly(samples,RATE//ratio,rate//ratio)
    period=RATE*120/rpm
    # Retain a whole number of crank cycles (at least 2 at diesel idle).
    n=round(period*max(2,int(.24*RATE/period)))
    fade=min(round(.015*RATE),n//5)
    # Preserve the common firing phase and exact integer period of aligned grids.
    if not aligned and len(samples)>=n+fade:
        view=samples[-(n+fade):];samples=view[:n].copy()
        t=np.linspace(0,1,fade)
        samples[:fade]=view[n:n+fade]*(1-t)+view[:fade]*t
    if not np.all(np.isfinite(samples)):raise ValueError('invalid audio')
    # Signed 8-bit logarithmic PCM, fixed gain across the entire bank.
    value=np.sign(samples)*np.log1p(255*np.minimum(1,abs(samples)))/np.log(256)
    return base64.b64encode(np.round(value*127).astype('i1').tobytes()).decode()

engines={}
for engine in CAT['engines']:
    folder=ROOT/'engines-detail'/engine
    bank=json.loads((folder/'bank.json').read_text())
    valve=bank.get('valveMix')
    rate=(valve or bank['mix5'])['sampleRate']
    base=ROOT if bank.get('assetRoot') else folder
    gains=np.array([bank['tuning']['values'][k]/100 for k in KEYS])
    clips=[]
    for clip in bank['clips']:
        stem=clip['valveStems'] if valve else clip['stems5']
        parts=np.fromfile(base/stem['file'],'<i2').reshape(7 if valve else 5,-1)*stem['scale']/32767
        closed=gains@parts[:5]
        entry=[clip['rpm'],clip['load'],compact(closed,rate,clip['rpm'],bank.get('phaseAligned'))]
        if valve:entry.append(compact(gains@parts[[0,1,5,6,4]],rate,clip['rpm']))
        clips.append(entry)
    engines[engine]={'clips':clips,**({'valve':valve['control']} if valve else {})}
    if bank.get('phaseAligned'):engines[engine]['phaseAligned']=True
out={'version':4,'sampleRate':RATE,'vehicles':{k:v['engine'] for k,v in CAT['vehicles'].items()},'engines':engines}
from audi8y import sportback_audio
from mini_jcw import works_audio
sportback_audio(out)
works_audio(out)
from gc8 import gc8_audio
gc8_audio(out)
dest=HERE.parents[1]/'src/audio/revforge-banks.json'
dest.write_text(json.dumps(out,separators=(',',':'))+'\n')
print('Game pack',len(out['vehicles']),'vehicles',len(engines),'engines',dest.stat().st_size,'bytes')
