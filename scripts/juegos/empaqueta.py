# Recorta los renders de SpriteKiln y los junta en una hoja por juego (color, relieve+brillo y JSON).
# Uso: python empaqueta.py carrera|catatumbo
# JSON: { nombre_animacion: { ms, f: [[x, y, ancho, alto, dx, dy], ...] } }  (dx,dy = desde el punto de apoyo en el suelo)
import json,sys,numpy as np
from PIL import Image
from pathlib import Path
B=Path(__file__).resolve().parent; G=B.parents[1]/'games'
LISTAS={'carrera':'chiguire iguana guacamaya zamuro coco moneda arepa arepaoro empanadas2 empanadas4 tequenos tequenos2 sacos2 sacos3 budare iman escudo turbo doble papagayo palma palma2 moriche frailejon farola perrero buseta carro1 carro2 carro3 penero cebu corocoro'.split(),
        'catatumbo':'lancha lancha2 palafito palafito2 cliente clienta tronco caiman manglar boya bidon brasa garza arepa moneda turbo'.split(),
        'premios':'premio_tequenos premio_arepa premio_empanada premio_bebida premio_menu premio_regalo moneda'.split()}
GORDO={'chiguire'}  # contorno un píxel más grueso, como a la resolución original
def lee(n):
    d=B/'salida'/n; a=np.array(Image.open(d/f'{n}.png').convert('RGBA')); q=np.array(Image.open(d/f'{n}_normal.png').convert('RGBA')); p=d/f'{n}_emissive.png'
    e=np.array(Image.open(p).convert('RGBA')) if p.exists() else None; return a,q,e,json.load(open(d/f'{n}.json'))
def main(j):
    trozos=[]
    for n in LISTAS[j]:
        a,q,e,js=lee(n); pv=js['spritekiln']['pivot']; fr=list(js['frames'].values()); vistos={}
        for t in js['meta']['frameTags']:
            tag=t['name'].rsplit('_',1)[0]; dirs=[z for z in js['meta']['frameTags'] if z['name'].rsplit('_',1)[0]==tag]
            nom=f'{n}_{tag}' if len(dirs)==1 else f"{n}_{t['name']}"
            for i in range(t['from'],t['to']+1):
                f=fr[i]['frame']; x,y,w,h=f['x'],f['y'],f['w'],f['h']; c=a[y:y+h,x:x+w].copy(); m=q[y:y+h,x:x+w].copy(); em=e[y:y+h,x:x+w] if e is not None else None
                nn=np.zeros((h,w,4),np.uint8); nn[...,0]=np.where(m[...,3]>0,m[...,0],128); nn[...,1]=np.where(m[...,3]>0,m[...,1],128); nn[...,3]=255
                if em is not None: nn[...,2]=np.where(em[...,3]>0,255,0)
                if n in GORDO:
                    al=c[...,3]>0; d=al.copy(); d[1:]|=al[:-1]; d[:-1]|=al[1:]; d[:,1:]|=al[:,:-1]; d[:,:-1]|=al[:,1:]; z=d&~al; c[z]=(42,26,20,255); nn[z]=(128,128,0,255)
                ys,xs=np.where(c[...,3]>0); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
                key=c[y0:y1,x0:x1].tobytes()+bytes(str((x0,y0)),'ascii')
                trozos.append(dict(nom=nom,i=i-t['from'],c=c[y0:y1,x0:x1],n=nn[y0:y1,x0:x1],dx=int(round(x0-pv['x'])),dy=int(round(y0-pv['y'])),ms=fr[i]['duration'],k=key))
    W=1024; x=y=rh=0; pos={}
    for t in sorted(trozos,key=lambda t:-t['c'].shape[0]):
        if t['k'] in pos: continue
        h,w=t['c'].shape[:2]
        if x+w+1>W: x=0; y+=rh+1; rh=0
        pos[t['k']]=(x,y); x+=w+1; rh=max(rh,h)
    H=y+rh+1; A=np.zeros((H,W,4),np.uint8); N=np.zeros((H,W,4),np.uint8); N[...]=(128,128,0,255); out={}
    for t in trozos:
        x,y=pos[t['k']]; h,w=t['c'].shape[:2]; A[y:y+h,x:x+w]=t['c']; N[y:y+h,x:x+w]=t['n']; o=out.setdefault(t['nom'],{'ms':t['ms'],'f':[]}); o['f'].append([x,y,w,h,t['dx'],t['dy']])
    if j=='premios': # la vitrina de la portada: solo color y nombres cortos
        D=G/'comun'/'premios'; D.mkdir(parents=True,exist_ok=True); Image.fromarray(A).save(D/'premios.webp',lossless=True); json.dump({k.replace('premio_','').replace('_gira',''):v for k,v in out.items()},open(D/'premios.json','w'),separators=(',',':')); print(A.shape,(D/'premios.webp').stat().st_size//1024,'KB'); return out
    D=G/j/'sprites'; D.mkdir(parents=True,exist_ok=True)
    Image.fromarray(A).save(D/f'{j}.png',optimize=True); Image.fromarray(N[...,:3]).quantize(255,dither=0).save(D/f'{j}_n.png',optimize=True); json.dump(out,open(D/f'{j}.json','w'),separators=(',',':'))
    print(j,A.shape,len(pos),'trozos',(D/f'{j}.png').stat().st_size//1024,'KB',(D/f'{j}_n.png').stat().st_size//1024,'KB'); return out
if __name__=='__main__':
    for j in sys.argv[1:]:
        o=main(j); print(' '.join(f"{k}({len(v['f'])})" for k,v in o.items()))
