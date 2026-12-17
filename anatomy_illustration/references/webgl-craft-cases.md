# WebGL craft cases: the bug behind each rule

Detail for `webgl.md` section 7 (and 8b, turning groups). The rules themselves are in `webgl.md`; this file keeps the measured cases, envelope constants and formulas behind them. Open it when a transition pops, a term is cut, or you are tuning springs, history textures, dither or a shader on a moving part.

## Nothing pops: envelope cases

- **One-shot events use `burst`.** The first ignition flash went 0 to full in one frame and whited out the card. Every event (flash, shock, ground ring, shutdown pop, card shake) uses `burst(age, rise, fall)` from `kit/gl.mjs`, a smoothstep attack then an exponential decay, with a 50–90 ms attack (zero slope at onset):
  ```js
  const flash = calm ? 0 : burst(sinceMain, 0.08, 0.13);
  ```
  An alpha function `t·e^(−t)` ties decay to rise and stays white too long. Keep whole-card flashes low: a flash plus a CSS veil at 0.9 opacity whited out the card for six frames, so the veil is `flash × 0.32`.
- **Phase changes are crossfades driven by the physical quantity.** A separate preburner term that died while the main plume grew read as an instant colour switch. Colour, brightness, raggedness, tongue length and splash are all functions of chamber pressure, and pressure moves on a spring toward each phase's target.
- **Colour gets its own slow envelope.** Driven by pressure alone, the orange-to-violet change crossed its smoothstep window in about 0.23 s on a fast spring, and brightness dipped 33% and came back inside the 130 ms flash: a cut hidden by a flash. The fix: hue has its own critically damped envelope, `settle(burn.hue, lit && burn.pc > 0.2 ? 1 : 0, dt, lit ? 0.32 : 0.5, calm)`, sent as `uHue`; brightness is a separate `uGlow` computed in JS so it falls monotonically from 1.15 to 1.0 as hue rises; the pressure spring is critically damped (stiffness 20, drag 2√20) so it doesn't overshoot to 318 bar.
- **Brightness during a fade-out only falls.** On shutdown the plume flared back up as an orange flame, because `mix(a, b, hue)` with `b < a` rose again as hue decayed. The glow level freezes when shutdown starts and is then scaled only by quantities that fall.
- **Recheck neighbours when you change a spring.** Once the pressure spring was critically damped, the preburner tongue nearly vanished; that leg needed its own stiffer critical spring (stiffness 64).
- **One-shot flags belong to the event.** Re-igniting within 2 s of a shutdown lost the next shutdown pop, because the pop's clock was only reset after a quiet period. A per-burn `popped` flag decides it; resetting the clock in `ignite()` would have cut off a pop still fading.
- **Changes travel through the medium.** When the ripple tank's frequency changes, the new wavelength doesn't re-lay the whole field at once. Each frame the page records the source's true phase, ω, k, damping per mm and 1/group speed, keeps 32 samples 50 ms apart, and uploads them as a 32 × 2 texture to both shaders. Each point finds its age `r / groupSpeed` with one fixed-point step on its own history's group speed, and reads k and damping from that age, so the new wavelength spreads outward from the dippers.
- **Keep the phase continuous through a change.** The first version used `θ = k(age)·r − φ(t)`. During a sweep the term `r·dk/dt` made far crests race and alias, and damping amplitude while frequency moved (`calm`) blanked the pattern: mean paper brightness dipped 17%. Now `θ = kE·r − uPhase + Ψ(age)`, where `Ψ` is the phase the source gained since that sample beyond what its ω predicts (`lag` in `packHistory`). At a fixed point crests then move only as fast as ω changes, so no amplitude damping is needed; a small motion-blur term (`gMove`, how far crests move per frame) softens caustics during fast changes.
- **First light fades in.** The ripple lamp fades in over 0.9 s on first view (`smooth(0, 1, (lampClock − 0.15) / 0.9)`). In dark the SVG plain-water fill fades out on the same value through a CSS variable (`--rt-lamp`). In light the water fill is hidden whenever WebGL runs, and the paper is drawn from the first frame (lamp 0) at its unlit grey (`off`) and mixed toward lit ink by `uLight`, so first light only brightens; the first version started from bare paper, so trough ink and the plain-water fill darkened the tank as the lamp came on. For an emitter on paper the same rule reads the other way: ink only grows as light comes in (`webgl.md` section 8.2).

## No hard spatial cut-offs: cases

- A bead term was cut off sharply at both ends of its range by an `if`; it now fades in and out with smoothstep.
- The plume had an `if` box, a `s < .01 continue` and a `step(ax, R0)` halo mask. All three showed as seams.
- A screen-space glow column ran from the nozzle to the bottom of the canvas; the last rows still had alpha 11–19/255, so it ended in a straight horizontal line under the deck. It is now a world-space halo bounded by the ground, and the last 10 rows and columns read exactly 0.
- A wide `exp()` flash and the floor-coordinate steam were still visible at the canvas edges; both now fall to zero inside the canvas.
- Cell noise looks only inside its own cell, so a feature whose offset plus radius plus soft tail reaches past the cell's half-width is clipped flat at the cell edge. Keep `offset + wobble + radius + tail` under half a cell, or test the 3 × 3 neighbouring cells. A blind-test bubble field let a centre sit 0.31 of a cell off-centre with a reach of 0.86 against a 0.85 half-cell.
- Radial noise that used `atan` had a seam along one angle; use `noise3(vec3(dir, r·k − t))` of the direction vector.
- A CSS `radial-gradient` with percentage stops ended outside its element; use `circle closest-side` so the gradient ends inside it.
- The ignition shock was a 2D circle around the projected exit; its lower arc ran over and under the deck and painted over both columns. It is now a real sphere: each pixel ray hits it at two roots, roots below the ground are hidden softly, each root is limb-weighted, and each goes to the back or front canvas by the engine proxy (`webgl-worked-examples.md`).

## Tonemap and dither

Without output dither, large soft terms became 8-bit staircases (runs of 18–34 px per level), and screen blending made them worse. Dither after tonemap with about ±1 LSB of animated triangular noise, gated so empty pixels stay exactly 0 (the Raptor's `inkOf`):
```glsl
col=tonemap(col,1.15);
float m=max(col.r,max(col.g,col.b));
float n=(hash12(gl_FragCoord.xy+fract(uTime*.61)*91.)+hash12(gl_FragCoord.yx*1.37+fract(uTime*.37)*57.)-1.)/255.;
col=max(col+n*smoothstep(0.,1.5/255.,m),0.);
```
Band-limit fine detail: the ripple tank fades out each wave whose projected wavelength drops below 2.5–5 device pixels (its `fine` term); otherwise a 28 Hz pattern turns into moiré.

## Render only while it matters: cases

- Cap the device ratio at 1.5 (the `maxRatio` default). Draw only while the effect is active: the Raptor clears both canvases and lets the loop stop once every envelope is below 1e-3. Stop offscreen with the same `IntersectionObserver` as the rest of the figure, and redraw on `resize`.
- An effect that never rests (bubbles in a returning flow, a pilot flame) keeps the shader drawing at idle, but not the rest of the figure: split the loop so SVG work (depth sort, gauges, readout) runs only while something in it changes, and run the effect alone, at a reduced rate if it is slow. A blind-test bench kept its whole tick at 60 fps forever because one envelope settled at 0.54 instead of 0.
- Gate costly terms with uniform checks (`if(uSmoke<.0004&&uVent<.0004)return vec3(0.);`); uniform for the whole draw, so they cost nothing when off.

## Shaders on a turning group (section 8b detail)

In a 3D figure (`references/3d.md`) parts move as rigid groups, so a shader has to follow them.

- **Anchor to a part**: `controller.anchor(group, restPoint, restDir)` gives `{ world, screen, direction }` every frame; pass them as uniforms. That is how an LED rides a flexing fingertip, a flame stays on a ruptured line's end and a spark source sits on a knuckle.
- **Anchor to a surface**: prepend `glslPose("Dial")` (or `GLSL_TURN` for one group) and pass `TURN.poseUniforms(controller, "dial", "uDial")`. Then `vec3 q = toDial(onFloor(vb, z))` is the surface point in the group's rest-world coordinates; oil pooling on a turntable, a texture revealed by light and a scorch mark all turn with it. `GLSL_TURN` defines `toWorld`: don't prepend it to a fragment that declares its own.
- **World space stays world space.** Smoke, sparks after they leave the source and oil on the bench never touch a group transform; emit at the anchor's world position, then integrate in world.
- **Occlusion by live parts.** A front canvas sits over a live layer; mask its ink with the parts painted after the effect's own part: `TURN.cover(controller, [partName])` → `uCoverEdge`, `uCoverCount`, then `ink *= 1. - coverOf(vb, .7 * px)`. The masks are the exact convex silhouettes pushed out 0.3 vb, so ink stops at the occluder's stroke: six polygons of ten edges each, and the cover chunk uses 70 uniform vectors. Read `MAX_FRAGMENT_UNIFORM_VECTORS` and keep the SVG fallback below 128.
- **A back canvas between live layers** needs no masks: put the surface that receives light in its own live layer under the parts that cover it (the turning dial's face under the hand).
- Vector uniform arrays (`uniform vec3 uSpark[24]`) take a `Float32Array` through `draw`.
- **The SVG fallback on a moving part** is a `T.billboard({ part, at, normal, svg })` inside the owning part, hidden under `[data-gl]` and handed over with `(1 − u)/(1 − u·α)` (`webgl.md` section 8.5). Its markup is in viewBox px centred on the projected point, not world units, so scale world sizes by `G.scaleOf(P)`: a glow for a lens of radius 1.1 is `<circle r="${(1.1 * G.scaleOf(P)).toFixed(2)}"/>`. Written as `r="1.1"` it draws a pin-dot about a third of the lens's size. Check it with `--no-webgl` and a 4× zoom.
