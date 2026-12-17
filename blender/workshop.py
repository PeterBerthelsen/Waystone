"""Build three original props. Coordinates use metres, Y up, nose facing +Z."""
from pathlib import Path
import sys
from math import pi, sin, cos, sqrt
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'blender'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
from sculpt import Part,parts,rgb,xyz
ink='192137';navy='293757';red='e7553d';cream='fff3db';gold='ffbb41'
aqua='37bcb6';glass='76dbe1';steel='8998ac'

def box(o,x,y,z,w,h,d,c):
    o.rings([(x,y-h/2,z,w/sqrt(2),d/sqrt(2)),(x,y+h/2,z,w/sqrt(2),d/sqrt(2))],c,4)

def beam(o,a,b,r,c,n=10):
    origin,end=xyz(a),xyz(b)
    axis=(end-origin).normalized()
    up=Vector((0,0,1)) if abs(axis.z)<.99 else Vector((0,1,0))
    u=axis.cross(up).normalized()*r
    v=axis.cross(u)
    k=len(o.v)
    for q in (origin,end):
        for j in range(n):
            t=2*pi*j/n
            o.v.append(q-o.origin+cos(t)*u+sin(t)*v)
            o.c.append(rgb(c))
    for j in range(n):
        i=k+j;l=k+(j+1)%n
        o.f.append((i,l,l+n,i+n))
    o.f.extend([tuple(reversed(range(k,k+n))),tuple(range(k+n,k+2*n))])

def wheel(o,x,y,z,r):
    sign=1 if x>0 else -1
    for start,end,width,c in [(-.085,.085,1,ink),(.084,.098,.64,steel),(.097,.108,.42,gold),(.107,.119,.19,navy)]:
        beam(o,(x+sign*start,y,z),(x+sign*end,y,z),r*width,c,16)

def pilot(o,x,y,z):
    o.oval(x,y,z,.213,.21,.21,cream)
    o.oval(x,y+.045,z+.059,.222,.128,.199,ink)
    o.oval(x-.07,y+.077,z+.244,.081,.014,.016,glass)
    for s in [-1,1]:
        o.oval(x+s*.2,y,z,.026,.07,.07,gold)

plane=Part('Courier',(0,0,0))
plane.oval(0,.68,-.07,.295,.28,1.24,red,20)
plane.oval(0,.57,-.07,.266,.188,1.15,cream,20)
plane.oval(0,.88,-.16,.245,.118,.37,ink)
pilot(Part('Driver',(0,.93,-.12),plane),0,.996,-.12)
for h,z in [(.60,.22),(1.29,.23)]:
    plane.oval(0,h,z,1.64,.071,.43,red,32)
    for s in [-1,1]:
        plane.oval(1.165*s,h+.032,z,.138,.035,.235,cream)
        plane.oval(1.165*s,h+.06,z,.08,.014,.139,gold)
for s in [-1,1]:
    for z in [.03,.41]:
        beam(plane,(s*.92,.63,z),(s*1.02,1.27,z),.025,navy)
        beam(plane,(s*.185,.78,z),(s*.365,1.265,z),.021,navy)
    beam(plane,(s*.125,.57,.44),(s*.27,.16,.4),.035,cream)
    wheel(plane,s*.32,.155,.4,.155)
plane.oval(0,.68,-1.055,.575,.043,.235,cream,16)
plane.oval(0,.865,-1.06,.056,.329,.19,red)
plane.oval(0,1.063,-1.06,.062,.044,.18,gold)
beam(plane,(0,.68,.725),(0,.68,.93),.282,navy,20)
beam(plane,(0,.68,.9),(0,.68,.97),.29,gold,20)
axle=Part('Axle',(0,.68,1.16),plane)
axle.oval(0,.68,1.16,.126,.126,.205,gold)
for s in [-1,1]:
    axle.oval(s*.278,.68,1.16,.26,.065,.04,ink)
    axle.oval(s*.469,.68,1.16,.066,.055,.045,cream)

car=Part('Gull',(0,0,0))
car.rings([(0,.15,0,.53,.92),(0,.28,0,.64,1.02),(0,.42,0,.62,.96),(0,.51,0,.50,.81)], [navy,navy,aqua,aqua], 16)
car.oval(0,.51,-.065,.401,.103,.44,ink)
car.oval(0,.445,.538,.328,.122,.462,aqua)
box(car,0,.553,.667,.11,.024,.46,cream)
box(car,0,.235,.973,.75,.115,.11,ink)
driver=Part('Pilot',(0,.65,-.121),car)
pilot(driver,0,.716,-.121)
for s in [-1,1]:
    for z in [-.547,.532]:
        wheel(car,s*.554,.217,z,.217)
    box(car,s*.382,.299,.81,.18,.106,.14,cream)
    box(car,s*.37,.334,-.82,.176,.115,.08,red)
    box(car,s*.306,.56,-.746,.054,.362,.073,navy)
    box(car,s*.455,.315,.006,.205,.14,.41,gold)
box(car,0,.73,-.789,1.25,.062,.218,aqua)
box(car,0,.764,-.78,.139,.01,.19,cream)
beam(car,(-.587,.217,0),(.587,.217,0),.043,navy)

gate=Part('MoonGate',(0,0,0))
box(gate,0,.064,0,1.985,.128,.77,navy)
box(gate,0,.14,0,1.819,.061,.69,steel)
for s in [-1,1]:
    x=.709*s
    box(gate,x,.32,0,.419,.348,.562,navy)
    box(gate,x,1.024,0,.304,1.131,.427,'49618a')
    for h in [.507,1.453]:
        box(gate,x,h,0,.376,.098,.49,gold)
    box(gate,x,1,.219,.088,.684,.033,aqua)
    box(gate,x,1.59,0,.398,.176,.615,navy)
    for q in range(3):
        box(gate,s*(.68-q*.1),1.708+.122*q,0,.378,.152,.505,steel)
    gate.oval(x,.922,.306,.103,.165,.081,gold,8)
box(gate,0,1.97,0,1.27,.175,.512,navy)
box(gate,0,2.082,0,1.45,.063,.604,gold)
gate.rings([(0,2.046,.243,.256,.137),(0,2.205,.243,.134,.118),(0,2.299,.243,.024,.072)],aqua,8)
socket=Part('DoorSocket',(0,.177,0),gate)
for i in range(6):
    box(socket,(i-2.5)*.175,.922,0,.161,1.482,.132,'314060' if i%2 else '26354e')
for h in [.313,1.512]:
    box(socket,0,h,.079,1.038,.066,.037,gold)
socket.oval(0,.944,.127,.187,.187,.057,gold)
socket.oval(0,.963,.185,.055,.066,.012,ink)
box(socket,0,.907,.187,.054,.102,.015,ink)

for part in parts:part.build()
plane.obj.location.x=-3.1
car.obj.location.x=2.65
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/Workshop.blend'),compress=True)
exec((root/'blender/export-workshop.py').read_text())

