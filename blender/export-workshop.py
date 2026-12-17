"""Export each model hierarchy at its own origin without saving changes."""
import bpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
for name,slug in [('Courier','courier'),('Gull','gull'),('MoonGate','moon_gate')]:
    bpy.ops.object.select_all(action='DESELECT')
    owner=bpy.data.objects[name]
    pos=owner.location.copy()
    owner.location=(0,0,0)
    for o in [owner,*owner.children_recursive]:o.select_set(True)
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(root/'assets'/(slug+'.glb')),export_format='GLB',export_yup=True,use_selection=True,export_animations=False)
    owner.location=pos

