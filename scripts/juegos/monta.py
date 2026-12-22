# Vista rápida de los paisajes apilados (sin luz): python monta.py salida.png biomas...
import sys
from PIL import Image
from pathlib import Path
D=Path(__file__).resolve().parents[2]/'games/carrera/paisajes'; ns=sys.argv[2:]; o=Image.new('RGB',(620*len(ns),640),(140,195,235))
for i,b in enumerate(ns):
    for c,dy in (('0',-60),('1',-34),('2',-8),('s',0)):
        a=Image.open(D/f'{b}_{c}.png').convert('RGBA'); y=(540-12 if c=='s' else 540+dy-a.size[1])
        if b=='playa' and c=='1': y=540-150-20
        a=a.crop((0,0,610,a.size[1])); o.paste(a,(i*620,y),a)
o.save(sys.argv[1])
