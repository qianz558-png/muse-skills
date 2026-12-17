# WebGL inside the drawing

Putting a shader effect (fire, water, light, glow) inside an isometric figure so it reads as part of the same object, through the same camera. Worked cases: a rocket engine (plume, shock, splash, steam) and a ripple tank (caustics, shadows, rippled water). The user loved the first shader figure but noticed its colour changed instantly between phases, as if cut. So the bar is: **nothing pops, nothing is cut, everything sits in the drawing's perspective.**

## 1. When a shader earns its place

For things lines can't draw: emitted light and glow, fire and exhaust, water surfaces, caustics, soft shadows from a real lamp, smoke and steam — continuous fields that are the subject or what it does. Not for solids (parts, edges, ticks, screws stay SVG; the shader never draws a part the SVG could), decoration (shimmer, background gradients, bloom on every edge — if deleting it leaves the explanation standing, delete it), or what SVG already shows well (a glowing LED is a `lit` dot).

The SVG must read on its own, with a fallback for every body the shader draws. Mark the stage `data-gl` when WebGL runs so CSS swaps fallback for shader (`.rt-stage[data-gl] .rt-fallback { display: none }`). Light fallback: section 8.5.

## 2. The layer stack

No depth test against SVG, so order layers: back SVG (what the effect covers; `role="img"`, the label), canvas (`position:absolute; inset:0; pointer-events:none`), front SVG (what covers the effect; `aria-hidden`), one `position: relative` stage, same viewBox. Full stacks and CSS: `webgl-worked-examples.md`.

Per part: **covered by the effect, or covers it?** Covered → back, covering → front. Both, three choices: **split the art** into pieces per layer and slot (the tank's motor cable is three `tubePieces` groups); **model it in the shader** as an occluder if a simple shape staying in back (engine columns are opaque boxes, air integrals start at `max(tGround, tColumn)`; the deluge ring is a torus, lit inside, dark outside); **split the effect** onto a second canvas above the front SVG, an analytic proxy weighting each sample `1 − f` back / `f` front, drawn exactly once, proxy generous. Two effects at two heights get two canvases at two depths, with a middle SVG between (tank: paper light under the legs, water surface inside).

Blending: in dark, an emit-only canvas uses `mix-blend-mode: screen`, premultiplied colour with alpha = largest channel. Screen only brightens, so a canvas that must darken (water tinting paper) stays normal-blended even in dark. In light all canvases are normal-blended (section 8). Front SVG taking hover: `pointer-events: none`, items `visiblePainted`.

## 3. The camera contract

`kit/gl.mjs` prepends `GLSL_ISO` to your fragment:

| Name | What it is |
|---|---|
| `uCanvas`, `uView` | Canvas device pixels; viewBox `[W, H]`. |
| `uOrigin`, `uK` | Projection origin; screen units per world unit (`glCamera(P).k` = `scaleOf(P)`). |
| `uCam` | `(sinA, cosA, sinE, cosE)`. |
| `uTime` | Time passed to `draw`. |
| `viewOf(gl_FragCoord.xy)` | Device pixel → viewBox point (flips y). |
| `project(p)` | World → viewBox, identical to `iso()`. |
| `towardViewer()` | Unit 3D view direction `(cosA·cosE, sinA·cosE, sinE)`; `p + t·towardViewer()` stays on one pixel. Not JS `towardViewer(P)` (2D floor direction). |
| `rayOf(vb)` | Point under `vb` on the camera-facing vertical plane through the origin; `rayOf(vb) + t·towardViewer()` is the pixel's ray. |
| `pixelOf()` | World units per canvas pixel across screen, `(uView.x / uCanvas.x) / uK`. |
| `lightDir()` | The kit's light (= `lightOf(P)`), agreeing with SVG tones. |
| `onFloor(vb, z)` | World point on plane `z` under this pixel. |
| `onWallX(vb, x)`, `onWallY(vb, y)` | Same for planes `x = const`, `y = const`. |
| `hash12/13`, `noise2/3`, `fbm2/3` | Hashes, value noise, 4-octave fbm. |
| `window(x, a, b, soft)` | 1 inside `[a+soft, b−soft]`, 0 outside `[a−soft, b+soft]`, 0.5 at bounds. |
| `tonemap(c, exposure)` | `1 − exp(−c·exposure)`; use instead of `clamp`. |

`onFloor`/walls round-trip exactly: `project(onFloor(vb, z)) == vb`. That registers shader content to SVG lines.

**World space only.** Screen-space effects (ellipse by eye, glow column in pixels) float, run through the deck, or ignore camera changes. Screen sizes = world units × `uK`. Antialiasing: `pixelOf()` across screen, divided by `uCam.z` (sinE) for floor depth, `uCam.w` (cosE) up a wall; soften registered edges ~`0.7 * px`. Where refraction stretches the image, widen penumbra by `length(fwidth(q.xy)) / length(fwidth(rest))` (1 at rest), via `GL_OES_standard_derivatives` with `#ifdef` fallback.

## 4. Ray-marching in the iso camera

Orthographic, uniform scale, projection rows orthonormal. Every pixel is a ray `p(t) = p0 + t·V` (`p0` = `onFloor(vb, h)` or `rayOf(vb)`; larger `t` nearer). Screen distance / `uK` is the exact perpendicular distance from ray to a world point, so spherical flashes/shocks/glows from it are world-correct; closest approach `tc = dot(C − p0, V)`. A Gaussian (`tc`, `sigma`) behind an occluder at `tLow` is visible by `1/(1 + exp(2.41·(tLow − tc)/sigma))`.

Marching: find the first opaque hit (floor + heightfields built from the SVG profile's own numbers; only `t > tLow` is air); bound with a simple shape (engine: radius-132 cylinder, ground hit to exit plane), every term windowed to zero before the bound (bound = optimisation only); dither samples, `t = ta + (i + hash12(gl_FragCoord.xy))·dt`; normalise each term by its chord (vertical-axis Gaussian radius `σ` integrates to `σ√π / cosE`, weight `dt·cosE/(σ·1.772)`). A uniform cylinder's sqrt profile loses its edge: dark adds a limb shell (`0.9·Re`), light weights toward the axis instead (8.4). Analytic where possible: thin horizontal disc = exact ellipse (`u² + ((s0 − sc)/tanE)² < rm²`); thin spherical shell is limb-brightened (`rs·w / sqrt(rs² − d² + 2·rs·w)`), profile squared or it reads as a milky bubble.

## 5. Registering shader content to the SVG

- **Same numbers:** SVG plans/heights via `DATA` → `glLayer` `fixed` uniforms; same rounded rectangles via signed-distance `sdRect`, so lit corners end on drawn radii.
- **Same plane:** evaluate on the content's plane (`onFloor`, `onWallX/Y`). Never screen offsets.
- **Through an opening, masked twice:** content behind a sight glass/window/recess/gauge bezel is masked by its own plane and by the opening in the opening's plane, multiplied. One mask spilled ~0.4 px past the rim and left bare body inside. Recess inner walls go in the front SVG, shaded by facing (`craft.md` §10), so the plane offset reads as wall.
- **Only the deviation moves:** refraction applies bent-minus-flat sight line, so at rest paper aligns with SVG paper; fade the shift near occluders drawn over it.
- **Heightfields match the lathe:** same radii/heights as the SVG profile; hard edges only at drawn silhouettes. Check at 4× (§9).

## 6. API and a minimal page

```js
import { GLSL_ISO, glCamera, glLayer, smooth, burst, settle } from "../../kit/gl.mjs";
import { kitScript, glScript } from "../../scripts/inline-kit.mjs";
```

`glCamera(P)` → `{ origin, k, cam }` (Node and browser; put in page `DATA`). `glLayer({ canvas, fragment, view, camera, uniforms = [], fixed = {}, extensions = [], maxRatio = 1.5, onError })` compiles `GLSL_ISO + fragment`, premultiplied-alpha WebGL1; `uniforms` = names sent per frame, `fixed` set once (geometry, theme), `extensions` enabled and prepended as `#extension`. Returns `{ gl, extensions, set, draw, clear }` or `null` (no WebGL / compile fail; `onError`, default `console.error`, gets the log) — guard every call. `set` sets without drawing; `draw(values, time)` resizes to CSS box × `min(maxRatio, devicePixelRatio)`, sets camera + `uTime`, draws one full-screen triangle; `clear()` clears only if drawn. `smooth`/`burst`/`settle` are the envelopes of §7 (`settle` returns true while moving). `glScript()` inlines `kit/gl.mjs` (exports stripped) after `kitScript()`; live code uses those names directly, never redeclares.

Uniform values: number, array of 2–4 (`vec2`–`vec4`), or longer array/`Float32Array` via `uniform1fv` to `float name[N]` (vector arrays like `vec3 uSpark[24]` take `Float32Array` too). No ints/matrices/samplers this way; bigger data goes in a texture on `layer.gl` (`sampler2D` = unit 0; one per layer/context — the tank packs a 32 × 2 history into RGBA8, 16 bits/value). Unknown/optimised-away names are skipped. Your fragment declares extra uniforms and writes **premultiplied** `gl_FragColor`; canvas box and aspect must match the SVGs exactly (`viewOf` assumes uniform scale). Complete minimal page: `webgl-worked-examples.md`.

## 7. Craft rules

Cases and constants: `webgl-craft-cases.md`.

**Nothing pops.** Every uniform rides a smooth envelope with attack and decay, never 1 in one frame. One-shots (flash, shock, ring, pop, shake) use `burst`, 50–90 ms attack; whole-card flashes stay low. Phase changes crossfade by the physical quantity on a spring, not a phase flag or a dying separate term; colour gets its own slow `settle` envelope and brightness a monotonic JS value (a fast spring crossed hue in 0.23 s with a 33% dip hidden in the flash). Fade-out brightness only falls: freeze glow at shutdown, scale only by falling quantities. Recheck neighbours after changing a spring; one-shot flags belong to the event, not a reset clock. Changes travel through the medium (new wavelength spreads at group speed from a history texture) with phase continuous, so crests never race or blank. First light fades in; in light it only brightens (8.2).

**No hard cut-offs.** Every term reaches zero before any `if`, bound, plane or canvas edge; `if` only where provably ~0, costly terms gated on uniforms (free when off). Cell noise: `offset + wobble + radius + tail` under half a cell, or test 3 × 3 neighbours. Radial noise from the direction vector, not `atan`. CSS gradients `circle closest-side`. Canvas edges read exactly 0 (§9).

**World space.** Shock = sphere hit by each ray, not a 2D circle; splash lights its ring as a torus occluder; haze stops at columns. Glow outlines: own overlay SVG at the exact lip, screen-blended in dark; in light the rim is in the ink (8.1).

**Tonemap and dither.** `tonemap()`, never `clamp`. Dither after tonemap, ±1 LSB animated triangular noise gated so empty pixels stay 0, else soft terms staircase (18–34 px runs, worse under screen). Band-limit detail: fade waves below 2.5–5 device px wavelength, or moiré.

**Render only while it matters.** Ratio capped 1.5; draw only while active, clear and stop once envelopes fall below 1e-3, stop offscreen (`IntersectionObserver`), redraw on `resize`. A never-resting effect (bubbles, pilot flame) draws alone at idle — split the loop so SVG work runs only on change. Don't animate `uTime` unneeded. 60 fps at idle is a bug.

**Reduced motion.** Jump to a representative steady state (engine: main stage; tank: current f and d), freeze `uTime` (engine: 0.8), zero event envelopes, redraw only when uniform JSON changes, still respond to input.

## 8. Light theme

Light ships. Design shaders for paper, never convert a dark glow by darkening it (hue × dark multiplier, alpha = brightness → hottest gas darkest, "red ink smoke"). Constants and symptom table: `webgl-light-recipes.md`.

### 8.1 Ink on paper

Normal-blended, premultiplied, never `screen` (white over white). Nothing outshines paper, so light reads by **saturation and local contrast**: saturated body, pale near-white core, coloured rim; lit surfaces take a capped tint, never brighten; the holding volume is darker for a physical reason (soot, refractory, deep water, shadow — 8.3), never a black box.

Design the colour paper should show as an energy ramp, then invert compositing over white (shows `rgb + (1 − a)`) with an alpha floor at the hot end, so a pale core covers lines behind it instead of reading as a hole (`inkFor` in the recipes file; `vec4(colour·a, a)` also works, `inkFor` guarantees the seen colour). **One ink per kind of light**, separate accumulators stacked back-to-front with premultiplied `over`: emission (alpha ≤ .96–.97), surface light (capped .5–.8), haze (grey, `1 − exp(−density·k)`), sparks on top. Inking a summed energy loses hue separation and the pale core. Clamp `rgb ≤ a` after sums; dither final premultiplied rgb+alpha gated by alpha; edges exactly 0; tonemap before ramps, never `clamp`.

### 8.2 Ink grows with light

More light = more ink; formulas must not add ink as light falls. **Fade finished ink once** (premultiplied × `u` is an exact monotonic crossfade; per-term fades bring the pale core before its body — pale, then dark). Build inks unfaded, fade the result. **Fade glows by energy and alpha together** (alpha-only → milky grey; energy-only → down the ramp). **Hue at steady brightness** (divide by lit strength, blend by energy share, alpha from energy, ember-end ink matched) or ink grows as the fire dies. Hand-offs are plain premultiplied mixes, copies gated from each other's terms. Freeze first-light growth while falling. Fallback handover exact (8.5).

### 8.3 A ground for the light

A glow on white alone reads as a stain. Cavities take a darker SVG token set (group class redefining kit tokens, `inherit` in dark, all four shades kept for form), tinted live toward the hue by a loop-written variable (`color-mix`), so the ground warms without WebGL. Shader-painted cavities read the token via a probe's computed fill passed as `fixed`, never retyped. Source light is a tint with a long tail, or the vessel stays grey lit. **No bloom in empty air** — halos around airborne streams smudge paper; rim inside the body, tint on reached surfaces. Light lands only where the source can see: true occluder geometry, moving sources crossfading between regions.

### 8.4 Recipes by phenomenon

Hot bodies: dull red → orange → yellow → near-white, no other order (red toward white = salmon, no temperature looks like that). One stop table in the model, compiled to GLSL and reused for the fallback, indexed by brightness temperature. Metal/steel: alpha opens at visible glow from the ground tone, rim cooler/darker, cream core only hottest centre, dark oxide skin growing as it cools ("cream core, orange skin"). Glass: luminance-gated alpha, cherry → red → orange, pale core where emission peaks, not at a radius. Sparks: saturated head, cooler tail, pale core youngest third only, ≥ ~1.25 device px wide, drowned over hotter emitters, depth-faded behind jets. Flame: saturated orange-yellow, axis-weighted, limb mantle cut, raggedness outer, pale core at nozzle; dry jet faint blue, shock diamonds faint cream lenses. Smoke/steam: light grey, self-shadowed underside, pale-amber near heat, never glow ink over the cloud. Plasma magenta-violet, pale core above mid energy, violet haze; Cherenkov cyan-blue over blue water, pulse compressed; arc violet, pale core, warm surface tint. Constants: recipes file.

### 8.5 The SVG and the fallback in light

Theme chosen at build time, read from nearest `[data-theme]`, passed as `fixed` `uLight`; gate every light-only change on it so dark is unchanged (keep dark working if cheap). No colour literals — tokens with dark overrides; shader/token matches via probe (8.3). Nested themes: `:not([data-theme="dark"])` matches through a light page around a dark plate (multiplied one fallback to black) — dark rule last at equal specificity, or key on the plate. Fallback: multiply saturated tints, normal-blend pale cores, same ramp as shader, saturated tokens (opacity on pale fades grey); shape changes crossfade with weights summing to 1 on the shader's eased geometry; nothing gappy under translucent ink (fill the face). Handover exact: fallback opacity `(1 − u)/(1 − u·α)` as canvas ink rises by `u`, not `1 − u` (mid-fade paler than both ends). Every shader body has a fallback from the same history.

### 8.6 Where the ink meets a line

Canvas over 0.6 px strokes: misregistration shows as pale gap or coloured line. Stop ink at the stroke's inner edge, half line weight in (0.3 vb; measure computed width), full under the stroke; pad tints by the same half stroke. Never clear ink at unstroked creases (white seams) — draw the crease in ink (×0.72, ≥0.8 canvas px). Supersample where neighbouring rays disagree (hit/depth/kind/normal/cut). Bodies entering frame may fade in screen-space, starting inside enough that the edge reads 0.

### 8.7 What the reviewers saw, and the fix

Symptom → cause → fix table: `webgl-light-recipes.md`.

## 8b. Shaders on a turning group

Parts move as rigid groups (`references/3d.md`): anchor to a part (`controller.anchor` → world/screen/direction uniforms) or a surface (`glslPose`/`GLSL_TURN` + `TURN.poseUniforms`, rest-world coordinates). Emitted smoke/sparks/oil integrate in world from the anchor, never through the group transform. Front canvas over live layers masks ink by parts painted after the effect's part (`TURN.cover`, silhouettes +0.3 vb; read `MAX_FRAGMENT_UNIFORM_VECTORS`, fallback below 128); back canvas between live layers needs no mask. Moving-part fallback is a `T.billboard` in viewBox px — scale world sizes by `G.scaleOf(P)`. Detail: `webgl-craft-cases.md`.

## 9. Verify

`scripts/drive.mjs` for motion, `capture.mjs` for stills; usage in `references/verify.md`, detail in `webgl-verify-perf.md`.

- **Contact sheet across every transition** (start, phase changes, steady, stop), slowed `["slow", 0.05]` — headless captures take 60–200 ms and block frames. `--preload` `window.__driveSpeed=0.04` slows from frame one; `["until", …]` waits for phases; hold idle tours off (wall-clock timer).
- **Numbers, not just pictures.** Read uniforms/mean RGB in the same task as the draw (`preserveDrawingBuffer` off; separate-task zeros are artefacts). Per frame: hue and luminance monotonic through phase changes except bursts. In light log ink `1 − lum(rgb + 1 − a)` per region across first light, changes, fade-out — no hump, no dip. Probe centre/rim along heating ramps (blackbody order, rim cooler, no salmon/grey); volume ink peaks on axis.
- **Edges read 0**, last 10 rows/columns, every phase.
- **Dark path** matches baseline behind `uLight`; dark plate in a light page, ±WebGL.
- **Crops** 2×/4× at every effect–SVG meeting (rims, lips, edges, walls, corners, occluders, openings stopping at the rim all round); light ink–stroke at 8–16×. Compare front-SVG-hidden vs canvas-hidden.
- **Fallback** `--no-webgl`: no `data-gl`, reads in both themes, same light inks/ground, all bodies present, slowed first-light handover without dip. **Reduced** `--reduced`: one still representative frame. **Console clean** (`onError`).

## 10. Performance

Cost ≈ pixels × samples. Measure in a real browser before shipping heavier than the worked cases; log `gl.getParameter(gl.RENDERER)` (headless may be SwiftShader). Too slow: cut samples, then `maxRatio`. Counts and timings: `webgl-verify-perf.md`.

## Detail Files

- `references/webgl-worked-examples.md` — Raptor/ripple layer stacks, stack CSS, complete minimal page. Open with `muse.read` for layer placement, splitting effects, or starting a shader page.
- `references/webgl-craft-cases.md` — measured bug behind each §7 rule (envelope constants, history texture, dither code, loop cases) and §8b detail. Open with `muse.read` when transitions pop, terms cut, or shaders ride moving parts.
- `references/webgl-light-recipes.md` — ink stacks/ramps, cavity tokens, phenomenon constants, fallback/stroke cases, §8.7 symptom table. Open with `muse.read` for any glow on paper or light review failure.
- `references/webgl-verify-perf.md` — slowed sheets, uniform/ink logging, edge readback, probes, fallback checks, measurements. Open with `muse.read` when verifying or profiling.
