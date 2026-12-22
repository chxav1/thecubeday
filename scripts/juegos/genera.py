# Genera los modelos de objetos y decorado (cada uno es un YAML de SpriteKiln). Uso: python genera.py
from pathlib import Path
D=Path(__file__).parent/'modelos'
R={ # rampas compartidas (la primera es el contorno)
 'gold':["#3a1a08","#a85f00","#dc9200","#ffc51a","#ffe566","#fff8c8"],
 'masa':["#3a1d10","#b06a2a","#dd9c4c","#f4c87c","#fde6b0","#fff6dc"],
 'tost':["#3a1d10","#6e3514","#8f4a1c","#b5672a","#cf8238"],
 'frit':["#3a1508","#a34a10","#d2741a","#efa030","#fcc763","#ffe6a0"],
 'wood':["#2e160c","#6b3a1c","#94562a","#bc7a3f","#dba262"],
 'saco':["#2e1d10","#8a683c","#b48f58","#d5b57c","#ecd5a3","#f8eac6"],
 'iron':["#0d0b10","#1d1a22","#2f2b36","#474250","#6d6678"],
 'coco':["#24120a","#4e2b17","#6f4124","#925c34","#b57d4c"],
 'ink':["#1c0f0c","#1c0f0c"],
 'fue1':["#ff5a10","#ff5a10"],'fue2':["#ffb020","#ffb020"],'fue3':["#fff2a0","#fff2a0"],
 'quesо':["#3a1d10","#e8dcc0","#fff6e0","#ffffff"],
 'verde':["#0f2a18","#1e5e2a","#2f8a36","#55b545","#92d95c","#cdf28a"],
 'tron':["#2a1710","#6a4a32","#8e6746","#b38a5e","#d4ae7e"],
 'rojo':["#2e0a10","#8f1220","#c71f2a","#f03a34","#ff7a5a"],
 'azul':["#0d1636","#1a3a94","#2a5ed0","#4d8cf2","#93c0ff"],
 'amar':["#3a1d08","#c07a00","#eea500","#ffcd1c","#ffe97a"],
 'blan':["#2a2430","#a8a2b4","#d2cdd9","#f2eff4","#ffffff"],
 'vidr':["#152436","#3c7394","#62a8c4","#9bd8e6","#d8f6fa"],
 'llan':["#100d14","#211d28","#363040","#58506a"],
 'luz':["#fff0b0","#fff0b0"],'luzr':["#ff4030","#ff4030"],
 'gris':["#1c1a24","#4e4a5a","#74707f","#a09cab","#ccc9d4"],
 'cebu':["#2a201c","#9c8f84","#c4b8ab","#e6ddd1","#faf6ee"],
 'flor':["#3a0a22","#b01c5a","#e63a7e","#ff74a4","#ffb4cc"],
 'hoja':["#1a2a24","#5a7a5a","#86a67c","#b4cda0","#e0edc8"],
}
def mat(n,**k):
    x=''.join(f', {a}: {b}' for a,b in k.items()); return f'  {n}: {{ramp: {n}{x}}}'
def modelo(nombre,mats,cuerpo,size=64,center=(0,.5,0),pitch=10,dirs='[s]',render='',scale=.0208,extra='',kind='prop'):
    emi={'fue1','fue2','fue3','luz','luzr','ink'}
    ramps='\n'.join(f'  {m}: {R[m]}'.replace("'",'"') for m in mats)
    ms='\n'.join(mat(m,emissive='true',band=0,outline='false') if m in emi else mat(m) for m in mats)
    if 'animations:' not in cuerpo: cuerpo=cuerpo.rstrip()+'\nchannels: {root: [0,0,0]}\nanimations:\n  fijo: {loop: false, keys: [{ms: 200, set: {root: [0,0,0]}}]}'
    (D/f'{nombre}.yaml').write_text(f'''spritekiln: 1
name: {nombre}
kind: {kind}
view: side
directions: {dirs}
size: {size}
palette: "props"
camera: {{scale: {scale}, center: [{center[0]}, {center[1]}, {center[2]}], pitch: {pitch}}}
shadow: null
brief: {{summary: {nombre}}}
{render}
ramps:
{ramps}
materials:
{ms}
{cuerpo.strip()}
'''.replace('quesо','queso'),encoding='utf-8')
GIRA='''
channels: {root: [0,0,0], g: 0, bob: 0}
bones: {b: {parent: root, pos: "[0, 0.5, 0]", rot: "[0, g, 0]"}}
'''
def giro(n=8,ms=70): return f'''
animations:
  gira: {{frames: {n}, ms: {ms}, channels: {{g: "p"}}}}
'''
modelo('moneda',['gold','tost'],GIRA+'''
parts:
  canto: {material: gold, space: b, prims: [{cylinder: {a: [0,0,-0.045], b: [0,0,0.045], r: 0.27, round: 0.02}}], cut: [{cylinder: {a: [0,0,0.03], b: [0,0,0.2], r: 0.205}}, {cylinder: {a: [0,0,-0.03], b: [0,0,-0.2], r: 0.205}}]}
  estrella: {material: tost, space: b, line: true, prims: [{extrude: {c: [0,0,0], profile: {polygon: [[0,0.17],[0.045,0.06],[0.165,0.055],[0.072,-0.02],[0.105,-0.14],[0,-0.07],[-0.105,-0.14],[-0.072,-0.02],[-0.165,0.055],[-0.045,0.06]]}, depth: 0.10}}]}
'''+giro(),size=48,pitch=4)
def arepa(n,m,q,rel,marca):
    modelo(n,[m,marca,q,rel],GIRA.replace('[0, g, 0]','[0.25, g, 0]')+f'''
parts:
  abajo: {{material: {m}, space: b, blend: 0.03, prims: [{{ellipsoid: {{c: [0,0,-0.075], r: [0.275,0.275,0.085]}}}}], paint: [{{material: {marca}, spots: {{scale: 0.07, density: 0.22, seed: 3}}}}]}}
  arriba: {{material: {m}, space: b, prims: [{{ellipsoid: {{c: [0,0.0,0.085], r: [0.275,0.275,0.085]}}}}], paint: [{{material: {marca}, prims: [{{box: {{c: [0.0,0.06,0.1], half: [0.16,0.018,0.2], rot: [0,0,0.5]}}}}, {{box: {{c: [0.03,-0.05,0.1], half: [0.16,0.018,0.2], rot: [0,0,0.5]}}}}]}}]}}
  queso: {{material: {q}, space: b, prims: [{{cylinder: {{a: [0,0,-0.02], b: [0,0,0.045], r: 0.262}}}}]}}
  relleno: {{material: {rel}, space: b, prims: [{{torus: {{c: [0,0,0.0], R: 0.235, r: 0.042}}}}]}}
'''+giro(),size=48,pitch=4)
arepa('arepa','masa','quesо','verde','tost'); arepa('arepaoro','gold','blan','amar','frit')
modelo('coco',['coco','ink','tron'],'''
channels: {root: [0,0,0], g: 0}
bones: {b: {parent: root, pos: [0, 0.235, 0], rot: "[0, 0, g]"}}
parts:
  c: {material: coco, space: b, prims: [{sphere: {c: [0,0,0], r: 0.235}}], paint: [{material: tron, spots: {scale: 0.05, density: 0.2, seed: 9}}]}
  o1: {material: ink, space: b, prims: [{sphere: {c: [0.09,0.08,0.20], r: 0.034}}]}
  o2: {material: ink, space: b, prims: [{sphere: {c: [-0.03,0.10,0.21], r: 0.034}}]}
  o3: {material: ink, space: b, prims: [{sphere: {c: [0.04,-0.01,0.225], r: 0.034}}]}
animations:
  rueda: {frames: 8, ms: 60, channels: {g: "p"}}
''',size=48,center=(0,.3,0))
def emp(x,y,z,k,sx=1,rz=0):
    return f'''
  e{k}: {{material: frit, space: root, blend: 0.03, prims: [{{ellipsoid: {{c: [{x},{y+.02},{z}], r: [0.23,0.19,0.085], rot: [0,0,{rz}]}}}}], cut: [{{plane: {{n: [{-.0 if rz==0 else round(-rz,2)*-1},-1,0], c: [{x},{y-.055},{z}]}}}}], paint: [{{material: tost, spots: {{scale: 0.08, density: 0.14, seed: {k}}}}}]}}
  r{k}: {{material: frit, space: root, prims: [{{tube: {{pts: [[{x-.235},{y-.05},{z}],[{x-.24},{y+.18},{z}],[{x},{y+.29},{z}],[{x+.24},{y+.18},{z}],[{x+.235},{y-.05},{z}]], r: 0.034}}}}], paint: [{{material: tost, stripes: {{axis: x, period: 0.075, width: 0.022}}}}]}}'''
modelo('empanadas2',['frit','tost','blan','azul'],'''
parts:
  plato: {material: blan, space: root, prims: [{cylinder: {a: [0,0.0,0], b: [0,0.035,0], r: 0.40, round: 0.01}}], paint: [{material: azul, rings: {axis: y, at: [0.37], width: 0.03}}]}'''+emp(-.14,.11,.02,1)+emp(.15,.11,.10,2)+emp(.0,.17,-.10,3),size=48,center=(0,.3,0))
modelo('empanadas4',['frit','tost','blan','azul'],'''
parts:
  plato: {material: blan, space: root, prims: [{cylinder: {a: [0,0.0,0], b: [0,0.035,0], r: 0.40, round: 0.01}}], paint: [{material: azul, rings: {axis: y, at: [0.37], width: 0.03}}]}'''+emp(-.15,.11,.04,1)+emp(.15,.11,.12,2)+emp(.0,.27,.06,3)+emp(-.06,.42,.0,4)+emp(.08,.52,.05,5),size=64,center=(0,.5,0))
def caja(cx,k):
    t=''.join(f'''
  t{k}{i}: {{material: frit, space: root, prims: [{{cone: {{a: [{cx+x},{.36},{z}], b: [{cx+x*1.12+dx},{h},{z+.02}], r: [0.052,0.05]}}}}], paint: [{{material: tost, stripes: {{axis: y, period: 0.09, width: 0.025}}}}]}}''' for i,(x,z,h,dx) in enumerate([(-.2,.05,.62,-.03),(-.08,.0,.68,.0),(.05,.06,.63,.01),(.18,.0,.67,.04),(-.13,.14,.54,0),(.12,.14,.55,.02)]))
    return f'''
  f{k}: {{material: wood, space: root, prims: [{{box: {{c: [{cx},0.22,0.0], half: [0.29,0.21,0.2], round: 0.015}}}}], cut: [{{box: {{c: [{cx},0.45,0.0], half: [0.25,0.12,0.16]}}}}]}}
  l{k}: {{material: wood, space: root, prims: [{{box: {{c: [{cx},0.08,0.21], half: [0.30,0.05,0.02], round: 0.01}}}}, {{box: {{c: [{cx},0.225,0.21], half: [0.30,0.05,0.02], round: 0.01}}}}, {{box: {{c: [{cx},0.37,0.21], half: [0.30,0.05,0.02], round: 0.01}}}}, {{box: {{c: [{cx-.26},0.225,0.225], half: [0.035,0.21,0.02]}}}}, {{box: {{c: [{cx+.26},0.225,0.225], half: [0.035,0.21,0.02]}}}}]}}
  s{k}: {{material: amar, space: root, prims: [{{box: {{c: [{cx},0.225,0.24], half: [0.12,0.09,0.01]}}}}], paint: [{{material: azul, prims: [{{box: {{c: [{cx},0.225,0.24], half: [0.2,0.03,0.05]}}}}]}}, {{material: rojo, prims: [{{box: {{c: [{cx},0.165,0.24], half: [0.2,0.03,0.05]}}}}]}}]}}'''+t
M=['wood','frit','tost','amar','azul','rojo']
modelo('tequenos',M,'parts:'+caja(0,1),size=48,center=(0,.4,0)); modelo('tequenos2',M,'parts:'+caja(-.31,1)+caja(.31,2),size=96,center=(0,.4,0))
def saco(x,y,k,r=0):
    return f'''
  s{k}: {{material: saco, space: root, blend: 0.05, prims: [{{box: {{c: [{x},{y+.17},0], half: [0.27,0.16,0.18], round: 0.13, rot: [0,0,{r}]}}}}], paint: [{{material: verde, prims: [{{ellipsoid: {{c: [{x},{y+.16},0.2], r: [0.075,0.085,0.1]}}}}]}}, {{material: amar, prims: [{{ellipsoid: {{c: [{x},{y+.18},0.2], r: [0.045,0.075,0.12]}}}}]}}]}}
  n{k}: {{material: saco, space: root, prims: [{{ellipsoid: {{c: [{x+.29},{y+.19+r*.3},0], r: [0.05,0.075,0.07]}}}}]}}
  a{k}: {{material: wood, space: root, prims: [{{ellipsoid: {{c: [{x+.255},{y+.18+r*.25},0], r: [0.022,0.075,0.08]}}}}]}}'''
modelo('sacos2',['saco','wood','amar','verde'],'parts:'+saco(0,0,1)+saco(-.03,.3,2,.08),size=64,center=(0,.45,0)); modelo('sacos3',['saco','wood','amar','verde'],'parts:'+saco(0,0,1)+saco(-.04,.3,2,.08)+saco(.03,.6,3,-.07),size=64,center=(0,.6,0))
def llama(x,h,k,s):
    out=''
    for m,q in (('fue1',1),('fue2',.68),('fue3',.38)):
        out+=f'''
  {m}{k}: {{material: {m}, space: root, prims: [{{tube: {{pts: [[{x},0.0,{.12+.17*(1-q)}],["{x}+0.04*sin(p+{s})",{h*.5*q},{.12+.17*(1-q)}],["{x}+0.05*sin(p+{s}+1)","{h*q}*(1+0.22*sin(2*p+{s}))",{.12+.17*(1-q)}]], r: [{.085*q}, 0.012]}}}}]}}'''
    return out
modelo('budare',['iron','masa','tost','wood','fue1','fue2','fue3'],'''
channels: {root: [0,0,0]}
parts:
  plancha: {material: iron, space: root, prims: [{cylinder: {a: [0,0.27,0], b: [0,0.31,0], r: 0.50, round: 0.012}}, {box: {c: [0.60,0.30,0], half: [0.12,0.02,0.04], round: 0.01}}]}
  patas: {material: iron, space: root, prims: [{cone: {a: [-0.36,0.27,0.2], b: [-0.42,0.0,0.22], r: [0.03,0.025]}}, {cone: {a: [0.36,0.27,0.2], b: [0.42,0.0,0.22], r: [0.03,0.025]}}, {cone: {a: [0,0.27,-0.3], b: [0,0.0,-0.33], r: [0.03,0.025]}}]}
  lena: {material: wood, space: root, prims: [{cone: {a: [-0.24,0.04,0.05], b: [0.22,0.06,0.0], r: [0.045,0.045]}}, {cone: {a: [0.24,0.04,0.1], b: [-0.18,0.07,-0.05], r: [0.045,0.04]}}]}
  a1: {material: masa, space: root, prims: [{ellipsoid: {c: [-0.24,0.34,0.05], r: [0.17,0.055,0.17]}}], paint: [{material: tost, spots: {scale: 0.07, density: 0.25, seed: 1}}]}
  a2: {material: masa, space: root, prims: [{ellipsoid: {c: [0.16,0.34,0.12], r: [0.17,0.055,0.17]}}], paint: [{material: tost, spots: {scale: 0.07, density: 0.25, seed: 5}}]}'''+llama(-.22,.26,1,0)+llama(.0,.30,2,2)+llama(.2,.25,3,4)+'''
animations:
  arde: {frames: 8, ms: 70, channels: {root: "[0,0,0]"}}
''',size=96,center=(.05,.4,0),pitch=14)
# ---- decorado
SEL='render: {outline: selective, shading: soft}'
def palma(n,alto,incl,ramas,m='verde',cocos=True):
    p=f'''
channels: {{root: [0,0,0], v: 0}}
bones: {{copa: {{parent: root, pos: "[{incl}+0.03*sin(v), {alto}, 0]"}}}}
parts:
  tronco: {{material: tron, space: root, prims: [{{tube: {{pts: [[0,0,0],[{incl*.1},{alto*.45},0],["{incl}+0.03*sin(v)",{alto},0]], r: [0.095,0.05]}}}}], paint: [{{material: coco, stripes: {{axis: y, period: 0.15, width: 0.035}}}}]}}'''
    import math
    for i in range(ramas):
        a=2*math.pi*i/ramas+.35; x,z=math.cos(a),math.sin(a); L=.95 if m=='verde' else .7
        up=.32 if i%2 else .20
        p+=f'''
  h{i}: {{material: {m}, space: copa, two_sided_dummy: 0, prims: [{{tube: {{pts: [[0,0,0],[{x*L*.45:.3f},{up+.1:.3f},{z*L*.35:.3f}],["{x*L*.9:.3f}+0.03*sin(v+{i})",{up-.05:.3f},{z*L*.6:.3f}],["{x*L*1.12:.3f}+0.05*sin(v+{i})","{-.42+up*.6:.3f}+0.04*sin(v+{i})",{z*L*.8:.3f}]], r: [0.045,0.012]}}}}]}}'''.replace(' two_sided_dummy: 0,','')
        # foliolos: triángulos colgando a lo largo de la rama
        q=[]
        for j in range(1,7):
            t=j/7; bx=x*L*(.1+1.0*t); by=(up+.16)*4*t*(1-t)*.85-.42*t*t+up*.3*t; bz=z*L*.7*t; w=.26*(1-.45*t)
            for sg in (-1,1):
                q.append(f'{{cone: {{a: [{bx:.3f},{by:.3f},{bz:.3f}], b: ["{bx+x*.10-sg*z*w*.9:.3f}+0.02*sin(v+{i})",{by-w*.95:.3f},{bz+z*.1+sg*x*w*.9:.3f}], r: [0.032,0.010]}}}}')
        p+=f'''
  g{i}: {{material: {m}, space: copa, line: {'true' if i%2 else 'false'}, prims: [{', '.join(q)}]}}'''
    if cocos: p+='\n  cc: {material: coco, space: copa, prims: [{sphere: {c: [0.08,-0.08,0.08], r: 0.075}}, {sphere: {c: [-0.08,-0.1,0.06], r: 0.075}}, {sphere: {c: [0.0,-0.13,0.12], r: 0.075}}]}'
    p+='\nanimations:\n  viento: {frames: 6, ms: 160, channels: {v: "p"}}'
    modelo(n,['tron','coco',m],p,size=192,center=(incl*.5,1.6,0),pitch=4,render=SEL)
palma('palma',2.45,.35,9); palma('palma2',1.7,-.28,8)
palma('moriche',2.9,.0,11,cocos=False)
def rueda(x,z,r=.13): return f'{{cylinder: {{a: [{x},{r},{z-.05}], b: [{x},{r},{z+.05}], r: {r}, round: 0.02}}}}'
modelo('buseta',['rojo','amar','azul','blan','vidr','llan','gris','luz','luzr'],'''
channels: {root: [0,0,0], bob: 0}
bones: {b: {parent: root, pos: "[0, bob, 0]"}}
parts:
  caja: {material: blan, space: b, prims: [{box: {c: [0,0.60,0], half: [0.98,0.43,0.33], round: 0.09}}], paint: [{material: amar, prims: [{box: {c: [0,0.42,0], half: [1.2,0.065,0.6]}}]}, {material: azul, prims: [{box: {c: [0,0.31,0], half: [1.2,0.05,0.6]}}]}, {material: rojo, prims: [{box: {c: [0,0.21,0], half: [1.2,0.06,0.6]}}]}, {material: vidr, prims: [{box: {c: [-0.72,0.74,0.4], half: [0.13,0.13,0.2]}}, {box: {c: [-0.40,0.74,0.4], half: [0.13,0.13,0.2]}}, {box: {c: [-0.08,0.74,0.4], half: [0.13,0.13,0.2]}}, {box: {c: [0.24,0.74,0.4], half: [0.13,0.13,0.2]}}, {box: {c: [0.62,0.64,0.4], half: [0.13,0.28,0.2]}}, {box: {c: [1.0,0.72,0.0], half: [0.14,0.15,0.5]}}]}]}
  techo: {material: rojo, space: b, prims: [{box: {c: [-0.1,1.05,0], half: [0.7,0.035,0.24], round: 0.02}}]}
  faro: {material: luz, space: b, prims: [{sphere: {c: [0.97,0.33,0.22], r: 0.06}}]}
  pilo: {material: luzr, space: b, prims: [{box: {c: [-0.97,0.40,0.27], half: [0.03,0.06,0.05]}}]}
  goma: {material: llan, space: root, prims: ['''+rueda(-.58,.28,.17)+','+rueda(.58,.28,.17)+''']}
  tapa: {material: gris, space: root, prims: ['''+'{cylinder: {a: [-0.58,0.17,0.30], b: [-0.58,0.17,0.35], r: 0.08}}, {cylinder: {a: [0.58,0.17,0.30], b: [0.58,0.17,0.35], r: 0.08}}'+''']}
animations:
  va: {frames: 2, ms: 120, channels: {bob: "0.02*f"}}
''',size=128,center=(0,.9,0),pitch=6,render=SEL)
def carro(n,c):
    modelo(n,[c,'blan','vidr','llan','gris','luz','luzr'],f'''
channels: {{root: [0,0,0], bob: 0}}
bones: {{b: {{parent: root, pos: "[0, bob, 0]"}}}}
parts:
  casco: {{material: {c}, space: b, blend: 0.04, prims: [{{box: {{c: [0,0.28,0], half: [0.74,0.13,0.28], round: 0.08}}}}], paint: [{{material: blan, prims: [{{box: {{c: [0,0.23,0], half: [1,0.022,0.6]}}}}]}}]}}
  cabina: {{material: {c}, space: b, prims: [{{extrude: {{c: [0,0,0], profile: {{polygon: [[-0.42,0.36],[-0.28,0.62],[0.20,0.62],[0.42,0.36]], round: 0.03}}, depth: 0.44}}}}], paint: [{{material: vidr, prims: [{{extrude: {{c: [-0.17,0,0.2], profile: {{polygon: [[-0.17,0.40],[-0.08,0.58],[0.10,0.58],[0.10,0.40]]}}, depth: 0.3}}}}, {{extrude: {{c: [0.12,0,0.2], profile: {{polygon: [[-0.13,0.40],[-0.13,0.58],[0.06,0.58],[0.20,0.40]]}}, depth: 0.3}}}}]}}]}}
  para: {{material: gris, space: b, prims: [{{box: {{c: [0.74,0.21,0], half: [0.03,0.035,0.27], round: 0.01}}}}, {{box: {{c: [-0.74,0.21,0], half: [0.03,0.035,0.27], round: 0.01}}}}]}}
  faro: {{material: luz, space: b, prims: [{{sphere: {{c: [0.73,0.31,0.2], r: 0.05}}}}]}}
  pilo: {{material: luzr, space: b, prims: [{{box: {{c: [-0.73,0.31,0.22], half: [0.03,0.035,0.05]}}}}]}}
  goma: {{material: llan, space: root, prims: [{rueda(-.44,.25)},{rueda(.46,.25)}]}}
  tapa: {{material: gris, space: root, prims: [{{cylinder: {{a: [-0.44,0.13,0.28], b: [-0.44,0.13,0.31], r: 0.06}}}}, {{cylinder: {{a: [0.46,0.13,0.28], b: [0.46,0.13,0.31], r: 0.06}}}}]}}
animations:
  va: {{frames: 2, ms: 120, channels: {{bob: "0.02*f"}}}}
''',size=96,center=(0,.6,0),pitch=6,render=SEL)
carro('carro1','azul'); carro('carro2','amar'); carro('carro3','flor')
modelo('farola',['iron','luz'],'''
parts:
  palo: {material: iron, space: root, prims: [{cone: {a: [0,0,0], b: [0,1.9,0], r: [0.05,0.032]}}, {cylinder: {a: [0,0,0], b: [0,0.12,0], r: 0.10, round: 0.02}}, {tube: {pts: [[0,1.85,0],[0,2.15,0],[0.28,2.12,0],[0.34,1.98,0]], r: 0.026}}, {revolve: {c: [0.34,1.92,0], profile: {polygon: [[0,0.08],[0.13,-0.02],[0,-0.02]]}}}]}
  foco: {material: luz, space: root, prims: [{ellipsoid: {c: [0.34,1.875,0], r: [0.075,0.06,0.075]}}]}
''',size=128,center=(.1,1.2,0),pitch=4,render=SEL)
modelo('perrero',['rojo','azul','amar','blan','iron','llan','frit','vidr','luz'],'''
parts:
  cuerpo: {material: rojo, space: root, prims: [{box: {c: [0,0.52,0], half: [0.52,0.22,0.26], round: 0.03}}], paint: [{material: amar, prims: [{box: {c: [0,0.52,0.3], half: [0.34,0.09,0.2]}}]}]}
  mesa: {material: blan, space: root, prims: [{box: {c: [0,0.76,0], half: [0.58,0.025,0.32], round: 0.01}}]}
  vitr: {material: vidr, space: root, prims: [{box: {c: [-0.18,0.90,0.05], half: [0.28,0.11,0.18], round: 0.02}}]}
  pan: {material: frit, space: root, prims: [{ellipsoid: {c: [0.28,0.83,0.12], r: [0.14,0.05,0.06]}}]}
  palo: {material: iron, space: root, prims: [{cone: {a: [0.0,0.76,-0.1], b: [0.0,1.75,-0.1], r: 0.022}}]}
  tela: {material: amar, space: root, prims: [{revolve: {c: [0,1.62,-0.1], profile: {polygon: [[0,0.24],[0.78,-0.05],[0.78,-0.10],[0,0.18]]}}}], paint: [{material: azul, prims: [{box: {c: [-0.42,1.6,0], half: [0.12,1,1]}}, {box: {c: [0.42,1.6,0], half: [0.12,1,1]}}]}, {material: rojo, prims: [{box: {c: [0,1.6,0], half: [0.13,1,1]}}]}]}
  bomb: {material: luz, space: root, prims: [{sphere: {c: [0.2,1.42,0.1], r: 0.05}}]}
  goma: {material: llan, space: root, prims: ['''+rueda(-.33,.22,.16)+','+rueda(.33,.22,.16)+''']}
''',size=128,center=(0,.95,0),pitch=6,render=SEL)
modelo('penero',['azul','amar','rojo','blan','wood','iron','tron'],'''
channels: {root: [0,0,0], r: 0, bob: 0}
bones: {b: {parent: root, pos: "[0, bob, 0]", rot: "[0, 0, r]"}}
parts:
  casco: {material: blan, space: b, blend: 0.05, prims: [{extrude: {c: [0,0,0], profile: {polygon: [[-1.05,0.36],[-0.98,0.02],[0.70,0.0],[1.02,0.24],[1.28,0.58],[0.7,0.40]], round: 0.02}, depth: 0.42}}], cut: [{box: {c: [-0.15,0.48,0], half: [0.86,0.16,0.17]}}], paint: [{material: rojo, prims: [{box: {c: [0,0.03,0], half: [2,0.07,1]}}]}, {material: azul, prims: [{box: {c: [0,0.18,0], half: [2,0.045,1]}}]}, {material: amar, prims: [{box: {c: [0,0.28,0], half: [2,0.035,1]}}]}]}
  banco: {material: wood, space: b, prims: [{box: {c: [-0.35,0.34,0], half: [0.09,0.02,0.2]}}, {box: {c: [0.25,0.35,0], half: [0.09,0.02,0.2]}}]}
  motor: {material: iron, space: b, prims: [{box: {c: [-1.10,0.42,0], half: [0.09,0.13,0.09], round: 0.03}}, {box: {c: [-1.13,0.12,0], half: [0.03,0.2,0.04]}}]}
snap: [root]
animations:
  flota: {frames: 8, ms: 160, channels: {r: "0.05*sin(p)", bob: "0.03*cos(p)"}}
''',size=160,center=(0.05,.6,0),pitch=12,render=SEL)
modelo('cebu',['cebu','ink','gris','flor'],'''
channels: {root: [0,0,0], h: 0, t: 0}
bones: {cab: {parent: root, pos: [0,0.80,0.46], rot: "[h,0,0]"}}
parts:
  cuerpo: {material: cebu, space: root, blend: 0.10, prims: [{ellipsoid: {c: [0,0.66,0], r: [0.22,0.25,0.52]}}, {ellipsoid: {c: [0,0.94,0.24], r: [0.10,0.14,0.15]}}, {cone: {a: [0,0.76,0.35], b: [0,0.84,0.52], r: [0.17,0.12]}}]}
  papada: {material: cebu, space: root, prims: [{ellipsoid: {c: [0,0.56,0.44], r: [0.04,0.16,0.14]}}]}
  cabeza: {material: cebu, space: cab, blend: 0.05, prims: [{ellipsoid: {c: [0,0.06,0.10], r: [0.11,0.12,0.13]}}, {cone: {a: [0,0.02,0.14], b: [0,-0.12,0.30], r: [0.09,0.07]}}]}
  hocico: {material: gris, space: cab, prims: [{ellipsoid: {c: [0,-0.14,0.33], r: [0.07,0.055,0.05]}}]}
  ojo_L: {material: ink, space: cab, min_cover: 2, prims: [{sphere: {c: [0.105,0.05,0.15], r: 0.022}}]}
  oreja_L: {material: cebu, space: cab, prims: [{ellipsoid: {c: [0.15,0.05,0.02], r: [0.08,0.045,0.07], rot: [0.5,0,-0.4]}}]}
  cuerno_L: {material: gris, space: cab, prims: [{tube: {pts: [[0.06,0.14,0.05],[0.16,0.22,0.03],[0.13,0.36,0.0]], r: [0.032,0.012]}}]}
  pata_L: {material: cebu, space: root, prims: [{cone: {a: [0.12,0.52,0.30], b: [0.12,0.03,0.30], r: [0.07,0.045]}}, {cone: {a: [0.12,0.52,-0.34], b: [0.12,0.03,-0.36], r: [0.09,0.045]}}]}
  cola: {material: cebu, space: root, prims: [{tube: {pts: [[0,0.80,-0.50],[0,0.74,-0.62],["0.08*sin(t)",0.36,-0.60]], r: [0.03,0.02]}}]}
animations:
  pasta: {frames: 8, ms: 180, channels: {h: "0.35 + 0.35*sin(p)", t: "2*p"}}
''',size=96,center=(0,.8,0),pitch=4,dirs='[e]',render=SEL)
modelo('corocoro',['rojo','llan','ink','flor'],'''
channels: {root: [0,0,0], up: 0, n: 0}
bones: {b: {parent: root, pos: [0,0.62,0]}, sh_L: {parent: b, pos: [0.06,0.05,0], rot: "[0,0,up]"}}
parts:
  cuerpo: {material: rojo, space: b, blend: 0.05, prims: [{ellipsoid: {c: [0,0,0], r: [0.09,0.10,0.22]}}, {tube: {pts: [[0,0.04,0.16],[0,0.12,0.34],[0,0.06,0.44]], r: [0.05,0.04]}}]}
  cab: {material: rojo, space: b, prims: [{sphere: {c: [0,0.075,0.47], r: 0.06}}]}
  pico: {material: llan, space: b, prims: [{tube: {pts: [[0,0.07,0.50],[0,0.05,0.66],[0,-0.10,0.74]], r: [0.026,0.012]}}]}
  ojo_L: {material: ink, space: b, min_cover: 2, prims: [{sphere: {c: [0.055,0.09,0.485], r: 0.016}}]}
  pata: {material: flor, space: b, min_cover: 2, prims: [{cone: {a: [0,-0.02,-0.18], b: [0,-0.06,-0.50], r: 0.016}}]}
  ala_L: {material: rojo, space: sh_L, prims: [{extrude: {c: [0.22,0,-0.02], rot: [1.5708,0,0], profile: {polygon: [[-0.24,0.12],[0.12,0.13],[0.34,0.0],[0.14,-0.12],[-0.24,-0.14]], round: 0.02}, depth: 0.03}}], paint: [{material: llan, prims: [{box: {c: [0.5,0,0], half: [0.09,1,1]}}]}]}
animations:
  vuela: {frames: 8, ms: 70, channels: {up: "0.1 + 0.8*sin(p)"}}
''',size=96,center=(0,.62,0),pitch=6,dirs='[w]',render=SEL)
import math
def frailejon():
    hs=''
    for i in range(15):
        a=2*math.pi*i/15; e=[.25,.55,.85][i%3]; x,z=math.cos(a)*math.cos(e),math.sin(a)*math.cos(e); y=math.sin(e)
        hs+=f'''
  h{i}: {{material: hoja, space: c, prims: [{{ellipsoid: {{c: [{x*.24:.3f},{y*.24:.3f},{z*.24:.3f}], r: [0.05,0.03,0.24], align: [[0,0,0],[{x:.3f},{y:.3f},{z:.3f}]]}}}}]}}'''
    fl=''.join(f'''
  f{i}: {{material: amar, space: c, prims: [{{sphere: {{c: [{x},{y},{z}], r: 0.055}}}}]}}
  t{i}: {{material: hoja, space: c, prims: [{{cone: {{a: [0,0.1,0], b: [{x},{y},{z}], r: 0.018}}}}]}}''' for i,(x,y,z) in enumerate([(-.16,.52,.1),(.12,.58,.08),(.24,.46,.0)]))
    modelo('frailejon',['hoja','tron','coco','amar'],f'''
bones: {{c: {{parent: root, pos: [0,0.72,0]}}}}
parts:
  tronco: {{material: tron, space: root, prims: [{{cone: {{a: [0,0,0], b: [0,0.70,0], r: [0.11,0.15]}}}}], paint: [{{material: coco, stripes: {{axis: y, period: 0.09, width: 0.03}}}}]}}{hs}{fl}
''',size=96,center=(0,.8,0),pitch=6,render=SEL)
frailejon()

# ---- potenciadores (giran un poco) y papagayo
BAL='channels: {root: [0,0,0], g: 0}\nbones: {b: {parent: root, pos: [0,0.5,0], rot: "[0, g, 0]"}}\n'
def bal(): return '\nanimations:\n  gira: {frames: 8, ms: 90, channels: {g: "0.55*sin(p)"}}'
modelo('iman',['rojo','blan'],BAL+"""parts:
  h: {material: rojo, space: b, prims: [{tube: {pts: [[-0.15,0.17,0],[-0.17,-0.30,0],[0.17,-0.30,0],[0.15,0.17,0]], r: 0.062}}], paint: [{material: blan, prims: [{box: {c: [0,0.16,0], half: [0.5,0.07,0.5]}}]}]}"""+bal(),size=48,pitch=4)
modelo('escudo',['amar','azul','rojo','blan'],BAL+"""parts:
  e: {material: blan, space: b, prims: [{extrude: {c: [0,0,0], profile: {polygon: [[-0.21,0.20],[0,0.25],[0.21,0.20],[0.20,-0.03],[0,-0.25],[-0.20,-0.03]], round: 0.02}, depth: 0.09}}]}
  i: {material: amar, space: b, prims: [{extrude: {c: [0,0,0], profile: {polygon: [[-0.16,0.16],[0,0.19],[0.16,0.16],[0.15,-0.02],[0,-0.19],[-0.15,-0.02]], round: 0.01}, depth: 0.12}}], paint: [{material: azul, prims: [{box: {c: [0,0.03,0], half: [0.5,0.05,0.5]}}]}, {material: rojo, prims: [{box: {c: [0,-0.13,0], half: [0.5,0.11,0.5]}}]}]}"""+bal(),size=48,pitch=4)
modelo('turbo',['gold','fue3'],BAL+"""parts:
  r: {material: gold, space: b, prims: [{extrude: {c: [0,0,0], profile: {polygon: [[0.05,0.27],[-0.17,-0.05],[-0.03,-0.05],[-0.07,-0.27],[0.17,0.06],[0.03,0.06],[0.14,0.27]], round: 0.015}, depth: 0.11}}]}"""+bal(),size=48,pitch=4)
modelo('doble',['flor','blan'],BAL+"""parts:
  a: {material: blan, space: b, prims: [{box: {c: [-0.13,-0.05,0], half: [0.15,0.035,0.05], rot: [0,0,0.9]}}, {box: {c: [-0.13,-0.05,0], half: [0.15,0.035,0.05], rot: [0,0,-0.9]}}]}
  d: {material: flor, space: b, prims: [{tube: {pts: [[0.05,0.10,0],[0.09,0.24,0],[0.28,0.22,0],[0.26,0.04,0],[0.05,-0.17,0]], r: 0.045}}, {cone: {a: [0.05,-0.17,0], b: [0.26,-0.17,0], r: 0.045}}]}"""+bal(),size=48,pitch=4)
modelo('papagayo',['amar','azul','rojo','blan','wood'],"""
channels: {root: [0,0,0], v: 0}
bones: {b: {parent: root, pos: [0,1.1,0], rot: "[0.0, 0.25*sin(v), 0.2+0.12*sin(v)]"}}
parts:
  t: {material: amar, space: b, prims: [{extrude: {c: [0,0,0], profile: {polygon: [[0,0.34],[0.25,0.06],[0,-0.38],[-0.25,0.06]]}, depth: 0.04}}], paint: [{material: azul, prims: [{box: {c: [0.3,0.3,0], half: [0.3,0.24,0.3]}}, {box: {c: [-0.3,-0.3,0], half: [0.3,0.36,0.3]}}]}, {material: rojo, prims: [{box: {c: [0.3,-0.3,0], half: [0.3,0.36,0.3]}}]}]}
  c: {material: blan, space: b, min_cover: 2, prims: [{tube: {pts: ["[0,-0.38,0]","[0.14*sin(v+1),-0.55,0]","[-0.14*sin(v+2),-0.72,0]","[0.16*sin(v+3),-0.98,0]"], r: 0.018}}]}
  l1: {material: rojo, space: b, prims: [{sphere: {c: "[0.09*sin(v+1),-0.56,0]", r: 0.05}}]}
  l2: {material: amar, space: b, prims: [{sphere: {c: "[-0.09*sin(v+2),-0.72,0]", r: 0.05}}]}
  l3: {material: azul, space: b, prims: [{sphere: {c: "[0.10*sin(v+3),-0.92,0]", r: 0.05}}]}
animations:
  vuela: {frames: 8, ms: 110, channels: {v: "p"}}
""",size=96,center=(0,.9,0),pitch=2,render=SEL)

# ================================================================ Catatumbo: peñero de Quim, palafitos y bichos del lago
R.update({'piel':["#2a1a14","#9a5e46","#c98d6c","#e6b08c","#f5cca8"],'pelo':["#120b09","#1d1310","#2b1d17","#3d2a20","#52392a"],
 'gorro':["#2a1a14","#7d6540","#a88d5c","#c6ab76","#dcc595","#ecdcb3"],'nylon':["#08080a","#17171c","#25252c","#35353e","#4a4a56"],
 'zinc':["#1c222c","#55626e","#7c8a94","#a6b3ba","#d0dade"],'turq':["#0c2a30","#13757c","#1fa3a4","#49cfc4","#a2f0df"],
 'mora':["#1e1030","#4e2a86","#7446b8","#a274de","#d0b0f4"],'nara':["#3a1408","#b8480c","#e8701a","#ff9a3c","#ffc68a"],
 'caim':["#10190e","#2c4420","#466a2c","#6a9238","#a0c058"],'musg':["#16200e","#3a5a22","#5a8230","#86ac44","#b8d46c"],'palm':["#2a1a0c","#7a5c2c","#a5823e","#caa95a","#e8cf88"]})
CASCO="profile: {polygon: [[-0.40,-1.0],[0.40,-1.0],[0.50,-0.2],[0.42,0.55],[0.20,1.05],[0,1.32],[-0.20,1.05],[-0.42,0.55],[-0.50,-0.2]], round: 0.03}"
HUECO="profile: {polygon: [[-0.32,-0.92],[0.32,-0.92],[0.41,-0.2],[0.34,0.5],[0.15,0.95],[0,1.12],[-0.15,0.95],[-0.34,0.5],[-0.41,-0.2]], round: 0.02}"
def casco(c1,c2,c3,sp='b'): return f'''
  casco: {{material: blan, space: {sp}, prims: [{{extrude: {{c: [0,0.20,0], rot: [1.5708,0,0], {CASCO}, depth: 0.44}}}}], cut: [{{extrude: {{c: [0,0.36,0], rot: [1.5708,0,0], {HUECO}, depth: 0.44}}}}], paint: [{{material: {c1}, prims: [{{box: {{c: [0,0.03,0], half: [2,0.09,2]}}}}]}}, {{material: {c2}, prims: [{{box: {{c: [0,0.20,0], half: [2,0.05,2]}}}}]}}, {{material: {c3}, prims: [{{box: {{c: [0,0.30,0], half: [2,0.045,2]}}}}]}}]}}
  piso: {{material: wood, space: {sp}, prims: [{{extrude: {{c: [0,0.13,0], rot: [1.5708,0,0], {HUECO}, depth: 0.05}}}}], paint: [{{material: coco, stripes: {{axis: x, period: 0.12, width: 0.02}}}}]}}
  bancos: {{material: wood, space: {sp}, prims: [{{box: {{c: [0,0.32,0.62], half: [0.36,0.025,0.10]}}}}, {{box: {{c: [0,0.32,-0.30], half: [0.44,0.025,0.10]}}}}]}}'''
modelo('lancha',['blan','rojo','azul','amar','wood','coco','iron','piel','pelo','gorro','nylon','masa','tost','luz','saco'],f'''
channels: {{root: [0,0,0], v: 0, tira: 0}}
bones:
  b: {{parent: root, pos: [0,0,0], rot: "[0, 0.34*v, 0.17*v]"}}
  q: {{parent: b, pos: [0,0.34,-0.42], rot: "[0.06, -0.2*v, -0.30*v]"}}
  cab: {{parent: q, pos: [0,0.72,0.02], rot: "[0.05,-0.35*v,-0.12*v]"}}
  br_L: {{parent: q, pos: [0.19,0.56,0], rot: "[0, 0, 0.5]"}}
parts:{casco('rojo','azul','amar')}
  motor: {{material: iron, space: b, prims: [{{box: {{c: [0,0.44,-1.08], half: [0.12,0.15,0.11], round: 0.04}}}}, {{box: {{c: [0,0.14,-1.10], half: [0.04,0.22,0.05]}}}}], paint: [{{material: rojo, prims: [{{box: {{c: [0,0.56,-1.08], half: [1,0.06,1]}}}}]}}]}}
  timon: {{material: iron, space: b, prims: [{{cone: {{a: [0,0.48,-1.0], b: [0.17,0.58,-0.72], r: 0.028}}}}]}}
  cesta: {{material: saco, space: b, prims: [{{cylinder: {{a: [0,0.16,0.24], b: [0,0.42,0.24], r: 0.26, round: 0.03}}}}], paint: [{{material: coco, stripes: {{axis: y, period: 0.09, width: 0.03}}}}]}}
  are: {{material: masa, space: b, prims: [{{ellipsoid: {{c: [-0.11,0.46,0.18], r: [0.12,0.055,0.11]}}}}, {{ellipsoid: {{c: [0.11,0.46,0.20], r: [0.12,0.055,0.11]}}}}, {{ellipsoid: {{c: [0,0.46,0.36], r: [0.12,0.055,0.11]}}}}, {{ellipsoid: {{c: [0,0.53,0.25], r: [0.12,0.055,0.11]}}}}], paint: [{{material: tost, prims: [{{ellipsoid: {{c: [0,0.60,0.25], r: [0.07,0.03,0.06]}}}}]}}]}}
  palo: {{material: wood, space: b, prims: [{{cone: {{a: [0,0.3,0.98], b: [0,0.94,1.02], r: 0.025}}}}]}}
  farol: {{material: luz, space: b, prims: [{{ellipsoid: {{c: [0,1.0,1.02], r: [0.075,0.10,0.075]}}}}]}}
  piernas: {{material: azul, space: q, prims: [{{cone: {{a: [0.09,0.26,0], b: [0.11,-0.18,0.02], r: [0.10,0.075]}}}}, {{cone: {{a: [-0.09,0.26,0], b: [-0.11,-0.18,0.02], r: [0.10,0.075]}}}}]}}
  torso: {{material: nylon, space: q, blend: 0.05, prims: [{{ellipsoid: {{c: [0,0.42,0], r: [0.20,0.22,0.14]}}}}, {{ellipsoid: {{c: [0,0.55,0], r: [0.22,0.09,0.12]}}}}]}}
  manga_L: {{material: nylon, space: q, prims: [{{cone: {{a: [0.18,0.56,0], b: [0.29,0.42,0.0], r: [0.085,0.075]}}}}]}}
  brazo_L: {{material: piel, space: q, prims: [{{cone: {{a: [0.29,0.42,0.0], b: [0.23,0.24,-0.16], r: [0.055,0.05]}}}}]}}
  cuello: {{material: piel, space: q, prims: [{{cone: {{a: [0,0.58,0], b: [0,0.72,0.02], r: 0.07}}}}]}}
  cara: {{material: piel, space: cab, prims: [{{ellipsoid: {{c: [0,0.12,0.03], r: [0.17,0.18,0.17]}}}}, {{ellipsoid: {{c: [0.17,0.10,0.02], r: [0.035,0.05,0.03]}}}}, {{ellipsoid: {{c: [-0.17,0.10,0.02], r: [0.035,0.05,0.03]}}}}]}}
  pelo: {{material: pelo, space: cab, blend: 0.03, prims: [{{ellipsoid: {{c: [0,0.14,-0.05], r: [0.185,0.17,0.15]}}}}, {{sphere: {{c: [0.10,0.02,-0.10], r: 0.06}}}}, {{sphere: {{c: [-0.10,0.02,-0.10], r: 0.06}}}}, {{sphere: {{c: [0,0.0,-0.12], r: 0.06}}}}]}}
  gorro: {{material: gorro, space: cab, prims: [{{revolve: {{c: [0,0.20,0], profile: {{polygon: [[0,0.20],[0.13,0.19],[0.18,0.05],[0.29,-0.06],[0.27,-0.09],[0.17,-0.01],[0,0.0]], round: 0.01}}}}}}], paint: [{{material: saco, prims: [{{box: {{c: [0,0.235,0], half: [1,0.018,1]}}}}]}}]}}
animations:
  gira: {{frames: 5, ms: 90, channels: {{v: "p*0.39789-1"}}}}
'''.replace('saco, prims: [{box: {c: [0,0.235','coco, prims: [{box: {c: [0,0.235'),size=192,center=(0,.48,0),pitch=26,dirs='[n]',render=SEL,scale=.0125)
modelo('lancha2',['blan','turq','nara','wood','coco','amar','iron','piel','pelo','palm','rojo','luz'],f'''
channels: {{root: [0,0,0], r: 0}}
bones: {{b: {{parent: root, pos: [0,0,0], rot: "[0,0,r]"}}}}
parts:{casco('turq','nara','amar')}
  torso: {{material: rojo, space: b, blend: 0.05, prims: [{{ellipsoid: {{c: [0,0.62,-0.40], r: [0.19,0.26,0.14]}}}}]}}
  brazo_L: {{material: piel, space: b, prims: [{{cone: {{a: [0.18,0.72,-0.38], b: [0.24,0.44,-0.18], r: [0.06,0.05]}}}}]}}
  cara: {{material: piel, space: b, prims: [{{ellipsoid: {{c: [0,1.0,-0.38], r: [0.15,0.16,0.15]}}}}]}}
  barba: {{material: pelo, space: b, prims: [{{ellipsoid: {{c: [0,0.93,-0.27], r: [0.10,0.05,0.05]}}}}]}}
  som: {{material: palm, space: b, prims: [{{revolve: {{c: [0,1.10,-0.38], profile: {{polygon: [[0,0.20],[0.11,0.16],[0.15,0.03],[0.36,-0.02],[0.36,-0.05],[0,0.0]]}}}}}}]}}
  farol: {{material: luz, space: b, prims: [{{ellipsoid: {{c: [0,0.60,1.12], r: [0.09,0.11,0.09]}}}}]}}
animations:
  va: {{frames: 4, ms: 140, channels: {{r: "0.06*sin(p)"}}}}
''',size=144,center=(0,.52,0),pitch=16,render=SEL,scale=.0156)
def palafito(n,pared,puerta,techo,antena):
    pil=', '.join(f'{{cone: {{a: [{x},-0.1,{z}], b: [{x},0.9,{z}], r: 0.055}}}}' for x in(-1.35,-.45,.4,1.1) for z in(-.6,.62))
    extra=("  antena: {material: zinc, space: root, prims: [{cone: {a: [-0.9,2.2,0], b: [-0.9,2.62,0], r: 0.02}}, {ellipsoid: {c: [-0.86,2.66,0.06], r: [0.17,0.15,0.04], rot: [-0.3,0.5,0]}}]}\n" if antena else
           "  hamaca: {material: rojo, space: root, prims: [{tube: {pts: [[0.44,1.52,0.55],[0.62,1.22,0.58],[0.88,1.22,0.58],[1.06,1.52,0.55]], r: 0.055}}], paint: [{material: amar, stripes: {axis: x, period: 0.14, width: 0.05}}]}\n")
    modelo(n,['wood','coco',pared,puerta,techo,'luz','iron','zinc','rojo','amar','blan','verde']if techo!='zinc' else ['wood','coco',pared,puerta,'zinc','luz','iron','rojo','amar','blan','verde'],f'''
parts:
  pilotes: {{material: coco, space: root, prims: [{pil}, {{cone: {{a: [-1.35,0.15,0.62], b: [-0.45,0.8,0.62], r: 0.035}}}}, {{cone: {{a: [1.75,-0.1,0.3], b: [1.75,0.5,0.3], r: 0.05}}}}, {{cone: {{a: [1.75,-0.1,-0.2], b: [1.75,0.5,-0.2], r: 0.05}}}}]}}
  piso: {{material: wood, space: root, prims: [{{box: {{c: [-0.12,0.93,0], half: [1.35,0.05,0.75]}}}}], paint: [{{material: coco, stripes: {{axis: x, period: 0.16, width: 0.025}}}}]}}
  muelle: {{material: wood, space: root, prims: [{{box: {{c: [1.55,0.50,0.05], half: [0.42,0.04,0.36]}}}}, {{box: {{c: [1.22,0.70,0.05], half: [0.10,0.03,0.26]}}}}], paint: [{{material: coco, stripes: {{axis: x, period: 0.13, width: 0.025}}}}]}}
  casa: {{material: {pared}, space: root, prims: [{{box: {{c: [-0.55,1.45,-0.05], half: [0.82,0.50,0.55]}}}}], paint: [{{material: blan, prims: [{{box: {{c: [-0.55,1.03,0], half: [2,0.05,2]}}}}]}}]}}
  puerta: {{material: {puerta}, space: root, prims: [{{box: {{c: [-0.05,1.36,0.51], half: [0.16,0.36,0.03]}}}}]}}
  marco: {{material: blan, space: root, prims: [{{box: {{c: [-0.78,1.48,0.51], half: [0.25,0.22,0.03]}}}}]}}
  vent: {{material: luz, space: root, prims: [{{box: {{c: [-0.89,1.48,0.535], half: [0.09,0.16,0.025]}}}}, {{box: {{c: [-0.67,1.48,0.535], half: [0.09,0.16,0.025]}}}}]}}
  techo: {{material: {techo}, space: root, prims: [{{box: {{c: [-0.35,2.02,0.36], half: [1.22,0.035,0.52], rot: [0.42,0,0]}}}}, {{box: {{c: [-0.35,2.02,-0.44], half: [1.22,0.035,0.52], rot: [-0.42,0,0]}}}}], paint: [{{material: coco, stripes: {{axis: x, period: 0.17, width: 0.03}}}}]}}
  postes: {{material: wood, space: root, prims: [{{cone: {{a: [0.80,0.95,0.62], b: [0.80,1.86,0.62], r: 0.035}}}}, {{cone: {{a: [1.18,0.95,0.68], b: [1.18,1.30,0.68], r: 0.03}}}}, {{cone: {{a: [0.40,1.28,0.68], b: [0.80,1.28,0.66], r: 0.022}}}}]}}
  farol: {{material: luz, space: root, prims: [{{ellipsoid: {{c: [0.80,1.66,0.72], r: [0.06,0.08,0.06]}}}}]}}
  mata: {{material: verde, space: root, prims: [{{sphere: {{c: [-1.32,1.12,0.6], r: 0.13}}}}, {{sphere: {{c: [-1.20,1.20,0.64], r: 0.09}}}}]}}
  lata: {{material: rojo, space: root, prims: [{{cylinder: {{a: [-1.30,0.98,0.6], b: [-1.30,1.08,0.6], r: 0.09}}}}]}}
{extra}''',size=192,center=(0.1,1.2,0),pitch=14,render=SEL)
palafito('palafito','turq','nara','zinc',True); palafito('palafito2','flor','azul','palm',False)
def cliente(n,cam,pant,cabeza):
    modelo(n,['piel','pelo',cam,pant,'palm','luz','iron','ink','flor','blan','rojo'] if cam not in('flor','rojo') else ['piel','pelo',cam,pant,'palm','luz','iron','ink','blan'],f'''
channels: {{root: [0,0,0], s: 0, w: 0, y: 0}}
bones:
  c: {{parent: root, pos: "[0,y,0]", rot: "[0,0,0.05*sin(w)]"}}
  bd: {{parent: c, pos: [0.19,0.60,0], rot: "[0,0,0.1+0.8*s+0.3*sin(w)]"}}
parts:
  piernas: {{material: {pant}, space: c, prims: [{{cone: {{a: [0.08,0.36,0], b: [0.09,0.04,0], r: [0.09,0.06]}}}}, {{cone: {{a: [-0.08,0.36,0], b: [-0.09,0.04,0], r: [0.09,0.06]}}}}]}}
  torso: {{material: {cam}, space: c, blend: 0.05, prims: [{{ellipsoid: {{c: [0,0.50,0], r: [0.18,0.21,0.13]}}}}]}}
  bi: {{material: piel, space: c, prims: [{{cone: {{a: [-0.16,0.60,0], b: [-0.27,0.40,0.06], r: [0.06,0.045]}}}}]}}
  bd: {{material: piel, space: bd, prims: [{{cone: {{a: [0,0,0], b: [0.30,0.02,0.04], r: [0.06,0.045]}}}}]}}
  asa: {{material: iron, space: c, prims: [{{cone: {{a: [-0.27,0.40,0.06], b: [-0.27,0.28,0.06], r: 0.012}}}}]}}
  farol: {{material: luz, space: c, prims: [{{ellipsoid: {{c: [-0.27,0.22,0.06], r: [0.06,0.08,0.06]}}}}]}}
  cara: {{material: piel, space: c, prims: [{{ellipsoid: {{c: [0,0.86,0], r: [0.16,0.17,0.15]}}}}]}}
  ojo_L: {{material: ink, space: c, min_cover: 2, prims: [{{ellipsoid: {{c: [0.06,0.87,0.14], r: [0.018,0.03,0.02]}}}}]}}
  boca: {{material: ink, space: c, min_cover: 2, prims: [{{tube: {{pts: [[-0.055,0.815,0.145],[0,0.785,0.155],[0.055,0.815,0.145]], r: 0.013}}}}]}}
{cabeza}
animations:
  saluda: {{frames: 6, ms: 110, channels: {{s: 1, w: "p", y: 0}}}}
  feliz: {{frames: 6, ms: 80, channels: {{s: 1.3, w: "2*p", y: "0.22*abs(sin(p))"}}}}
''',size=80,center=(0,.6,0),pitch=10,render=SEL)
cliente('cliente','amar','azul','  som: {material: palm, space: c, prims: [{revolve: {c: [0,0.95,0], profile: {polygon: [[0,0.19],[0.11,0.16],[0.15,0.03],[0.34,-0.02],[0.34,-0.05],[0,0.0]]}}}]}')
cliente('clienta','flor','blan','  pelo: {material: pelo, space: c, blend: 0.04, prims: [{ellipsoid: {c: [0,0.93,-0.05], r: [0.19,0.16,0.16]}}, {ellipsoid: {c: [0,0.74,-0.12], r: [0.18,0.20,0.08]}}, {sphere: {c: [0,1.10,-0.05], r: 0.09}}]}')
modelo('tronco',['tron','coco','musg','verde'],'''
channels: {root: [0,0,0], g: 0}
bones: {b: {parent: root, pos: [0,0.10,0], rot: "[0.12*sin(g), 0.12, 0.05*sin(g)]"}}
parts:
  t: {material: tron, space: b, blend: 0.04, prims: [{cone: {a: [-0.72,0,0], b: [0.74,0.02,0], r: [0.22,0.17]}}, {cone: {a: [0.20,0.10,0], b: [0.36,0.46,0.05], r: [0.07,0.045]}}, {cone: {a: [-0.35,0.10,0.05], b: [-0.50,0.36,0.12], r: [0.06,0.035]}}], paint: [{material: coco, stripes: {axis: x, period: 0.26, width: 0.05}}, {material: musg, prims: [{ellipsoid: {c: [-0.1,0.22,0], r: [0.34,0.10,0.3]}}]}]}
  corte: {material: wood2, space: b, prims: [{cylinder: {a: [-0.74,0,0], b: [-0.71,0,0], r: 0.18}}]}
  hojas: {material: verde, space: b, prims: [{ellipsoid: {c: [0.42,0.52,0.05], r: [0.13,0.07,0.09], rot: [0,0,0.4]}}, {ellipsoid: {c: [0.28,0.54,0.05], r: [0.11,0.06,0.08], rot: [0,0,-0.5]}}]}
animations:
  flota: {frames: 4, ms: 200, channels: {g: "p"}}
'''.replace('wood2','coco'),size=96,center=(0,.25,0),pitch=14,render=SEL)
modelo('caiman',['caim','musg','blan','ink','luz','flor'],'''
channels: {root: [0,0,0], j: 0, r: 0}
bones: {b: {parent: root, pos: [0,0.06,0], rot: "[0,r,0]"}, mx: {parent: b, pos: [0,0.10,0.30], rot: "[-j,0,0]"}, md: {parent: b, pos: [0,0.03,0.30], rot: "[0.15*j,0,0]"}}
parts:
  lomo: {material: caim, space: b, blend: 0.06, prims: [{ellipsoid: {c: [0,0.04,-0.35], r: [0.30,0.16,0.62]}}, {ellipsoid: {c: [0,0.07,0.20], r: [0.20,0.13,0.20]}}, {tube: {pts: [[0,0.05,-0.85],[0.12,0.04,-1.15],[-0.05,0.03,-1.45]], r: [0.13,0.03]}}]}
  patas_L: {material: caim, space: b, prims: [{ellipsoid: {c: [0.34,0.0,-0.02], r: [0.12,0.05,0.07]}}, {ellipsoid: {c: [0.36,0.0,-0.62], r: [0.12,0.05,0.07]}}]}
  puas_L: {material: musg, space: b, prims: [{cone: {a: [0.10,0.16,-0.10], b: [0.11,0.28,-0.12], r: [0.05,0.012]}}, {cone: {a: [0.11,0.17,-0.32], b: [0.12,0.31,-0.34], r: [0.055,0.012]}}, {cone: {a: [0.10,0.16,-0.55], b: [0.11,0.30,-0.57], r: [0.05,0.012]}}]}
  mx: {material: caim, space: mx, blend: 0.04, prims: [{ellipsoid: {c: [0,0.03,0.32], r: [0.13,0.07,0.44]}}, {ellipsoid: {c: [0,0.05,0.68], r: [0.11,0.06,0.09]}}]}
  nar_L: {material: ink, space: mx, prims: [{sphere: {c: [0.045,0.11,0.70], r: 0.022}}]}
  cej_L: {material: caim, space: mx, prims: [{sphere: {c: [0.12,0.11,0.0], r: 0.075}}]}
  ojo_L: {material: luz, space: mx, min_cover: 2, prims: [{sphere: {c: [0.13,0.14,0.045], r: 0.045}}]}
  pup_L: {material: ink, space: mx, min_cover: 2, prims: [{ellipsoid: {c: [0.135,0.15,0.085], r: [0.013,0.035,0.02]}}]}
  die_L: {material: blan, space: mx, prims: [{cone: {a: [0.10,-0.01,0.58], b: [0.11,-0.09,0.60], r: [0.03,0.008]}}, {cone: {a: [0.12,-0.01,0.40], b: [0.13,-0.09,0.41], r: [0.028,0.008]}}, {cone: {a: [0.04,-0.01,0.75], b: [0.04,-0.09,0.77], r: [0.028,0.008]}}]}
  boca: {material: flor, space: md, prims: [{ellipsoid: {c: [0,0.03,0.32], r: [0.09,0.03,0.36]}}]}
  md: {material: caim, space: md, prims: [{ellipsoid: {c: [0,-0.01,0.33], r: [0.12,0.045,0.42]}}]}
animations:
  nada: {frames: 6, ms: 120, channels: {j: 0.08, r: "0.12*sin(p)"}}
  muerde: {frames: 6, ms: 70, channels: {j: "0.42+0.38*sin(p)", r: 0}}
''',size=112,center=(0,.22,0),pitch=36,render=SEL)
modelo('manglar',['tron','coco','verde','musg'],'''
channels: {root: [0,0,0], v: 0}
bones: {c: {parent: root, pos: [0,1.25,0], rot: "[0,0,0.03*sin(v)]"}}
parts:
  raices: {material: tron, space: root, prims: [{tube: {pts: [[0,1.0,0],[-0.35,0.6,0.1],[-0.62,-0.1,0.15]], r: [0.06,0.035]}}, {tube: {pts: [[0,0.9,0],[0.32,0.55,0.12],[0.60,-0.1,0.2]], r: [0.06,0.035]}}, {tube: {pts: [[0,0.8,0],[-0.12,0.5,0.25],[-0.22,-0.1,0.36]], r: [0.05,0.03]}}, {tube: {pts: [[0,0.8,0],[0.12,0.4,0.2],[0.20,-0.1,0.3]], r: [0.05,0.03]}}, {tube: {pts: [[0,1.0,0],[-0.6,0.7,-0.1],[-0.95,-0.1,-0.1]], r: [0.05,0.03]}}, {tube: {pts: [[0,1.0,0],[0.6,0.7,-0.1],[0.95,-0.1,-0.1]], r: [0.05,0.03]}}, {cone: {a: [0,0.7,0], b: [0,1.5,0], r: [0.10,0.07]}}]}
  copa: {material: verde, space: c, lump: 1, prims: [{sphere: {c: [0,0.35,0], r: 0.48}}, {sphere: {c: [-0.55,0.15,0.05], r: 0.36}}, {sphere: {c: [0.56,0.18,0.05], r: 0.38}}, {sphere: {c: [-0.25,0.05,0.35], r: 0.30}}, {sphere: {c: [0.25,0.08,0.36], r: 0.32}}, {sphere: {c: [-0.90,0.02,0], r: 0.24}}, {sphere: {c: [0.92,0.04,0], r: 0.24}}], paint: [{material: musg, prims: [{sphere: {c: [0.30,0.30,0.55], r: 0.20}}, {sphere: {c: [-0.55,0.38,0.35], r: 0.18}}, {sphere: {c: [0,0.72,0.35], r: 0.2}}]}]}
animations:
  viento: {frames: 4, ms: 260, channels: {v: "p"}}
'''.replace(' lump: 1,',''),size=144,center=(0,.85,0),pitch=10,render=SEL)
modelo('boya',['rojo','blan','iron','luzr'],'''
channels: {root: [0,0,0], v: 0}
bones: {b: {parent: root, pos: [0,0,0], rot: "[0.05*cos(v),0,0.16*sin(v)]"}}
parts:
  c: {material: rojo, space: b, prims: [{cone: {a: [0,-0.02,0], b: [0,0.62,0], r: [0.30,0.13]}}, {cylinder: {a: [0,-0.06,0], b: [0,0.12,0], r: 0.38, round: 0.05}}], paint: [{material: blan, prims: [{box: {c: [0,0.34,0], half: [1,0.09,1]}}]}]}
  m: {material: iron, space: b, prims: [{cone: {a: [0,0.6,0], b: [0,0.84,0], r: 0.04}}]}
  l: {material: luzr, space: b, prims: [{sphere: {c: [0,0.92,0], r: 0.09}}]}
animations:
  flota: {frames: 6, ms: 140, channels: {v: "p"}}
''',size=80,center=(0,.45,0),pitch=14,render=SEL)
modelo('bidon',['azul','iron','amar'],'''
channels: {root: [0,0,0], v: 0}
bones: {b: {parent: root, pos: [0,0.12,0], rot: "[0.3+0.1*cos(v),0,0.35+0.18*sin(v)]"}}
parts:
  c: {material: azul, space: b, prims: [{cylinder: {a: [0,-0.36,0], b: [0,0.38,0], r: 0.27, round: 0.04}}, {torus: {c: [0,0.12,0], R: 0.27, r: 0.03}}, {torus: {c: [0,-0.12,0], R: 0.27, r: 0.03}}], paint: [{material: amar, prims: [{box: {c: [0,0.0,0.3], half: [0.12,0.09,0.2]}}]}]}
  t: {material: iron, space: b, prims: [{cylinder: {a: [0.12,0.37,0], b: [0.12,0.42,0], r: 0.05}}]}
animations:
  flota: {frames: 6, ms: 140, channels: {v: "p"}}
''',size=64,center=(0,.25,0),pitch=14,render=SEL)
modelo('brasa',['wood','coco','iron','fue1','fue2','fue3'],'''
channels: {root: [0,0,0], v: 0}
bones: {b: {parent: root, pos: [0,0.06,0], rot: "[0,0.3,0.05*sin(v)]"}}
parts:
  balsa: {material: wood, space: b, prims: [{box: {c: [0,0,0], half: [0.36,0.06,0.30], round: 0.02}}], paint: [{material: coco, stripes: {axis: x, period: 0.15, width: 0.03}}]}
  olla: {material: iron, space: b, prims: [{revolve: {c: [0,0.06,0], profile: {polygon: [[0.12,0],[0.24,0.10],[0.27,0.22],[0.22,0.22],[0,0.12]], round: 0.01}}}]}
  f1: {material: fue1, space: b, prims: [{cone: {a: [-0.10,0.22,0], b: [-0.13,"0.48+0.10*sin(v)",0], r: [0.10,0.02]}}, {cone: {a: [0.10,0.22,0], b: [0.14,"0.46+0.10*sin(v+2)",0], r: [0.10,0.02]}}, {cone: {a: [0,0.22,0], b: [0.01,"0.60+0.10*sin(v+4)",0], r: [0.13,0.02]}}]}
  f2: {material: fue2, space: b, prims: [{cone: {a: [0,0.22,0.10], b: [0,"0.48+0.08*sin(v+4)",0.12], r: [0.09,0.02]}}, {cone: {a: [-0.09,0.22,0.08], b: [-0.10,"0.38+0.08*sin(v)",0.1], r: [0.06,0.02]}}, {cone: {a: [0.09,0.22,0.08], b: [0.11,"0.36+0.08*sin(v+2)",0.1], r: [0.06,0.02]}}]}
  f3: {material: fue3, space: b, prims: [{cone: {a: [0,0.22,0.18], b: [0,"0.36+0.05*sin(v+4)",0.2], r: [0.05,0.015]}}]}
animations:
  arde: {frames: 6, ms: 80, channels: {v: "p"}}
''',size=64,center=(0,.3,0),pitch=16,render=SEL)
modelo('garza',['blan','nara','ink'],'''
channels: {root: [0,0,0], up: 0}
bones: {b: {parent: root, pos: [0,0.5,0]}, sh_L: {parent: b, pos: [0.05,0.04,0], rot: "[0,0,up]"}}
parts:
  cuerpo: {material: blan, space: b, blend: 0.05, prims: [{ellipsoid: {c: [0,0,0], r: [0.08,0.09,0.24]}}, {tube: {pts: [[0,0.03,0.18],[0,0.13,0.26],[0,0.10,0.36]], r: [0.05,0.04]}}, {sphere: {c: [0,0.11,0.38], r: 0.06}}]}
  pico: {material: nara, space: b, prims: [{cone: {a: [0,0.10,0.42], b: [0,0.06,0.62], r: [0.026,0.008]}}]}
  pata: {material: ink, space: b, min_cover: 2, prims: [{cone: {a: [0,-0.02,-0.18], b: [0,-0.05,-0.52], r: 0.016}}]}
  ala_L: {material: blan, space: sh_L, prims: [{extrude: {c: [0.26,0,-0.02], rot: [1.5708,0,0], profile: {polygon: [[-0.28,0.13],[0.14,0.14],[0.40,0.0],[0.16,-0.13],[-0.28,-0.15]], round: 0.02}, depth: 0.03}}]}
animations:
  vuela: {frames: 8, ms: 90, channels: {up: "0.1 + 0.75*sin(p)"}}
''',size=80,center=(0,.55,0),pitch=6,dirs='[w]',render=SEL)

# ---------------------------------------------------------------- premios de la vitrina (120 px, giran despacio)
import math
def premio(n,mats,partes,center=(0,.5,0),pitch=16):
    modelo('premio_'+n,mats,"""
channels: {root: [0,0,0], g: 0}
bones: {b: {parent: root, pos: [0, 0, 0], rot: "[0, g, 0]"}}
parts:
"""+partes+giro(16,90),size=120,center=center,pitch=pitch,scale=.0118)
def plato(r=.46,col='azul'): return f"""  plato: {{material: blan, space: b, prims: [{{cylinder: {{a: [0,0.0,0], b: [0,0.05,0], r: {r}, round: 0.02}}}}], cut: [{{cylinder: {{a: [0,0.035,0], b: [0,0.2,0], r: {r-.07:.3f}}}}}], paint: [{{material: {col}, rings: {{axis: y, at: [{r-.035:.3f}], width: 0.03}}}}]}}
"""
def dedo(k,x,y,z,a,l=.2):
    dx,dz=math.cos(a)*l,math.sin(a)*l
    return f"  t{k}: {{material: frit, space: b, prims: [{{cone: {{a: [{x-dx:.3f},{y},{z-dz:.3f}], b: [{x+dx:.3f},{y},{z+dz:.3f}], r: [0.062,0.062]}}}}], paint: [{{material: tost, stripes: {{axis: x, period: 0.085, width: 0.022}}}}]}}\n"
teq=''.join(dedo(i,*p) for i,p in enumerate([(-.13,.10,-.14,.25),(-.13,.10,.02,.2),(-.12,.10,.18,.25),(-.13,.21,-.06,.3),(-.12,.21,.10,.15),(-.12,.32,.02,.95)]))
premio('tequenos',['blan','azul','frit','tost','verde','amar'],plato()+teq+"""  bol: {material: amar, space: b, prims: [{cone: {a: [0.27,0.04,0.0], b: [0.27,0.19,0.0], r: [0.09,0.135]}}], cut: [{cylinder: {a: [0.27,0.15,0], b: [0.27,0.4,0], r: 0.105}}]}
  salsa: {material: verde, space: b, prims: [{cylinder: {a: [0.27,0.1,0], b: [0.27,0.165,0], r: 0.108}}]}
""",center=(0,.26,0),pitch=26)
premio('arepa',['blan','azul','masa','tost','quesо','verde','rojo'],plato(.44)+"""  abajo: {material: masa, space: b, blend: 0.03, prims: [{ellipsoid: {c: [0,0.13,0], r: [0.34,0.10,0.34]}}], paint: [{material: tost, spots: {scale: 0.08, density: 0.2, seed: 3}}]}
  hoja: {material: verde, space: b, prims: [{torus: {c: [0,0.2,0], R: 0.29, r: 0.045, axis: y}}]}
  queso: {material: quesо, space: b, prims: [{cylinder: {a: [0,0.2,0], b: [0,0.27,0], r: 0.315, round: 0.02}}, {box: {c: [0.22,0.2,0.2], half: [0.05,0.09,0.05], round: 0.02}}, {box: {c: [-0.24,0.19,0.16], half: [0.04,0.09,0.05], round: 0.02}}]}
  tomate: {material: rojo, space: b, prims: [{cylinder: {a: [0,0.27,0], b: [0,0.31,0], r: 0.30, round: 0.015}}]}
  arriba: {material: masa, space: b, prims: [{ellipsoid: {c: [0,0.38,0], r: [0.34,0.11,0.34]}}], paint: [{material: tost, prims: [{box: {c: [0.0,0.45,0.10], half: [0.2,0.1,0.022], rot: [0,0.5,0]}}, {box: {c: [0,0.45,-0.05], half: [0.24,0.1,0.022], rot: [0,0.5,0]}}, {box: {c: [0,0.45,-0.19], half: [0.16,0.1,0.022], rot: [0,0.5,0]}}]}]}
""",center=(0,.28,0),pitch=22)
def empan(k,x,z,a,y=.05):
    return f"  e{k}: {{material: frit, space: b, blend: 0.03, prims: [{{ellipsoid: {{c: [{x},{y},{z}], r: [0.25,0.27,0.10], rot: [0,{a},0]}}}}], cut: [{{plane: {{n: [0,-1,0], c: [0,{y},0]}}}}], paint: [{{material: tost, spots: {{scale: 0.08, density: 0.16, seed: {k}}}}}]}}\n"
premio('empanada',['blan','rojo','frit','tost','verde'],plato(.46,'rojo')+empan(1,0,.20,0)+empan(2,.02,0,.12)+empan(3,-.01,-.2,-.1)+"""  lima: {material: verde, space: b, prims: [{sphere: {c: [0.31,0.09,0.12], r: 0.07}}]}
""",center=(0,.25,0),pitch=24)
premio('bebida',['vidr','amar','verde','rojo','blan','masa'],"""  posa: {material: masa, space: b, prims: [{cylinder: {a: [0,0,0], b: [0,0.03,0], r: 0.26, round: 0.01}}]}
  jugo: {material: amar, space: b, prims: [{cone: {a: [0,0.05,0], b: [0,0.40,0], r: [0.165,0.215]}}]}
  borde: {material: vidr, space: b, prims: [{torus: {c: [0,0.66,0], R: 0.232, r: 0.022, axis: y}}, {torus: {c: [0,0.05,0], R: 0.165, r: 0.03, axis: y}}]}
  hielo: {material: vidr, space: b, prims: [{box: {c: [-0.07,0.63,0.06], half: [0.07,0.06,0.07], round: 0.02, rot: [0.3,0.5,0.2]}}, {box: {c: [0.08,0.62,-0.07], half: [0.07,0.06,0.07], round: 0.02, rot: [0.2,0.1,0.4]}}]}
  pajita: {material: rojo, space: b, prims: [{cone: {a: [0.03,0.5,0.0], b: [-0.16,0.96,0.02], r: [0.026,0.026]}}], paint: [{material: blan, stripes: {axis: y, period: 0.11, width: 0.05}}]}
  limon: {material: verde, space: b, prims: [{cylinder: {a: [0.22,0.70,-0.02], b: [0.22,0.70,0.02], r: 0.13, round: 0.01}}]}
  pulpa: {material: amar, space: b, prims: [{cylinder: {a: [0.22,0.70,-0.03], b: [0.22,0.70,0.03], r: 0.095}}]}
""",center=(0,.5,0),pitch=14)
premio('menu',['wood','blan','masa','tost','verde','rojo','frit','amar','vidr'],"""  bandeja: {material: wood, space: b, prims: [{box: {c: [0,0.03,0], half: [0.50,0.03,0.33], round: 0.03}}], cut: [{box: {c: [0,0.08,0], half: [0.46,0.04,0.29]}}]}
  p1: {material: blan, space: b, prims: [{cylinder: {a: [-0.24,0.05,0.03], b: [-0.24,0.08,0.03], r: 0.22, round: 0.01}}]}
  a1: {material: masa, space: b, prims: [{ellipsoid: {c: [-0.24,0.14,0.03], r: [0.17,0.07,0.17]}}, {ellipsoid: {c: [-0.24,0.27,0.03], r: [0.17,0.075,0.17]}}], paint: [{material: tost, spots: {scale: 0.07, density: 0.22, seed: 4}}]}
  r1: {material: verde, space: b, prims: [{cylinder: {a: [-0.24,0.18,0.03], b: [-0.24,0.21,0.03], r: 0.185, round: 0.01}}]}
  r2: {material: rojo, space: b, prims: [{cylinder: {a: [-0.24,0.205,0.03], b: [-0.24,0.23,0.03], r: 0.165}}]}
  j1: {material: amar, space: b, prims: [{cone: {a: [0.12,0.05,-0.15], b: [0.12,0.40,-0.15], r: [0.085,0.115]}}]}
  j2: {material: rojo, space: b, prims: [{cone: {a: [0.36,0.05,-0.13], b: [0.36,0.40,-0.13], r: [0.085,0.115]}}]}
  v: {material: vidr, space: b, prims: [{torus: {c: [0.12,0.43,-0.15], R: 0.115, r: 0.016, axis: y}}, {torus: {c: [0.36,0.43,-0.13], R: 0.115, r: 0.016, axis: y}}]}
  t1: {material: frit, space: b, prims: [{cone: {a: [0.10,0.10,0.10], b: [0.40,0.10,0.07], r: [0.05,0.05]}}, {cone: {a: [0.12,0.10,0.21], b: [0.41,0.10,0.18], r: [0.05,0.05]}}, {cone: {a: [0.12,0.185,0.13], b: [0.40,0.185,0.16], r: [0.05,0.05]}}], paint: [{material: tost, stripes: {axis: x, period: 0.08, width: 0.02}}]}
""",center=(0,.24,0),pitch=26)
premio('regalo',['rojo','amar','azul'],"""  caja: {material: rojo, space: b, prims: [{box: {c: [0,0.23,0], half: [0.30,0.21,0.30], round: 0.02}}], paint: [{material: amar, prims: [{box: {c: [0,0.2,0], half: [0.06,0.5,0.5]}}, {box: {c: [0,0.2,0], half: [0.5,0.5,0.06]}}]}]}
  tapa: {material: rojo, space: b, prims: [{box: {c: [0,0.50,0], half: [0.34,0.07,0.34], round: 0.02}}], paint: [{material: amar, prims: [{box: {c: [0,0.5,0], half: [0.06,0.5,0.5]}}, {box: {c: [0,0.5,0], half: [0.5,0.5,0.06]}}]}]}
  lazo: {material: amar, space: b, blend: 0.02, prims: [{ellipsoid: {c: [-0.13,0.67,0], r: [0.14,0.09,0.07], rot: [0,0,0.4]}}, {ellipsoid: {c: [0.13,0.67,0], r: [0.14,0.09,0.07], rot: [0,0,-0.4]}}, {sphere: {c: [0,0.62,0], r: 0.07}}]}
""",center=(0,.38,0),pitch=18)
