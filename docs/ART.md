# Blender art pipeline

Links under `dist/` refer to generated files. Open them locally in the [full v1 kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip).

![Bramble in Art lab](art.png)

## Motion lab

[Compare direct keyframes with assisted movement](../dist/motion/index.html) or open the [motion guide](MOTION.md). The fox, hare and panda have separate animated GLBs and editable Blender reels in dist/motion. The original rigid meshes remain available for rest-pose editing.

## Skinned character

[Bramble.blend](../blender/Bramble.blend) is a separate antlered quadruped. The stag uses a skinned mesh with Idle, Walk, Run, Jump, React and Faint clips. Its procedural source is blender/stag.py. Preserve the armature, vertex weights, ground contact and the clip names when editing. Select Bramble under Character on compatible 3D packs. The leading seat uses the model and other seats use tokens. The Art lab previews all six actions even though selected game loops use only a subset.

The [art catalog](../content/assets.json) defines the actual budgets and required nodes. The current stag has 5,228 triangles, one skin and a rest height of about 1.74 metres. Art lab has turntable, side, front, rear and contact sheet controls. Check silhouette, joint bends, shadows and hoof placement in a moving view.

## Workshop props

[Workshop.blend](../blender/Workshop.blend) contains Courier, Gull and MoonGate. The [procedural source](../blender/workshop.py) builds the models and the [exporter](../blender/export-workshop.py) exports the selected hierarchy at its own origin. Preserve root names, Axle, Driver, Pilot and DoorSocket. The 3D board loads the relevant prop for the lead vehicle or gate. Additional racers use the procedural vehicle.

| [Sky Post](../dist/gallery/flight.html) | [Sunset Circuit](../dist/gallery/race.html) | [Twin Locks](../dist/gallery/dungeon.html) |
| --- | --- | --- |
| ![Courier](courier.png) | ![Gull](gull.png) | ![MoonGate](moon_gate.png) |

The [transparent fox atlas](walk.png) uses eight directions, clockwise from right. Each row contains eight idle, eight walking and eight running frames, in 104-pixel cells. The Canvas renderer uses the same anchored drawing routine. Regenerate the PNG from **Art lab → 2D fox atlas**.

## Export checks

Save edits to the provided scene paths and run npm run export-edits. Set BLENDER to the executable path if it is absent from PATH. All three scenes are exported in a staging directory and the results validated before replacement. Previous assets are copied into .local/backups. Keep your own separate editable copies as well. npm test checks all seven GLBs. npm run art writes optimized, revalidated versions to dist/compact. Builds still use the source GLBs under assets. The report includes digests, dimensions, triangle counts, animation names and warning counts. The skinned check samples each clip at twelve points.

Cast.blend contains three original characters. Each character is an articulated hierarchy of rigid meshes. The body, facial features, clothing, pack and tail are made from shaped cross sections with vertex pigment. Each ear, arm and leg has its own pivot. The runtime supplies gait, jump, idle, ear, ribbon and tail motion. These original rest assets have no baked animation clips, skinned deformation or inverse kinematics.

## Editing the rigid cast

1. Keep a copy of `blender/Cast.blend` before procedural rebuilds. Open it in Blender. Vertex shading shows the pigment layer. The scarf mesh is a light base tinted in the runtime.
2. Work in Edit Mode to keep the pivot positions. Preserve the character prefixes, parent relationships and custom joint properties. Join any new details into their moving parent mesh, using its material and the Color attribute.
3. Save the scene at `blender/Cast.blend`. Close or save any other changes before running `npm run export-edits`. This opens the saved scene in background Blender, recentres each character, exports all three GLBs and audits them. The export script leaves the saved scene unchanged.
4. Restart Studio. Inspect the character at rest, while running away from the camera, and in a jump. Check scarf clearance, ear silhouette, pack clipping and foot contact.

## Procedural rebuilding

Edit `blender/pigments.json` for base, shade and highlight hex colors. Geometry lives in `blender/build.py`. The ring builder accepts a center plus width and depth radii at each height. Author in metres with Y up and +Z forward. The helper translates this to Blender coordinates.

**Running `npm run assets` replaces all three scenes and all seven GLBs from the Python source.** Keep hand edits in a separate copy if you use this path. Both export commands require Blender on PATH and were tested with Blender 5.3.1.

## Rigid cast contract

- Body is the root with a resting pivot at 0.52 m. Head, Collar, Ribbon, Tail, ArmL, ArmR, LegL and LegR belong to Body. EarL and EarR belong to Head. Local rest rotations are neutral.
- Place the feet at ground level within 2 cm. Total height must be between 1.5 and 2.5 m for the current camera. Keep the reference orientation and pivot names.
- Use one material per part and a vertex color attribute. Collar and Ribbon use Scarf. The runtime multiplies that material by the selected dye.
- Each self-contained GLB must stay below 750,000 bytes and 15,000 triangles. The audit checks core mesh hierarchy, vertex color, scarf material, size, height and floor bounds. It does not check visual appeal or every pose.
- Level dressing is procedural Three.js geometry. Blender is only needed for the character library.

The goal is to let a small model select known-good art. A new creature silhouette gets a dedicated modeling and review pass before joining the menu.

## Grounding Bramble

The [leg solver](../render/ground.js) reads the posed thigh and knee of each of Bramble’s four limbs after the animation mixer runs. It samples the island height near each hoof, preserves swing lift, lowers the body within a bounded range and solves each leg in its hinge plane. It restores the pre-correction pose before the next mixer update so constant tracks do not accumulate offsets. This only affects the visual rig. The simulation uses the same commands and positions in either renderer.

The [slope test](../tests/depth.test.js) loads the actual GLB and samples the foot positions over 60 frames of idle and running animation with a crossfade. Renaming joints or changing leg proportions requires updating this adapter and retesting the sample. The technique currently applies to Bramble on world terrain.

![A streamed region](island.png)

