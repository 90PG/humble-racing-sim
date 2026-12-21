"""Native-pixel crops of the 2003 four-door production car, nose left."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
image = Image.open(root/'source-findblueprints.jpg')
assert image.size == (561,392)
for name,box in dict(front=(58,80,192,180), rear=(58,198,192,298),
                     side=(202,80,512,181), top=(202,182,512,309)).items():
    image.crop(box).save(root/(name+'.png'))
