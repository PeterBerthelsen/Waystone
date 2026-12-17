# Directing character animation with Qwen

Links under `dist/` refer to generated files. Open them locally in the [full v1 kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip).

[Open the offline lab](../dist/motion/index.html) · [Watch all seven comparisons](../dist/motion/comparison.mp4) · [Play Copper Skies](../dist/copper-skies/index.html)

The local Qwen4 model could describe a jump and choose a convincing sequence of poses. It struggled to predict where the feet of a rotating, rigid character would actually end up. Give it the expressive choices. Let the renderer calculate contact against the character's geometry.

![Two foxes jumping, with their lowest foot heights plotted underneath](motion-lab.png)

## What the study measured

The same local Qwen4-35B-A3B-oQ3e-mtp endpoint received seven original actions, twice each, at temperature 0.45. Each pair used the same action brief, requested duration and seed parameter. The endpoint may not guarantee identical sampling for a given seed. These are recorded trials on one model and one biped rig. They do not measure animation quality in general.

| Condition | Trials deeper than 1 cm | Mean maximum depth | Worst depth | Total output tokens |
|---|---:|---:|---:|---:|
| Qwen keyframes | 10 / 14 | 6.00 cm | 22.09 cm | 5,373 |
| Qwen keyframes plus one feedback pass | 9 / 14 | 2.52 cm | 12.68 cm | 10,790 |
| Qwen direction with Waystone assist | 0 / 14 | 0.00 cm | 0.00 cm | 1,192 |

The first condition supplied dimensions, axes, a ten-number row format and smooth interpolation. Qwen supplied the timing, vertical offsets and rotation keys. The second sent the measured heights at each key and the worst penetration back to Qwen, which was asked to adjust only lift. It also changed other fields in one jump. Click **Show retry** to switch the left character between the two results.

In the assisted condition, Qwen supplied motion parameters and timed accents. Waystone supplied the seven action patterns, additional pose channels, torso compensation, compression, contact correction and follow-through. The token count is 77.8% lower than direct generation. The two approaches divide the work differently. The assisted result measures the combined system.

An independent scan transformed every leg mesh vertex into world space at approximately 120 samples per second. The depth for a clip is the greatest distance a foot extended below the floor, clipped to zero for feet above it. Mean depth averages those maxima. The chart plots signed clearance in centimeters, rounded to 0.001 cm. For stationary actions and walking, the unsupported percentage counts frames where both feet clear 2 cm. Runs and jumps allow intentional flight. Trial data uses the fox. The hare and panda share the leg geometry.

## Where motion breaks down

- **Jump.** Both first takes used 0.55 m as a body offset. Rotating the legs gave actual foot peaks of 71.3 and 57.5 cm. One round of feedback still left 12.7 and 6.3 cm of floor penetration. Assisted takeoff and landing use a parabolic clearance arc. Both sampled peaks were within 0.01 cm of the requested 55 cm.
- **Wave.** The right wrist proxy stayed below shoulder height for the entire first take and rose above it for about 13% of the second. Both assisted takes held the wrist above shoulder height for about 62%. The assisted rig exposes a lateral arm channel that the direct format lacks. Watch the silhouette from the front and side before attributing this to the model.
- **Run.** Arm and leg pairs opposed each other in about 41% and 71% of the two raw takes and 96% of each assisted take. This checks phasing and does not establish horizontal foot locking.
- **Idle.** Both original takes already passed the depth check. Feedback made one worse. Use a visual review before replacing a working performance.

Review [the measured traces](../content/motion/study.json), [retry data](../content/motion/feedback.json) and [original local responses](../dist/motion/records/). Each action has two examples. The tests cover contact, bounds, reconstruction and export. They leave artistic appeal, readability in context, hand contact, horizontal sliding, arbitrary mesh intersections and motion on uneven terrain for additional review.

## Use it in Studio

1. Open **Motion lab** in the Studio header. Choose a recorded action, trial and character. Drag across the stage to orbit, pause and scrub, or choose a lower speed. Reduced-motion users start paused.
2. Open **Adjust assisted motion**. Tune energy, weight, duration, follow-through and jump height. Select a timed accent or pause at an empty point and choose **Add at playhead**. Adjust gaze, nod and arm spread.
3. With a local model running, **Direct with Qwen** updates the right side. **Compare both** asks the model for fresh assisted direction and direct frames for the same prompt. If the direct frames are invalid, Studio keeps the previous left take and reports the problem. The measured retry is available for recorded trials.
4. **Save JSON** writes the selected clip and other edited clips. Import an existing set or the [seven-clip example](../content/motion/fox.json) with **Load JSON**. **Bake GLB** downloads an animated character containing the same set.
5. For a compatible 3D pack, **Apply to game** sets the selected avatar and motion map. This can replace the current avatar. Use Studio undo to reverse it. Exported games run offline. In the standalone HTML lab the trial viewer and parameter editor work offline. Live generation, GLB baking and game changes require Studio.

### From one game prompt

> A solo 3D precision platformer called "Copper Skies" with a fox. Animate a nimble run, a springy jump, a happy greeting wave and a deep bow.

This generated the [editable game](../content/motion/copper-skies.json) and [three verified solo clears](../dist/copper-skies/playtest.json). Use arrows and Space. The wave plays on the title screen and the bow on victory. The renderer takes jump phase from the actual character velocity and leaves vertical displacement to gameplay. A 55 cm studio preview cannot change how far a player can jump.

The new animation map is available on format 2 3D packs with a fox, hare or panda avatar. A motion request with no named avatar on a compatible 3D pack defaults to the fox. Include a word such as “animate”, “motion”, “gait” or “stride” and name the actions. Unspecified actions keep built-in motion. Bramble retains its skinned clips and terrain solver. The classic trail engine, 2D cutouts and props keep their own animation paths.

## Interchange

| Character | Animated GLB | Editable Blender reel |
|---|---|---|
| Fox | [fox.glb](../dist/motion/fox.glb) | [fox.blend](../dist/motion/fox.blend) |
| Hare | [hare.glb](../dist/motion/hare.glb) | [hare.blend](../dist/motion/hare.blend) |
| Panda | [panda.glb](../dist/motion/panda.glb) | [panda.blend](../dist/motion/panda.blend) |

The GLBs contain seven independent animation clips on ten named pivots, baked at approximately 60 samples per second. The Blender files place those actions on separate NLA tracks. Their markers are Idle 1, Walk 157, Run 232, Jump 283, React 355, Wave 411 and Bow 519. These are editable derivatives. Keep original source files in `blender/` for the asset pipeline.

The limbs use rigid pivots and limited compression, without articulated knees or elbows. The contact correction assumes a horizontal floor. Exported key interpolation may differ slightly between sampled frames. Seven predefined action families leave arbitrary choreography, retargeting to unrelated skeletons and full-body inverse kinematics outside this tool.

## Developer commands

Run from the project directory. The packaged examples require no model calls.

```sh
npm run motion
node --test tests/motion.test.js
npm run motion-test
node tools/bake.js content/motion/fox.json dist/my-motion
blender --background --factory-startup --python-exit-code 1 --python blender/motion.py -- dist/my-motion/fox.glb
```

Use a fresh destination for Blender conversions. The converter writes the matching .blend file beside the input GLB. The optional `npm run motion-video` uses local Chrome and FFmpeg. To rerun the model experiments, use the local server and a fresh study directory. These commands make 42 inference calls if every result validates on its first attempt. The feedback pass reads the direct recordings.

```sh
node tools/motion-study.js dist/my-study raw
node tools/motion-study.js dist/my-study assisted
node tools/measure-motion.js dist/my-study dist/my-study/results
node tools/motion-feedback.js dist/my-study dist/my-study/results
```

The model interface accepts loopback endpoints. Generated values pass a bounded data contract. No model-written JavaScript or Python executes. The [motion schema](../core/motion.js), [director](../tools/motion-author.js), [pose implementation](../render/movement.js) and [measurement code](../render/measure.js) are separate modules so a new animation family can reuse the tools.
