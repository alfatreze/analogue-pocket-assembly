"""Rebuild the assembled STEP with CadQuery 2.8, fontTools and the supplied research folder.
Run with --mesh-cache PATH to also write tessellations for the Blender animation rig.
Envelope: Analogue's dimensioned technical drawing (88.5 × 149.5 × 22 mm).
Cross-check: owner's caliper sheet https://i.imgur.com/LmE6NwK.jpeg .
Rear fasteners: iFixit, Analogue Pocket Main Board Replacement, guide 163398.
PCB, battery, guard, screw boss and shoulder mechanism depths are visual estimates.
Coordinates are millimetres. +Z faces the viewer, +Y is the top of the Pocket.
"""
import argparse
import gzip
import json
import math
from pathlib import Path
from xml.etree import ElementTree
import cadquery as cq
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import RecordingPen

OUT = Path(__file__).resolve().parent
REF = OUT.parent / 'research'
SHELL_WIDTH_MM = 88.5
SHELL_HEIGHT_MM = 149.5
SHELL_DEPTH_MM = 22.0
# Local construction coordinates; scale to the OEM envelope on registration.
WIDTH = 85.6
CALIBRATION = SHELL_WIDTH_MM / WIDTH
SCALE = WIDTH / 241.95
WALL = 1.25
FACE_Z = 5.35
paths = [p.get('d') for p in ElementTree.parse(next(REF.glob('*.svg'))).iter() if p.tag.endswith('}path')]
parts = []
colors = {'Smoke':(.27,.29,.30,.55),'Glass':(.84,.92,.95,.22),'Bezel':(.036,.043,.047,1),'LCD':(.095,.115,.12,1),
          'PCB':(.085,.105,.094,1),'Silicone':(.31,.32,.32,1),'Graphite':(.085,.09,.095,1),
          'Nickel':(.65,.67,.69,1),'Gold':(.78,.58,.25,1),'Flex':(.77,.39,.085,1),
          'Black oxide':(.16,.17,.18,1),'Ink':(.64,.67,.67,1),'Green':(.39,.65,.40,1)}
def xcoord(x): return (x-218.415)*SCALE
def ycoord(y): return (205.23-y)*SHELL_HEIGHT_MM/(409.68*CALIBRATION)
def path_solid(prefix,z,h,origin=218.415):
    pen=RecordingPen()
    parse_path(next(d for d in paths if d.startswith(prefix)),pen)
    edges=[]
    def vec(pt): return cq.Vector((pt[0]-origin)*SCALE,ycoord(pt[1]),z)
    for op,args in pen.value:
        if op=='moveTo': last=start=vec(args[0])
        elif op=='lineTo':
            target=vec(args[0])
            if (target-last).Length>1e-7: edges.append(cq.Edge.makeLine(last,target))
            last=target
        elif op=='curveTo':
            pts=[last]+[vec(p) for p in args]; edges.append(cq.Edge.makeBezier(pts));last=pts[-1]
        elif op=='closePath' and (start-last).Length>1e-7: edges.append(cq.Edge.makeLine(last,start))
    return cq.Solid.extrudeLinear(cq.Wire.assembleEdges(edges),[],(0,0,h))
def box(x,y,z,w,l,h,r=0):
    a=cq.Workplane('XY').box(w,l,h,centered=(True,True,False))
    if r: a=a.edges('|Z').fillet(min(r,w*.49,l*.49))
    return a.val().translate((x,y,z))
def cyl(x,y,z,r,h,d=(0,0,1)):
    return cq.Solid.makeCylinder(r,h,cq.Vector(x,y,z),cq.Vector(*d))
def ring(x,y,z,outer,inner,h):
    return cyl(x,y,z,outer,h).cut(cyl(x,y,z-.1,inner,h+.2))
def add(name,shape,material,group):
    if not shape.isValid() or shape.Volume()<=0: raise ValueError(name)
    parts.append((name,shape.scale(CALIBRATION),material,group))
def prism(points,z,h):
    return cq.Workplane('XY').polyline(points).close().extrude(h).val().translate((0,0,z))
def hole(s,b):return s.cut(b)
# Main face shell: asymmetric radii and the D-pad edges come straight from the SVG.
front=path_solid('M322.61,410.07',-5.35,10.70)
front=front.cut(box(0,0,-5.5,WIDTH-2*WALL,142.3,9.5,3))
front=front.cut(box(0,ycoord(110.9),4.80,83.42,76.1,2,.85))
front=front.cut(box(0,ycoord(110.9),4.41,76.2,69.2,.48,1.05))
for x,y,w,l in [(0,34,34,61),(-27,55,14,20),(27,55,14,20)]:
    front=front.cut(box(x,y,3.7,w,l,2,.8))
front=front.cut(path_solid('M170.29,263.81',3.7,4))
keys=[('A',310.25,275.29),('B',286.87,298.71),('X',286.87,251.95),('Y',263.41,275.33),
      ('Select',196.66,371.6),('Analogue',218.66,371.6),('Start',240.67,371.6)]
def action_cap(x,y,r,convex):
    # A circular arc revolves around the key axis. The perimeter stays at the same
    # height on all four keys; the opposing crowns are tactile estimates.
    rim_z=7.50
    sag=(.36 if convex else -.40)/CALIBRATION
    radius=(r*r+sag*sag)/(2*abs(sag))
    midpoint=rim_z+sag-math.copysign(radius-math.sqrt(radius*radius-(r/2)**2),sag)
    profile=(cq.Workplane('XZ').moveTo(0,rim_z+sag)
             .threePointArc((r*.5,midpoint),(r,rim_z))
             .lineTo(r,3.38).lineTo(0,3.38).close())
    solid=profile.revolve().val()
    rim=[e for e in solid.Edges() if abs(e.Center().z-rim_z)<.001 and e.Length()>6*r]
    solid=solid.fillet(.20,rim)
    return solid.translate((x,y,0))

for name,x,y in keys:
    r=(12.38 if len(name)==1 else 6.87)*SCALE
    xx,yy=xcoord(x),ycoord(y)
    front=front.cut(cyl(xx,yy,3.65,r+.11,3))
    if len(name)==1:
        cap=action_cap(xx,yy,r-.10,name in ('A','B'))
    else:
        cap=cyl(xx,yy,3.38,r-.10,5.85-3.38)
        cap=cq.Workplane(obj=cap).edges('>Z').fillet(.14).val()
    cap=cap.fuse(cyl(xx,yy,3.24,r+.46,.62))
    cavity_depth=2.83 if len(name)==1 else 1.55
    cap=cap.cut(cyl(xx,yy,3.18,r-.84,cavity_depth))
    cap=cap.fuse(ring(xx,yy,3.27,1.37 if len(name)==1 else .82,
                      .72 if len(name)==1 else .39,cavity_depth+.03))
    if len(name)==1:
        for sign in [-1,1]:
            cap=cap.fuse(box(xx+sign*(r+.53),yy,3.27,.85,1.40,.53,.12))
    add(name,cap,'Smoke','Controls')
dx,dy=xcoord(144.4),ycoord(275.33)
cross=path_solid('M170.26,265.48',3.42,4.15)
cross=cq.Workplane(obj=cross).edges('>Z').fillet(.31).val()
# Shallow center dish blends tangentially into the four raised arm tips.
arm_top=7.57
dish=(cq.Workplane('XZ').moveTo(0,arm_top-.73)
      .bezier([(3.3,arm_top-.73),(6.5,arm_top+.012),(9.05,arm_top+.012)],includeCurrent=True)
      .lineTo(9.05,arm_top+1).lineTo(0,arm_top+1).close().revolve().val())
cross=cross.cut(dish.translate((dx,dy,0)))
cross=cross.fuse(cyl(dx,dy,3.23,11.65,.63))
cavity=box(dx,dy,3.18,17.1,4.30,2.99,.52).fuse(box(dx,dy,3.18,4.30,17.1,2.99,.52))
cross=cross.cut(cavity).fuse(cyl(dx,dy,3.26,.87,3.02))
add('D-pad',cross,'Smoke','Controls')
# Side speaker arrays, power and split volume keys.
for side in [-1,1]:
    for k in range(8):
        front=hole(front,cyl(side*40.6,ycoord(19.54+7.7*k),.05,.77,3.2,(side,0,0)))
# Both switch openings are the complete side-elevation outlines. The volume
# pair shares one opening and has straight opposing edges across its midpoint.
for outline, volume in [('M45.66,113.74', True), ('M45.66,149.22', False)]:
    aperture = path_solid(outline, 0, 3, origin=45.66)
    def on_side(shape, x):
        return shape.rotate((0,0,0),(0,1,0),-90).translate((x,0,.1))
    front = front.cut(on_side(aperture, -40.4))
    wire = cq.Workplane(obj=aperture).faces('<Z').val().outerWire().offset2D(-.14)[0]
    cap = cq.Solid.extrudeLinear(wire, [], (0,0,.84))
    if volume:
        mid = ycoord((84.86+113.74)/2)
        for name, direction in [('Volume up',1),('Volume down',-1)]:
            half = cap.intersect(box(0,mid+direction*5.12,-.1,10,10,1.2))
            add(name,on_side(half,-42.54),'Smoke','Side keys')
    else:
        add('Power',on_side(cap,-42.54),'Green','Side keys')
front=front.cut(box(42.3,ycoord(113.1),-1.7,4,11.7,2.75,.42))
# Bottom-view drawing: +drawing Y travels from the face toward the rear.
def bottom_z(drawing_y):
    return FACE_Z - (drawing_y-502.32)*SCALE

def port_prism(wire, mouth_y, depth):
    body=cq.Solid.extrudeLinear(wire, [], (0,0,depth))
    return body.rotate((0,0,0),(1,0,0),90).translate((0,mouth_y+depth,0))

def rounded_port(x,z,mouth_y,width,height,depth,radius):
    section=(cq.Workplane('XY').center(x,z).rect(width,height).val())
    return port_prism(section.fillet2D(radius,section.Vertices()),mouth_y,depth)

# The stepped link key and clipped corners are visible in both the SVG and DXF.
link_outline=[(183.84,546.23),(183.84,543.54),(187.71,543.54),(192.22,539.04),
              (192.22,528.50),(164.85,528.50),(164.85,539.04),(169.36,543.54),
              (173.23,543.54),(173.23,546.23)]
link_wire=(cq.Workplane('XY').polyline([(xcoord(x),bottom_z(z)) for x,z in link_outline])
           .close().val())
def link_profile(mouth_y,depth,offset=0):
    section=link_wire.offset2D(offset,'intersection')[0] if offset else link_wire
    return port_prism(section,mouth_y,depth)

bottom_y=ycoord(410.07)
link_mouth=bottom_y-.24
link_clearance=link_profile(link_mouth-.25,9.0,-.29)
# Short molded plastic skirt extends the front rim across the rear-cover seam.
link_skirt=link_profile(link_mouth,2.27)
front=front.fuse(link_skirt).cut(link_clearance)
usb_z=bottom_z(517.16)
usb_mouth=bottom_y+.25
usb_outer=rounded_port(0,usb_z,usb_mouth,8.27,2.68,6.88,1.30)
usb_inner=rounded_port(0,usb_z,usb_mouth-.02,7.81,2.27,6.25,1.11)
usb_shell=usb_outer.cut(usb_inner)
front=front.cut(rounded_port(0,usb_z,bottom_y-.2,8.54,2.88,3.2,1.41))

jack_x=xcoord(286.83)
jack_z=bottom_z(516.05)
jack_mouth=bottom_y+.15
front=front.cut(cyl(jack_x,bottom_y-.2,jack_z,2.04,3,(0,1,0)))
optical_windows=[('Indicator LED',xcoord(249.22)),('Infrared transceiver',xcoord(263.49))]
for name,x in optical_windows:
    front=front.cut(cyl(x,bottom_y-.20,usb_z,.735,3,(0,1,0)))
for x in [-31.5,31.5]:
    for y in [-63.7,-2.5]:
        front=front.fuse(ring(x,y,-3.65,2.45,1.05,7.7))
# Underside retention pockets and interrupted ribs from the plastic front molding.
front=front.fuse(ring(dx,dy,1.05,13.0,12.22,3.06))
for offset in (-13.5,13.5):
    front=front.fuse(box(dx+offset,dy,1.52,1.9,1.15,2.55,.12))
for name,x,y in keys[:4]:
    cx,cy=xcoord(x),ycoord(y)
    guide=ring(cx,cy,1.30,5.75,5.15,2.78)
    guide=guide.cut(box(cx,cy,1.2,13,2.05,2.68,.15))
    front=front.fuse(guide)
for side in [-1,1]:
    for yy in [4.0,13.8,26.6,37.2]:
        front=front.fuse(box(side*40.65,yy,.25,2.45,1.45,3.86,.2))
for bx in [-31.55,31.55]:
    for by in [-63.73,-2.52]:
        front=front.cut(cyl(bx,by,-3.8,1.08,8.58))
front=front.fuse(box(0,5.2,2.20,51,1.13,1.85,.38))
add('Front shell',front,'Smoke','Front housing')
# The front outline sets the lens perimeter. Analogue specifies 1.5 mm cover
# glass in its July 2020 press kit, and a 3.5-inch 1600 x 1440 LCD on its
# product page. The carrier, ribbon and adhesive-layer heights are estimates.
screen_y=ycoord((3.70+218.10)/2)
panel_y=ycoord(110.71)
pixel_pitch=3.5*25.4/math.hypot(1600,1440)/CALIBRATION
active_w,active_h=1600*pixel_pitch,1440*pixel_pitch
lens_bottom=4.925
lens=path_solid('M103.09,3.7',lens_bottom,1.50/CALIBRATION)
lens=cq.Workplane(obj=lens).edges('>Z or <Z').fillet(.065).val()
add('Cover glass',lens,'Glass','Cover glass')
# The ink border is printed on the glass and supplied as a UV material in the web and Blender assets.
add('LCD panel',box(0,panel_y,4.533,active_w,active_h,.262,.20),'LCD','Display')
add('Display shield',box(0,screen_y,4.425,76,69,.105,.9),'Nickel','Display')
ribbon=box(0,20.8,3.69,15.8,24.6,.19,.35)
ribbon=ribbon.fuse(box(0,32.95,3.79,15.8,.28,.633,.1))
add('Display flex',ribbon,'Flex','Display')
for side,label in [(-1,'Left'),(1,'Right')]:
    xx=side*32.7
    speaker=box(xx,54,-3.44,14.1,22.2,6.75,1.15)
    speaker=speaker.cut(cyl(xx,56,-3.54,4.75,.48))
    add(label+' loudspeaker',speaker,'Graphite','Logic board')
    add(label+' speaker flex',box(side*23.5,48,-1.53,4.5,1.9,.16,.3),'Flex','Logic board')
# PCB outline sampled from the supplied transparent straight-on board photograph.
BOARD_OUTLINE = [[267, 25], [260, 34], [258, 67], [235, 87], [235, 307], [230, 326], [219, 339], [202, 347], [121, 348], [104, 368], [73, 372], [69, 377], [69, 637], [45, 640], [40, 645], [40, 828], [25, 834], [27, 1657], [37, 1670], [54, 1677], [259, 1677], [277, 1681], [278, 1694], [391, 1694], [393, 1681], [445, 1681], [447, 1670], [452, 1694], [545, 1695], [553, 1687], [554, 1670], [556, 1681], [647, 1680], [650, 1638], [665, 1634], [669, 1638], [672, 1680], [754, 1681], [757, 1697], [822, 1697], [823, 1681], [843, 1681], [849, 1677], [958, 1674], [970, 1664], [977, 1647], [977, 836], [961, 828], [961, 565], [974, 564], [975, 553], [964, 505], [963, 467], [968, 436], [976, 421], [976, 404], [961, 400], [961, 377], [956, 372], [903, 371], [880, 348], [799, 347], [782, 339], [771, 326], [766, 310], [766, 148], [746, 133], [740, 119], [745, 101], [766, 84], [766, 31], [762, 26], [565, 24], [562, 56], [556, 62], [445, 62], [439, 56], [436, 24]]

def board_point(u,v):return ((u-500)*.08345,(855-v)*.0826)
pcb=prism([board_point(u,v) for u,v in BOARD_OUTLINE],-.72,1.08).cut(front)
for u,v in [(127,879),(876,879),(127,1596),(877,1595)]:
    x,y=board_point(u,v);pcb=pcb.cut(cyl(x,y,-.8,1.5,1.3))
for xx in [-31.5,31.5]:
    for yy in [-63.7,-2.5]:pcb=pcb.cut(cyl(xx,yy,-.8,2.6,1.4))
# Side-entry connectors seat in three notches along the board edge. The dark
# end walls and tongues remain visible through the shell cutouts in the assembled pose.
jack_housing=box(jack_x,jack_mouth+7.40,jack_z-2.06,5.4,11.7,4.14,.44)
jack_sleeve=cyl(jack_x,jack_mouth,jack_z,1.93,1.55,(0,1,0))
jack_bore=cyl(jack_x,jack_mouth-.04,jack_z,1.72,12.2,(0,1,0))
jack_housing=jack_housing.cut(jack_bore)
jack_sleeve=jack_sleeve.cut(jack_bore)
link_socket=link_profile(link_mouth+.18,7.25,-.35)
link_socket=link_socket.cut(link_profile(link_mouth+.13,6.86,-.63))
link_x=xcoord(178.535)
link_mount=box(link_x,link_mouth+6.0,bottom_z(528.50)-.35,8.7,2.38,
               -.73-(bottom_z(528.50)-.35),.24)
for occupied in [usb_outer,jack_housing,jack_sleeve,jack_bore,link_mount]:
    pcb=pcb.cut(occupied)
for name,x in optical_windows:
    device=box(x,bottom_y+2.42,usb_z-.79,1.70,1.35,1.60,.18)
    pcb=pcb.cut(device)
    add(name+' package',device,'Graphite','Logic board')
    add(name+' window',cyl(x,bottom_y+.12,usb_z,.70,1.60,(0,1,0)),
        'Silicone' if name.startswith('Indicator') else 'Glass','Front housing')
add('USB-C receptacle',usb_shell,'Nickel','Logic board')
add('USB-C contact tongue',rounded_port(0,usb_z,usb_mouth+.66,6.05,.74,5.57,.25),
    'Graphite','Logic board')
# The two staggered rows sit on opposite faces of the USB-C dielectric tongue.
for side,label in [(1,'upper'),(-1,'lower')]:
    pads=[]
    for pin in range(12):
        lead=(1.03 if pin in (0,3,8,11) else 1.34)
        length=4.95-lead
        pads.append(box((pin-5.5)*.50/CALIBRATION,usb_mouth+lead+length/2,
                        usb_z+(.37 if side>0 else -.407),.23,length,.037,.08))
    add('USB-C '+label+' contact row',cq.Compound.makeCompound(pads),'Gold','Logic board')
add('Audio jack housing',jack_housing,'Graphite','Logic board')
add('Audio jack mouth',jack_sleeve,'Graphite','Logic board')
jack_leaf=box(jack_x,jack_mouth+6.0,jack_z-1.76,.83,6.3,.23,.20).intersect(jack_bore)
add('Audio jack contact spring',jack_leaf,'Nickel','Logic board')
add('Link socket shield',link_socket,'Nickel','Logic board')
add('Link socket mount',link_mount,'Graphite','Logic board')
link_tongue=rounded_port(link_x,bottom_z(535.87),link_mouth+1.02,5.95,1.32,5.96,.12)
add('Link contact tongue',link_tongue,'Graphite','Logic board')
# Three contacts on each face of the link-port key.
for face in [-1,1]:
    for i in range(3):
        add('Link contact '+str(1+i+(3 if face>0 else 0)),
            box(link_x+(i-1)*1.56,link_mouth+3.64,
                bottom_z(535.87)+(.66 if face>0 else -.73),.47,4.1,.07,.08),'Gold','Logic board')
# The side-entry card carrier is centered on the drawn slot.
sd_y=ycoord(113.1)
sd_socket_body=box(34.51,sd_y,-1.14,14.2,12.46,1.81,.31)
sd_void=box(35.10,sd_y,-.89,14.88,11.22,1.36,.17)
pcb=pcb.cut(sd_socket_body).cut(sd_void)
sd_socket=sd_socket_body.cut(sd_void).cut(front)
add('microSD socket',sd_socket,'Nickel','Logic board')
add('Main PCB',pcb,'PCB','Logic board')
for nm,u,v,w,l,h in [('Cyclone V FPGA',500,299,22.1,23,1.55),('Memory IC 1',465,523,12,7.8,.92),('Memory IC 2',631,523,12,7.8,.92),('Video IC',760,747,11.5,11.5,.85),('Audio controller',467,912,11.1,11.3,.85)]:
    x,y=board_point(u,v);component=box(x,y,.36,w,l,h,.27)
    add(nm,component,'Nickel' if 'socket' in nm or 'USB' in nm else 'Graphite','Logic board')
for nm,x,y in [('D-pad membrane',dx,dy),('Action membrane',xcoord(286.87),dy)]:
    pad=cyl(x,y,2.85,10.85,.34)
    for xx,yy in [(0,7.95),(0,-7.95),(7.95,0),(-7.95,0)]:pad=pad.fuse(cyl(x+xx,y+yy,2.15,2.55,.73))
    pad=pad.cut(front)
    add(nm,pad,'Silicone','Membranes')
add('System key membrane',box(0,ycoord(371.6),2.08,22,4.9,.97,2.4),'Silicone','Membranes')
# Rear plate seats inside the front shell return. Only the local battery guards project.
back=box(0,0,-5.34,WIDTH-2*WALL-.18,142.08,1.55,3).cut(link_clearance).cut(link_skirt).cut(link_mount)
for x in [-32,32]:
    back=back.cut(box(x,46.0,-5.40,1.0,50,.42,.24))
for x in [-38.2,38.2]:
    guard=box(x,-33,-11.0,1.0,50.2,5.82,.42)
    for yy in [-47.0,-18.0]:
        guard=guard.cut(box(x,yy,-11.2,2,4.7,2.1,.2))
    back=back.fuse(guard)
for yy in [-58.55,-7.45]:
    back=back.fuse(box(0,yy,-7.25,76.5,.92,2.05,.34))
back=back.cut(path_solid('M582.35,130.58',-5.40,.38,584.37))
# Rectangular pockets expose the pair of shoulder switch positions.
for side in [-1,1]:back=back.cut(box(side*36,17.28,-5.5,5.1,5.7,2,.62))
back=back.cut(box(0,11.2,-5.6,60.05,19.45,2.5,.50))
for xx in [-31.55,31.55]:
    for yy in [-63.73,-2.52]:back=back.cut(cyl(xx,yy,-5.5,1.29,2))
add('Flush back shell',back,'Smoke','Back housing')
# Rounded side returns are on the removable cover. The midframe remains flat.
# The bottom-view quarter rounds and the rear-view lower corner radii nearly match.
cover_bottom=FACE_Z-SHELL_DEPTH_MM/CALIBRATION
skin=1.22
lip=-5.40
xmin=(100.61-218.415)*SCALE
xmax=-xmin
ymin=ycoord(407.40)
ymax=ycoord(151.87)
# The two radii belong to perpendicular drawing views. First shape the
# rear elevation, then roll the two sides and bottom into the back face.
cover_roll=13.19*SCALE
cover_plan_radius=13.75*SCALE
def cover_blank(inset):
    base_z=cover_bottom+inset
    top_z=lip+(1.0 if inset else 0)
    left,right=xmin+inset,xmax-inset
    bottom,top=ymin+inset,ymax-inset
    blank=box(0,(bottom+top)/2,base_z,right-left,top-bottom,top_z-base_z)
    lower_corners=[e for e in blank.Edges() if abs(e.Center().y-bottom)<1e-6
                   and abs(e.Center().z-(base_z+top_z)/2)<1e-6]
    blank=blank.fillet(cover_plan_radius-inset,lower_corners)
    rear_edges=[e for e in blank.Edges() if abs(e.Center().z-base_z)<1e-6
                and e.Center().y<top-.01]
    blank=blank.fillet(cover_roll-inset,rear_edges)
    # The end facing the cartridge is stepped in the rear elevation. It has
    # no full-width roll; the shoulder caps have their own edge profiles.
    for side in [-1,1]:
        notch=box(side*((670.57-584.37)*SCALE+10-inset),
                  ycoord(170.03)+10-inset,base_z-.2,20,20,14,1.81/CALIBRATION+inset)
        blank=blank.cut(notch)
    return blank
cover=cover_blank(0).cut(cover_blank(skin))
# Cartridge mouth opens horizontally across the cover's top return.
# The cover spans the socket. Only its top return opens to receive the cart.
socket_face_z = cover_bottom + .79
cover=cover.cut(box(0,11.6,socket_face_z-.07,60.08,20.05,12,.60))
for xx in [-31.55,31.55]:
    for yy in [-63.73,-2.52]:
        cover=cover.fuse(ring(xx,yy,cover_bottom+.45,2.55,1.22,lip-cover_bottom-.55))
# Shallow molded grip channels.
for i in range(16):
    yy=ycoord(225.62+9.89*i);cover=cover.cut(box(0,yy,cover_bottom-.02,76.2,.70,.43,.29))
# The visible hole is taken from the rear elevation. The seat depth is
# estimated from the teardown; the Torx face sits below the exterior.
head_recess=lip-cover_bottom-2*skin-.79/CALIBRATION
head_thickness=.79/CALIBRATION
seat_z=cover_bottom+head_recess+head_thickness
for xx in [-31.55,31.55]:
    for yy in [-63.73,-2.52]:
        cover=cover.cut(cyl(xx,yy,cover_bottom-.1,6.01*SCALE,seat_z-cover_bottom+.1))
cover_offset=cover_bottom+16.05
# Embossed Analogue mark above the grip lines.
mark_y=ycoord(195)
logo=box(2.35,mark_y,-16.175,6.65,15.4,.31,3.25).rotate((2.35,mark_y,0),(2.35,mark_y,1),30)
logo=logo.fuse(cyl(-4.55,ycoord(208.4),-16.2,3.17,.32))
cover=cover.fuse(logo.translate((0,0,cover_offset)))
# The original-style link plug straddles the front rim and the return of the cover.
cover=cover.cut(link_profile(link_mouth-.1,2.55,.12)).cut(link_clearance)
# The plastic-unit photo shows a horizontal switch daughterboard with a low
# crossbar, two broad ears and holes surrounding the cover screw posts.
bridge=box(0,-1.40,-8.9,81.1,5.15,.85,.9)
for side in (-1,1):
    bridge=bridge.fuse(box(side*35.62,4.50,-8.9,9.86,15.80,.85,1.02))
    bridge=bridge.fuse(cyl(side*31.55,-2.52,-8.9,3.65,.85))
    bridge=bridge.cut(cyl(side*31.55,-2.52,-9.1,2.75,1.53))
    for xx,yy in [(38.55,1.0),(38.55,6.7),(33.42,3.75)]:
        bridge=bridge.cut(cyl(side*xx,yy,-9.1,.50,1.53))
cover=cover.cut(bridge)
add('Li-ion battery pack',box(0,-33,-13.73,75,49.1,8.27,1.45),'Graphite','Battery')
add('Battery label',box(0,-32.5,-13.78,70.8,44.7,.048,.85),'Graphite','Battery')
add('Battery flex tail',box(-10,-61.31,-8.8,6.7,7.45,.25,.6),'Flex','Battery')
# Rear plastic teardown: socket spans about two-thirds of the shell width.
# The leading cartridge edge seats in a top-entry channel above the pin tails.
# In the teardown the moulding has a tapered entrance face, a recessed
# central panel, raised end cheeks and a heavier transverse heel. The outer
# face clears the removable cover while the insertion channel stays fixed.
cartridge=box(0,11.2,socket_face_z+.04,59.6,19.0,-.73-(socket_face_z+.04),.52)
cartridge=cartridge.cut(box(0,16,-14.55,58.2,17.0,9.21,.28))
cartridge=cartridge.cut(box(0,4.58,-8.2,48,6.3,7.5,.15))
def socket_relief(points, width):
    return cq.Workplane('YZ').workplane(offset=-width/2).polyline(points).close().extrude(width).val()
face=socket_face_z+.04
cartridge=cartridge.cut(socket_relief([(8.0,face-.1),(21.0,face-.1),
    (21.0,face+.32),(18.9,face+.14),(14.1,face+.14),(11.95,face+.25),(8.0,face+.25)],55.15))
for pin in range(32):
    cx=(pin-15.5)*1.5/CALIBRATION
    cartridge=cartridge.cut(box(cx,2.68,face-.03,.34,1.98,.29,.14))
for sign in (-1,1):
    clip=box(sign*28.65,17.6,face+.02,1.18,4.42,.22,.13)
    clip=clip.cut(box(sign*28.65,18.2,face-.02,.51,1.20,.34,.12))
    cartridge=cartridge.cut(clip)
    side_name='Left' if sign<0 else 'Right'
    add(side_name+' socket retainer',clip,'Nickel','Logic board')
    # The empty mouth in the plastic rear photograph shows two rounded
    # metal loops within rectangular openings, about 26 mm apart.
    mouth_x=sign*13.1
    window=box(mouth_x,19.58,face-.30,7.60,2.40,.98,.14)
    cartridge=cartridge.cut(window)
    loop_path=(cq.Workplane('XY').moveTo(-3.12,18.19).lineTo(-3.12,19.65)
               .radiusArc((-2.51,20.26),.61).lineTo(2.51,20.26)
               .radiusArc((3.12,19.65),.61).lineTo(3.12,18.19).wire())
    mouth_loop=(cq.Workplane('XZ',origin=(-3.12,18.19,0)).circle(.23).sweep(loop_path)
                .val().translate((mouth_x,0,face+.16)))
    cartridge=cartridge.cut(mouth_loop)
    add(side_name+' cartridge mouth loop',mouth_loop,'Gold','Logic board')
# Formed contact springs enter below the PCB and wipe its fingers as the
# cartridge seats. Preserve the registered contact height at the crown.
beams=[]
for i in range(32):
    cx=(i-15.5)*1.5/CALIBRATION
    beam_profile=[(1.77,-8.14),(6.53,-8.14),(7.20,-8.37),(7.75,-8.36),
                  (8.84,-7.91),(9.08,-7.86),(9.55,-7.86),(10.38,-8.06),
                  (10.30,-8.31),(9.49,-8.12),(9.13,-8.12),(8.92,-8.17),
                  (7.81,-8.62),(7.14,-8.64),(6.48,-8.40),(1.77,-8.40)]
    wire=cq.Workplane('YZ').workplane(offset=cx-.275)
    beam=wire.polyline(beam_profile).close().extrude(.55).val()
    tail=box(cx,.86,-2.95,.56,1.68,2.22,.08)
    riser=box(cx,1.84,-8.39,.55,.33,5.65,.07)
    contact=beam.fuse(riser).fuse(tail)
    beams.append(contact)
cartridge=cartridge.cut(cq.Compound.makeCompound(beams))
add('Cartridge connector',cartridge,'Graphite','Logic board')
for i,contact in enumerate(beams):
    add(f'Cart contact {i+1:02}',contact,'Gold','Logic board')
add('Shoulder switch PCB',bridge,'PCB','Rear switches')
# Intersect the rear elevation and the orthogonal side elevation of the cap.
# The SVG supplies only the top/outside of the side profile as part of a
# longer silhouette. Close it with the adjoining cap/cover seam in that view.
rear_key=path_solid('M467.51,166.73',cover_bottom,12,584.37)
side_outline=('M24.49,151.84v-1.95c0-.75-.61-1.36-1.36-1.36H7.1'
              'c-3.77,0-6.82,3.05-6.82,6.82v9.96c0,.76.62,1.38,1.38,1.38'
              'h19.01c2.11,0,3.82-1.71,3.82-3.82Z')
paths.append(side_outline)
side_key=path_solid('M24.49,151.84',0,90,.28).rotate((0,0,0),(0,1,0),-90).translate((45,0,cover_bottom))
# Continue the cover's XZ cross-section through the shoulder openings.
# The two side fillets share the cover's radius, center and tangent planes.
key_envelope=box((xmin+xmax)/2,16,cover_bottom,xmax-xmin,28,lip-cover_bottom)
roll_edges=[e for e in key_envelope.Edges()
            if abs(e.Center().z-cover_bottom)<1e-6 and abs(e.Length()-28)<1e-6]
key_envelope=key_envelope.fillet(cover_roll,roll_edges)
key_blank=rear_key.intersect(side_key).intersect(key_envelope)
for side,label in [(-1,'L'),(1,'R')]:
    xx=side*36.15
    axis_z=-11.38
    cap=key_blank if side<0 else key_blank.mirror('YZ')
    # The downward-facing opening, central stem and paired hooked cheeks
    # are visible on the loose plastic cap. Their hidden depths are estimates.
    cap=cap.cut(box(xx,12.70,axis_z-2.40,7.65,9.70,4.80,.28))
    stem=cyl(xx,11.38,axis_z,.95,6.30,(0,1,0))
    cap=cap.fuse(stem)
    for off in (-3.5,3.5):
        leg=box(xx+off,13.35,axis_z-1.88,.92,6.10,3.76,.20)
        hook=box(xx+off-(.30 if off>0 else -.30),10.61,axis_z-1.88,1.28,.62,3.76,.14)
        cap=cap.fuse(leg).fuse(hook)
    # An edge-actuated switch is mounted below the stem. Preserve a pair
    # of visible solder feet and a central plunger directed towards the cap.
    switch=box(xx,8.25,-12.05,5.74,3.67,3.15,.38)
    switch=switch.fuse(box(xx,10.59,axis_z-.64,2.06,1.14,1.28,.17))
    for off in (-2.89,2.89):
        switch=switch.fuse(box(xx+off,8.25,-9.26,.94,2.17,.36,.10))
    add(label+' tact switch',switch,'Nickel','Rear switches')
    # The return spring surrounds the stem along the longitudinal button stroke.
    # A fixed spring seat bears on the inside of the cover. Its bore
    # clears the stem throughout the approach to the switch.
    seat=cyl(xx,11.47,axis_z,2.19,.585,(0,1,0)).cut(cyl(xx,11.43,axis_z,1.12,.69,(0,1,0)))
    web=box(xx,11.76,cover_bottom+skin-.12,1.80,.50,axis_z-1.6-(cover_bottom+skin-.12),.08)
    cover=cover.fuse(web).fuse(seat)
    helix=cq.Wire.makeHelix(.64,5.20,1.65)
    spring=(cq.Workplane('XZ').center(1.65,0).circle(.145).sweep(cq.Workplane(obj=helix))
            .val().rotate((0,0,0),(1,0,0),-90).translate((xx,12.20,axis_z)))
    add(label+' return spring',spring,'Nickel','Shoulders')
    add(label+' shoulder',cap,'Smoke','Shoulders')
    cover=cover.cut(cap.fuse(cap.translate((0,-.45,0)))).cut(switch).cut(spring)
add('Ribbed battery cover',cover,'Smoke','Cover')
for xx in [-31.55,31.55]:
    for yy in [-63.73,-2.52]:
        head_z=cover_bottom+head_recess
        screw=cyl(xx,yy,head_z,1.73,head_thickness)
        screw=screw.fuse(cyl(xx,yy,seat_z-.02,1.01,13.4/CALIBRATION-head_thickness+.02))
        lobes=[(xx+(1.02 if i%2==0 else .69)*math.cos(i*math.pi/6),
                yy+(1.02 if i%2==0 else .69)*math.sin(i*math.pi/6)) for i in range(12)]
        screw=screw.cut(prism(lobes,head_z-.02,.51))
        add('Cover screw '+('L' if xx<0 else 'R')+(' lower' if yy<-10 else ' upper'),screw,'Black oxide','Fasteners')
# Cartridge and card dimensions are in physical mm. Pocket features above are
# expressed in the assembly's pre-calibration coordinate frame.
mm=1/CALIBRATION
gba_min_y=8.4
gba_pcb_z=-7.82
gba_min_z=-14.49
gba_max_z=gba_min_z+9*mm
def pak_shape(points,z,height,radius=0):
    shape=prism([(x*mm,gba_min_y+y*mm) for x,y in points],z,height)
    if radius:
        shape=cq.Workplane(obj=shape).edges('|Z').fillet(radius*mm).val()
    return shape
# The wide pull lip at the top captures the asymmetric GBA silhouette.
pak_profile=[(-28.4,0),(28.4,0),(28.4,26.8),(30,27.1),(30,35),
             (-30,35),(-30,27.1),(-28.4,26.8)]
seam_z=gba_min_z+5.72*mm
pak_front=pak_shape(pak_profile,gba_min_z,seam_z-gba_min_z,0.52)
pak_rear=pak_shape(pak_profile,seam_z+.055,gba_max_z-seam_z-.055,.52)
# Hollow shell with an open insertion end and separate front and back walls.
cavity=box(0,gba_min_y+15.15*mm,gba_min_z+1.08*mm,54.6*mm,35.0*mm,
           6.81*mm,.56*mm)
pak_front=pak_front.cut(cavity)
pak_rear=pak_rear.cut(cavity)
label_y=gba_min_y+15.4*mm
label_floor=gba_min_z+.22*mm
pak_front=pak_front.cut(box(0,label_y,gba_min_z-.05,44.75*mm,21.75*mm,.22*mm+.05,1.1*mm))
# Top pulling flange has a shallow, rounded name panel and side grip channels.
grip_y=gba_min_y+30.65*mm
pak_front=pak_front.cut(box(0,grip_y,gba_min_z-.05,40.5*mm,5.2*mm,.20*mm+.05,2.55*mm))
header=(cq.Workplane('XY').text('GAME BOY ADVANCE',3.18*mm,.145*mm,combine=False,
                                font='Arial',kind='bold').val()
        .rotate((0,0,0),(0,1,0),180).translate((0,grip_y,gba_min_z+.21*mm)))
pak_front=pak_front.fuse(header)
for x in (-24.5,24.5):
    for y in (29.2,30.7,32.2):
        pak_front=pak_front.cut(box(x*mm,gba_min_y+y*mm,gba_min_z-.03,5.5*mm,.52*mm,.28*mm,.23*mm))
screw_y=gba_min_y+11*mm
pak_rear=pak_rear.cut(cyl(0,screw_y,gba_max_z-.78*mm,2.46*mm,1.0*mm))
pak_rear=pak_rear.cut(cyl(0,screw_y,seam_z,1.04*mm,gba_max_z-seam_z+.1))
pak_front=pak_front.fuse(ring(0,screw_y,gba_min_z+.9*mm,2.13*mm,.87*mm,
                              seam_z-gba_min_z-.90*mm))
# Interior alignment ribs and a slotted board support on either side of the card.
for sign in [-1,1]:
    rib_x=sign*26.40*mm
    for rib_y in (8.2,23.5):
        pak_front=pak_front.fuse(box(rib_x,gba_min_y+rib_y*mm,gba_min_z+mm,
                                     1.55*mm,2.2*mm,gba_pcb_z-gba_min_z-mm,.18*mm))
    pak_rear=pak_rear.fuse(box(sign*27.1*mm,gba_min_y+16.2*mm,gba_pcb_z+.8*mm,
                               1.25*mm,17.4*mm,gba_max_z-gba_pcb_z-1.8*mm,.17*mm))
add('GBA label shell',pak_front,'Smoke','GBA cartridge')
add('GBA screw shell',pak_rear,'Smoke','GBA cartridge')
add('GBA printed label',box(0,label_y,label_floor-.11*mm,44.4*mm,21.4*mm,.11*mm,1.0*mm),
    'Nickel','GBA cartridge')
gba_pcb=pak_shape([(-25.5,.26),(25.5,.26),(26.9,1.71),(26.9,28.8),
                   (24.7,31.0),(-24.7,31.0),(-26.9,28.8),(-26.9,1.71)],gba_pcb_z,.8*mm)
gba_pcb=gba_pcb.cut(cyl(0,screw_y,gba_pcb_z-.1,2.28*mm,1.1))
# Plated through vias, including the fan-out above the edge connector.
via_positions=[((i-15.5)*1.50,5.57+.47*(i%3)) for i in range(32)]
via_positions += [(x,y) for x in [-23.6,23.7] for y in (10,14,18,22,26)]
holes=[];annuli=[]
for x,y in via_positions:
    xp,yp=x*mm,gba_min_y+y*mm
    holes.append(cyl(xp,yp,gba_pcb_z-.07,.15*mm,.95*mm))
    for z in (gba_pcb_z-.024,gba_pcb_z+.8*mm):
        annuli.append(ring(xp,yp,z,.33*mm,.15*mm,.024))
gba_pcb=gba_pcb.cut(cq.Compound.makeCompound(holes))
add('GBA plated via lands',cq.Compound.makeCompound(annuli),'Gold','GBA cartridge')
add('GBA cartridge PCB',gba_pcb,'PCB','GBA cartridge')
# AGB Game Pak: 32 edge contacts and a 0.8 mm FR-4 PCB.
fingers=[]
for i in range(32):
    length=4.85 if i in (0,31) else 4.53
    fingers.append(box((i-15.5)*1.50*mm,gba_min_y+(.32+length/2)*mm,
                       gba_pcb_z-.04,.99*mm,length*mm,.04,.1*mm))
add('GBA edge contacts',cq.Compound.makeCompound(fingers),'Gold','GBA cartridge')
# E03-family visual layout: U1 is a 44-lead mask ROM; U2 is an 8-lead serial EEPROM.
# Chip markings and routing represent the fictional Kestrel Run cartridge.
for name,x,y,w,l,h,count,pitch in [
    ('Mask ROM',-12.3,17.5,14.5,9.7,1.25,44,.635),
    ('Save memory',15.2,19.5,5.0,3.9,1.10,8,1.27)]:
    xp,yp=x*mm,gba_min_y+y*mm
    base=gba_pcb_z-(h+.15)*mm
    chip=box(xp,yp,base,w*mm,l*mm,h*mm,.18*mm)
    chip=chip.cut(cyl(xp+(w/2-.85)*mm,yp+(l/2-.85)*mm,base-.01,.33*mm,.105*mm))
    add('GBA '+name,chip,'Graphite','GBA cartridge')
    leads=[];lands=[]
    for row in (-1,1):
        for pin in range(count//2):
            px=xp+(pin-(count//2-1)/2)*pitch*mm
            edge=yp+row*l*mm/2
            section=[(edge+row*a*mm,gba_pcb_z+b*mm) for a,b in
                     [(0,-.82),(.33,-.82),(.63,-.18),(1.15,-.18),
                      (1.15,-.06),(.54,-.06),(.24,-.70),(0,-.70)]]
            lead=cq.Workplane('YZ').workplane(offset=px-.12*mm).polyline(section).close().extrude(.24*mm).val()
            leads.append(lead)
            lands.append(box(px,edge+row*.90*mm,gba_pcb_z-.06*mm,
                             .42*mm,.95*mm,.06*mm,.07*mm))
    add('GBA '+name+' leads',cq.Compound.makeCompound(leads),'Nickel','GBA cartridge')
    add('GBA '+name+' solder pads',cq.Compound.makeCompound(lands),'Nickel','GBA cartridge')
for ref,x,y in [('C1',-21.8,14),('C2',-3.4,21.3),('C3',10.5,20.2),('R1',13.6,13.6)]:
    xp,yp=x*mm,gba_min_y+y*mm
    add('GBA '+ref,box(xp,yp,gba_pcb_z-.58*mm,1.08*mm,.83*mm,.55*mm,.06*mm),
        'Flex' if ref.startswith('C') else 'Graphite','GBA cartridge')
    ends=[box(xp+sign*.675*mm,yp,gba_pcb_z-.58*mm,.27*mm,.86*mm,.58*mm,.04*mm)
          for sign in (-1,1)]
    add('GBA '+ref+' terminations',cq.Compound.makeCompound(ends),'Nickel','GBA cartridge')
tests=[cyl(x*mm,gba_min_y+y*mm,gba_pcb_z-.03,.72*mm,.03)
       for x,y in [(3.1,25.9),(5.2,25.9),(7.3,25.9),(9.4,25.9)]]
add('GBA test lands',cq.Compound.makeCompound(tests),'Gold','GBA cartridge')
head_z=gba_max_z-.78*mm
pak_screw=cyl(0,screw_y,head_z,2.18*mm,.55*mm)
pak_screw=pak_screw.fuse(cyl(0,screw_y,seam_z-.81*mm,.80*mm,head_z-seam_z+.81*mm))
for angle in range(0,360,120):
    slot=box(0,screw_y+.52*mm,head_z+.29*mm,.41*mm,1.46*mm,.45*mm,.07)
    pak_screw=pak_screw.cut(slot.rotate((0,screw_y,0),(0,screw_y,1),angle))
add('GBA tri-point screw',pak_screw,'Nickel','GBA cartridge')

# Kingston industrial microSDHC mechanical drawing, Appendix p.24. At full
# insertion the outside edge is just inside the Pocket's right side.
def sd_xy(length,width):
    return (42.69-(15-length)*mm,sd_y+(width-5.5)*mm)
sd_outline=[(0,.6),(.6,0),(7.9,0),(9.2,1.30),(9.8,1.30),(10.20,.62),
            (11.40,.62),(11.40,0),(15,0),(15,11),(0,11)]
sd_profile=[sd_xy(u,v) for u,v in sd_outline]
sd_base=-.77
sd=prism(sd_profile,sd_base,.73*mm)
sd=cq.Workplane(obj=sd).edges('|Z').fillet(.14*mm).val()
# Raised trailing lip permits a fingernail to engage the card.
lip_x,_=sd_xy(14.22,5.5)
sd=sd.fuse(box(lip_x,sd_y,sd_base+.70*mm,1.56*mm,10.88*mm,.30*mm,.22*mm))
add('microSD card',sd,'Graphite','microSD card')
sd_pads=[]
for i in range(8):
    length=3.7 if i in (2,5) else 3.32
    x,y=sd_xy(.45+length/2,1.8+i*1.1)
    sd_pads.append(box(x,y,sd_base-.025,length*mm,.80*mm,.025,.10*mm))
add('microSD contacts',cq.Compound.makeCompound(sd_pads),'Gold','microSD card')

assembly=cq.Assembly(name='Analogue Pocket')
for name,shape,mat,group in parts:assembly.add(shape,name=name,color=cq.Color(*colors[mat]))
assembly.export(str(OUT/'Analogue Pocket.step'))
parser=argparse.ArgumentParser();parser.add_argument('--mesh-cache');args=parser.parse_args()
if args.mesh_cache:
    with gzip.open(args.mesh_cache,'wt') as f:
        data=[]
        for name,shape,mat,group in parts:
            vs,fs=shape.tessellate(.045,.13)
            data.append([name,mat,group,[list(v.toTuple()) for v in vs],fs])
        json.dump(data,f,separators=(',',':'))
print(f'{len(parts)} valid CAD parts')
