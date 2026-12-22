# Lámina con los primeros fotogramas de cada modelo: python lamina.py salida.png escala nombre...
import sys,json
from PIL import Image
from pathlib import Path
B=Path(__file__).parent/'salida'; k=int(sys.argv[2]); o=Image.new('RGBA',(1200,1000),(120,170,150,255)); x=y=rh=0
for n in sys.argv[3:]:
    n,_,m=n.partition(':'); a=Image.open(B/n/f'{n}.png').convert('RGBA'); s=json.load(open(B/n/f'{n}.json'))
    for f in list(s['frames'].values())[:int(m or 1)]:
        q=f['frame']; c=a.crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h'])); c=c.crop(c.getbbox()); c=c.resize((c.size[0]*k,c.size[1]*k),0)
        if x+c.size[0]>1200: x=0; y+=rh+6; rh=0
        o.alpha_composite(c,(x,y)); x+=c.size[0]+8; rh=max(rh,c.size[1])
o.crop((0,0,1200,min(1000,y+rh))).save(sys.argv[1])
