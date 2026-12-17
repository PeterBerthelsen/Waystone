"""Headless Blender authoring for the six couriers and their environment."""

import bpy, sys, math, json, os
from pathlib import Path
from math import sin, cos, pi, acos, atan2, sqrt, radians
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from courses import valid

plan, out = [Path(v).resolve() for v in sys.argv[sys.argv.index("--") + 1 :]]
plans = json.loads(plan.read_text())
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24


def mat(name, color):
    m = bpy.data.materials.new(name)
    m.diffuse_color = tuple(
        (int(color[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)
    ) + (1,)
    m.roughness = 0.69
    m.use_nodes = True
    node = m.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = m.diffuse_color
    node.inputs["Roughness"].default_value = 0.69
    return m


cream = mat("Cream", "FFF0C9")
dark = mat("Midnight", "19223A")
gold = mat("Honey", "FFBD46")
brown = mat("Leather", "763F32")
boot = mat("Boot", "3F3140")
blush = mat("Rosy", "FF936C")
mint = mat("Pistachio", "7DE3BA")
white = mat("White", "FFFFFF")
light = mat("Sandstone", "E9C591")
aqua = mat("Jade", "149B92")
coral = mat("Vermilion", "EF5946")
purple = mat("Iris", "7F60CA")
fabric = {"teal": aqua, "violet": purple, "coral": coral, "gold": gold}
fur = {
    s: mat(s, c)
    for s, c in zip(
        ["fox", "bear", "mouse", "raccoon", "rabbit", "lynx"],
        ["E36A30", "A55D36", "9E89AE", "79849B", "FAD9BA", "EBA149"],
    )
}
mats = {
    s: [mat(s + str(j), c) for j, c in enumerate(cs)]
    for s, cs in {
        "spring": ["216654", "3FA56D", "87CC63"],
        "autumn": ["AE3930", "EA7731", "FFBC35"],
        "winter": ["297489", "7EC4CB", "EBFBFF"],
        "dusk": ["503C81", "8B5BC5", "DF8EF4"],
    }.items()
}
parts = []


def add(obj, color, joint, name):
    obj.name = name
    obj.data.materials.append(color)
    if joint:
        obj.vertex_groups.new(name=joint).add(
            list(range(len(obj.data.vertices))), 1, "REPLACE"
        )
    parts.append(obj)
    return obj


def ell(pos, rad, color, joint=None, tilt=0, name="Inset", seg=12):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=seg, ring_count=max(5, seg // 2), location=pos
    )
    o = bpy.context.object
    o.scale = rad
    o.rotation_euler.y = tilt
    for f in o.data.polygons:
        f.use_smooth = True
    return add(o, color, joint, name)


def cone(pos, r, t, h, color, joint=None, tilt=0, name="Trim", n=10):
    bpy.ops.mesh.primitive_cone_add(
        vertices=n, radius1=r, radius2=t, depth=h, location=pos, rotation=(0, tilt, 0)
    )
    return add(bpy.context.object, color, joint, name)


def block(pos, dims, color, joint=None, tilt=0, name="Block"):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=(0, tilt, 0))
    o = bpy.context.object
    o.scale = dims
    return add(o, color, joint, name)


def merge(name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mesh = bpy.context.object
    mesh.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    parts.clear()
    return mesh


def export(name, animated):
    args = dict(
        filepath=str(out / (name + ".glb")),
        export_format="GLB",
        export_yup=True,
        export_animations=animated,
        export_texcoords=False,
        export_skins=animated,
        use_selection=True,
    )
    if animated:
        args.update(
            export_animation_mode="ACTIONS",
            export_force_sampling=True,
            export_frame_range=False,
        )
    bpy.ops.export_scene.gltf(**args)


def character(d):
    assert valid("cast", d)
    species = d["species"]
    color = fur[species]
    jacket = fabric[d["jacket"]]
    accent = coral if jacket != coral else aqua
    height, w = [q / 100 for q in d["body"]]
    L = 0.48 + height * 0.39
    H = 0.083 + L
    chest = H + height * 0.47
    neck = H + height * 0.9
    head = neck + 0.271
    B = "Root"
    K = "Head"
    points = {
        B: (0, 0, H),
        "Spine": (0, 0, H + 0.026),
        K: (0, 0, neck),
        "Tail": (0, 0.12, H + 0.09),
    }
    ell((0, 0, chest), (w, 0.206, height * 0.72), jacket, B, name="Tunic")
    cone((0, 0, chest - 0.04), w * 0.99, w * 0.86, height * 0.55, jacket, B)
    ell((0, 0, H + 0.012), (w * 0.9, 0.185, 0.135), dark, B)
    ell((0, 0, chest - 0.087), (w * 1.02, 0.213, 0.054), brown, B)
    block((0, -0.216, chest - 0.087), (0.092, 0.022, 0.065), gold, B)
    for z in (0.035, 0.11):
        ell((0, -0.198, chest + z), (0.021, 0.019, 0.021), gold, B)
    ell((0, 0, neck), (w + 0.042, 0.23, 0.091), accent, B, name="Collar")
    if d["gear"] == "pack":
        ell((0, 0.226, chest + 0.02), (0.221, 0.155, 0.229), brown, B, name="Satchel")
        ell((0, 0.278, chest + 0.123), (0.229, 0.138, 0.118), light, B)
        block((0, 0.413, chest + 0.05), (0.062, 0.025, 0.121), gold, B)
        for i in (-1, 1):
            ell((i * w * 0.59, -0.144, chest + 0.042), (0.041, 0.04, 0.188), brown, B)
    if d["gear"] == "scarf":
        ell((0.137, -0.196, neck - 0.041), (0.09, 0.074, 0.086), accent, B)
        ell((0.18, 0.206, neck - 0.134), (0.071, 0.069, 0.221), accent, B, -0.4)
        ell((0.112, 0.217, neck - 0.13), (0.058, 0.064, 0.16), accent, B, -0.273)
    if d["gear"] == "cape":
        cone(
            (0, 0.18, chest - 0.007), 0.296, 0.137, height + 0.022, accent, B, n=16
        ).scale.y = 0.49
        ell((0, -0.224, neck), (0.061, 0.027, 0.063), gold, B)
    width = 0.361 if species not in ("bear", "raccoon") else 0.391
    ell((0, 0, head), (width, 0.307, 0.333), color, K, name="Crown", seg=20)
    ell(
        (0, -0.107, head - 0.088),
        (width * 0.925, 0.238, 0.211),
        cream,
        K,
        name="Mask",
        seg=18,
    )
    for i in (-1, 1):
        if species in ("rabbit", "bear", "mouse"):
            tall = species == "rabbit"
            scale = 0.19 if species == "mouse" else 0.128
            ex = i * (0.167 if tall else 0.259)
            ez = head + (0.465 if tall else 0.224)
            er = (0.113 if tall else scale, 0.074, 0.327 if tall else scale)
            ell((ex, 0.022, ez), er, color, K, i * 0.18, name="Ear")
            ell(
                (ex, -0.039, ez),
                (0.67 * er[0], 0.034, 0.78 * er[2]),
                blush if species != "bear" else brown,
                K,
                i * 0.18,
            )
        else:
            cone(
                (i * 0.241, 0, head + 0.24),
                0.17,
                0.012,
                0.379,
                color,
                K,
                0.34 * i,
                "Tuft",
            )
            cone(
                (i * 0.253, -0.074, head + 0.274),
                0.102,
                0.009,
                0.209,
                dark if species == "raccoon" else brown,
                K,
                0.34 * i,
            )
            if species == "lynx":
                cone((i * 0.312, 0, head + 0.447), 0.044, 0, 0.145, dark, K, 0.4 * i)
                for v in (0, 0.064):
                    ell(
                        (i * 0.317, -0.023, head + v - 0.108),
                        (0.103, 0.076, 0.034),
                        brown,
                        K,
                        -i * 0.2,
                    )
        if species == "raccoon":
            ell(
                (i * 0.164, -0.254, head + 0.01), (0.181, 0.071, 0.11), dark, K, i * 0.3
            )
        else:
            ell(
                (i * 0.147, -0.256, head + 0.022),
                (0.101, 0.046, 0.106),
                cream,
                K,
                i * 0.2,
            )
        eyeY = -0.315 if species == "raccoon" else -0.294
        ell((i * 0.146, eyeY, head + 0.012), (0.047, 0.038, 0.065), dark, K, seg=12)
        ell(
            (i * 0.145 - 0.01, eyeY - 0.033, head + 0.039),
            (0.016, 0.011, 0.018),
            white,
            K,
            seg=8,
        )
        ell((i * 0.217, -0.291, head - 0.069), (0.044, 0.013, 0.022), blush, K)
        ell(
            (i * 0.144, -0.268, head + 0.116),
            (0.054, 0.018, 0.015),
            brown if species != "raccoon" else cream,
            K,
            -i * 0.12,
        )
        ell(
            (i * 0.036, -0.388, head - 0.114),
            (0.038, 0.012, 0.013),
            brown,
            K,
            -i * 0.32,
        )
    ell((0, -0.302, head - 0.077), (0.137, 0.101, 0.10), cream, K)
    ell(
        (0, -0.397, head - 0.049),
        (0.062, 0.037, 0.04),
        blush if species in ("mouse", "rabbit") else dark,
        K,
    )
    if species == "rabbit":
        block((0, -0.379, head - 0.146), (0.052, 0.024, 0.046), white, K)
    for i, side in ((1, "L"), (-1, "R")):
        x = i * 0.122
        thigh = "Thigh." + side
        shin = "Shin." + side
        foot = "Foot." + side
        upper = "Arm." + side
        lower = "Paw." + side
        points[thigh] = (x, 0, H)
        points[shin] = (x, 0, H - L / 2)
        points[foot] = (x, 0, 0.083)
        ell((x, 0, H - L * 0.235), (0.105, 0.107, L * 0.338), dark, thigh)
        ell((x, 0, H - L * 0.716), (0.088, 0.09, L * 0.301), color, shin)
        cone((x, 0, 0.166), 0.093, 0.099, 0.158, boot, shin)
        cone((x, 0, 0.231), 0.104, 0.105, 0.04, light, shin)
        ell((x, -0.045, 0.085), (0.114, 0.179, 0.085), boot, foot, name="Boot")
        ell((x, -0.086, 0.096), (0.108, 0.143, 0.075), brown, foot)
        shoulder = (i * w * 0.985, 0, neck - 0.074)
        points[upper] = shoulder
        points[lower] = (shoulder[0], 0, shoulder[2] - 0.207)
        ell((shoulder[0], 0, shoulder[2] - 0.084), (0.094, 0.098, 0.17), jacket, upper)
        cone((shoulder[0], 0, shoulder[2] - 0.186), 0.094, 0.089, 0.056, light, upper)
        ell((shoulder[0], 0, shoulder[2] - 0.265), (0.082, 0.083, 0.114), color, lower)
        ell(
            (shoulder[0], -0.008, shoulder[2] - 0.346),
            (0.085, 0.082, 0.095),
            boot,
            lower,
        )
    if species in ("fox", "raccoon"):
        for j in range(6):
            rad = 0.083 + 0.049 * sin(pi * j / 5)
            c = (
                (cream if j >= 4 else color)
                if species == "fox"
                else (dark if j % 2 else color)
            )
            ell(
                (0, 0.189 + j * 0.087, H + 0.09 + j * 0.056),
                (rad, 0.133, rad),
                c,
                "Tail",
            )
    elif species == "mouse":
        for j in range(10):
            ell(
                (0, 0.164 + j * 0.04, H + 0.07 + 0.12 * sin(j * 0.5)),
                (0.024, 0.043, 0.048),
                blush,
                "Tail",
                seg=8,
            )
    else:
        ell(
            (0, 0.209, H + 0.055),
            (0.116, 0.121, 0.127),
            cream if species == "rabbit" else color,
            "Tail",
        )
    mesh = merge(species.title() + " | courier")
    mesh.vertex_groups[B].name = "Spine"
    arm = bpy.data.armatures.new(species.title() + " skeleton")
    rig = bpy.data.objects.new(species.title(), arm)
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, origin in points.items():
        b = arm.edit_bones.new(name)
        b.head = origin
        b.tail = Vector(origin) + Vector((0, 0, 0.09))
        if name != B:
            parent = {"Shin": "Thigh", "Foot": "Shin", "Paw": "Arm"}.get(
                name.split(".")[0]
            )
            b.parent = arm.edit_bones[
                parent + "." + name[-1]
                if parent
                else "Spine"
                if name.startswith(("Arm.", K))
                else B
            ]
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh.parent = rig
    mesh.modifiers.new("Skin", "ARMATURE").object = rig
    rig.animation_data_create()
    for motion in [None] + plans["gait"]:
        if motion:
            assert valid("gait", motion)
            mode, stride, lift = motion["cycle"]
            stride /= 100
            lift /= 100
            frames = motion["frames"]
            lean = radians(motion["lean"])
            swing = radians(motion["swing"])
            duty = {
                "walk": 0.61,
                "run": 0.37,
                "hop": 0.48,
                "sneak": 0.68,
                "march": 0.57,
            }[mode]
        else:
            mode = "idle"
            stride = lift = lean = swing = 0
            frames = 48
            duty = 0.65
        action = bpy.data.actions.new(species + "_" + mode)
        action.use_fake_user = True
        rig.animation_data.action = action
        for n in range(frames + 1):
            phase = n / frames
            wave = phase * 2 * pi
            bob = 0.023 * (1 - cos(wave * 2)) * 0.5
            if mode == "idle":
                bob = 0.012 * sin(wave)
            if mode == "sneak":
                bob -= 0.065
            if mode == "hop":
                bob = 0.112 * sin(pi * max(0, (phase - duty) / (1 - duty))) ** 2
            z = L - 0.053 + bob
            pose = rig.pose.bones
            for bone in pose:
                bone.rotation_mode = "XYZ"
            pose[B].location.y = z - L
            pose["Spine"].rotation_euler.x = lean * 0.72
            pose[K].rotation_euler = (
                -lean * 0.5 - 0.05 * cos(wave),
                0.12 * sin(wave),
                0.032 * sin(wave),
            )
            pose["Tail"].rotation_euler = (0.11 * cos(wave), 0.29 * sin(wave), 0)
            for side, shift in [("L", 0), ("R", 0 if mode == "hop" else 0.5)]:
                t = (phase + shift) % 1
                if t <= duty:
                    forward = stride * (duty / 2 - t)
                    up = 0
                else:
                    f = (t - duty) / (1 - duty)
                    forward = stride * (
                        -duty / 2 - (1 - duty) * f + f * f * (3 - 2 * f)
                    )
                    up = lift * sin(pi * f) ** 2
                knee = acos(min(1, sqrt(forward**2 + (z - up) ** 2) / L))
                alpha = -atan2(forward, z - up) - knee
                pose["Thigh." + side].rotation_euler.x = alpha
                pose["Shin." + side].rotation_euler.x = 2 * knee
                pose["Foot." + side].rotation_euler.x = -alpha - 2 * knee
                pose["Arm." + side].rotation_euler.x = (
                    swing * cos((t - duty / 2) * 2 * pi + pi / 2) + lean * 0.5
                )
                pose["Paw." + side].rotation_euler.x = (
                    -0.15 - lean - 0.44 * (mode == "run")
                )
            for b in pose:
                b.keyframe_insert(data_path="rotation_euler", frame=n)
            pose[B].keyframe_insert(data_path="location", frame=n)
    rig.animation_data.action = next(
        a for a in bpy.data.actions if a.name == species + "_idle"
    )
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    mesh.select_set(True)
    export(species, True)
    return [mesh, rig]


def environment(d):
    assert valid("prop", d)
    name = d["mesh"]
    n = d["details"]
    base, mid, top = mats[d["palette"]]
    if name in ("fir", "maple"):
        cone((0, 0, 0.28), 0.084, 0.045, 0.56, brown, n=8)
        if name == "fir":
            for i in range(n):
                t = i / (n - 1)
                h = 0.5 - 0.17 * t
                cone(
                    (0, 0, 0.24 + h / 2 + t * 0.43),
                    0.314 - 0.162 * t,
                    0.01,
                    h,
                    [base, mid, top][round(t * 2)],
                    n=9,
                )
        else:
            for i in range(n):
                a = i * 2 * pi / n
                v = 0.165
                ell(
                    (v * cos(a), v * sin(a), 0.58 + 0.064 * sin(a * 3)),
                    (0.26, 0.252, 0.267),
                    base if i % 2 else mid,
                    seg=9,
                )
            ell((0, 0, 0.776), (0.293, 0.29, 0.262), top, seg=10)
    if name == "crystal":
        for j in range(n):
            a = j * 2 * pi / n
            v = 0.235 if j else 0
            x1 = v * cos(a)
            y1 = v * sin(a)
            h = 0.83 if j == 0 else 0.37 + (j % 3) * 0.111
            cone((x1, y1, h / 2), 0.133, 0.144, h, mid if j % 2 else base, n=6)
            cone((x1, y1, h + 0.092), 0.145, 0.003, 0.19, top, n=6)
    if name == "rock":
        for i in range(n):
            a = i * 2.4
            v = 0.42 if i else 0
            bpy.ops.mesh.primitive_ico_sphere_add(
                subdivisions=1,
                radius=1,
                location=(v * cos(a), v * sin(a), 0.2 if i == 0 else 0.075),
            )
            o = bpy.context.object
            o.scale = (0.58, 0.52, 0.82) if not i else (0.42, 0.39, 0.25 + 0.06 * i)
            o.rotation_euler.z = a
            add(o, base if i % 2 else mid, None, "Slate")
    if name == "mushroom":
        cone((0, 0, 0.38), 0.16, 0.12, 0.76, cream)
        ell((0, 0, 0.696), (0.482, 0.48, 0.116), light, seg=12)
        ell((0, 0, 0.792), (0.522, 0.52, 0.245), coral, seg=12)
        for j in range(n):
            a = j * 2 * pi / n
            ell(
                (0.284 * cos(a), 0.284 * sin(a), 0.972),
                (0.086, 0.084, 0.035),
                cream,
                seg=8,
            )
    if name == "arch":
        for i in (-1, 1):
            for j in range(n):
                block(
                    (i * 0.411, 0, (j + 0.5) * 0.7 / n),
                    (0.19, 0.255, 0.675 / n),
                    light if j % 2 else mid,
                )
            for j in (0, 0.67):
                block((i * 0.411, 0, j + 0.056), (0.268, 0.32, 0.112), base)
        for i in range(7):
            a = (i - 3) * pi / 9
            block(
                (0.42 * sin(a), 0, 0.645 + 0.30 * cos(a)),
                (0.15, 0.29, 0.192),
                gold if i == 3 else top,
                tilt=a,
            )
    if name == "lantern":
        cone((0, 0, 0.326), 0.056, 0.039, 0.652, brown)
        cone((0, 0, 0.062), 0.117, 0.096, 0.124, base)
        for i in range(n):
            cone((0, 0, 0.44 + 0.14 * i / n), 0.066, 0.066, 0.023, gold)
        cone((0, 0, 0.741), 0.112, 0.11, 0.232, gold, n=6)
        cone((0, 0, 0.598), 0.066, 0.145, 0.089, base, n=6)
        cone((0, 0, 0.904), 0.163, 0.025, 0.156, mid, n=6)
        ell((0, 0, 0.984), (0.035, 0.035, 0.045), gold)
        for j in range(6):
            a = j * pi / 3
            block((0.106 * cos(a), 0.106 * sin(a), 0.743), (0.013, 0.013, 0.22), base)
    if name == "cabin":
        block((0, 0, 0.31), (0.937, 0.72, 0.62), cream)
        block((0, -0.38, 0.217), (0.232, 0.073, 0.434), brown)
        for i in (-1, 1):
            block((i * 0.268, 0, 0.769), (0.731, 0.943, 0.096), coral, tilt=0.6 * i)
            block((i * 0.29, -0.368, 0.292), (0.175, 0.034, 0.19), aqua)
            block((i * 0.29, -0.39, 0.292), (0.015, 0.021, 0.19), gold)
            block((i * 0.442, -0.367, 0.298), (0.054, 0.05, 0.596), brown)
            for j in range(n):
                block(
                    (i * 0.265, -0.414 + 0.828 * j / (n - 1), 0.813),
                    (0.727, 0.024, 0.052),
                    mid,
                    tilt=0.6 * i,
                )
        block((0, 0, 0.635), (0.764, 0.72, 0.145), brown)
        block((0, 0, 0.745), (0.48, 0.72, 0.12), brown)
        block((0, 0, 0.847), (0.213, 0.72, 0.112), brown)
        block((0.297, 0.175, 0.87), (0.124, 0.135, 0.302), light)
        block((0.297, 0.175, 1.022), (0.157, 0.169, 0.055), base)
    mesh = merge(name)
    ratio = d["height"] * 0.01 / mesh.dimensions.z
    mesh.scale = (ratio,) * 3
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mesh.location.z = -min(v.co.z for v in mesh.data.vertices)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    export(name, False)
    return mesh


rigs = []
for i, d in enumerate(plans["cast"]):
    mesh, rig = character(d)
    rig.location = (1.27 * (i - 2.5), 0, 0)
    rig.rotation_euler.z = (2.5 - i) * 0.098
    rigs.append(rig)
props = []
for i, d in enumerate(plans["prop"]):
    obj = environment(d)
    props.append(obj)
    obj.location = ((i % 4 - 1.5) * 3.4, 10 + (i // 4) * 3.6, 0)


def look(o, z=1):
    o.rotation_euler = (
        (Vector((0, 0, z)) - o.location).to_track_quat("-Z", "Y").to_euler()
    )


bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.004))
bpy.context.object.data.materials.append(mat("Floor", "B1CEC5"))
scene.world = bpy.data.worlds.new("Skylight")
scene.world.color = (0.65, 0.79, 0.96)
for pos, energy, sz, col in [
    ((-4, -6, 7), 880, 5, (1, 0.87, 0.68)),
    ((4, -3, 6), 530, 4, (0.69, 0.79, 1)),
    ((0, 3, 5), 750, 3, (1, 0.78, 0.59)),
]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    ob = bpy.context.object
    ob.data.energy = energy
    ob.data.size = sz
    ob.data.color = col
    look(ob)
bpy.ops.object.camera_add(location=(0, -12, 3.43))
cam = bpy.context.object
look(cam, 1.015)
cam.data.type = "ORTHO"
cam.data.ortho_scale = 8.21
scene.camera = cam
scene.render.engine = "CYCLES"
scene.cycles.samples = 8
scene.cycles.use_denoising = True
scene.render.resolution_x = 1728
scene.render.resolution_y = 540
scene.render.resolution_percentage = 100
scene.render.filepath = "//crew.png"
scene.frame_start = 0
scene.frame_end = 48
scene.frame_set(0)
bpy.ops.object.select_all(action="DESELECT")
for r in rigs:
    r.select_set(True)
bpy.context.view_layer.objects.active = rigs[0]
bpy.ops.wm.save_as_mainfile(filepath=str(out / "Wildways.blend"))
if os.environ.get("RENDER_CREW") == "1":
    for ob in props:
        ob.hide_render = True
    bpy.ops.render.render(write_still=True)
    for ob in props:
        ob.hide_render = False
    for r in rigs:
        r.children[0].hide_render = True
    for i, ob in enumerate(props):
        ob.location = ((i - 3.5) * 3, 0, 0)
    cam.data.ortho_scale = 24.4
    cam.location = (0, -19, 6.1)
    look(cam, 1.34)
    scene.world.color = (1.0, 1.1, 1.2)
    scene.render.resolution_y = 382
    scene.render.filepath = "//scenery.png"
    bpy.ops.render.render(write_still=True)
