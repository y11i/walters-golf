"""Build the original course models with Blender 3.6 in background mode.
blender -b -t 4 -P models/build.py
Y is up in the model definitions. Bake vertex colours for instanced rendering.
"""
import bpy, math, random, os
from math import sin,cos,pi
from mathutils import Vector
rand=random.Random(730)
r=rand.random
tau=2*pi
bpy.ops.wm.read_factory_settings(use_empty=True)
verts=[]; faces=[]; colors=[]; smooth=[]
def rgb(hex):
    if type(hex)!=str:return hex
    return tuple((int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4))
def tint(c,f):return tuple(min(1,v*f) for v in rgb(c))
def vertex(v,c):
    x,y,z=v;verts.append((x,-z,y));colors.append((*rgb(c),1));return len(verts)-1
def face(ids,s=False):faces.append(ids);smooth.append(s)
def save(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces);mesh.update()
    color=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
    for item,c in zip(color.data,colors):item.color=c
    for p,s in zip(mesh.polygons,smooth):p.use_smooth=s
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    verts.clear();faces.clear();colors.clear();smooth.clear()
def box(p,size,col,angle=0):
    x,y,z=p;a,b,d=[v*.5 for v in size];inds=[]
    for k in [-1,1]:
        for u,v in [(-a,-b),(a,-b),(a,b),(-a,b)]:
            inds.append(vertex((x+u*cos(angle)-v*sin(angle),y+v*cos(angle)+u*sin(angle),z+k*d),col))
    for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(2,3,7,6),(1,2,6,5),(3,0,4,7)]:face([inds[i] for i in f])
def rings(rows,n,col,s=True):
    last=None
    for x,y,z,width,depth,f in rows:
        ring=[vertex((x+width*cos(tau*j/n),y,z+depth*sin(tau*j/n)),tint(col,f)) for j in range(n)]
        if last:
            for i in range(n):face([last[i-1],ring[i-1],ring[i],last[i]],s)
        else:face(ring)
        last=ring
    face(ring[::-1])
def oval(p,scale,col,n=10):
    x,y,z=p;w,h,d=scale
    rings([(x,y+sin(a)*h,z,max(.001,cos(a))*w,max(.001,cos(a))*d,.92+.08*sin(a))
           for a in [pi*(i/(n//2)-.5) for i in range(n//2+1)]],n,col)
def rod(a,b,w,col,n=8,end=None):
    a,b=Vector(a),Vector(b);axis=(b-a).normalized();u=axis.orthogonal().normalized();v=axis.cross(u)
    l=[];h=[]
    for i in range(n):
        d=u*cos(tau*i/n)+v*sin(tau*i/n)
        l.append(vertex(a+d*w,col));h.append(vertex(b+d*(w if end==None else end),col))
    for i in range(n):face([l[i-1],l[i],h[i],h[i-1]],True)
    face(l[::-1]);face(h)
# Three gabled wings, shuttered windows and timber frame galleries.
timber='633827';edge='45271E'; plaster='FFEAC2';roof='BC4330';slate='536974'
def window(x,y,z,w=1.65):
    box((x,y,z),(w+.45,2.48,.24),edge)
    box((x,y,z+.14),(w,2.13,.15),'387088')
    box((x,y+.59,z+.23),(w-.15,.69,.05),'78B7D0')
    box((x,y,z+.25),(.1,2.15,.07),plaster);box((x,y+.21,z+.26),(w,.14,.07),plaster)
    for k in [-1,1]:
        box((x+k*(w*.5+.41),y,z+.11),(.54,2.26,.19),'2B6253')
        for i in range(5):box((x+k*(w*.5+.41),y-.86+i*.41,z+.23),(.47,.067,.08),'45836A')
    box((x,y-1.12,z+.41),(w+.57,.35,.74),timber)
    for i in range(11):oval((x+(r()-.5)*w,y-.88+r()*.24,z+.53),(.19,.18,.19),rand.choice(['CA2840','F44A56','F9D165','38783E']),6)
def wing(x,z,w,d,H):
    box((x,H/2-2,z),(w,H+4,d),plaster)
    box((x,.12,z),(w+.5,1.6,d+.44),'998476')
    front=z+d/2
    for i in range(-1,2):
        for j in range(2):
            if H>9 and j==0 and i==0:continue
            window(x+i*w*.31,2.28+j*(H*.48),front)
    for k in [-1,1]:
        for i in [.17,.48]:box((x+k*i*w,H/2,front+.18),(.27,H,.34),timber)
        # Roof fascia, individual seams and exposed rafter ends.
        pitch=.55
        box((x+k*w*.277,H+w*.138,z),(w*.67,.48,d+3.1),roof,-k*pitch)
        box((x+k*w*.277,H+w*.138-.33,front+1.4),(w*.69,.35,.45),edge,-k*pitch)
        box((x+k*w*.277,H+w*.138+.08,front+1.6),(w*.69,.18,.19),'E9844A',-k*pitch)
        for j in range(int(d)+4):
            box((x+k*w*.277,H+w*.138+.27,z-d*.5-1.3+j),(w*.67,.10,.11),'942F25',-k*pitch)
        for j in range(1,5):
            xx=x+k*j*w*.092;hh=(.50-j*.092)*w*.57
            box((xx,H+hh/2,front+.12),(.22,hh,.24),timber)
    box((x,H,front+.09),(w,.39,.42),edge)
    box((x,H*.49,front+.24),(w,.37,.54),timber)
    for k in [-1,1]:
        zz=z+k*d/2
        a,b,c=[vertex(p,plaster) for p in [(x-w*.5,H,zz),(x+w*.5,H,zz),(x,H+w*.30,zz)]]
        face([a,b,c] if k==1 else [c,b,a])
    box((x,H+w*.15,front+.15),(.39,w*.31,.25),edge)
    box((x,H*.48,front+.73),(w+.7,.22,1.58),edge)
    box((x,H*.48+1.24,front+1.45),(w+.7,.20,.25),timber)
    for j in range(28):box((x+w*(j/27-.5),H*.48+.65,front+1.45),(.17,1.19,.16),timber)
    box((x+w*.28,H+.85,z-1),(1.39,5,1.35),'AF6951');box((x+w*.28,H+3.28,z-1),(1.7,.4,1.65),edge)
wing(-11,0,11,10,7.9);wing(11,0,11,10,7.9);wing(0,1.8,12,13,9.7)
box((0,1.96,8.55),(2.7,4,.25),edge)
for k in [-1,1]:
    box((k*.64,2.1,8.78),(1.19,3.65,.26),timber)
    box((k*.64,2.7,8.94),(.86,1.77,.12),'477988')
    box((k*3.35,2.06,11.2),(.46,4.28,.46),timber)
    box((k*2,4.72,10.4),(4.57,.43,5),roof,-k*.34)
for i in range(4):box((0,.16+i*.16,12.3-i*.55),(7.8,.28,1.48),slate)
rod((0,13,1.8),(0,17.45,1.8),.075,'FDF6E3')
box((1.12,16.68,1.8),(2.27,1.42,.08),'EF302E')
box((1.12,16.68,1.86),(1.06,.28,.03),'FFFFFF')
box((1.12,16.68,1.86),(.28,1.06,.03),'FFFFFF')
save('Clubhouse')
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'equipment.py')).read())
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'player.py')).read())
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'resort.py')).read())
bpy.ops.export_scene.gltf(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'alpine.glb'),export_format='GLB',export_yup=True,export_materials='NONE',export_colors=True)
