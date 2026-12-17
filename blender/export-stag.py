from pathlib import Path
import bpy
root=Path(__file__).resolve().parents[1]
bpy.ops.export_scene.gltf(filepath=str(root/'assets'/'bramble.glb'),export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True)
