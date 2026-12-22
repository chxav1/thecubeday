# Pinta los cinco paisajes de la carrera (tiras que se repiten en horizontal) con su mapa de relieve y brillo.
# Uso: python paisajes.py [caracas playa llanos sabana andes]   → ../../games/carrera/paisajes/<bioma>_<capa>.png y _n.png
import sys, numpy as np
from PIL import Image
from pathlib import Path
OUT=Path(__file__).resolve().parents[2]/'games/carrera/paisajes'; OUT.mkdir(parents=True,exist_ok=True)
L=1024
B4=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16+1/32
def hx(c): c=c.lstrip('#'); return [int(c[i:i+2],16) for i in (0,2,4)]
def ramp(s): return np.array([hx(c) for c in s.split()],float)
def noise(w,h,cx,cy,seed):
    r=np.random.default_rng(seed); nx=max(1,round(w/cx)); ny=int(h/cy)+3; g=r.random((ny,nx))
    X=np.arange(w)*nx/w; Y=np.arange(h)/cy; xi=X.astype(int); yi=Y.astype(int); fx=X-xi; fy=Y-yi
    fx=fx*fx*(3-2*fx); fy=(fy*fy*(3-2*fy))[:,None]; a=g[yi][:,xi%nx]; b=g[yi][:,(xi+1)%nx]; c=g[yi+1][:,xi%nx]; d=g[yi+1][:,(xi+1)%nx]
    return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
def fbm(w,h,cx,cy,seed,o=4):
    s=0; a=1; t=0
    for k in range(o): s=s+a*noise(w,h,max(2,cx/2**k),max(2,cy/2**k),seed+k*17); t+=a; a*=.5
    return s/t
def linea(seed,ondas):  # perfil periódico: [(vueltas, amplitud)]
    r=np.random.default_rng(seed); u=np.arange(L)/L*2*np.pi
    return sum(a*np.sin(u*n+r.random()*6.28) for n,a in ondas)
class Capa:
    def __init__(s,h): s.h=h; s.c=np.zeros((h,L,3)); s.a=np.zeros((h,L),bool); s.n=np.zeros((h,L,2)); s.e=np.zeros((h,L))
    def pon(s,m,c,n=None,e=None):  # máscara, color (o mapa), normal
        s.c[m]=c[m] if getattr(c,'ndim',0)==3 else c; s.a|=m
        s.n[m]=n[m] if n is not None else 0; s.e[m]=0 if e is None else e
    def r(s,x,y,w,h,c,e=0,n=(0,0)):
        x=int(round(x));y=int(round(y));w=int(round(w));h=int(round(h)); y0=max(0,y); y1=min(s.h,y+h)
        if y1<=y0 or w<=0: return
        ix=np.arange(x,x+w)%L; s.c[y0:y1,ix]=hx(c) if isinstance(c,str) else c; s.a[y0:y1,ix]=True; s.n[y0:y1,ix]=n; s.e[y0:y1,ix]=e
    def guarda(s,nom):
        im=np.dstack([np.clip(s.c,0,255),s.a*255]).astype(np.uint8); Image.fromarray(im).quantize(200,method=2,dither=0).save(OUT/f'{nom}.png',optimize=True)
        n=np.dstack([np.clip(s.n*.5+.5,0,1)*255,s.e*255]).astype(np.uint8); Image.fromarray(n).quantize(28,dither=0).save(OUT/f'{nom}_n.png',optimize=True)
def tono(v,R):
    h,w=v.shape; d=np.tile(B4,(h//4+1,w//4+1))[:h,:w]; i=np.clip(np.floor(v*(len(R)-1)+d*.9),0,len(R)-1).astype(int); return R[i]
def monte(C,perf,R,seed,cx=46,cy=90,rug=1.0,luz=(-.62,.5),osc=.25,borde=None,meseta=None):
    """Ladera con cárcavas: perf = altura en px de cada columna"""
    H=C.h; y=np.arange(H)[:,None]; top=(H-perf)[None,:]; prof=y-top; m=prof>=0
    # las cárcavas bajan en diagonal desde la cresta
    des=(noise(L,H,120,120,seed+5)-.5)*70; X=(np.arange(L)[None,:]+des).astype(int)%L
    g=1-abs(2*fbm(L,H,cx,cy,seed,5)-1); g=np.take_along_axis(g,X,1)
    g=(g+np.roll(g,1,1)+np.roll(g,-1,1))/3
    gx=(np.roll(g,-1,1)-np.roll(g,1,1))*9*rug; gy=np.gradient(g,axis=0)*9*rug
    sl=np.gradient(np.concatenate([perf[-4:],perf,perf[:4]]))[4:-4]; sl=np.convolve(np.concatenate([sl[-6:],sl,sl[:6]]),np.ones(9)/9,'same')[6:-6]
    nx=np.clip(-gx-sl[None,:]*.35*np.exp(-prof.clip(0)/60),-.85,.85); ny=np.clip(gy+.35,-.8,.8)
    v=.52+nx*luz[0]+(ny-.35)*luz[1]-osc*np.clip(prof/perf[None,:].clip(1),0,1)+.12*np.exp(-prof.clip(0)/3)
    C.pon(m,tono(np.clip(v,0,1),R),np.dstack([nx,ny])*.8)
    return prof
def copas(C,perf,R,seed,n,r0,r1,alto=0,flores=None):
    """Bosque: bolas de hojas desde lejos (arriba) hasta cerca (abajo)"""
    r=np.random.default_rng(seed); H=C.h; its=[]
    for k in range(n):
        x=r.integers(0,L); t=r.random(); its.append((t,x,r0+(r1-r0)*r.random()*(.5+.5*t)))
    for t,x,rad in sorted(its):
        cy=H-perf[x]+rad*.5+t*(perf[x]*.9+alto); R2=int(rad)+1
        yy,xx=np.mgrid[-R2:R2+1,-R2:R2+1]; q=np.hypot(xx,yy*1.12); w=q+(np.sin(np.arctan2(yy,xx)*5+x)*.9)
        for dy,dx in zip(*np.where(w<=rad)):
            X=(x+dx-R2)%L; Y=int(cy)+dy-R2
            if 0<=Y<H:
                nx=(dx-R2)/rad; ny=-(dy-R2)/rad; v=.45-nx*.28+ny*.42+(((dx*7+dy*13+x)%5)-2)*.05
                C.c[Y,X]=R[int(np.clip(v*(len(R)-1)+B4[Y%4,X%4]-.3,0,len(R)-1))]; C.a[Y,X]=True; C.n[Y,X]=(nx*.8,ny*.8); C.e[Y,X]=0
        if flores and r.random()<.3:
            for _ in range(int(rad)): C.r(x+r.normal()*rad*.45,cy+r.normal()*rad*.4,1,1,flores[r.integers(len(flores))])
def sombra(c,k): return np.clip(np.array(hx(c) if isinstance(c,str) else c)*k,0,255)
def ventanas(C,r,x,y,w,h,px,py,vw,vh,lit=.55,mx=2):
    for wy in range(int(y)+3,int(y+h)-vh,py):
        for wx in range(int(x)+mx,int(x+w)-vw,px):
            on=r.random()<lit; C.r(wx,wy,vw,vh,['#ffd277','#ffe9ae','#ffbf5e'][r.integers(3)] if on else '#33475f',1 if on else 0)
def casa(C,r,x,b,w,h,col,ant=.3):
    y=b-h; C.r(x,y,w,h,col); C.r(x+w-max(2,w//5),y,max(2,w//5),h,sombra(col,.78),n=(.6,0)); C.r(x,y,1,h,sombra(col,1.12),n=(-.6,0))
    for k in range(int(w*h/60)): C.r(x+r.integers(1,max(2,w-2)),y+r.integers(2,max(3,h)),2,1,sombra(col,.9))
    q=r.random()
    if q<.45: C.r(x-1,y-2,w+2,2,'#c3c9cf'); C.r(x-1,y,w+2,1,'#7b7f88'); [C.r(i,y-2,1,2,'#98a0a8') for i in range(int(x),int(x+w),3)]
    elif q<.8: C.r(x-1,y-2,w+2,2,'#c65a38'); C.r(x-1,y,w+2,1,'#85331f')
    else: C.r(x,y,w,2,sombra(col,.68))
    if r.random()<ant: C.r(x+2,y-7,5,5,'#2d74d8'); C.r(x+5,y-7,2,5,'#1c4f9e'); C.r(x+2,y-7,5,1,'#74aef5')
    elif r.random()<.25: C.r(x+w-4,y-9,1,8,'#565b66'); C.r(x+w-6,y-9,5,1,'#565b66'); C.r(x+w-5,y-7,3,1,'#565b66')
    f=3 if w<20 else 4
    ventanas(C,r,x,y+1,w-max(2,w//5),h-3,f+4,f+6,f,f+1,.5,3)
    if h>13 and r.random()<.5: C.r(x+w*.3,b-8,4,8,['#5c3421','#2c5e8e','#7a2b2b','#2f6b4a'][r.integers(4)])
    if r.random()<.22:  # ropa tendida
        for i in range(int(x)+2,int(x+w)-3,4): C.r(i,y+h*.55,2,3,['#fff','#ffcf00','#e21b1b','#2b5bd1','#ff8fb3'][r.integers(5)] if True else '')
WALL='#f08a5a #f7c95c #ef6f8b #63c9c0 #f8ead0 #a9d86a #d9814e #62a8ee #f3a6c6 #ffb768 #b58be0 #ff7d6b'.split()
def hexs(s): return ['#'+''.join(c*2 for c in q[1:]) if len(q)==4 else q for q in s]
_hx=hx
def hx(c): c=c.lstrip('#'); c=''.join(q*2 for q in c) if len(c)==3 else c; return [int(c[i:i+2],16) for i in (0,2,4)]
def torre(C,r,x,b,w,h,col,vid=False):
    y=b-h; C.r(x,y,w,h,col); C.r(x+w-w//4,y,w//4,h,sombra(col,.74),n=(.7,0)); C.r(x,y,1,h,sombra(col,1.15),n=(-.7,0)); C.r(x-1,y-2,w+2,2,sombra(col,1.1))
    if vid:
        for j in range(int(y)+3,int(b),4): C.r(x+1,j,w-w//4-1,2,sombra('#5f9fc4',.8+.4*r.random()))
    ventanas(C,r,x,y,w-w//4,h,4,5,2,2,.42)
def caracas():
    C=Capa(400); p=250+linea(3,[(1,58),(2,34),(3,16),(5,8)])+ (fbm(L,1,60,1,8,5)[0]-.5)*56
    A=ramp('#1f4a50 #28605a #337662 #45906a #5fa974 #84c287 #b3dba6')
    monte(C,p,A,21,60,120,1.1)
    # hotel de la montaña y su antena
    i=int(np.argmax(p)); y=C.h-p[i]; C.r(i-7,y-30,15,34,'#d8dde2'); C.r(i+3,y-30,5,34,'#9aa3b0',n=(.7,0)); [C.r(i-6,k,9,2,'#ffe3a0' if (k//5)%2 else '#7fb1cc',.9 if (k//5)%2 else 0) for k in range(int(y)-27,int(y),5)]
    C.r(i-9,y-33,19,3,'#f3f5f7'); C.r(i,y-52,1,19,'#dfe3ea'); C.r(i-1,y-53,3,2,'#ff4030',1)
    copas(C,np.full(L,26.)+linea(9,[(4,8),(7,5)]),A[:5],31,320,5,9); C.guarda('caracas_0')
    C=Capa(210); r=np.random.default_rng(4)
    for k in range(64): torre(C,r,r.integers(0,L),C.h,r.integers(12,22),40+r.integers(0,75),['#8fb0c4','#a9bfcb','#c5cfd2','#9fb3bd'][r.integers(4)])
    for x in (300,340): torre(C,r,x,C.h,26,186,'#7e97aa',True)
    for k in range(40): torre(C,r,r.integers(0,L),C.h,r.integers(16,30),30+r.integers(0,62),['#e6d2b4','#d7dfe2','#e9b48a','#b9d3c4','#f0e3cc'][r.integers(5)],r.random()<.25)
    copas(C,np.full(L,16.)+linea(9,[(4,5),(9,4)]),ramp('#1d4a40 #28634a #378054 #549e5e #80bf70'),5,330,5,9); C.guarda('caracas_1')
    C=Capa(196); r=np.random.default_rng(12); per=88+linea(6,[(1,34),(2,20),(3,10)]); per=per.clip(26)
    G=ramp('#1f4a30 #2b6338 #3c8044 #57a050 #86c464'); monte(C,per+8,G,7,30,40)
    filas=11
    for f in range(filas):
        x=r.integers(0,14); x0=x
        while x<L+x0-8:
            w=int(r.integers(15,27)); xm=int(x+w/2)%L; b=C.h-per[xm]*(1-(f+.6)/filas)+r.integers(-3,4)
            if r.random()<.86: casa(C,r,x,b,w,int(r.integers(14,25)),WALL[r.integers(len(WALL))])
            elif r.random()<.7:
                rr=np.zeros(L)+C.h-b+3; copas_una(C,xm,int(b),int(r.integers(7,11)),G)
            x+=w+(r.integers(0,5) if r.random()<.4 else -1)
    C.guarda('caracas_2')
def copas_una(C,x,b,rad,R):
    for (dx,dy,k) in [(-.5,0,.8),(.5,0,.8),(0,-.5,1)]:
        cx=x+dx*rad; cy=b-rad+dy*rad; q=rad*k
        for Y in range(int(cy-q),int(cy+q)+1):
            for X in range(int(cx-q),int(cx+q)+1):
                nx=(X-cx)/q; ny=-(Y-cy)/q
                if nx*nx+ny*ny<=1 and 0<=Y<C.h:
                    v=.45-nx*.28+ny*.42+(((X*7+Y*13)%5)-2)*.05; C.c[Y,X%L]=R[int(np.clip(v*(len(R)-1)+B4[Y%4,X%4]-.3,0,len(R)-1))]; C.a[Y,X%L]=True; C.n[Y,X%L]=(nx*.8,ny*.8); C.e[Y,X%L]=0
def mar(h,R,seed,esp=.5):
    C=Capa(h); v=np.linspace(0,1,h)[:,None]*np.ones(L); n=np.zeros((h,L))
    for y in range(h):
        k=2+y*.10; n[y]=noise(L,1,14+k*9,1,seed+y//max(1,int(1+y*.05)))[0]
    v=v*.82+(n-.5)*.42; m=np.ones((h,L),bool); C.pon(m,tono(np.clip(v,0,1),R),np.dstack([(n-.5)*1.2,np.full((h,L),.45)]))
    r=np.random.default_rng(seed)
    for k in range(int(h*L/900*esp)): y=int(h*r.random()**.7); C.r(r.integers(0,L),y,3+y//9,1,'#ffffff' if r.random()<.5 else '#d6fbf4')
    return C
def palmera(C,x,b,h,R,T='#7a5236',s=1):
    cx=x
    for k in range(h): cx=x+np.sin(k/h*1.4)*h*.16*s; C.r(cx,b-k,3 if k<h*.5 else 2,1,sombra(T,1.15 if k%4 else .8))
    top=b-h
    for a in np.linspace(-2.9,-.25,7):
        for t in np.linspace(0,1,int(h*.55)):
            X=cx+np.cos(a)*t*h*.46; Y=top+np.sin(a)*t*h*.26+t*t*h*.30
            C.r(X,Y,2,1+int(3*(1-t)+1),R[int(np.clip(3.4-t*2+(a<-1.5)*.8,0,len(R)-1))])
def playa():
    H=400; C=Capa(H); hor=70  # cayos lejanos sobre el horizonte
    p=hor+34+linea(5,[(1,26),(2,14),(4,6)])+(fbm(L,1,40,1,3,4)[0]-.5)*24
    monte(C,p,ramp('#3f7f9a #4d93a4 #62a8ab #7fbdb2 #a5d3be #c9e6cf'),13,40,60,.8); C.guarda('playa_0')
    S=mar(150,ramp('#1d7fb8 #1f97c8 #21b0d0 #2cc7d2 #52dbd4 #8becd9 #c6f7e6'),40); C=S
    G=ramp('#1c5a3a #267443 #36914a #55b156 #8fd369')
    for x,w in ((130,90),(520,140),(850,70)):  # cayos con palmeras
        y=30+x%17
        for i in range(-w//2,w//2):
            t=1-(2*i/w)**2; C.r(x+i,y-4*t,1,9*t+1,'#fbeec6'); C.r(x+i,y+5*t,1,2,'#8df0dd')
        pass
        for k in range(w//7): copas_una(C,x-w//3+k*5,y-2,5+k%3,G)
        for k in range(w//22): palmera(C,x-w//3+k*20,y-3,30+(k*13)%16,G)
    C.guarda('playa_1')
    C=Capa(120); per=46+linea(8,[(1,9),(2,7),(3,4)])
    monte(C,per,ramp('#c99a62 #dcb47a #edcc94 #f9e2b2 #fff2d2'),17,50,26,.5,osc=.05); r=np.random.default_rng(6)
    for x,c in ((90,'#e23b3b'),(210,'#ffcf1c'),(430,'#2b6be0'),(640,'#ff7ab0'),(760,'#19b5a5'),(960,'#ff9628')):  # sombrillas de playa
        b=C.h-per[x]+14; C.r(x,b-38,2,40,'#f4f0e6')
        for k in range(13): C.r(x-2-k*1.55+1,b-46+k,5+k*3.1-1,1,c if True else ''); 
        for k in range(13):
            for q in (-1,0,1): C.r(x+q*k*1.1-k*.2,b-46+k,1+k*.45,1,'#fff6e8')
        C.r(x-14,b,12,3,'#ffffff'); C.r(x-14,b+3,12,1,'#c7bda6'); C.r(x-16,b-5,3,6,c)
    for k in range(420): x=r.integers(0,L); C.r(x,C.h-per[x]+r.integers(4,44),2,1,['#fff7de','#cda36c','#ff9d8a'][r.integers(3)])
    for x in (20,330,560,880): copas_una(C,x,int(C.h-per[x%L]+6),11,G); copas_una(C,x+17,int(C.h-per[x%L]+7),8,G)
    C.guarda('playa_2')
def llanos():
    C=Capa(400); p=74+linea(4,[(1,9),(3,5)])+(fbm(L,1,26,1,3,4)[0]-.5)*22
    monte(C,p,ramp('#5f8f8a #719f8c #88b18f #a6c697 #c9dca8'),4,30,40,.6)
    copas(C,p-8,ramp('#3d7566 #4c8a6c #63a073 #86b97d #b1d28e'),8,260,5,10); r=np.random.default_rng(2)
    for k in range(26): palmera(C,r.integers(0,L),C.h-40-r.integers(0,20),int(r.integers(34,58)),ramp('#33695c #43806a #5b9a72 #83b67e'),'#6f7a5e',.2)
    C.guarda('llanos_0')
    C=mar(92,ramp('#4f9cc0 #6db4cd #92cbd6 #b9dfdd #dcefe2 #f7f7e2'),70,.35); G=ramp('#3f6b2c #58863a #7ba548 #a8c55c #d9e07e'); r=np.random.default_rng(9)
    for x,w,y in ((60,260,22),(420,180,46),(690,300,18),(300,120,70)):
        for i in range(-w//2,w//2):
            t=max(0,1-(2*i/w)**2)**.5*(.7+.5*noise(L,1,20,1,x)[0,i%L]); C.r(x+i,y-3*t,1,14*t+2,G[2+(i%7==0)]); 
            for q in range(3): C.r(x+i,y-3*t-r.integers(0,7)*t,1,6*t+1,G[r.integers(1,5)])
    for k in range(900): C.r(r.integers(0,L),86-r.integers(0,14),1,12,G[r.integers(0,5)])
    C.guarda('llanos_1')
    C=Capa(110); per=34+linea(8,[(2,6),(3,4)]); R=ramp('#7a5a1e #9c7a26 #c29c34 #e2c04e #f7e184'); monte(C,per,R,5,20,30,.6,osc=.0); r=np.random.default_rng(3)
    for k in range(5200):
        x=r.integers(0,L); h=r.integers(5,20); y=C.h-per[x]+r.integers(0,34); c=R[r.integers(0,5)]; s=r.choice([-1,1])
        for q in range(h): C.r(x+s*(q/h)**2*5,y-q,1,1,c if q<h-3 else R[4])
    for x in range(0,L,64):  # cerca del hato
        b=C.h-per[x]+10; C.r(x,b-34,4,36,'#8a5a34'); C.r(x+3,b-34,1,36,'#5a351d',n=(.6,0)); C.r(x,b-35,4,1,'#c48f5c')
        for y in (-27,-17): 
            for i in range(64): C.r(x+i,b+y+3*np.sin(i/64*np.pi),1,1,'#6b655f')
    C.guarda('llanos_2')
def tepuy(p,x0,w,alt,seed):
    e=(noise(L,1,9,1,seed)[0]-.5)*10; z=noise(L,1,34,1,seed+4)[0]
    for i in range(-w//2-70,w//2+70):
        q=min(i+w//2,w//2-1-i); X=(x0+i)%L; esc=np.floor(z[X]*4)*9
        if q<0: v=max(0,alt*.42+q*2.0+e[X])            # derrubio al pie
        elif q<5: v=alt*.62+esc*.8
        elif q<16+z[(X*3)%L]*8: v=alt*.86+esc*.5+e[X]*.5 # repisa
        else: v=alt+e[X]*.7+(z[X]-.5)*16
        p[X]=max(p[X],v)
def sabana():
    H=430; C=Capa(H); p=np.full(L,60.)+linea(2,[(2,10)]); tepuy(p,210,250,350,3); tepuy(p,640,170,262,5); tepuy(p,900,150,300,7)
    y=np.arange(H)[:,None]; prof=y-(H-p)[None,:]; m=prof>=0
    # pared vertical: estrías y repisas
    f=fbm(L,H,9,150,4,4); g=fbm(L,H,60,14,9,3); v=.62+(f-.5)*1.25+(g-.5)*.55-.22*(prof/p[None,:]); nx=(np.roll(f,-1,1)-np.roll(f,1,1))*8; ny=(g-.5)*1.2
    R=ramp('#5a3a55 #7a4a5c #9c5d5f #be7762 #da9670 #efb98a #fbdcae'); C.pon(m,tono(np.clip(v,0,1),R),np.dstack([np.clip(nx,-.8,.8),ny]))
    V=ramp('#2d5e4c #3d7a52 #5a985a #86b866'); top=m&(prof<7+6*noise(L,H,12,12,3)); C.pon(top,tono(noise(L,H,5,4,8),V)); 
    tal=90+22*noise(L,1,70,1,6)[0]+18*noise(L,1,18,1,7)[0]; mt=(H-y)<tal[None,:]; C.pon(mt&m,tono(np.clip(.75-(fbm(L,H,26,30,5)-.3)*1.1,0,1),V),np.dstack([np.clip(nx*.5,-.8,.8),np.full((H,L),.4)]))
    r=np.random.default_rng(1)
    for x,w in ((236,5),(905,3)):  # salto de agua
        y0=H-p[x]+4
        for Y in range(int(y0),H-60):
            k=w+int((Y-y0)*.012); 
            for i in range(-k//2,k//2+1): C.r(x+i+(Y//37)%2,Y,1,1,['#ffffff','#e4f3fb','#c4e2f2'][int((noise(L,H,2,9,2)[Y,(x+i)%L] if False else ((i*7+Y//3*5)%3)))])
        for k in range(240): a=r.normal()*16; C.r(x+a,H-66-abs(r.normal())*14,3,2,'#eef7fb')
    C.guarda('sabana_0')
    C=Capa(190); p=110+linea(12,[(1,22),(2,16),(5,6)]); G=ramp('#17443c #1f5a44 #2c754a #47944f #74b558 #aad66c'); monte(C,p,G,6,40,50,.9); copas(C,p,G,14,1500,6,12); r=np.random.default_rng(8)
    for k in range(34): x=r.integers(0,L); palmera(C,x,C.h-p[x]+r.integers(8,70),int(r.integers(34,54)),G[1:],'#5f5a48',.2)
    C.guarda('sabana_1')
    C=Capa(120); per=38+linea(8,[(1,8),(3,5)]); R=ramp('#3f6a24 #5a8a2c #7fae3a #accf50 #dfec84'); monte(C,per,R,5,24,30,.8,osc=0.); r=np.random.default_rng(3)
    for k in range(3200):
        x=r.integers(0,L); h=r.integers(4,13); y=C.h-per[x]+r.integers(0,34); c=R[r.integers(0,5)]
        C.r(x,y-h,1,h,c)
        if r.random()<.05: C.r(x-1,y-h-2,3,3,['#ff5d8f','#ffcf1c','#fff','#c07bff'][r.integers(4)])
    for x in (110,470,800):  # churuata
        b=C.h-per[x]+12; C.r(x-26,b-18,52,20,'#d9a86a'); [C.r(x-26+k*7,b-18,2,20,'#8a5a34') for k in range(8)]; C.r(x-5,b-14,10,16,'#3a2016')
        for k in range(34): C.r(x-2-k*1.12,b-52+k,4+k*2.24,1,['#c79a4a','#a87c34','#dcb566'][(k+(k//5))%3])
        C.r(x+8,b-12,6,5,'#ffd277',1)
    C.guarda('sabana_2')
def andes():
    H=430; C=Capa(H); p=265+linea(3,[(1,40),(2,30),(3,22)])+(1-abs(2*fbm(L,1,110,1,12,6)[0]-1)-.5)*150
    prof=monte(C,p,ramp('#3a4664 #4c5a7a #62728f #7f90a8 #a3b2c4 #cbd6e0'),33,56,90,1.7,osc=.1); r=np.random.default_rng(1)
    niv=np.clip((p[None,:]-190)/190,0,1); q=(prof>=0)&(prof<(26+110*niv)*(.45+1.0*fbm(L,H,22,70,71,4)))&((H-np.arange(H)[:,None])>(175+80*noise(L,H,26,200,77)+30*noise(L,H,9,60,78)))
    N=ramp('#8fa6cc #b4c7e2 #d7e4f2 #f2f7fc #ffffff'); g=1-abs(2*fbm(L,H,56,90,33,5)-1); gx=(np.roll(g,-2,1)-np.roll(g,2,1))*9; C.pon(q,tono(np.clip(.72+gx*.65,0,1),N),np.dstack([np.clip(-gx,-.8,.8),np.full((H,L),.3)])); C.guarda('andes_0')
    C=Capa(230); p=140+linea(9,[(1,36),(2,18),(4,8)])+(fbm(L,1,50,1,3,4)[0]-.5)*30; R=ramp('#2f5348 #44704f #638b55 #8ca75e #b9c26e #e2dc92'); monte(C,p,R,19,50,70,1.2); r=np.random.default_rng(7)
    for k in range(20):  # parcelas de cultivo
        x=r.integers(0,L); w=r.integers(26,60); h=r.integers(9,17); y=C.h-p[x]*(.15+.55*r.random()); c=['#c9b45a','#7fae4a','#a5703f','#5e9a48','#d9c876','#8a5a38'][r.integers(6)]
        for j in range(h): C.r(x+j*.8,y+j,w,1,sombra(c,1.08 if j%3 else .86)); 
        C.r(x,y-1,w,1,'#cfc6b4')
    copas(C,np.full(L,20.)+linea(4,[(3,8)]),R[:4],4,300,5,9); C.guarda('andes_1')
    C=Capa(170); per=46+linea(7,[(1,14),(2,8)]); monte(C,per,ramp('#4a5a2c #66783a #8a984a #b2b660 #dcd68a'),3,26,30,.9,osc=0.); r=np.random.default_rng(22)
    def teja(x,b,w,h):
        C.r(x,b-h,w,h,'#f7f1e4'); C.r(x+w-w//5,b-h,w//5,h,'#cfc4b6',n=(.6,0)); C.r(x,b-4,w,4,'#3f77b8')
        for k in range(9): C.r(x-3+k*.4,b-h-9+k,w+6-k*.8 if False else w+6,1,['#c4502c','#dd6a3c','#a33d20'][k%3])
        for wx in range(int(x)+4,int(x+w)-8,11): C.r(wx,b-h+6,5,7,'#ffd277' if r.random()<.6 else '#4a5f78',1 if r.random()<.6 else 0); C.r(wx-1,b-h+5,7,1,'#5c3421')
    for x0 in (120,610):
        for k in range(8): x=x0-90+k*28+r.integers(-4,5); teja(x,C.h-per[int(x)%L]+4+r.integers(0,10),int(r.integers(22,34)),int(r.integers(17,24)))
        x=x0; b=int(C.h-per[x]+14); C.r(x-20,b-46,40,46,'#fbf6ea'); C.r(x+12,b-46,8,46,'#d2c8ba',n=(.6,0))  # iglesia
        for k in range(20): C.r(x-k*1.1,b-66+k,k*2.2+1,1,'#fbf6ea')
        for s in (-27,17):
            C.r(x+s,b-74,12,74,'#fff9ee'); C.r(x+s+9,b-74,3,74,'#d2c8ba',n=(.6,0)); C.r(x+s+3,b-68,5,9,'#ffd277',1)
            for k in range(14): C.r(x+s+6-k*.45,b-88+k,k*.9+1,1,'#c4502c')
            C.r(x+s+5,b-95,2,8,'#5c4a3c')
        C.r(x-6,b-20,12,20,'#7a4a2a'); C.r(x-4,b-40,8,8,'#ffd277',1)
    for k in range(1500): x=r.integers(0,L); C.r(x,C.h-per[x]+r.integers(2,44),1,r.integers(2,6),['#dcd68a','#66783a','#f0e6a0','#a56fd0'][r.integers(4) if r.random()<.3 else r.integers(3)])
    C.guarda('andes_2')
def suelos():
    # suelo de cada paisaje: borde de hierba/arena + tierra con capas, piedras y raíces
    D={'caracas':('#2f7a3c #45993f #6cbd4a #a4de62','#7d4327 #96532e #b16a3a #c9824a #dc9c60'),'playa':('#d9b070 #eccb8e #fbe4b0 #fff4d6','#b98a54 #cba066 #dcb87c #ebcd96 #f6e0b2'),
       'llanos':('#8a6a22 #b18e2c #d6b542 #f3dc76','#6a4322 #82562c #9c6c38 #b58448 #cb9c5e'),'sabana':('#3f7a24 #5c9c2e #86c03e #bfe260','#8a2f22 #a8402a #c35636 #d87048 #ea8f62'),'andes':('#5a6a30 #7b8c3e #a5b050 #d6d67c','#4a4038 #5f5348 #776a5a #92846e #ae9f86')}
    for k,(a,b) in D.items():
        h=152; C=Capa(h); g=ramp(a); t=ramp(b); y=np.arange(h)[:,None]*np.ones(L); n=fbm(L,h,40,12,len(k)*3,4); v=.92-(y-14)/115*.8+(n-.5)*.75; C.pon(y>=14,tono(np.clip(v,0,1),t),np.dstack([(noise(L,h,6,5,2)-.5)*1.1,(noise(L,h,6,5,3)-.5)*1.1])); r=np.random.default_rng(len(k)+len(a))
        for q in range(70):
            x=r.integers(0,L); Y=r.integers(30,h-8); w=r.integers(3,9)
            for j in range(w//2+1): C.r(x+j//2,Y+j,w-j,1,t[min(4,3+(j==0))] if j<2 else t[1],n=(0,.5-.3*j))
            C.r(x+1,Y+w//2+1,w-1,1,t[0])
        for i in range(L):
            d=int(16+5*noise(L,1,7,1,5)[0,i]+(i*7%3)); C.r(i,12,1,d-12,g[1]); C.r(i,d-2,1,2,g[0]); C.r(i,12,1,3,g[2]); C.r(i,12,1,1,g[3],n=(0,.7))
            if k!='playa' and r.random()<.42: z=r.integers(2,8); C.r(i,12-z,1,z+2,g[r.integers(1,4)])
            if k in('sabana','caracas') and r.random()<.02: C.r(i-1,4,3,3,['#ff5d8f','#ffcf1c','#ffffff'][r.integers(3)]); C.r(i,6,1,6,g[1])
        C.guarda(f'{k}_s')
F=dict(caracas=caracas,playa=playa,llanos=llanos,sabana=sabana,andes=andes,suelos=suelos)
if __name__=='__main__':
    for k in (sys.argv[1:] or F): F[k](); print(k,flush=True)
