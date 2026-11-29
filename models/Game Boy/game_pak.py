"""Original DMG-style visual Game Pak. Millimetres, with the edge seated in the Pocket.
Component selection follows the photographed DMG-DEDN-10 ROM/MBC1/SRAM board:
https://gbhwdb.gekkio.fi/cartridges/DMG-AGWJ-0/gekkio-1.html .
The layout, traces, shell internals and Night Signal artwork are interpretations.
Run with CadQuery 2.8. Optional --mesh-cache writes meshes for scene authoring.
"""
import argparse
import gzip
import json
import math
from pathlib import Path
import cadquery as cq

OUT=Path(__file__).resolve().parent
# World-space translation from the insertion-edge datum into the Pocket assembly.
Y0=8.4*88.5/85.6
Z0=-13.57
PCB=-7.82*88.5/85.6-Z0
parts=[]
colors={'Smoke':(.29,.31,.32,.5),'Nickel':(.65,.67,.68,1),'PCB':(.11,.27,.18,1),
        'Gold':(.74,.54,.19,1),'Graphite':(.09,.10,.10,1),'Ceramic':(.62,.40,.20,1)}
def add(name,s,mat):
    s=s.translate((0,Y0,Z0))
    if not s.isValid() or s.Volume()<=0:raise ValueError(name)
    parts.append((name,s,mat))
def box(x,y,z,w,h,t,r=0):
    a=cq.Workplane('XY').box(w,h,t,centered=(True,True,False))
    if r:a=a.edges('|Z').fillet(r)
    return a.val().translate((x,y,z))
def cylinder(x,y,z,r,t):
    return cq.Solid.makeCylinder(r,t,cq.Vector(x,y,z))
def profile(pts,z,t,r):
    p=cq.Workplane('XY').polyline(pts).close().extrude(t)
    if r:p=p.edges('|Z').fillet(r)
    return p.val().translate((0,0,z))
def imprint(txt,font_size,x,y,z,depth):
    mark=cq.Workplane('XY').text(txt,font_size,depth,combine=False,font='Arial',kind='bold').val()
    return mark.rotate((0,0,0),(0,1,0),180).translate((x,y,z))
# Top-right power interlock notch seen from the label side.
outline=[(-28.5,0),(28.5,0),(28.5,65.5),(-23.6,65.5),(-23.6,60.25),(-28.5,60.25)]
cavity=box(0,30,1.05,54.65,66,5.51,.55)
front=profile(outline,0,4.46,.48).cut(cavity)
rear=profile(outline,4.515,2.985,.48).cut(cavity)
# Keep the stepped corner closed across both shell halves.
for side in ('front','rear'):
    z,h=(1.0,3.46) if side=='front' else (4.515,2.1)
    lip=box(-25.9,59.8,z,4.85,1.02,h,.13).fuse(box(-23.16,62.4,z,1.0,5.3,h,.14))
    if side=='front':front=front.fuse(lip)
    else:rear=rear.fuse(lip)
front=front.cut(box(0,29.2,-.03,44.8,41.0,.27,1.2))
front=front.cut(box(0,56.7,-.03,38.5,8.0,.35,3.85))
front=front.fuse(imprint('Nintendo GAME BOY',2.89,0,56.7,.33,.22))
for side in (-1,1):
    for y in (53.7,55.55,57.4,59.25):
        front=front.cut(box(side*23.6,y,-.02,7.8,.66,.37,.29))
arrow=profile([(-2.25,5.25),(2.25,5.25),(0,2.9)],-.03,.29,.12)
front=front.cut(arrow)
for side in (-1,1):
    for y in (11,33,46):
        front=front.fuse(box(side*26.85,y,.96,1.55,3.1,PCB-.96,.17))
for side in (-1,1):
    rear=rear.fuse(box(side*26.28,21.7,PCB+.8,1.55,29,6.65-PCB-.8,.16))
boss_y=20.1
front=front.fuse(cylinder(0,boss_y,1.00,2.36,4.17).cut(cylinder(0,boss_y,.93,1.02,4.33)))
rear=rear.cut(cylinder(0,boss_y,6.53,2.58,1.05)).cut(cylinder(0,boss_y,4.47,1.19,3.1))
# The screw-side retention rails clear the longer opposing PCB guide ribs.
rear=rear.cut(front)
add('GB label shell',front,'Smoke');add('GB screw shell',rear,'Smoke')
add('GB printed label',box(0,29.2,.10,44.3,40.5,.14,1.04),'Nickel')
screw=cylinder(0,boss_y,6.53,2.03,.68).fuse(cylinder(0,boss_y,3.80,.95,2.78))
for a in range(6):
    rad=math.radians(a*60)
    screw=screw.cut(cylinder(2.06*math.cos(rad),boss_y+2.06*math.sin(rad),6.52,.50,.73))
add('GB six-lobe security screw',screw,'Nickel')
board_shape=[(-25.55,.26),(25.55,.26),(26.85,1.6),(26.85,45.85),(24.7,48.0),(-24.7,48),(-26.85,45.85),(-26.85,1.6)]
board=profile(board_shape,PCB,.80,.28).cut(cylinder(0,boss_y,PCB-.08,2.50,1.02))
holes=[];lands=[]
for x,y in [((i-15.5)*1.5,6.1+(i%3)*.47) for i in range(32)]+[(x,y) for x in [-24.4,24.4] for y in (11,17,23,29,35,42)]:
    holes.append(cylinder(x,y,PCB-.1,.16,1.0))
    for z in [PCB-.024,PCB+.80]:lands.append(cylinder(x,y,z,.32,.024).cut(cylinder(x,y,z-.01,.16,.05)))
board=board.cut(cq.Compound.makeCompound(holes));add('GB cartridge PCB',board,'PCB')
add('GB via lands',cq.Compound.makeCompound(lands),'Gold')
add('GB edge contacts',cq.Compound.makeCompound([box((i-15.5)*1.50,2.79,PCB-.04,1.04,4.98,.04,.08) for i in range(32)]),'Gold')
# Reference-design family with battery-backed saves. Each package has a pin-one
# dimple and formed leads; the package dimensions are visual estimates.
packages=[('U1 mask ROM',-12.4,15.4,16.9,8.2,1.48,32,1.0),
          ('U2 MBC1',13.3,15.1,12.6,7.4,1.36,24,1.0),
          ('U3 SRAM',12.6,33.8,16.2,8.1,1.52,28,1.0),
          ('U4 supervisor',-.4,41.9,4.95,3.90,1.06,8,1.27)]
for name,x,y,w,h,t,n,pitch in packages:
    z=PCB-t-.13
    body=box(x,y,z,w,h,t,.18).cut(cylinder(x+w/2-.80,y+h/2-.80,z-.01,.34,.115))
    add('GB '+name,body,'Graphite');leads=[];pads=[]
    for row in (-1,1):
        edge=y+row*h/2
        for i in range(n//2):
            px=x+(i-(n//2-1)/2)*pitch
            section=[(edge+row*a,PCB+b) for a,b in [(0,-.84),(.35,-.84),(.69,-.17),(1.30,-.17),(1.30,-.06),(.59,-.06),(.26,-.71),(0,-.71)]]
            leads.append(cq.Workplane('YZ').workplane(offset=px-.15).polyline(section).close().extrude(.30).val())
            pads.append(box(px,edge+row,PCB-.06,.54,1.12,.06,.06))
    add('GB '+name+' leads',cq.Compound.makeCompound(leads),'Nickel')
    add('GB '+name+' pads',cq.Compound.makeCompound(pads),'Nickel')
cx,cy=-13.4,35.0
add('GB CR1616 jacket',cylinder(cx,cy,PCB-2.08,8.21,1.78).cut(cylinder(cx,cy,PCB-2.1,7.88,1.83)),'Gold')
add('GB CR1616 cell',cylinder(cx,cy,PCB-1.99,7.88,1.60),'Nickel')
tab1=box(cx,cy+5.70,PCB-2.11,2.65,9.60,.12,.25).fuse(box(cx,cy+10.40,PCB-2.11,2.65,.30,2.11,.08))
tab2=box(cx,cy-5.70,PCB-.39,2.55,9.6,.13,.23).fuse(box(cx,cy-10.4,PCB-.39,2.55,.33,.39,.10))
# The tabs exit through opposing breaks in the insulator.
jacket=parts[-2];parts[-2]=(jacket[0],jacket[1].cut(tab1.fuse(tab2).translate((0,Y0,Z0))),jacket[2])
add('GB positive battery tab',tab1,'Nickel');add('GB negative battery tab',tab2,'Nickel')
for ref,x,y in [('C1',-21.8,23.5),('C2',21.6,21.5),('C3',20.7,41.3),('C4',5.1,42),('R1',-3.6,27),('R2',2.1,25.2)]:
    add('GB '+ref,box(x,y,PCB-.64,1.19,.83,.60,.06),'Ceramic' if ref[0]=='C' else 'Graphite')
    add('GB '+ref+' terminations',cq.Compound.makeCompound([box(x+k*.745,y,PCB-.64,.30,.87,.64,.04) for k in (-1,1)]),'Nickel')
add('GB test lands',cq.Compound.makeCompound([cylinder(x,44.5,PCB-.034,.68,.034) for x in (7,9.4,11.8,14.2)]),'Gold')
assembly=cq.Assembly(name='Night Signal - Game Boy')
for n,s,m in parts:assembly.add(s,name=n,color=cq.Color(*colors[m]))
assembly.export(str(OUT/'Game Boy Game Pak.step'))
parser=argparse.ArgumentParser();parser.add_argument('--mesh-cache');args=parser.parse_args()
if args.mesh_cache:
    data=[]
    for n,s,m in parts:
        vs,fs=s.tessellate(.035,.14);data.append([n,'Flex' if m=='Ceramic' else m,'GB cartridge',[v.toTuple() for v in vs],fs])
    with gzip.open(args.mesh_cache,'wt') as f:json.dump(data,f,separators=(',',':'))
print(len(parts),'valid component groups')
