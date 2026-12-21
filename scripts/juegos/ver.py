import sys
from PIL import Image
from pathlib import Path
b=Path(__file__).parent/'salida'; ims=[]
for n in sys.argv[2:]:
    a=Image.open(b/n/f'{n}.png').convert('RGBA'); ims.append(a)
W=max(i.size[0] for i in ims); H=sum(i.size[1] for i in ims)
o=Image.new('RGBA',(W,H),(120,180,220,255)); y=0
for i in ims: o.alpha_composite(i,(0,y)); y+=i.size[1]
o.save(sys.argv[1])
