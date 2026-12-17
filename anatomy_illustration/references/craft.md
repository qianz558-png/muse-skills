# Craft

How a figure reads as a crafted object rather than a diagram. Every rule came from a figure a demanding reviewer rejected or approved. Recipes and round-parts detail are in the detail files at the end.

## Contents
1. What "crafted" means
2. Anti-patterns
3. Parts vocabulary
4. Tones
5. Painter's order
6. Camera and composition
7. Themes
8. Round parts and pipes
9. Exploded views
10. Screens and things on faces
11. Shaders

## 1. What "crafted" means

The approved figures share five qualities.

1. **A real object you could build.** The reader names it at a glance: a test rig, a dial indicator, a chest of drawers, a gantry plotter, a lock. It is invented for the subject, never traced from a reference.
2. **Many small, precise parts.** A good inline figure has 30–60 solids, 300–500 paths; a hero can carry far more (desk computer ~85 solids, Raptor ~270 in 478 depth-sorted items). Every part rests on another, aligns to neighbours, has a job. Density comes from structure (feet, rails, stops, bushings, knobs), not texture.
3. **Volume.** Parts have real thickness, sides shaded in four tones, lighter tops, bevels that catch light, and a soft halo underneath.
4. **Calm.** Thin 0.6 px lines and a restrained palette. One lit accent tells the eye where to look. Motion is eased and slow enough to follow.
5. **Truth.** The readout shows live, correct numbers, and the motion follows the real model: springs with real stiffness, true sizes and thresholds.

## 2. Anti-patterns

Reviewers rejected each of these, so don't do them:

- **Abstract stacks.** Floating plates, slabs or tiles standing for "layers" are too abstract to read as anything. If you need layers, make them drawers, trays in a rack, plates on guide pillars, or cards in a holder.
- **One big plain slab.** A large surface with a few lines is too flat and bland. Break it into a base, a carriage and parts; add a groove, screws, a ruler and a label plate.
- **Blueprint furniture.** Leader lines, balloons with numbers, dimension arrows, hatching, dashed hidden edges and floating labels belong in the legend and caption, not the drawing.
- **Lines that stop in mid-air.** Guide fans, connectors that end short of a part, or a crease that stops before the silhouette corner. Every line must land on something.
- **Wireframes.** See-through boxes where the back edges show.
- **Colour everywhere.** Monochrome unless colour is the subject: one lit accent, true RGB only for colour channels. Fluids are tints of the figure's own inks (oil, tank water, coolant), and the `--no-webgl` fallback draws the same tint as the shader.
- **Text in the drawing.** Allow at most one tiny engraved label (`FaceText` on a face). Everything else goes in the card corners, legend or caption. Text a machine displays is part of the object (section 10).
- **Copying a reference.** Take mood and finish from a reference, then invent the object.
- **Raw pointer jumps.** Parts that snap to the cursor. Ease everything.
- **Pipes through pipes.** Every pipe and cable keeps clear of everything but its own connection, every crossing is drawn in true depth order, and `kit/audit.mjs` proves both (section 8). This fails at close zoom long before it shows at 1×.
- **Textures that stop.** A texture ends on a real edge or fades: "we'd rather fade them out at the end than an instant stop". Shade curved surfaces smoothly, never as flat tone steps. On flat faces too: a box seam runs edge to edge round the corners (`k.sideSeam`), ribs end on seams at the same `s` (`ribsOf(…, { seams: true })`), ticks hang from a ruler strip's edge, pipe texture comes from `tubePieces(…, { rings })`, never a dashed centreline. `node scripts/lines.mjs page.html` fails line ends that touch nothing (`verify.md`, "Line ends").
- **Shaders that pop or are cut.** Every shader term rides an envelope and reaches zero before any bound (`webgl.md`, section 7).
- **Stand-in shapes.** Record the true shape of what you draw; the audit's stand-in check fails an item whose recorded shapes cover less than 60% of its drawing. A rod that slides out of a gland is one rod (section 3).
- **Dark-theme glows pasted on white.** Light ships (section 7). Darkening a dark glow gives "red ink smoke", outline flames, dirt-like sparks, salmon glass, grey fades, heavier cavities. On paper, light reads through saturation and a darker physical ground (`webgl.md`, section 8).
- **Fixing one close-up by eye.** Tuning a painter's key or nudging a waypoint until one screenshot looks right breaks another frame or another theme. Measure (section 8), then look.

## 3. Parts vocabulary

`P` is the projection, `k` the kit (`import * as k from "./iso-kit"`); heights are world units, z up. Recipes with exact dimensions and draw order are in `craft-parts.md` (base, ruler/label, box seams, rod and gland, rails/carriage, post/clamp, knob, spring, dial, drawer, turntable, perforations, lamp/probe/finger). Governing rules:

- Ticks only live on a ruler strip or a dial face, rooted on its edge. A row of marks on a bare plate floats at both ends. The label plate's rule lines stand for printed text, so they are the one place a line may stop on a bare face: pass `free: true`.
- A seam, weld, band or lid line on a box wraps the visible corners and ends exactly on the vertical silhouette edges, passed as the slab's `inner` with the slab's own `steps`. A line belonging to one face runs the full face, edge to edge, never inset a few units. Slots and vents are closed outlines, so they have no ends.
- A rod whose visible length changes is one rod built at full length, clipped at the gland face (`G.rodOut`, `data-hold`, `holdStill`, recorded with `A.slide`). Never fake the extension with overlapping copies: the outline notches where each copy's lit edge stops.
- A coil spring is split for painter's order: back half, rod, front half. Rebuild it each frame when it compresses; it is cheap.
- A dial needle is `lit`, stroke-width 1.1, rebuilt per frame. An open drawer's box (floor plus 3 walls) is drawn before its front, contents engraved on the floor.

## 4. Tones

| Element | Tone |
|---|---|
| Base, feet, floors | `lo` |
| Structure: posts, rails, frame, carriage, case | `mid` |
| The subject: the thing being explained | `hi` |
| The part the reader should watch now | `lit` (one only) |
| Grooves, inset outlines, floor grid | `faint` |
| Minor ticks | `lo` |
| Major ticks | `mid` |
| Zero mark, pointer line | `hi` |
| Screws and rivets | dots `mid` at 0.4–0.55 |
| Crease (top/side join) | `faint` (default), `lo` on hi parts |

A `Solid` with `lit` gets a white edge and a lighter top. Use it for the moving subject, the plunger or a picked drawer.

## 5. Painter's order

- Draw the base first, then everything resting on it.
- Within a level, sort by `depthOf(centre, P)`, ascending: far before near.
- **Split wrapping parts.** For a spring or a frame around a carriage, draw the back half, then the inner part, then the front half. In the test rig: back frame bars → rods with the back coil halves → carriage → glass → front coil halves → front bars → dial.
- **Moving parts** are drawn at their slot in the order, inside a `<g transform>` that moves them. If a moving part can pass in front of and behind the same neighbour, split the neighbour or bound the motion so the order never changes.
- **Things standing on a stepped surface.** Order the steps so the taller ones are further back. A probe resting on a lower step then can't be hidden by a taller one in front of it.
- Vertical parts that pass through a horizontal one (a post through a clamp) are drawn in two segments, below and above, around the horizontal part.
- **A clip cut is an edge.** Where a clip ends one part against another (a cable-chain run entering its loop, a rod at a gland), make the clip's section flush with the joint plane, and draw a stroked edge along the cut that moves with the clip (`data-clip`). Re-ordering keys cannot fix a cut that reaches past the joint: the hidden part really is behind.
- **Dense figures settle keys from geometry.** Past a few dozen overlapping parts, hand-set biases fight. Give every item its true shape; `kit/audit.mjs` measures which surface is nearer at each overlap and `orderKeys` raises keys just enough per pair (`kit.md`, section 12). What it can't satisfy interlocks and needs a split.
- **Crossings sort per chunk.** Pipes/cables are `tubePieces` chunks, each at its own depth, so a line can pass in front of one part and behind the next; the nearer chunk draws later. Break long chunks at crossings (`breaks`): ordering fails if a chunk also runs behind the other elsewhere.

## 6. Camera and composition

- Default camera: azimuth 45°, elevation 30°. Rotate the azimuth (35–60°) so the face that carries the mechanism points at the viewer. The test rig uses 57° to show the long side. Raise the elevation to look into something open: the ripple tank uses 44° so the water surface and the paper under the tank both read.
- Fit with `fitProjection(boxCorners(...) ∪ tallest points, width, height, { pad: 24–34, azimuth })`. Typical viewBoxes are 600 × 340–380.
- The object fills about 55–65% of the card. Leave air around it, don't let it touch the corner labels, and keep sizes consistent across a set of figures.
- On phones (390 px), check it still reads. If parts get too small, scale the SVG up to about 110–118% inside a card with `overflow: hidden` and a negative margin, as `stretch.css` does in the test-rig example.

## 7. Themes

`ISO_CSS` defines tokens on `.iso`, with dark as the default and `.iso[data-theme="light"]` for light. Every fill and stroke reads a token, so a theme is just a token set. To tune one:

- **Paper** (`--anatomy-paper`) equals the card colour, so fills hide what is behind without showing as patches.
- **Shades.** Four steps from darkest (0, facing away from the light) to lightest (3). Keep them close: about 3% apart in luminance.
- **Lines.** In dark mode, `hi` is near-white and `faint` barely above the paper. Light mode inverts this.
- **Halo.** A blurred dark fill under the base: strong in dark mode, about 30% in light.

**Light ships.** Every figure on the isometrics site is light, and that includes its shaders. Design light first and keep dark working where that is cheap.

- **Every colour is a token.** A colour typed into CSS or shader is a theme bug waiting. Light value plus dark override (`.x { --x: … }`, `.iso[data-theme="dark"] .x { --x: … }`); shaders read the token (`webgl.md`, section 8.3).
- **Cavities get their own token set.** A furnace mouth, ladle, cutaway vessel, water column or duct window is darker for a reason: soot, refractory, depth, shadow. Its group class redefines `--anatomy-paper`, `--anatomy-face`, `--anatomy-top`, the four shades and line tones to darker, warmer or bluer greys. Keep all tones so it has form, mix toward the light's hue by a variable live code writes, set tokens to `inherit` in dark. Glows get a ground, not a black box.
- **Mind nested themes.** A dark plate can sit on a light page. A rule written `.iso:not([data-theme="dark"]) .x` also matches through the page around it. Order the dark rule after the light one, or key on the plate's own theme.
- **Opacity fades a pale colour to grey.** Anything that fades by opacity in light (a fallback glow, a lit accent) gets a saturated token, and its tints are multiply-blended so the lines under them stay visible.

## 8. Round parts and pipes

Engines, pumps, valves, lamps and instruments are mostly turned parts and pipes. `kit/lathe.mjs` and `kit/tube.mjs` build them along any axis (`kit.md`, sections 10 and 11); `examples/raptor-engine/build.mjs` has every recipe in working form. The detail is in three files: `craft-round-parts.md` (turned parts, parts on a round body, pipe routes, waypoints, contacts), `craft-clearance.md` (clearance, crossings and the audit), and `craft-curved-surfaces.md` (shading, textures, tube stripes, harness routing). The governing rules:

- **Think in meridians.** Write a turned part as its half-section `[s, r]` and turn it with `G.solidOf(profile, F, P)`. Radius jumps at one `s` make the creases that read as machining; smooth knots (`[s, r, 1]`) shade smoothly (`smooth: "auto"`). A waisted body is never hulled: the kit fills it with its true silhouette. Seams on a curved surface are `G.arcOf` with the profile's slope, drawn `faint` as the solid's `inner`, ending at the limb. A long body is cut into bands (`G.bandsOf`) so each band depth-sorts against wrapping pipes, with one continuous outline; a ring around a band splits the band.
- **Contacts are exact, nothing is sunk.** Meetings are flat-on-flat, tangent, or a rim on a round body; a sunk part is both in front of and behind its host, undrawable in any order. Flanges sit back-to-back so each part keeps one apart; branches leave from a tee or saddle pad, never bare skin; a saddle belongs to its host, not the moving pipe. Everything connects through contacts to the stand.
- **Pipes bend; they don't kink.** A few straight legs between real ports, filleted at about 2.6 × the pipe radius, ending on a flange or a terminal dot, with bands, bellows and valves where a real line has them. Few sizes, all distinguishable: main ducts r 5–8, feed lines r 2–4, sense lines r 0.9–1.5, cables r 0.5–0.65. Route big lines first, then feed, sense, cables. Start on the port's normal, follow structure, stay on your side of the subject, prefer legs across the screen, leave straight room for fittings, never land on a rod, cross deliberately once on straights, and gap the pipe wherever something wraps it.
- **Prove clearance, don't eyeball it.** A pipe keeps ~1.5 radii from centreline to anything but its own connection. Record a true shape for every item and tube, settle with `A.settle(R, P)` every build, end with `A.auditOrExit(R, P)`, run `node build.mjs --audit` to zero. Interlock is a geometry bug; don't bias it away. No doubling back (`folds`), no pinched bends, and a bend/end/fitting on another line's outline reads as a joint (`crowding`) whatever the depth.
- **Curved shading is smooth and textures end properly.** Smooth shading on every curved surface; tone bands taper to zero width; shape and shading describe one monotone curve, and any curved body larger than a fitting needs an analytic profile `r(s)` with its derivative. Outlines are sampled from the analytic circle, not facet polygons. Tube stripes run continuously through chunk joints and to the very end. Ribs, bolt circles and pipe textures fade toward the turn or end on a seam, ferrule or gap face.
- **Route cables like a harness.** Parallel lanes on a ring around the body, entering and leaving in order so no drop crosses another, climbing beside a pipe rather than across open space, short branches straight to the port, clamps gapping each cable, and every end landing on a connector, plug or terminal dot. Count what you draw and build the readout from that count.

## 9. Exploded views

An exploded view earns its place when the parts are the explanation (what feeds what, in what order):

- Choose the assemblies the real thing comes apart into (the Raptor has 11), not single solids.
- Move each assembly along its real disassembly direction, far enough that its silhouette clears its neighbours: down along the axis for stacked stages, out radially for side units.
- Every part keeps a home. Bridging parts (actuators, cables) go with the assembly they stay attached to, and apart they still end on something of their own: flange, coupling nut, connector shell. Strut ends are ball studs on hosts, rod leaving with its assembly; saddle pads stay on hosts. Mark ends that come off their mount (`free: [true, false]`); audit `looseEnds` fails any other end touching nothing of another owner apart, and lists the free ones so each is a choice.
- Highlight and motion are separate. A sensor bolted to the chamber highlights with the plumbing but rides the chamber's spring (`ride`, emitted as `data-ride`). Moved with another assembly's vector on its own spring, it slides along its mount and sinks into it mid-flight.
- Choose explode vectors and the stagger so nothing passes through anything, in any frame: `motion.md` ("Order the stagger so nothing has to pass through") has the rules, and the audit replays every frame of the real springs, opening, closing and reversing halfway, and fails on any pass-through.
- List the assemblies in the legend as numbered buttons (`01 Gimbal and thrust puck`…) that select, the same as hovering does.
- Springs, staggering and per-frame depth re-sorting are in `motion.md`.

## 10. Screens and things on faces

A screen, a dial face or a display is drawn in the plane of the face it sits on (`examples/desk-computer/`):

- **The face plane.** `sideMatrix([0, y], 0, P, "left")` maps a group's local `(x, −z)` coordinates onto the vertical face at `y`. Draw everything on the screen (the glow, scanlines, a mark, `<text>` and a cursor) in those flat coordinates inside that `<g transform>`.
- **A recess.** Clip the screen to its rounded outline with a `clipPath` in the same plane, and draw the recess's inner sides as quads between the face and the face moved `depth` back. Shade the sides by facing (tops `iso-top`, sides by shade). Draw the outline `lo` on the face and `faint` at the back.
- **Motion on the face** is a transform in face coordinates. The CRT power-off scales the picture about the screen centre to a line, then to a dot, with a beam line and a fading dot.
- **Text the machine displays** (a typed line, a counter's digits) is part of the object, not a label, so the one-label rule doesn't apply. Keep it in the screen's own type and size, and fit it: the cap height is about 0.55 of the window's height and the widest string you will ever show (`8.88`, the longest unit) must fit its width with a margin of about a tenth of the height. Clip it to the window like any screen.
- **Content seen through an opening** (sight glass, gauge window, recess) sits behind the face: draw inner walls between face and back plane, shaded by facing, clip content to the opening in the face plane as well as its own. A strip of bare face inside reads as a hole drawn on the surface. Shaders: `webgl.md`, section 5.

## 11. Shaders

Fire, exhaust, water, caustics, real lamp light and steam go in a WebGL layer *inside* the drawing, in world space and the same camera, between back and front SVG. `webgl.md` has the layer stack, camera contract, craft rules (nothing pops, no hard cut-offs, tonemap and dither, blending per theme) and verification; this page still governs the SVG around it. Its section 8 covers shipping light: inks solved from the colour paper should show, ink growing with light, a dark physical ground per glow, hot metal/glass/sparks/flame/steam/plasma/Cherenkov recipes, and a matching no-WebGL fallback.

## Detail Files

- `~/workspace/custom-skills/anatomy_illustration/references/craft-parts.md` — section 3 in full: every part recipe with exact dimensions and draw order. Open with `muse.read` when building a figure's base, carriage, dial, drawer or other standard parts.
- `~/workspace/custom-skills/anatomy_illustration/references/craft-round-parts.md` — section 8, first part: turned parts, parts on a round body, pipe routes, waypoints and contacts. Open with `muse.read` for engines, pumps, valves and any pipe layout.
- `~/workspace/custom-skills/anatomy_illustration/references/craft-clearance.md` — section 8, second part: clearance, crossings and the audit workflow (`folds`, `selfOverlaps`, `crowding`). Open with `muse.read` when proving a layout or fixing audit failures.
- `~/workspace/custom-skills/anatomy_illustration/references/craft-curved-surfaces.md` — section 8, third part: smooth shading, texture endings, tube stripes and harness routing. Open with `muse.read` for curved bodies, surface textures or cable harnesses.
