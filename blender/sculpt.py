import bpy
from math import pi,sin,cos
from mathutils import Vector
parts=[]
def rgb(c):
    return tuple(int(c[i:i+2],16)/255 for i in (0,2,4))+(1,)
def xyz(p):
    return Vector((p[0],-p[2],p[1]))
def material(name):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    color=tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name='Color'
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.79
    tree.links.new(color.outputs['Color'],bs.inputs['Base Color'])
    return m
fur=material('Pigment')
cloth=material('Scarf')
class Part:
    def __init__(self,name,pivot,parent=None,mat=fur):
        self.name=name
        self.origin=xyz(pivot)
        self.v=[];self.f=[];self.c=[]
        self.parent=parent;self.mat=mat
        parts.append(self)
    def rings(self,rows,c,n=12):
        # Each row is centre x,y,z then elliptical width and depth radii.
        start=len(self.v)
        for j,(x,y,z,w,d) in enumerate(rows):
            for i in range(n):
                a=(i+.5)*2*pi/n
                self.v.append(xyz((x+w*sin(a),y,z+d*cos(a)))-self.origin)
                self.c.append(rgb(c if isinstance(c,str) else c[j]))
                v=start+j*n+i;u=start+j*n+(i+1)%n
                if j:self.f.append((v-n,u-n,u,v))
        self.f.extend([tuple(reversed(range(start,start+n))),tuple(range(len(self.v)-n,len(self.v)))])
    def oval(self,x,y,z,w,h,d,c,n=12,tilt=0):
        rows=[]
        for t in [-.48,-.34,-.18,0,.18,.34,.48]:
            s=sin(pi*t)
            rows.append((x+s*tilt,y+h*s,z,w*cos(pi*t),d*cos(pi*t)))
        self.rings(rows,c,n)
    def build(self):
        mesh=bpy.data.meshes.new(self.name+' mesh')
        mesh.from_pydata(self.v,[],self.f);mesh.update()
        color=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
        for v,c in zip(color.data,self.c):v.color_srgb=c
        mesh.materials.append(self.mat)
        self.obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(self.obj)
        if self.parent:self.obj.parent=self.parent.obj
        self.obj.location=self.origin-(self.parent.origin if self.parent else Vector())
        self.obj.select_set(True)

