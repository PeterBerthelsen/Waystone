"""Make an editable action reel from a baked Waystone GLB in a disposable background process."""
from pathlib import Path
import math, sys
import bpy
from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError("Use Blender in background mode on an isolated scene.")
src = Path(sys.argv[sys.argv.index("--")+1]).resolve()
dst = src.with_suffix(".blend")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 60
scene.render.resolution_x = scene.render.resolution_y = 960
scene.render.resolution_percentage = 100
scene.render.engine = 'BLENDER_EEVEE'
bpy.ops.import_scene.gltf(filepath=str(src))
order = [name for name in ('Idle','Walk','Run','Jump','React','Wave','Bow') if name in bpy.data.actions]
assert order
starts = {}
frame = 1
for name in order:
    starts[name] = frame
    scene.timeline_markers.new(name, frame=frame)
    frame += math.ceil(round(bpy.data.actions[name].frame_range[1],3)) + 12
for obj in list(scene.objects):
    ad = obj.animation_data
    if not ad: continue
    ad.action = None
    for track in ad.nla_tracks:
        strip = track.strips[0]
        assert track.name in starts
        duration = strip.frame_end - strip.frame_start
        strip.frame_end = starts[track.name] + duration
        strip.frame_start = starts[track.name]
        strip.repeat = 1.0
        strip.scale = 1.0
        strip.extrapolation = 'NOTHING'
        track.mute = False

def face(o, target):
    o.rotation_euler = (Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(3.7,-7.2,2.35))
camera = bpy.context.object
camera.data.type='ORTHO'
camera.data.ortho_scale = 3.25
face(camera,(0,0,1.17))
scene.camera=camera
for loc,power,tint in [((-3,-4,5),540,(1,.87,.71)),((4,-1,3),290,(.75,.9,1)),((1,3,4),650,(.92,1,1))]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    obj=bpy.context.object
    obj.data.energy=power
    obj.data.color=tint
    obj.data.shape='DISK'
    obj.data.size=3.5
    face(obj,(0,0,1))
bpy.ops.mesh.primitive_plane_add(size=60)
floor=bpy.context.object
floor.name='Review floor'
m=bpy.data.materials.new('Slate')
m.diffuse_color=(.12,.2,.27,1)
floor.data.materials.append(m)
scene.frame_start=1
scene.frame_end=frame-12
scene.frame_set(1)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.region_3d.view_perspective='CAMERA'
        space.overlay.show_overlays=False
        space.shading.color_type='VERTEX'
bpy.ops.object.select_all(action='DESELECT')
body=bpy.data.objects['Body']
body.select_set(True)
bpy.context.view_layer.objects.active=body
if 'Jump' in starts:
    scene.frame_set(starts['Jump']+round(bpy.data.actions['Jump'].frame_range[1]*.5))
    assert body.location.z>.56, body.location
    scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
print("Motion reel", dst.name, starts)
