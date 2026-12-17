# Light-theme shader recipes and grounds

Detail for `webgl.md` section 8. The ink rules are there; this file keeps the per-phenomenon constants, cavity token values, worked ink stacks and the symptom table from the light conversions. Open it when building a glow, flame, molten body, spark, steam, plasma or Cherenkov effect on paper, or when a light figure fails review.

Seven figures were built on a dark plate and then converted to light: a pool reactor, a foundry pour, an afterburner, a glory hole, a tokamak, a plasma cutter and a forge. Each conversion took three review rounds; the constants below are what survived.

Anti-pattern: the Raptor's light plume (`inkOf`) multiplies every hue by a fixed dark red, `vec3(.62,.34,.3)`, and sets alpha to brightness, so the hottest gas comes out darkest and most opaque — reviewers called it "red ink smoke". Don't copy it. For light that isn't a glow, the ripple tank's grey ink (`uPale`) is the model: a tone curve `1 − uExpo.x/(1 + (e/uExpo.y)^uExpo.z)` takes crests to near paper-white and troughs to the kit's greys, and its water writes only the change from flat water.

## Ink stacks (section 8.1 detail)

Design the colour the paper should show as a ramp from light energy, then invert normal compositing over white, which shows `rgb + (1 − a)`:
```glsl
vec4 inkFor(vec3 seen,float cover){
  vec3 absorbed=1.-seen;
  float a=max(max(absorbed.r,max(absorbed.g,absorbed.b)),cover);
  return vec4(vec3(a)-absorbed,a);
}
```
Over white this composites to exactly `seen`. The reactor's `inkOf` does this with its `paperOf(e)` ramp, `e = 1 − exp(−2.3·max(lin))`: white → `TINT (.85,.93,1)` → `BODY (.2,.46,.94)` (by e .12–.5) → `RIM (.2,.68,1)` (.4–.65) → `ICE (.9,.98,1)` (.6–.9). The afterburner's `paperOf` mixes white → body → a pale core and inverts the same way.

`cover` is an alpha floor at the hot end: `WASH·smoothstep(.6,.9,e)` with WASH .52 in the reactor, `COVER·smoothstep(.45,.92,m)` with COVER .94 in the afterburner. Without it a near-white core has alpha near 0, the SVG lines behind it show straight through, and it reads as a hole, not light.

The other form is `vec4(colour·a, a)`: `colour` from a ramp, `a` from a saturating curve of energy (the tokamak's `glowInk`). Both work; `inkFor` also guarantees the colour the reader sees.

One ink per kind of light, separate accumulators, stacked back to front with `vec4 over(vec4 top,vec4 under){return top+under*(1.-top.a);}`:

| Term | Ink | Seen in |
|---|---|---|
| Emission, the hot thing itself | ramp body plus a pale core, alpha up to .96–.97 | plasma cutter `bodyInk`, forge `barInk`, tokamak `glowInk` |
| Light falling on a surface | hue pulled warm or cool, alpha capped at .5–.8 | foundry `castInk` and `tintInk`, tokamak `tintInk` (.5), plasma cutter `tintInk` (.75–.8) |
| Haze: steam, smoke, fume, breakdown gas | grey or lightly tinted, alpha `1 − exp(−density·k)` | plasma cutter `hazeInk`, tokamak `gasInk`, forge steam |
| Sparks and streaks | on top of everything | foundry and forge `sparks` |

The plasma cutter's `lightInkOf` is the clearest stack: `over(arcCore, over(bodyInk(body), over(arc, over(fumeInk, over(steamInk, tintInk(tint))))))`. Summing the energies first and inking the sum gives everything one hue and loses the pale core.

Finish: clamp `rgb ≤ a` after every sum (the afterburner showed a 1-LSB premultiply overflow); dither the final premultiplied value, rgb and alpha both, gated by `smoothstep(0.,1.5/255.,a)` (the glass furnace's `paperOut`, the foundry's `dithered`).

## Ink grows with light (section 8.2 cases)

- **Fade the finished ink once.** Scaling a premultiplied ink by `u` is an exact linear crossfade from bare paper to the full picture, monotonic in every pixel: the reactor's `ink*=uFirst`, the glass furnace's `paperOut(overInk(gas, ink)*uLit)`. The glory hole first faded each term before inking it (`*uLit` in `holeOf`, the port bore and the ball): the pale core arrived before its saturated body, then the ground darkened, so first light went pale and then dark. Build every light ink from unfaded tones (its `litOf()` returns 1 in light) and fade only the result.
- **Fade a glow by energy and alpha together.** Alpha only: a pale core stays pale and the thinning glow turns milky grey (the tokamak's contact band). Energy only: the glow runs back down its ramp. The tokamak scales energy down to a floor and alpha the rest of the way, `hot+=glowInk(c*level*(.3+.7*hold))*hold*(1.-hot.a)`, and the band stays pink-mauve as it goes.
- **Take the hue at steady brightness.** As energy falls the tonemap reddens and darkens the hue, and with alpha near its cap the ink rises: the afterburner's cavity got 55% heavier as the flame went out. Divide the burn by the local lit strength before taking the hue (`burn/lit`, `lit = la.x·glowOf(la.y)/LIT_GLOW`); blend hues by each part's share of the energy; tie alpha to energy, `cap·(1 − exp(−1.6·e/cap))`; at low cover warm the hue toward `EMBER` and scale alpha by `inkOf(hue)/inkOf(ember)` so the ink stays the same. With that, the window's ink fell monotonically from 1894 to 155 on the cut.
- **Hand-offs are plain premultiplied mixes.** The afterburner's jet has two copies, dry blue and lit warm, crossfaded with `mix(blue, warm, lift)`; a `max(alpha)` cover there doubled the dry jet's ink. Gate each copy so it can't pick up the other's terms: the dry shock disc leaked into the warm copy as a cream patch.
- **Envelopes that multiply can rise during a fade.** If a first-light envelope is still rising while the effect's own edge falls, the fade-out brightens: the tokamak did this when Home was pressed in its first half second. Freeze first-light growth while the effect is falling.

## A ground for the light (section 8.3 values)

Cavities in the SVG take a darker token set; a group class redefines the kit tokens for everything inside it, and in dark the same tokens are set to `inherit`. All four shade tones stay, so the inside still has form and reads as refractory, soot or deep water rather than a hole.

- Afterburner `.ab-inside`: paper `#4a453f`, shades `#3c3833` to `#544e47`, lines `#5e5952` to `#9b958b`.
- Tokamak `.tk-cavity`: `#66646e` to `#8b8992`.
- Foundry sooted bore tones (`--fd-bore-*-sooted`, a `color-mix` of `--anatomy-shade-0` with `--fd-soot-ink: #2f2a25`).
- Glory hole `--gf-void` and `--gf-bore`.
- Reactor water-column gradient (`--rx-water-top`, `-mid`, `-deep`, from `#edf2f4` to `#c9d7e0`).

The ground takes the light's tint live: the same tokens `color-mix` toward the light's hue by a variable the loop writes (`--ab-flame` at 30% on faces and 55% on lines and back plates, `--tk-cold-mix` for the violet of breakdown), so the SVG ground warms with the flame even without WebGL.

Where the shader paints an opaque cavity (the glory hole's `holeOf = overInk(emberInk(t,1.), vec4(SOOT,1.))`), read the token rather than retyping it: the foundry adds a probe path, sets its fill to each `var(--fd-…)`, reads `getComputedStyle(probe).fill` and passes the result as a `fixed` uniform (`paintOf` in its `mount.ts`).

Light around the source is a tint with a long tail. The tokamak's vessel read grey at flat-top until a long-range wash (`skin*(.14*exp(-gap/(.22*U))+.17*exp(-gap/(.9*U)))`) tinted its walls magenta. Measured on the column: `#6e6c76` with the plasma off, `#786778` with the wash at .17, which reads as lit; at .1 it still read grey.

Light only lands where the source can see. The reactor's surface light leaked onto a shield's cut face and coping until its seal test used the true top of the tank lip (`RIMZ`) rather than the deck. The plasma cutter lit the slat bay under the jet's lower end while the jet was visibly in the next bay; its `bayLight` now lights each bay by its share of the jet column, so the light crossfades from bay to bay as the jet moves.

## Recipes by phenomenon (section 8.4)

Hot bodies run dull red → orange → yellow → near-white, in that order and no other. Keep one stop table in the model, compile it to GLSL and use the same table for the fallback: the foundry's `INK_STOPS` (`inkRampGlsl`, and `glowInk` for the SVG), the forge's `STEEL_INK` (`steelInk`, `steelInkOf`).

- **Molten metal, forged steel, billets, kerfs.** Index the table by brightness temperature, so a dim far wall and a bright pour read from the same table (the foundry's `brightOf` inverts Wien from the green channel). The forge's stops: 560 °C `(.45,.09,.05)`, 680 `(.56,.07,.04)`, 780 `(.78,.10,.03)`, 950 `(.95,.38,.06)`, 1150 `(1,.78,.12)`, 1260 `(1,.93,.78)`. Alpha opens at visible glow: `steelGlows` over 560–820 °C, or the foundry's `INK_FROM`/`INK_FULL` over 470–590 °C, crossfading from the metal's own ground tone. The rim is cooler and darker (`steelInk(t − 140)`, the foundry's 150 K limb drop). A cream core appears only in the hottest centre (`steelPale` over 1050–1280 °C, at .8). A dark skin sits under the glow and grows as the metal cools: the forge's `barInk` runs from oxide `(.28,.29,.32)` to skin `(.24,.22,.23)` with cover up to .86. Reviewers' words for the foundry stream: "a cream core with an orange skin".
- **Glass gathers.** Alpha is a luminance gate, `GLOW_SEEN` .008–.028, about 600–710 °C. The colour is `pow(hue, mix(1.6,.8,warm))*mix(.62,1.,warm)`, running deep cherry → red → orange. The pale core (`CORE_PALE (1,.88,.62)`) sits where the pixel's own emission is brightest (`cored`, luminance .14–.24), not at a fixed radius. The cool skin (`SKIN_COOL (.3,.11,.07)`) only recedes. The first version had a salmon stage: a red mixed toward white is salmon, and no temperature looks like that — go through orange and yellow before anything turns pale.
- **Sparks.** A saturated head and a darker, cooler tail: the plasma cutter's `tailCooling` sets the tail at 0.62 of the head's temperature; the forge's tail ink is `(.42,.07,.02)`, alpha .75 capped at .8. Only the youngest third of a spark gets a pale core (`u < .35`). Keep the streak at least about 1.25 device px wide (`max(.35+.6px, 1.25px)`), or diagonal streaks bead at 10–24×. On white a spark is ink, so over a hotter emitter it must vanish: the foundry multiplies spark ink by `1 − cover·smoothstep(sparkT−60, sparkT+60, tb)`, against both the metal and the glowing bore. A spark that passes behind a jet fades by depth, `cover*smoothstep(-.4,.4,tJet-tS)`.
- **Flame and exhaust.** A saturated orange-yellow body with translucent edges, weighted toward the axis in light: `mix(1.,1.3-.6*smoothstep(0.,rf,r),uLight)`. Cut the limb mantle (`mix(.8,.3,uLight)`); the limb shell that gives a dark plume its edge draws an outline on paper and leaves the flame hollow. Keep raggedness to the outer part, widen the hot axis, and put the pale core at the nozzle, fading out over .4–.9 of the length. Check a cross-section: the afterburner's final flame reads `0 2 13 33 31 49 78 72 78 52 40 32 8` in ink from edge to edge. The dry jet is a faint blue column; shock diamonds are pale cream discs (`CREAM (1,.95,.86)`) with a warm rim and a soft edge (about .65 of the disc radius). Pushed stronger, a second diamond read as a knob or a washer, so it stays a faint lens.
- **Smoke and steam.** Light grey, never with a dark glow ink laid over it: edge `(.84,.87,.90)`, crown `(.97,.975,.98)`, underside `(.72,.76,.81)` by the cloud's own self-shadow; alpha `1 − exp(−density·k)`. Near a hot source, warm the cloud toward pale amber (`mix(steelInk(T), CREAM, .5)`); the forge first laid glow ink over the cloud and reviewers saw a salmon blob. A quench puff is a `burst` that leaves the tub: it climbs from 4 to about 40 units above the water, slowing as it goes (`PUFF` in the forge's `shader.ts`), clears the rim within about 0.15 s, widens from 7 to 13, thins as it grows, and shares the column's height window, so it never cuts off.
- **Plasma (tokamak).** Saturated magenta-violet: `inkBody(chroma)=pow(chroma,vec3(1.8))*vec3(.93,.86,.97)`. Above m .55 the core goes pale, toward white with 8% of the chroma kept. Alpha: `.97*smoothstep(.02,.42,m)*(1.-exp(-2.6*(m+2.*m*m)))`. Breakdown gas is a violet haze, `(.52,.44,1)` to `(.74,.68,1)`, alpha at most .64. Seen through the cutaway, the vessel's interior uses the cavity token set.
- **Cherenkov (reactor).** Vivid cyan-blue in a blue-tinted water column: the paper ramp above, over the SVG water gradient, with the hot end floored by `WASH` so the core covers the fuel lines behind it. Compress the pulse above critical (`1.+.75*log(level)`), so a 1.5 GW pulse brightens the pool without flooding the card. The glow on the hall wall uses a separate, weaker ink (`HALL_INK` .35).
- **Plasma arc (plasma cutter).** A violet arc `vec3(.6,.34,1.)` with a pale core `vec3(.96,.95,1.)`; warm tint ink on the plate and water, `mix(vec3(1.,.5,.08),vec3(1.,.68,.3),…)`, alpha `.75*(1.-exp(-3.2*sqrt(m)))`.

## Fallback and stroke cases (sections 8.5–8.6)

- Theme reading: chosen at build time (`pageHtml({ theme })`, or `data-theme` on the React wrapper; on the isometrics site the figure's build returns `theme` and `LivePlate` wraps a dark plate in its own `.iso[data-theme="dark"]`), read live from the nearest `[data-theme]` (`root.closest("[data-theme]")?.getAttribute("data-theme") !== "dark"`) and passed as `fixed` `uLight`. Hard-coded dark colours become tokens: `.x { --x: light }` then `.iso[data-theme="dark"] .x { --x: dark }`. Keying on the plate instead of `:not([data-theme="dark"])`: the forge uses `.iso-plate[data-plate="light"]`.
- Fallback blending: multiply saturated tints (they darken and leave the lines under them visible); normal-blend pale cores, because multiply can't lighten — the reactor's no-WebGL core is a radial gradient from `#fff` at .85 to `#dcefff` at .3, blended normally. Fallback colours come from the same ramp as the shader (the foundry's `glowLightCss`; the glass furnace's `gatherInk` mirrors the shader's gather ink exactly). Opacity on a pale token fades to grey, so give the fallback the saturated hue: the tokamak's fallback rings set `--anatomy-lit: #e0409c` and `--anatomy-hi: #f27ec0`.
- Fallback shape changes crossfade: the tokamak's no-WebGL plasma ring is 11 precomputed rings (`LIMITED_RINGS`), neighbouring rings crossfaded with linear weights that sum to 1 on the same eased radius the shader draws; with 6 rings a doubled outline showed mid-fade.
- Nothing with gaps goes under a translucent ink: the forge's heat band was strokes with paper between them and printed grey streaks through the bar's 14% transparency; it is now a face filled with the heat gradient.
- The handover from fallback to shader is exact: canvas ink rises by `u` while the fallback under it goes. A linear `1 − u` on the fallback makes the middle of the fade paler than either end; set the fallback's opacity to `(1 − u)/(1 − u·α)`, α the canvas ink's alpha where it matters (the glass furnace's `--gf-gather-fade`, α the gather's centre stop). Its other fallbacks stay at full strength until the shader is nearly in: `clamp(0, calc(var(--gf-fallback, 1) * 12), 1)`.
- Every body the shader draws has a fallback: the foundry's tap stream had none and was missing without WebGL; it is now an SVG outline rebuilt each frame from the same history the shader reads.
- Stop ink at the stroke's inner edge, half the line weight in: 0.3 vb for the kit's 0.6 px lines. Measure the computed stroke width; the forge's reviewer guessed 1.1. Examples: the reactor's `cutFade=smoothstep(-SEAM-.5*px,-SEAM+.5*px,gap)` with `SEAM=.3`, the forge's `strokeMeet`. Pad a tint by the same half stroke (the foundry's `ringLight`), so it never paints over the line and leaves no pale band inside it.
- Don't clear ink where nothing is stroked: the forge's veil cleared at the crease two faces share, which the SVG doesn't stroke, and white seams showed along the bar. Draw such a crease in the ink instead: ×0.72, at least 0.8 canvas px wide (sharper came out dotted).
- Supersample where neighbouring rays disagree: the reactor traces four sub-pixel rays and takes 16 samples when their hit, depth, kind, normal or cut share differ (`apart`), so cut-face edges don't stair-step. At dpr 1 a canvas pixel is about as wide as the stroke, so one pixel of softness remains.
- A body that enters from out of frame may fade in from the canvas edge in screen space: the foundry's tap stream fades in over 11 vb, starting 10.5 device px below the canvas top, so the edge still reads 0 and the stream reads as coming from above.

## What the reviewers saw, and the fix (section 8.7)

| You see in light | Cause | Fix |
|---|---|---|
| A red-brown "ink smoke" plume | Hue × a dark multiplier, alpha set to brightness | A paper ramp: saturated body, pale core, alpha floor (8.1) |
| A flame drawn as an outline, hollow inside | The dark limb mantle | Weight the body toward the axis, cut the mantle (8.4) |
| First light goes pale, then dark | Terms faded one by one before inking | Fade the finished premultiplied ink once (8.2) |
| A glow fades out through milky grey | Alpha-only fade of a pale ink | Dim energy and alpha together (8.2) |
| A cavity gets darker as the fire goes out | Tonemap reddens the hue while alpha holds | Hue at steady brightness, alpha from energy, ember match (8.2) |
| A salmon stage as glass or steel cools | Red mixed toward white | A blackbody-ordered ramp, pale only past yellow, core where emission peaks (8.4) |
| Sparks look like dirt on the metal | Dark ink over a hotter emitter | Drown sparks over hotter bodies; saturated head, darker tail (8.4) |
| Spark streaks beaded at zoom | Tails too thin | At least about 1.25 px wide; thin the tail less (8.4) |
| A spark shows through the jet | No depth test against the jet | Fade it by depth behind the jet (8.4) |
| A halo stains the paper around a stream | Dark-theme bloom in empty air | No halos in air in light (8.3) |
| A salmon blob in the steam | Glow ink laid over the cloud | Tint the cloud toward pale amber (8.4) |
| The vessel reads grey with the plasma on | Tint falls off too fast | A long-range wash term (8.3) |
| A pale fringe or white seam along an edge | Ink stops short of the stroke, or clears an unstroked crease | End the ink at the stroke's inner edge; draw the crease in ink (8.6) |
| A cream patch in the jet | One copy picks up another copy's term | Gate each copy (8.2) |
| The dark plate's fallback is invisible | A `:not([data-theme="dark"])` rule matched through the light page | Order the dark rule last, or key on the plate (8.5) |
| A grey, washed-out fallback glow | Opacity on a pale token | Saturated tokens; multiply tints, normal pale cores (8.5) |
| Grey streaks through a hot face | SVG strokes with gaps under a translucent ink | Fill the face (8.5) |
| Light on a face the source can't see | A surface light without the true occluder | Use the same geometry the SVG draws (8.3) |
