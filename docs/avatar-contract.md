# Avatar contract

This page is for Rithvik and Ojas, who make the player avatars for online play.

In an online match, every other player is drawn with an avatar. An avatar is one `.glb` file. The game
loads it, tints it with the team colour, puts a weapon in its right hand and a nameplate over its head,
and plays its clips. If a file breaks a rule here, the game falls back to the built-in figure (the one
the bots use).

Agents must not use Blender for anything (owner decision, Ojas, 7 December 2026; see `AGENTS.md`); the Blender steps on this page are for the humans making avatars.

Check every file before you hand it over:

```sh
node tools/net/avatar-check.mjs path/to/avatar.glb
```

## The rules

| Item | Rule |
|---|---|
| File | One `.glb` per avatar, at most 2 MB (2,000,000 bytes). Everything embedded; no Draco. |
| Texture | One texture atlas, at most 1024 × 1024, in WebP. |
| Units and axes | Metres, +Y up, facing +Z (the glTF convention). |
| Height | 1.80 m standing, feet at y = 0, centred on the origin. |
| Head line-up | Head centre at 1.68 m standing (`idle`) and 1.05 m crouched (`crouch_idle`), ± 6 cm. |
| Skeleton | One armature, at most 64 bones, Mixamo bone names. |
| Sockets | An empty called `hand_r` for the weapon and one called `head` for the nameplate. |
| Materials | At most 2. One is called `tint`: it takes the team colour. |
| Triangles | At most 10,000, plus a far version of at most 2,500, used past 50 m. |
| Clips | `idle`, `walk`, `sprint`, `crouch_idle`, `crouch_walk`, `jump`, `land`, `ads`, `attack`, `reload`, `hit_reaction`, `knocked_down`. |

Names are exact and case-sensitive: `tint`, not `Tint` or `tint.001`. The checker suggests the fix
when a name is close.

## Units, axes and height

One unit is one metre. +Y is up. The character faces +Z. Its left hand is on the +X side.

In Blender this means: the character faces −Y, so you see its face in Front view (numpad 1). Mixamo
characters already do. Export with **+Y Up** on, and Blender converts the axes.

The character is 1.80 m tall in its rest pose, from the soles to the top of the head or hair. The
checker accepts 1.71 to 1.89 m. The feet rest on y = 0 (within 3 cm). The character stands on the
origin: the middle of its bounding box is within 15 cm of it in x and z.

## Hit volumes

The server does not use the mesh for hits. Each player has two fixed hit volumes:

| Volume | Shape | Standing | Crouched |
|---|---|---|---|
| Head | Sphere, radius 0.135 m | Centre at 1.68 m | Centre at 1.05 m |
| Body | Capsule, radius 0.24 m | Axis from 0.24 m to 1.28 m | Axis from 0.24 m to 0.65 m |

The capsule covers 0 to 1.52 m standing and 0 to 0.89 m crouched. Its top leans 4 cm forward.
Crouching lowers the top of the capsule as far as it lowers the eyes (0.63 m by default), so the
head keeps the same small gap above the body. A Room's tuning can change both eye heights.

Players aim at what they see, so the drawn head must sit where the head sphere is. The checker finds
the head centre: the middle of the box around every vertex weighted mostly to `Head` or a bone under
it. It checks it at the start of `idle` (1.68 m ± 6 cm) and of `crouch_idle` (1.05 m ± 6 cm). For a
1.80 m character with a normal head, `idle` usually passes as is. For `crouch_idle`, choose or adjust
a crouch deep enough that the head comes down to about 1.05 m.

## Skeleton and bone names

Use one armature with at most 64 bones, and skin every mesh to it. Several skins over the same bones
are fine: meshopt compression splits the skin per mesh. Name the bones as Mixamo does. The checker
accepts the names with or without the `mixamorig:` prefix (also `mixamorig1:` and so on).

These 16 bones are required:

| Body part | Bone names |
|---|---|
| Hips and spine | `Hips`, `Spine`, `Neck`, `Head` |
| Left arm | `LeftArm`, `LeftForeArm`, `LeftHand` |
| Right arm | `RightArm`, `RightForeArm`, `RightHand` |
| Left leg | `LeftUpLeg`, `LeftLeg`, `LeftFoot` |
| Right leg | `RightUpLeg`, `RightLeg`, `RightFoot` |

These are optional, and fine to keep: `Spine1`, `Spine2`, `LeftShoulder`, `RightShoulder`,
`LeftToeBase`, `RightToeBase`, the finger bones (`LeftHandThumb1` to `RightHandPinky3`) and extra
bones of your own, such as hair. Don't use other naming schemes (Unreal, Rigify); rename the bones.

Mixamo's standard skeleton has 65 bones, one over the limit. When you import the FBX into Blender,
tick **Ignore Leaf Bones**. That drops the 13 end bones (`HeadTop_End`, the fingertips, `Toe_End`) and
leaves 52.

## Sockets

Sockets are empties (Blender: Add > Empty) parented to a bone. The game finds them by name.

- **`hand_r`** holds the weapon. Parent it to `RightHand` (or a finger bone under it). Put its origin
  where the hand grips the weapon's handle. The game places the weapon there, with the barrel along the
  socket's +Z and the weapon's top along its +Y. To set it up, pose the character in its `ads` clip.
  Rotate the empty until its axes line up with the world axes: in Blender, its −Y points the way the
  character faces and its +Z points up. The checker wants +Z within 20° of straight ahead in `ads`.
- **`head`** carries the nameplate. Parent it to `Head`. Put it just above the top of the head.

Each socket name must appear once in the file. No other object or mesh may use it.

## Materials and the team tint

Use at most 2 materials, both on the one atlas. Call one of them `tint`. The game sets the `tint`
material's base colour to the team colour, which multiplies the atlas. So paint the team-coloured
parts (a jacket, a shirt, a band) white or light grey in the atlas, and give those faces the `tint`
material. Everything else uses the other material. Both the full mesh and the far version need the
`tint` material.

## Texture

Use one texture atlas for everything, at most 1024 × 1024. Bake details into the base colour; there are
no normal, roughness or metal maps. Export it as WebP. PNG, JPEG and KTX2 fail the check. Don't convert
the atlas to KTX2 to save space: the game has no KTX2 decoder.

## Triangles and the far version

The full mesh has at most 10,000 triangles. Also make a far version, with at most 2,500. The game
shows it instead of the full mesh past 50 m.

- Give its object a name ending in `_far`, such as `Body_far`. Every mesh object without `_far` counts
  as the full mesh.
- Skin it to the same armature, so the same clips drive it.
- Give it the same materials, including `tint`.
- Keep it the same height (within 5 cm).

Blender's Decimate modifier makes a good start. Apply it on a copy of the full mesh.

## Clips

The game needs these 12 clips. Each is one Blender action, named exactly as below.

| Clip | Plays | Notes |
|---|---|---|
| `idle` | Loops | Standing still. Sets the standing head height. |
| `walk` | Loops | The game's walk is 3.8 m/s, a jog. In place. |
| `sprint` | Loops | 6.4 m/s, a run. In place. |
| `crouch_idle` | Loops | Crouched still. Sets the crouched head height. |
| `crouch_walk` | Loops | 1.9 m/s. In place. |
| `jump` | Once | Take-off. |
| `land` | Once | Landing. |
| `ads` | Loops | Aiming down the sights. Sets the `hand_r` check. |
| `attack` | Once | Firing recoil or a melee swing. |
| `reload` | Once | Reloading. |
| `hit_reaction` | Once | A flinch when hit. |
| `knocked_down` | Once | Falling down when knocked out of play. |

- **In place.** `walk`, `sprint` and `crouch_walk` must not travel: the hips may drift at most 10 cm
  from start to end. The game moves the player. On Mixamo, tick **In Place** before downloading.
- **Upper body.** Make `ads`, `attack` and `reload` standing. The game may play them over the legs of
  another clip, using the spine and the bones above it.
- Extra clips are fine. The game ignores them.
- **Speed.** A moving player (over 0.5 m/s) gets `crouch_walk` when crouched, `sprint` past halfway between the walk and sprint speeds (5.1 m/s by default) and `walk` otherwise. Each plays at the player's speed over its speed in the table, kept between 0.5× and 1.6×, so make each loop look right at that speed. A Room's tuning can change the speeds.

## Exporting from Blender

These are Blender 4.x labels. Older versions name a few differently.

1. Import each Mixamo FBX with **Ignore Leaf Bones** ticked. Point every action at the one character
   armature, rename it to its clip name, and delete the extra armatures.
2. Leave the armature's own transform as imported. The checker reads final positions.
3. Select the armature, the meshes and the two empties. Then File > Export > glTF 2.0.
4. Use these settings:
   - **Format:** glTF Binary (`.glb`).
   - **Include:** Limit to Selected Objects.
   - **Transform:** +Y Up on.
   - **Mesh:** Apply Modifiers on; UVs and Normals on; Tangents off.
   - **Material:** Images: WebP; WebP fallback **off** (a fallback adds a second texture).
   - **Armature:** Use Rest Position on; Export Deformation Bones Only on.
   - **Skinning:** Include All Bone Influences off (4 per vertex).
   - **Compression:** off. The game has no Draco decoder.
   - **Animation:** Mode: Actions; Always Sample Animations on; Sampling Rate 1; Optimize
     Animation Size on.
5. Run the checker on the result.

## If the file is too big

Try these in order:

- Set the animation Sampling Rate to 2 (every second frame).
- Trim the clips to one clean loop each.
- Lower the WebP quality in the export settings.
- Compress with meshopt: `npx @gltf-transform/cli meshopt in.glb out.glb`. The game can read it.
  Check the output again.

## Running the checker

Run it from the repository root. It takes one or more files:

```sh
node tools/net/avatar-check.mjs path/to/boilermaker.glb
node tools/net/avatar-check.mjs packages/saltline/public/avatars/*.glb
node tools/net/avatar-check.mjs --json path/to/boilermaker.glb
```

It prints one table per file, with a line per check. This file has a 2048 atlas and no `reload`
clip:

```text
avatar-check: path/to/boilermaker.glb
  PASS  file         File: GLB, at most 2 MB                     1.24 MB
  PASS  extensions   Extensions the game can load                EXT_texture_webp
  FAIL  texture      One texture atlas, <= 1024, WebP            2048x2048 WebP: too big
        fix: Scale the atlas to 1024 x 1024 or smaller before export.
  PASS  skeleton     One skeleton, at most 64 bones              52 bones
  PASS  bones        Mixamo bone names                           all 16 required bones
  PASS  height       Height 1.80 m (1.71 to 1.89)                1.80 m
  PASS  origin       Feet at y = 0, centred on the origin        feet at y = 0.00 m, centre at x 0.00, z 0.04
  PASS  axes         +Y up, facing +Z                            up +Y, facing +Z
  PASS  sockets      Sockets hand_r and head                     hand_r under RightHand, head under Head
  PASS  aim          hand_r points ahead in ads                  barrel 0 deg off ahead, top 0 deg off up
  PASS  materials    At most 2 materials, one named tint         tint, skin
  PASS  triangles    At most 10,000 triangles                    8,412 triangles
  PASS  far          Far version: _far, at most 2,500 triangles  2,104 triangles in Body_far
  FAIL  clips        All 12 clips                                missing reload
        fix: Name each Blender action exactly as in the clip list; export with Mode: Actions.
  PASS  in-place     walk, sprint, crouch_walk in place          hips travel: walk 0.00 m, sprint 0.00 m, crouch_walk 0.00 m
  PASS  head-stand   Head centre 1.68 m in idle                  1.68 m; 1.62 to 1.74 passes
  PASS  head-crouch  Head centre 1.05 m in crouch_idle           1.05 m; 0.99 to 1.11 passes
  FAIL  2 of 17 checks failed
```

- **PASS** means the rule holds. **FAIL** means it doesn't; the `fix:` line says what to change.
- **SKIP** means a check couldn't run because something it needs is missing. For example, `aim`
  skips when there is no `hand_r`. Fix the failures and run again.
- `--json` prints the same results as JSON, for scripts. `--help` prints the usage.
- The exit code is 0 when every file passes, 1 when any check fails or a file can't be read, and 2
  for bad arguments.

## Where the files go

Put finished avatars in `packages/saltline/public/avatars/`, one `.glb` each, named in lower case
(for example `boilermaker.glb`). Follow the asset rules in `AGENTS.md` for each model and animation.
