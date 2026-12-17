# Kit API

`kit/iso-kit.ts`, same API in `kit/iso-kit.mjs`. World `[x, y, z]`: x/y floor, z up, ~1 px units. Screen `[sx, sy]` in the SVG viewBox. Paths are SVG `d` strings, rounded to 0.1.

Entry points and governing rules; full tables in the detail files at the end.

## 1. Types
```ts
type Flat = [number, number];            // screen point
type Point3 = [number, number, number];  // world point
type Plane = [number, number];           // floor point (x, y)
interface Plan { x: number; y: number; w: number; d: number; r: number }   // floor rounded rectangle
interface Projection { origin: Flat; scale: number; azimuth?: number; elevation?: number }
interface SolidPaths { fill; outline; crease; top; shades: string[4]; bevel?; seamless? }
type Tone = "hi" | "mid" | "lo" | "faint";
type LineTone = Tone | "lit" | "red" | "green" | "blue";
```

## 2. Camera
- `fitProjection(points, width, height, { pad = 24, headroom = 0, azimuth = 45, elevation = 30 })` fits points in the viewBox; pass every extreme (`boxCorners`, tallest tip). `iso(point, P)` world→screen; `depthOf` larger = nearer (sort ascending, back to front); `towardViewer(P)` = `[cos a, sin a]`, visible faces point this way; `screenRise(h, P)` px per height; `cameraOf(P)` raw sines/cosines.

## 3. Solids
All solids are prisms: a floor outline extruded straight up.
- `slabOf(plan, z, h, P, steps = 8, bevel = 0)` rounded box (steps/corner 2–4 small, 8–10 large; `bevel` 0.3–1.6 top inset highlight into silhouette corners); `cylinder(cx, cy, r, z, h, P, steps = 32, bevel = 0)` post/puck/knob (16–20 steps small, 56–72 big discs); `extrude(ring, z, h, P, { convex = true, bevel })` any outline (`convex: false` for concave: faces, not hull).
- `ringOf`/`roundedPlan(plan, steps)` rounded-rectangle points (same function); `circleRing(cx, cy, r, steps)`; `insetPlan(plan, by)` shrink (negative grows); `corners(plan, inset)` feet/screws; `boxCorners(plan, z0, z1)` for `fitProjection`; `haloOf(plan, z, h, P)` soft-shadow fill.

`SolidPaths`: `fill` (paper, hides behind), `shades[0..3]` (sides by light), `top` (lighter), `crease`, optional `bevel`, `outline`. `solidSvg`/`<Solid>` paint in that order.

## 4. Lines on faces
`onTop(points, z, P, closed?)` / `lineOnTop(a, b, z, P)` polyline/segment on a horizontal face; `planOutline(plan, z, P, steps)` rounded-rectangle face outline for grooves/inlays (with `insetPlan`); `ring(cx, cy, r, z, P, steps)` face circle for screw rings, bezels, seats; `segment(a, b, P)` any 3D segment; `rise(at, z0, z1, P)` vertical segment; `pointsAt(points, P)` projected screw/rivet dots; `dotGrid(x, y, cols, rows, gap, z, P)` perforations; `topMatrix(at, z, P, along = "x")` / `sideMatrix(at, z, P, "left" | "right")` lay text flat on a top/vertical face for `faceTextSvg`/`FaceText`.

## 5. Parts library
- `knurl(cx, cy, r, z0, z1, count, P, inset = 0.4)` vertical lines on a cylinder's visible half; `sideArc(cx, cy, r, z, P, steps)` visible front half of a horizontal circle on a cylinder side (seams, bands); `sideRing(center, r, "x" | "y", P)` circle on a vertical face (bores, rod ends, lenses).
- `sideSeam(plan, z, P, steps = 8)` the box version: visible near half of the rounded plan at `z`, wrapping corners, ending on the slab's vertical silhouette edges. Pass the slab's own `steps`, draw as its `inner`. This is how to draw a weld bead, band, lid seam or trim on a box — never a `segment` inset from the corners. `ringSeam(ring, z, P)` for any floor outline.
- `coil(from, to, [cy, cz], r, turns, "x" | "y", P)` → `{ back, front }` spring halves; paint back → rod → front.
- Ticks: `topTicks(...)` on a top face from `edge` in +y/+x, `sideTicks(...)` down a vertical face, `radialTicks(cx, cy, r, count, every, z, [minor, major], P, from = 0, span = 2π)` dial ticks (angle 0 = −y, clockwise from above). Signatures in `kit-core.md`.

## 6. Moving things
- `translateAlong(P, [dx, dy, dz])` moves a pre-built group by a world offset; `holdStill(element, [dx, dy])` counter-translates `[data-hold]` clips inside a moving group (same offset; for `G.rodOut`); `axisVector(P, [1,0,0])` screen vector per world unit (pointer→world). Z-rotation needs rebuilt paths per frame/step, not a screen transform — cheap for needles and small parts.

## 7. SVG strings
- `solidSvg(paths, { tone = "hi", crease = "faint", halo, lit, flat, className, inner })` — `inner` sits just before the outline, for seams under the silhouette stroke. `paths.seamless` adds `data-seamless`; `ISO_CSS` then strokes each tone region in its own colour so abutting sheets show no hairlines.
- `lineSvg(d, { tone = "lo", dotted, dashed, flow, className, free })` — `flow` animates dashes. `free: true`/`"start"`/`"end"` writes `data-free`: that end may stop on a bare face (printed-text rules, needle tail, pointer tip); every other line end must land on something (`scripts/lines.mjs`).
- `dotsSvg(points, { size = 0.5, tone = "mid", pulse })` — points may carry opacity `[x, y, 0.4]` (how faded bolt circles end). `fadedSvg(list, style)` draws `[{ d, alpha }]` lines for textures fading toward a limb. `fadeLineSvg(points, { fade = [start, end], tone, className, stops })` fades one line's ends out mid-face (faded ends carry `data-free`; ramp under a quarter turn).
- `wireSvg(from, to, { via, tone, dotted, dashed, flow, ends, size = 1.2 })` connector with terminal dots; `faceTextSvg(transform, text, { size = 3, tone, anchor })`; `groupSvg(children, { class, transform, "data-part" })`.
- `figureSvg({ width, height, label, body, standalone: false | "dark" | "light", className })` — `label` is the accessible description; `className` helps stacking under a canvas (`rt-back`, `rp-back`).

## 8. Card and page
- `plateHtml({ fig, title, hint, readout, keys: [{ mark, label }], caption, body })` the card (`mark`: raised/flat/lit/edge/dim/dotted/dashed/red/green/blue; readout `data-readout`).
- `pageHtml({ title, theme = "dark", body, script, width = 650 })` standalone document, `ISO_CSS` inlined (`kit/iso.css` is the same text).
- `scripts/inline-kit.mjs`: `kitScript()` prepended so the page can call kit functions while animating; `glScript()` (`kit/gl.mjs`: `GLSL_ISO`, `glCamera`, `glLayer`, `smooth`, `burst`, `settle`) after it on shader pages (`kitScript() + glScript() + live`), or alone if live code calls no kit function; `turnScript()` the 3D runtime (`TURN`, `TURN_CSS`) for live parts. One module script: never redeclare `smooth`/`burst`/`settle` — a second `const smooth` kills the page.

## 9. React components
`kit/react/draw.tsx` (server-safe, props mirror section 7): `<Solid>`, `<Line>`, `<Wire>`, `<Dots>`, `<FaceText>`, `<IsoFigure>`, `<Plate>`.
`kit/react/live.tsx` (`"use client"`): `useReadout()` → `{ anchor, say }`; `useLoop(tick: (dt, calm) => keepGoing, running)` → `kick()`; `follow(current, target, dt, seconds, calm)` exponential easing; `spring(state, target, dt, stiffness, damping, calm)` sub-stepped, true when settled; `useEased(target, seconds)`; `useInView`, `useStillness`, `asksForStillness`; `Stage` (adds `data-inview`).

## 10. Round parts (`kit/lathe.mjs`)
`kit/lathe.mjs` turns a profile around **any** axis (bells, flanges, valve bodies, volutes, fittings, angled actuators), returning `SolidPaths` for `solidSvg`. `import * as G from "../../kit/lathe.mjs"`. Full reference: `kit-lathe.md`.

**Frames** `{ o, a, u, v }` (origin, unit axis, radial directions); points are `(s, r, angle)`. `frameAlong(o, a)` chooses `u`/`v`, `frameOf(o, a, u, v)` fixes angle meaning; also `pointOf`, `radialOf`, `tangentOf`, `angleToward`.

**Solids.** A meridian is `[s, r]` points; `[s, r, 1]` marks a smooth ring (no crease), for bells and domes.
- `solidOf(profile, F, P, options)` closes to the axis at both ends, picks `steps` from largest radius — the usual turned part.
- `lathe(meridian, F, P, { steps, fill = "auto", hole, bevel = 0, rims = "all", smooth = "auto", waist = 0.5 })` general solid of revolution. `fill`: `"auto"` (hull, or true silhouette if waisted), `"surface"`, `"hull"`, `"facets"` (visible facets only, no outline; open/concave seen from inside). `hole: [s, r]` cuts a round hole (tube end); `rims`: `"all"/"none"/"first"/"last"/"ends"`.
- `disc(s0, s1, r, F, P)` axial cylinder; `ringBand(s0, s1, rIn, rOut, F, P)` annulus; `sphereOf(centre, r, P)` exact smooth ball — bearings, tees, knobs, never a smoothed profile. `saddleOf(F, a, start, s1, P)` curved-host pad on the true intersection (seat flanges there, no rim gap); `prismOf(F, polygon, s0, s1, P)`; `stadium(r0, r1, offset)`.
- `stepsFor(radius, least, most, scale)` facet count (~3 px/facet with `scale`); facets set tone fills only — outlines/rims/creases come from the true circle. Also `outlineOf`, `softOf`, `profileCurve`, `silhouetteOf`/`silhouettePoints`.

**Smooth shading.** Unsmoothed, curved profiles show a staircase of tone blocks. Any smooth vertex enables it (`smooth: "auto"` default; `false` off, `true`/`{rows}` forced, `{slope}`/`{slope, radius}` analytic); result is `seamless`, flat caps stay faceted. **Hand-typed knots are not a curve** — interpolated `dr/ds` plateaus and overshoots, bands stall then lurch — so any curved body larger than a fitting gets an analytic `r(s)` and `smooth: { slope }`; audit `wobble` flags the rest. `{slope}` shares one normal field across bands; `{slope, radius}` also takes the surface analytically (two knots per band, as `bandsOf` passes).

**Long body in bands:** `bandsOf(profile, cuts, F, P, { slope, radius, steps, rows, rims, fill, samples })` cuts at `cuts` for depth-sorting against wrapping pipes (analytic slope+radius, or neither — one fitted curve). Bands carry `paths` for `solidSvg` (outline cleared), `seam` for `inner`, `profile` to record; draw `sidesOf(from, to, { ends })` once over them (small depth bias, record its `points`) for one kink-free outline. Never hand-build from `bandOfProfile` calls.

**Surface lines/dots** draw only what faces the viewer (`slope` hides them at the turn): `arcOf(F, s, r, P, { slope, inward, from, to, trim })` ring arcs — draw as the solid's `inner`, never appended (seam caps notch the silhouette); `circleOf` full circles; `ribsOf(F, s0, s1, r, count, P, { twist, r1, fade, seams })` axial ribs/knurl (fade → `fadedSvg`; `seams` shares one `s`); `rodOut(F, from, to, r, P, { stroke })` gland rod — clip by its `clip` (`data-hold`), `holdStill` on move, record `A.slide`; `spokesOf` radial face lines; `dotsOf(F, s, r, count, P, { all, fade })` bolt circles (prefer `fade` to high `least`); `fadeOf`, `facingOf`.

**3D paths:** `fillet(points, radius, perArc, { P, tube, margin })` rounds polyline corners (straight legs first; `P`+`tube` grows edge-on bends so outlines don't fold); `resample`/`pathLength`/`cut`, `pointAlong`/`tangentAlong` for placing fittings, `spiral` (volute), `arcPoints` (manifold/harness). **Vectors/camera:** `viewOf` (`dot3(p, viewOf(P))` = `depthOf`), `lightOf`, `scaleOf`, `toneOf`, `bandOf`, `hullOf`, `runsOf`, `dot3/add3/sub3/mul3/len3/unit3/cross3/lerp3`.
**Traps:** unsmoothed quantisation follows facet slope — mark curved knots smooth or `smooth: true`. Smooth shading is heavy (~9 KB small ball vs `sphereOf` <3 KB); keep `rows` low on small parts.

## 11. Pipes, tubes and cables (`kit/tube.mjs`)
`import { tubePieces, tubeSvg, runsOf, crossingsOf } from "../../kit/tube.mjs";` Full reference: `kit-tube.md`.
- `tubePieces(points3, radius, P, { maxLength = 30, spacing = 2.2, closed, breaks, gaps, caps = true, stripes = "auto", rings })` chunks a route into ribbons (paper body, shine toward light, shade away, edge lines). `radius`: number or function of `t` (tapers, volutes). `breaks`: arc lengths ending a chunk; `gaps`: `[from, to]` spans hidden by a collar/clamp/valve/fitting. Gap and route ends get elliptical caps (unless `caps: false`/`[start, end]`) so pipes meet flange faces on the right curve. Returns pieces with `mid` (depth-sort), `points`/`radii` (record for audit), `wide` (stripes drawn; decided per route so tapers don't drop them at joints). `rings: { pitch, twist, cross, fade, phase, steps, tone }` cross-section texture (braid, corrugation, armour), joint-continuous, limb-fading.
- `tubeSvg(piece, { tone = "hi" })`; `.tb-body/.tb-shine/.tb-shade` fills are in `ISO_CSS` — override in page CSS only to restyle. `runsOf(total, gaps)` drawn spans (record each); `crossingsOf(points, centre, axis, radius)` clamp-disc crossings to gap by thickness.
- **Depth-sort each piece** at `G.dot3(piece.mid, G.viewOf(P))`; `maxLength` 6–18 weaving, 400 flat floor ring; split layers by `piece.mid`. Raptor-dense: record pieces, let `orderKeys` (§12) settle keys.
- **Anything wrapping a pipe splits it** — gap at collars/bands/bellows/clamps/valves (`gaps: [[at - t/2, at + t/2]]`) or no key orders them.
- **Raptor `pipe()`:** fillet at 2.6 × r (≥3), straight leg ≥ valve/bellows body + fillet cuts; collars first as `gaps`; record chunks and runs; collars `owner`-ed by the pipe. `cable()`: terminal dot vs connector shell so ends land on something apart; both take `free: [start, end]`; viewer-facing ports start from an `elbow` fitting.

## 12. The audit (`kit/audit.mjs`)
`import * as A from "../../kit/audit.mjs";` Full reference: `kit-audit.md`.

Detailed figures fail invisibly at 1× — pipes through parts, flanges off mounts, hanging/sunk parts, pinching routes, bends on other outlines, dangling cable ends, wrong overlap order. The audit measures all of it from real geometry.

**Hook:** one recorder, helpers put items and record shapes into it, settle keys, end with `auditOrExit`.
```js
const R = A.recorder(P, { order: STAGGER, spring: SPRING });
R.put({ piece: "base", at: centre, bias: 0.1, svg, shapes: [R.solid(A.slab(plan, 0, 6, { name: "base.plate" }))] });
R.route("base.cable", route, 0.6, { piece: "base", gaps, limp: true });
A.settle(R, P);
R.items.sort((a, b) => a.key - b.key);
A.auditOrExit(R, P, { crowd: [] });
```
`--audit` prints the report, exit non-zero on any failure; without it `auditOrExit` returns at once. No `order` → explode checks reduce to rest pose. Live page shares `STAGGER`/`SPRING` so audit and page can't drift. Record a shape for everything drawn, world units, including static parts outside the sorted layer — nothing escapes.
- `recorder(P, { order, spring, ground })` → `{ items, solids, tubes, routes, put, solid, route, nameFor }`; `put` keys items (`dot3(at, V) + bias` unless `key` passed) and stamps shapes with `move`/`ride`/`piece`; `route` records one tube per drawn run.
- `settle(R, P)` measures overlaps, solves keys, keeps item order (sort after); every build. `audit(R, P, { allow, crowd, cover, ground, frames, apart })` → `report`/`failures`; excuses: `allow` depth, `crowd` crowding, `cover` stand-ins. Line markup is `scripts/lines.mjs`, not the audit.
- Shapes matching the drawing: `solid`, `lathe`, `body`, `disc`, `ring`, `box`, `orientedBox`, `slab`, `extruded`, `cylinder`, `prism`, `ball`, `tube`, `slide` (gland rod, on the moving item); turned shapes trace the drawn curve. Metadata: `name` (prefix-matched), `owner`, `touch`, `bundle`, `joined`, `limp`, `anchor: false`, `fitting`, `seated`, `cut`, `curve`.
- Checks: `clearances`, `solidClearances`, `terminals`/`mountsOf`, `looseEnds` (`free` listed separately), `supports`, `seats`, `selfOverlaps`, `wobble`, `folds`, `crowding` (slender solids count as lines), `coverage` (stand-in shapes), `depthOrder`. Each in `kit-audit.md`.

## 13. The WebGL layer (`kit/gl.mjs`)
Full reference `kit-webgl.md`; contract in `webgl.md`.
- `GLSL_ISO` prelude `glLayer` prepends: camera uniforms (`uCanvas`, `uView`, `uOrigin`, `uK`, `uCam`, `uTime`) and `viewOf`, `project`, `towardViewer`, `rayOf`, `pixelOf`, `lightDir`, `onFloor`, `onWallX/Y`, `hash12/13`, `noise2/3`, `fbm2/3`, `window`, `tonemap`. Never redefine one in a fragment.
- GLSL `rayOf(vb)` + `t·towardViewer()` is a pixel's ray (larger `t` nearer); `pixelOf()` world units per canvas pixel (divide by `uCam.z` floor depth, `uCam.w` up a wall). `glCamera(P)` → `{ origin, k, cam }`, Node-safe, put in page `DATA`.
- `glLayer({ canvas, fragment, view, camera, uniforms, fixed, extensions, maxRatio = 1.5, onError })` → `{ gl, extensions, set, draw, clear }` or `null`. `fixed` set once; supported `extensions` enabled/returned; `draw(values, time)` sets camera uniforms + `uTime`, then values.
- JS: `smooth(a, b, x)`; `burst(age, rise, fall)` attack then exponential decay, 0 for `age ≤ 0`; `settle(state, target, dt, seconds, calm)` critically damped spring, true while moving. Free via `glScript()`.
- `GLSL_TURN` opt-in 3D chunk: pose functions (`toGroup`, `toWorld`, `dirToGroup`, `dirToWorld`) + `coverOf` masks; defines `toWorld` — don't prepend to a fragment declaring its own. `glslPose(Name, prefix)` same per group, fed by `TURN.poseUniforms`.
- Uniform values: numbers, `vec2`–`vec4`, longer arrays for uniform arrays; no ints/matrices/samplers (bind textures via `layer.gl`); unknown or optimised-away names skipped.

## 14. Tools
- `scripts/capture.mjs` one-shot screenshots (desktop/phone/hover/keys/timed/4×/reduced-motion/console), WebGL on. `scripts/drive.mjs` scripted Chrome sessions; `--no-webgl` fallback, `--preload` pre-page script; `["lines"]`, `["turn", …]`, `["orbit", …]` actions. See `verify.md`.
- `scripts/lines.mjs` line-end check: every texture line ends on a stroke, dot or outline, or under a later fill; `--out` rings failures, exit 1 on any.
- `scripts/inline-kit.mjs` `kitScript()`/`glScript()`/`turnScript()` for standalone pages.
- `scripts/turn-check.mjs` 3D checks (`--fidelity/--order/--pops/--lines/--perf/--states/--part/--out`; planted controls first, `3d.md` §14); `turn-bench.mjs` emit/order CPU, 360 angles.

## 15. Turning groups
Optional 3D mode; guide `3d.md`, full lists `kit-turn.md`.
```js
import { turning, separate, gjk } from "../../kit/turn-build.mjs";
import { TURN, TURN_CSS } from "../../kit/turn.mjs";
import * as TA from "../../kit/turn-audit.mjs";
```
- `turning(P, { recorder, scale = 1 })` → `T`: `T.group(name, { parent?, turn | slide | hinge | free })` rigid groups; `T.layer`/`T.stack` layers back-to-front; parts `T.prism/round/lathe/ball/tube/fixed/plane/billboard/split` at rest in world coordinates, common options `{ name, group, layer, tone, crease, lit, material, owner, details }` (`3d.md` §4); materials `gold`, `chrome`, `steel`, `gunmetal`, `rubber`, `brass`, `copper`; `T.build({ statics, poses, verify, strict })` → `{ svg, data, css, report, layerSvg, verify, planesByName }`.
- `separate(A, B, hints)` / `gjk(A, B, warm)` → `{ n, d, margin }` (plane solver).
- `TURN.mount(stage, data, { onHold, onFrame, follow })` → controller (`set`, `render`, `pose`, `anchor`, `cover`, `order`, `destroy`, …), installs `window.__isoTurn`; `TURN.cover`/`poseUniforms` feed `coverOf`/GLSL pose chunks; plus rotation helpers, materials/CSS, pipeline members.
- `TA.orbitOrExit(T, R, P, { flag = "--audit", … })` orbit audit on flag, exit 1 on failure; ends `turn audit passed` / `partial` (`only`) / `quick`. Underneath: `orbit`, `orbitReport`, `orbitFailures`, `posed`, `eventsOf`.

## Detail Files
Open with `muse.read` as needed.

- `references/kit-core.md` — §§1–6, 14 in full. Open when a signature, default or step count is unsettled above.
- `references/kit-svg-react.md` — §§7–9 in full. Open when an SVG/card/React option or rendering detail is unsettled above.
- `references/kit-lathe.md` — §10 in full, incl. worked Raptor bell. Open before a curved, turned or banded body, or seating a part on a curved host.
- `references/kit-tube.md` — §11 in full. Open before routing pipes/cables that weave or pass through collars, clamps or valves.
- `references/kit-audit.md` — §12 in full. Open when wiring the audit, recording a shape, or reading a failing line.
- `references/kit-webgl.md` — §13 in full. Open when writing a shader fragment or sending uniforms.
- `references/kit-turn.md` — §15 in full. Open when building or driving a 3D figure.

