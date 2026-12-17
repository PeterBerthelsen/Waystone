"""Build the editable Waystone cast. Input coordinates are game metres, Y up, +Z forward."""
import bpy, json, pathlib
from math import pi, sin, cos
from mathutils import Vector
root=pathlib.Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0

import sys
sys.path.insert(0,str(root/'blender'))
from sculpt import Part,parts,cloth

def character(species,coat,shade,light):
    parts.clear()
    panda=species=='panda';hare=species=='hare'
    ink='281e30';cream='fff1cc';inner='ff9383';leather='74352a';brass='ffbd45'
    body=Part('Body',(0,.52,0))
    body.rings([(0,.34,0,.14,.13),(0,.38,0,.24,.19),(0,.54,0,.265,.22),(0,.8,0,.205,.18),(0,.89,0,.17,.14)],coat)
    body.oval(0,.60,.132,.183,.24,.112,cream)
    # Small travel pack with flap, buckle and straps.
    body.rings([(0,.42,-.215,.153,.092),(0,.46,-.215,.207,.115),(0,.73,-.215,.202,.112),(0,.79,-.215,.16,.08)],leather,8)
    body.oval(0,.695,-.303,.191,.095,.051,'b85f2a')
    body.oval(0,.625,-.35,.038,.043,.018,brass,8)
    scarf=Part('Collar',(0,.84,0),body,cloth)
    scarf.rings([(0,.716,.04,.18,.182),(0,.80,.015,.31,.27),(0,.868,0,.319,.292),(0,.945,0,.267,.252)],['79aece','defcfe','ffffff','b1cad9'],16)
    ribbon=Part('Ribbon',(-.19,.86,-.18),body,cloth)
    ribbon.rings([(-.56,.57,-.52,.105,.035),(-.51,.67,-.45,.112,.04),(-.405,.704,-.38,.114,.047),(-.255,.85,-.24,.098,.062),(-.17,.88,-.18,.066,.064)],'f4fffe',8)
    head=Part('Head',(0,.92,0),body)
    head.rings([(0,.855,.055,.16,.16),(0,.928,.056,.361,.32),(0,1.053,.04,.484,.385),(0,1.215,.02,.486,.399),(0,1.394,0,.426,.326),(0,1.49,-.012,.322,.255),(0,1.55,0,.15,.15),(0,1.561,0,.04,.05)],coat,20)
    head.oval(0,1.059,.37,.175,.115,.131,cream)
    head.oval(0,1.099,.493,.061,.04,.033,ink if not hare else 'c06964')
    for side,letter in [(-1,'L'),(1,'R')]:
        s=side
        leg=Part('Leg'+letter,(s*.135,.425,0),body)
        leg.oval(s*.135,.292,0,.115,.202,.129,shade if panda else coat)
        leg.rings([(s*.135,.005,.048,.112,.17),(s*.135,.053,.05,.125,.184),(s*.135,.129,.042,.125,.171),(s*.135,.175,0,.107,.12),(s*.135,.233,0,.118,.123)],['291d2c',ink,shade,shade,ink],10)
        arm=Part('Arm'+letter,(s*.225,.757,0),body)
        arm.oval(s*.29,.627,0,.101,.19,.114,shade if panda else coat,12,-s*.058)
        arm.oval(s*.35,.47,.041,.091,.112,.104,cream if hare else ink)
        arm.oval(s*.336,.532,.024,.099,.05,.106,leather)
        # Layered cheek tufts, brows, oval eyes and catchlights
        head.oval(s*.222,1.026,.285,.184,.092,.102,cream,12,s*.083)
        if not hare:
            for y in (1.045,1.12):
                head.rings([(s*.294,y-.092,.158,.09,.089),(s*.404,y-.03,.158,.081,.094),(s*.548,y+.055,.127,.004,.008)],cream if y<1.1 else light,8)
        if panda:head.oval(s*.238,1.176,.33,.13,.146,.078,shade,14,-s*.068)
        head.oval(s*.206,1.189,.388,.064,.088,.041,ink,16)
        head.oval(s*.195,1.22,.424,.022,.027,.012,'ffffff',10)
        head.oval(s*.197,1.331,.342,.06,.021,.02,cream,10,s*.02)
        ear=Part('Ear'+letter,(s*.297,1.36,0),head)
        if hare:
            ear.oval(s*.304,1.751,-.057,.131,.438,.094,coat,14,s*.091)
            ear.oval(s*.308,1.762,.012,.075,.349,.048,inner,12,s*.077)
        elif panda:
            ear.oval(s*.374,1.461,-.022,.171,.193,.107,cream)
            ear.oval(s*.385,1.467,.039,.124,.142,.081,ink)
        else:
            ear.rings([(s*.29,1.287,0,.176,.121),(s*.324,1.43,0,.179,.132),(s*.39,1.667,0,.095,.069),(s*.443,1.814,-.015,.012,.015)],[coat,coat,shade,ink],10)
            ear.rings([(s*.319,1.422,.11,.111,.033),(s*.353,1.535,.096,.081,.032),(s*.422,1.727,.036,.008,.012)],inner,8)
    tail=Part('Tail',(0,.405,-.141),body)
    if hare:tail.oval(0,.391,-.312,.162,.151,.158,cream)
    else:
        rows=[(0,.274,-.24,.056,.085),(.075,.339,-.34,.151,.15),(.161,.422,-.48,.196,.184),(.253,.512,-.584,.213,.206),(.344,.626,-.646,.219,.209),(.433,.742,-.692,.195,.188),(.493,.842,-.739,.168,.147),(.545,.98,-.756,.098,.101),(.531,1.111,-.743,.012,.01)]
        tail.rings(rows,[shade,coat,shade,shade,coat,coat,shade,shade,coat] if panda else [shade,coat,coat,coat,light,light,cream,cream,cream],14)
    for p in parts:p.build()

parts.clear()
pigments=json.loads((root/'blender'/'pigments.json').read_text())
for i,name in enumerate(('fox','hare','panda')):
    args=(name,*pigments[name])
    bpy.ops.object.select_all(action='DESELECT')
    character(*args)
    bpy.ops.export_scene.gltf(filepath=str(root/'assets'/f'{args[0]}.glb'),use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False)
    # Preserve contract names in extras for a shared Blender scene.
    for p in parts:
        p.obj['joint']=p.name
        p.obj.name=args[0]+'.'+p.name
    parts[0].obj.location.x=(i-1)*2
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID'
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.region_3d.view_location=(0,0,1)
            space.region_3d.view_distance=6
            space.region_3d.view_rotation=(.766,.643,0,0)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender'/'Cast.blend'),compress=True)
