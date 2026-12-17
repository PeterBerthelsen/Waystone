"""A skinned quadruped, in-place locomotion clips and an editable Blender armature."""
import bpy, pathlib, sys
from math import sin,cos,pi
root=pathlib.Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0,str(root/'blender'))
from sculpt import Part,parts,xyz
bpy.context.preferences.filepaths.save_version=0
coat='197677';dark='193453';light='54c4b0';cream='fff2c5';gold='faac34'
body=Part('Spine',(0,.71,0))
body.oval(0,.675,0,.293,.29,.556,coat,16)
body.oval(0,.595,.19,.239,.218,.377,cream)
body.oval(0,.73,.33,.25,.322,.216,light)
body.rings([(0,.59,.32,.169,.24),(0,.83,.39,.243,.187),(0,1.03,.46,.17,.16)],coat,14)
body.oval(0,.93,.427,.212,.064,.204,cream)
body.oval(0,.91,.62,.057,.089,.036,gold)
head=Part('Skull',(0,1,.44),body)
head.oval(0,1.169,.54,.302,.253,.288,coat,16)
head.oval(0,1.09,.743,.179,.144,.206,cream,14)
head.oval(0,1.13,.923,.093,.058,.044,dark)
head.rings([(0,1.10,.811,.008,.027),(0,1.292,.799,.055,.032),(0,1.39,.682,.02,.022)],cream)
tail=Part('Brush',(0,.791,-.44),body)
tail.rings([(0,.59,-.556,.028,.052),(0,.735,-.576,.115,.151),(0,.861,-.595,.096,.117),(0,.954,-.711,.016,.017)],[cream,light,coat,coat])
for s,k in [(-1,'L'),(1,'R')]:
    head.oval(s*.273,1.343,.456,.116,.14,.059,light,10,s*.149)
    head.oval(s*.293,1.346,.502,.073,.102,.033,cream,10,s*.106)
    head.oval(s*.194,1.21,.744,.048,.066,.045,'141b30')
    head.oval(s*.196,1.232,.783,.013,.016,.01,'ffffff')
    head.rings([(s*.14,1.33,.504,.056,.057),(s*.157,1.466,.427,.055,.051),(s*.234,1.59,.434,.044,.047),(s*.258,1.738,.399,.009,.009)],gold,8)
    head.rings([(s*.202,1.516,.424,.033,.033),(s*.331,1.574,.461,.032,.032),(s*.358,1.666,.454,.005,.005)],gold,8)
    for z,j in [(.316,'Front'),(-.317,'Back')]:
        leg=Part(j+k,(s*.161,.65,z),body)
        leg.oval(s*.161,.523,z,.127,.223,.135,coat)
        leg.rings([(s*.161,.255,z,.064,.059),(s*.161,.37,z,.104,.118),(s*.161,.54,z,.106,.112)],light,10)
        ankle=Part('Knee'+j+k,(s*.161,.32,z),leg)
        ankle.rings([(s*.161,.01,z+.018,.085,.101),(s*.161,.078,z+.024,.095,.117),(s*.161,.115,z,.069,.069),(s*.161,.301,z,.082,.084),(s*.161,.344,z,.079,.079)],[dark,dark,cream,light,light],10)
    for j in range(4):
        body.oval(s*(.276-.013*j),.755+.048*(j%2),-.026-.09*j,.017,.026,.037,cream,8)
for p in parts:p.build()
for p in parts:
    p.obj.parent=None;p.obj.location=p.origin
    group=p.obj.vertex_groups.new(name=p.name)
    group.add(list(range(len(p.v))),1,'REPLACE')
bpy.context.view_layer.objects.active=body.obj
bpy.ops.object.join()
mesh=body.obj
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.object.select_all(action='DESELECT')
arm=bpy.data.armatures.new('Bramble')
rig=bpy.data.objects.new('BrambleRig',arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig;rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for p in parts:
    b=arm.edit_bones.new(p.name)
    b.head=p.origin;b.tail=p.origin+xyz((0,.125,0))
    if p.parent:b.parent=arm.edit_bones[p.parent.name]
bpy.ops.object.mode_set(mode='OBJECT')
mesh.parent=None
mesh.modifiers.new('Skin','ARMATURE').object=rig
mesh.name='Coat'
data=rig.animation_data_create()
scene=bpy.context.scene;scene.render.fps=30
for name,length in [('Idle',60),('Walk',30),('Run',18),('Jump',24),('React',14),('Faint',30)]:
    action=bpy.data.actions.new(name)
    data.action=action
    for f in range(length+1):
        t=f/length;a=2*pi*t
        stride={'Walk':.44,'Run':.71}.get(name,0)
        for b in rig.pose.bones:
            b.rotation_mode='XYZ'
            b.rotation_euler=(0,0,0)
            b.location=(0,0,0)
            if b.name=='Spine':
                b.location.y=.014*sin(a) if name=='Idle' else .018*stride*(1-cos(a*2))
                if name=='Jump':b.location.y=.36*sin(pi*t);b.rotation_euler.x=.15*sin(a)
                if name=='React':b.rotation_euler.z=.28*sin(pi*t)
                if name=='Faint':b.rotation_euler.z=-1.42*t;b.location.y=-.38*t
            elif b.name=='Skull':b.rotation_euler.x=.062*sin(a)
            elif b.name=='Brush':b.rotation_euler.y=.46*sin(a)
            else:
                phase=a+(pi if ('Front' in b.name)==b.name.endswith('L') else 0)
                sign=1 if 'Front' in b.name else -1
                b.rotation_euler.x=stride*(sin(phase) if 'Knee' not in b.name else sign*max(0,cos(phase)))
                if name=='Jump':b.rotation_euler.x=sign*.61*sin(t*pi)
            b.keyframe_insert('rotation_euler',frame=f)
            b.keyframe_insert('location',frame=f)
    track=data.nla_tracks.new();track.name=name
    track.strips.new(name,0,action)
    data.action=None
    track.mute=True
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(root/'assets'/'bramble.glb'),export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True)
arm.display_type='STICK';rig.show_in_front=False
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active;v.shading.color_type='VERTEX';v.overlay.show_overlays=False
            v.region_3d.view_location=(0,0,.8);v.region_3d.view_distance=3.4;v.region_3d.view_rotation=(.81,.48,0,.29)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender'/'Bramble.blend'),compress=True)
