"""Headless Blender compiler. Only numeric plans reach the mesh and pose helpers."""

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from courses import valid

src, out = [Path(p).resolve() for p in sys.argv[sys.argv.index("--") + 1 :]]
spec = json.loads(src.read_text())
design, clip = spec["model"], spec["rig"]
assert valid("model", design) and valid("rig", clip)
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start = 0
scene.frame_end = clip["frames"]


def rgb(col):
    return tuple((int(col[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def paint(name, hex, metal=0, rough=0.36):
    m = bpy.data.materials.new(name)
    m.diffuse_color = rgb(hex)
    m.use_nodes = True
    n = m.node_tree.nodes.get("Principled BSDF")
    for k, v in [("Base Color", rgb(hex)), ("Metallic", metal), ("Roughness", rough)]:
        n.inputs[k].default_value = v
    return m


color, shade = {
    "jade": ("239A96", "135266"),
    "coral": ("E35B46", "812F45"),
    "indigo": ("4B78DC", "263571"),
    "honey": ("E49322", "884626"),
}[design["paint"]]
shell = paint("Enamel", color, 0.17, 0.26)
edge = paint("Shadow enamel", shade, 0.2, 0.32)
brass = paint("Satin brass", "F6B553", 0.65, 0.25)
ivory = paint("Porcelain", "FFE9C1", 0.06, 0.32)
black = paint("Ink", "131B35", 0.3, 0.22)
bronze = paint("Aged copper", "A9522B", 0.62)
teal = paint("Seaglass", "6CF4D8", 0.25, 0.16)
bright = paint("Catchlight", "FFFFFF")
x, y, h = [v / 100 for v in design["body"]]
z = h + 0.125
hz = z + h * 0.84
r = 0.36 + x * 0.13
body = "Body"
head = "Head"
bones = {body: (0, 0, 0.1), head: (0, 0, hz - 0.19)}
meshes = []


def bind(ob, mat, bone, name):
    ob.name = name
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.vertex_groups.new(name=bone).add(
        list(range(len(ob.data.vertices))), 1, "REPLACE"
    )
    meshes.append(ob)
    return ob


def oval(name, at, size, m, bone=body, tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, location=at)
    o = bpy.context.object
    o.scale = size
    o.rotation_euler.y = tilt
    return bind(o, m, bone, name)


def ring(name, at, rad, width, m, bone=body, flat=False):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=rad,
        minor_radius=width,
        major_segments=36,
        minor_segments=8,
        location=at,
        rotation=(0 if flat else math.pi / 2, 0, 0),
    )
    return bind(bpy.context.object, m, bone, name)


def tip(name, at, rad, height, m, bone, tilt):
    bpy.ops.mesh.primitive_cone_add(
        vertices=10,
        radius1=rad,
        radius2=0.006,
        depth=height,
        location=at,
        rotation=(0, tilt, 0),
    )
    return bind(bpy.context.object, m, bone, name)


oval("Hull", (0, 0, z), (x, y, h), shell)
oval("Breast", (0, -y * 0.49, z - 0.028), (x * 0.78, y * 0.63, h * 0.88), ivory)
for j in range(3):
    for i in (-1, 0, 1):
        q = (j - 1) * 0.071
        oval(
            "Breast inlay",
            (i * 0.104, -y * 1.025 + (i * i) * 0.027 + q * q, z - 0.105 + q),
            (0.053, 0.019, 0.075),
            brass if i == 0 else edge,
            body,
            -i * 0.26,
        )
ring("Brass collar", (0, 0, hz - 0.175), x * 0.79, 0.033, brass, body, True)
oval("Cowl", (0, 0, hz), (r, r * 0.85, 0.328), shell, head)
oval("Mechanism", (0, -y * 1.055, z + 0.038), (0.137, 0.057, 0.137), edge)
ring("Clock rim", (0, -y * 1.18, z + 0.038), 0.119, 0.018, brass)
for i in range(12):
    a = i * math.pi / 6
    oval(
        "Index",
        (0.091 * math.sin(a), -y * 1.207, z + 0.038 + 0.091 * math.cos(a)),
        (0.007, 0.009, 0.012),
        ivory,
        body,
        a,
    )
for i in [1, -1]:
    tip(
        "Compass needle",
        (0, -y * 1.24, z + 0.038 + i * 0.039),
        0.024,
        0.081,
        teal if i == 1 else brass,
        body,
        0 if i == 1 else math.pi,
    )
oval("Hub", (0, -y * 1.27, z + 0.038), (0.018, 0.014, 0.018), brass)
for i, side in [(-1, "R"), (1, "L")]:
    a = i * 0.177
    for title, cy, rx, ry, rz, m in [
        ("Cheek", -0.222, 0.211, 0.124, 0.229, ivory),
        ("Eye bezel", -0.310, 0.167, 0.050, 0.167, edge),
        ("Lens", -0.35, 0.13, 0.057, 0.13, black),
        ("Iris", -0.392, 0.088, 0.028, 0.09, brass),
        ("Pupil", -0.409, 0.064, 0.021, 0.072, black),
    ]:
        oval(title, (a, cy, hz + 0.014), (rx, ry, rz), m, head)
    ring("Monocle", (a, -0.35, hz + 0.014), 0.144, 0.018, brass, head)
    oval(
        "Reflector", (a - 0.025, -0.43, hz + 0.057), (0.023, 0.011, 0.023), bright, head
    )
    oval("Glimmer", (a + 0.024, -0.427, hz + 0.005), (0.009, 0.006, 0.009), ivory, head)
    oval("Brow", (a, -0.30, hz + 0.176), (0.193, 0.064, 0.036), edge, head, -i * 0.25)
    if design["crest"]:
        ht = design["crest"] / 100
        tip(
            "Tuft",
            (i * r * 0.666, 0, hz + 0.19 + ht * 0.38),
            0.116,
            ht + 0.142,
            edge,
            head,
            i * 0.39,
        )
        tip(
            "Gold finial",
            (i * (r * 0.666 + 0.163 * ht), -0.018, hz + 0.193 + ht * 0.61),
            0.071,
            ht * 0.7 + 0.104,
            brass,
            head,
            i * 0.39,
        )
    oval("Ear cap", (i * (r - 0.007), 0, hz), (0.058, 0.122, 0.122), brass, head)
    oval("Ear glass", (i * (r + 0.026), 0, hz), (0.035, 0.088, 0.088), edge, head)
    for j in [-1, 0, 1]:
        oval(
            "Toe",
            (i * x * 0.48 + j * 0.062, -0.095, 0.061),
            (0.042, 0.119, 0.055),
            brass,
        )
    oval("Foot", (i * x * 0.48, -0.006, 0.108), (0.111, 0.131, 0.092), bronze)
    bone = "Wing." + side
    ax = i * x * 0.94
    bones[bone] = (ax, 0.01, z + 0.12)
    n = design["feathers"]
    for j in range(n):
        t = j / (n - 1)
        oval(
            "Pinion",
            (
                ax + i * (0.027 + 0.056 * math.sin(t * math.pi)),
                0.31 * t - 0.138,
                z - 0.055 - 0.047 * t,
            ),
            (0.073, 0.104, h * (0.66 - 0.18 * t)),
            edge if j % 2 == 0 else shell,
            bone,
            -i * 0.23,
        )
        oval(
            "Quill",
            (
                ax + i * (0.092 + 0.056 * math.sin(t * math.pi)),
                0.31 * t - 0.138,
                z - 0.113,
            ),
            (0.014, 0.017, 0.097),
            brass,
            bone,
            -i * 0.23,
        )
    oval("Shoulder", (ax, 0.002, z + 0.087), (0.155, 0.212, 0.18), shell, bone)
    oval(
        "Pivot", (ax + i * 0.139, 0.002, z + 0.105), (0.032, 0.092, 0.092), brass, bone
    )
    oval("Pin", (ax + i * 0.17, 0.002, z + 0.105), (0.018, 0.041, 0.041), teal, bone)
tip("Lower beak", (0, -0.383, hz - 0.097), 0.066, 0.138, bronze, head, math.pi)
oval("Bill", (0, -0.389, hz - 0.072), (0.067, 0.082, 0.051), brass, head)
oval("Forehead jewel", (0, -0.292, hz + 0.211), (0.037, 0.03, 0.048), teal, head)
# A single skinned mesh and a named, editable four-joint armature.
bpy.ops.object.select_all(action="DESELECT")
for m in meshes:
    m.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
mesh = bpy.context.object
mesh.name = "Pip • enamel automaton"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
arm = bpy.data.armatures.new("Pip Skeleton")
rig = bpy.data.objects.new("Pip", arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, point in bones.items():
    b = arm.edit_bones.new(name)
    b.head = point
    b.tail = Vector(point) + Vector((0, 0, 0.16))
    if name != body:
        b.parent = arm.edit_bones[body]
bpy.ops.object.mode_set(mode="OBJECT")
mesh.parent = rig
mesh.modifiers.new("Skin", "ARMATURE").object = rig
for k in range(5):
    frame = clip["frames"] * k // 4
    for name in bones:
        b = rig.pose.bones[name]
        b.rotation_mode = "XYZ"
        if name == head:
            b.rotation_euler.y = math.radians(clip["head"][k])
        if name.startswith("Wing"):
            b.rotation_euler.z = math.radians(clip["wing"][k]) * (
                1 if name.endswith("L") else -1
            )
        if name == body:
            b.location.y = 0.025 * math.sin(math.pi * k / 2) ** 2
        b.keyframe_insert(data_path="rotation_euler", frame=frame)
        b.keyframe_insert(data_path="location", frame=frame)
rig.animation_data.action.name = "Idle"
scene.frame_set(0)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=str(out / "owl.glb"),
    export_format="GLB",
    export_animations=True,
    export_skins=True,
    export_force_sampling=True,
    export_animation_mode="ACTIVE_ACTIONS",
    export_yup=True,
)
scene.world = bpy.data.worlds.new("Dusk")
scene.world.color = (0.16, 0.21, 0.27)


def look(o):
    o.rotation_euler = (
        (Vector((0, 0, 0.64)) - o.location).to_track_quat("-Z", "Y").to_euler()
    )


for p, e, size, c in [
    ((-3, -4, 5), 490, 4, (1, 0.89, 0.76)),
    ((3, -2, 2.5), 240, 3, (0.73, 0.89, 1)),
    ((0, 2, 4), 530, 2, (1, 0.77, 0.48)),
]:
    bpy.ops.object.light_add(type="AREA", location=p)
    o = bpy.context.object
    o.data.energy = e
    o.data.shape = "DISK"
    o.data.size = size
    o.data.color = c
    look(o)
bpy.ops.object.camera_add(location=(2.1, -5.9, 2.32))
cam = bpy.context.object
look(cam)
cam.data.type = "ORTHO"
cam.data.ortho_scale = 2.32
scene.camera = cam
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
bpy.context.object.data.materials.append(paint("Backdrop", "213351"))
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.render.resolution_x = 1080
scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
scene.render.filepath = "//owl.png"
scene.frame_set(clip["frames"] // 4)
bpy.ops.object.select_all(action="DESELECT")
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.wm.save_as_mainfile(filepath=str(out / "owl.blend"))
if os.environ.get("OWL_PREVIEW") == "1":
    bpy.ops.render.render(write_still=True)
