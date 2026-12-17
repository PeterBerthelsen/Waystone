"""Re-export edits from a working copy of Cast.blend, without saving over it."""
import bpy
from pathlib import Path

root = Path(__file__).resolve().parents[1]
for name in ('fox','hare','panda'):
    bpy.ops.object.select_all(action='DESELECT')
    parts = [o for o in bpy.context.scene.objects if o.name.startswith(name+'.')]
    for o in parts:
        o.select_set(True)
        if 'joint' in o:
            o.name = o['joint']
        else:
            o.name = o.name.split('.',1)[1]
    body = bpy.data.objects['Body']
    body.location.x = 0
    bpy.ops.export_scene.gltf(
        filepath=str(root/'assets'/f'{name}.glb'),
        use_selection=True,export_format='GLB',export_yup=True,
        export_animations=False,export_cameras=False,export_lights=False)
    for o in parts:
        o.name = name+'.'+o.name
