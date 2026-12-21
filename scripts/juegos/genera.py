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
