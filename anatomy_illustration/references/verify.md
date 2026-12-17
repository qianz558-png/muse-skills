# Verify

Look at the figure the way a demanding reviewer would, before anyone else does. Rendering it is cheap, and guessing is expensive. Build both themes (`node build.mjs`, `node build.mjs --light`), then: capture desktop and phone and read the PNGs, run the line-end check, run the audit if it has pipes, cables or round parts, shoot junction close-ups at 4×, drive sequences and shader transitions as slowed contact sheets, and finish against the checklist below. Turning groups add the orbit checks.

## Capture

`scripts/capture.mjs` starts its own headless Chrome (set `CHROME_PATH` if it can't find one), loads a file or URL, and clips to `.iso-plate` by default. It prints the readout, any console errors or exceptions, and whether the page scrolls sideways. Both screenshot scripts start Chrome with WebGL on (`--enable-unsafe-swiftshader --ignore-gpu-blocklist`), so shaders show in stills too; use `drive.mjs` for anything timed or slowed.

```sh
node scripts/capture.mjs page.html --out shots/desk.png                         # desktop 1440, dpr 2
node scripts/capture.mjs page.html --out shots/phone.png --width 390            # phone
node scripts/capture.mjs page.html --out shots/hover.png --hover 0.7,0.5        # pointer at 70% across
node scripts/capture.mjs page.html --out shots/tour.png --times 1200,2400,3600  # motion: extra shots over time
node scripts/capture.mjs page.html --out shots/keys.png --key ArrowRight,ArrowRight
node scripts/capture.mjs page.html --out shots/joint.png --zoom 200,80,220,170  # close-up at 4x, in card px
node scripts/capture.mjs page.html --out shots/still.png --reduced              # reduced motion
node scripts/capture.mjs http://localhost:3000/docs --select "figure:nth-of-type(3) .iso-plate"   # one figure on a dev-server page
```

`--select` takes any CSS selector. Each `--times` delay counts from the first shot and saves as `name-<ms>.png`; a capture takes 60–200 ms, so delays closer together than that run late. `--key` sends the same key codes as `drive.mjs` (`7` as `Digit7`, `.` as `Period`; write a comma as `Comma`). Other options: `--height` (1000), `--scale` (2), `--wait` (2500 ms before the first shot), `--zoom-scale` (4), `--theme dark|light`. Read every PNG you make: open it and look.

## Drive

`scripts/drive.mjs` runs a scripted session in headless Chrome with WebGL on: sequences (hover, click, type, wait for a phase), slowed-down contact sheets that catch pops, and the no-WebGL fallback. It prints the readout after each shot, then any console errors and exceptions.

```sh
node scripts/drive.mjs page.html '[["wait",1500],["move",".rt-stage",0.7,0.4],["wait",600],["shot","shots/hover.png"]]'
node scripts/drive.mjs page.html --actions steps.json --height 1300
node scripts/drive.mjs page.html --actions steps.json --width 390
node scripts/drive.mjs page.html --actions steps.json --no-webgl
node scripts/drive.mjs page-light.html --actions steps.json --preload slow.js
```

Options: `--width` (1440), `--height` (1100), `--scale` (1), `--reduced`, `--theme dark|light`, `--no-webgl` (every `getContext("webgl")` or `"webgl2"` returns `null`, to check the SVG fallback), `--preload file.js` (runs before the page's own scripts: counters, stubs, hooks, or `window.__driveSpeed=0.04` to run slowly from the first frame), `--actions file.json`. Selectors default to the first `.iso-plate` (a missing or `null` selector means that; for `key`, the focusable `[tabindex="0"]`), and fractions run 0..1 across the element. Actions: `scroll`, `wait`, `move`, `click`, `drag`, `key`, `slow`, `until`, `eval`, `shot`, `sheet`, `turn`, `orbit`, `lines` — full table in `verify-capture-drive.md`. Two that matter most: `["slow", 0.05]` runs `requestAnimationFrame` timestamps and `performance.now` at 0.05× real time (20× slow motion; `["slow", 1]` restores), and `["until", js, timeoutMs?]` polls a JS expression every 25 ms until truthy — wait for a phase, don't guess: `["until", "document.querySelector('[data-readout]').textContent.includes('main stage')", 8000]`.

`--theme` in both scripts only emulates `prefers-color-scheme`. Kit pages choose their theme when built (`data-theme` on `<body>`) and ignore that media query, so to check the light theme, build with `--light` and drive the `-light.html` file.

Traps:

- **Shots are correct after `scroll`**, but a viewport tall enough for the whole card (`--height 1300`) is simplest: the figure is visible at scroll 0 and its `IntersectionObserver` starts it.
- **Sheet spacing is `every` plus capture time** (60–200 ms, more on heavy WebGL). For faster transitions put `["slow", 0.05]` before the sheet, `["slow", 1]` after; `wait`/`every`/`setTimeout` stay real-time, so at 0.05 a 100 ms sheet is 5 ms of page time apart. A load-start event needs `--preload` with `window.__driveSpeed=0.04`.
- **Slow mode doesn't slow timers.** `setTimeout` runs on the wall clock, so during a long slowed capture an idle tour's resume timer (the Raptor's 3.6 s `quietTour`) can restart the tour and close the engine mid-sheet; a key press holds it off for only about 3.6 s of real time. Before every slowed sheet stop the tour and wait for rest: preload a stub for that timer (`const st = window.setTimeout; window.setTimeout = (f, d, ...a) => (d === 3600 ? 0 : st(f, d, ...a));`), press `Escape`, `["until", "document.querySelector('[data-readout]').textContent.includes('cold')"]`, and only then the key that starts the transition. A sheet labelled "opening" that starts from a tour that has already opened films a close.
- **Drag with real input.** `drag` sends real events (pointer id 1), so `setPointerCapture` works; `PointerEvent`s dispatched from `eval` have no active pointer and it throws `NotFoundError`, aborting the handler.
- **Long `eval`/`until` strings break inline JSON quoting** — put them in `--actions steps.json`. Pages inline live code as `<script type="module">`, so top-level variables aren't visible to `eval`; read state through the DOM (readout text, `aria-valuetext`, `data-*`), and install per-frame hooks with `--preload`.

## Line ends

The audit sees recorded shapes, never line markup, so it can't see a seam, rule, rib or tick that stops in the middle of a face. `scripts/lines.mjs` checks the drawing itself, in headless Chrome:

```sh
node scripts/lines.mjs page.html --out shots/lines.png
node scripts/lines.mjs page-light.html --out shots/lines-light.png --reduced
node scripts/drive.mjs page.html '[["key"," "],["wait",2000],["lines","shots/lines-apart.png"]]'
```

Every open subpath of every `.iso-line` in the card (seams, grooves, ribs from `fadedSvg`, rule lines, ticks, needles, pointers, wires) must end within 1 viewBox px of another stroke, a dot or an outline, or under a fill painted after it. A short straight mark (up to 7 px: a tick) needs one end rooted within 2 px; both ends floating fails. The kit's own outlines, creases, bevels and tube edges aren't checked, and neither are ends that a `fadeLineSvg` ramp fades out. `lineSvg(d, { free: true })` (or `"start"`, `"end"`) marks an end that is meant to stop: rule lines that stand for printed text, a needle's tail, a pointer's tip. Use it for nothing else. It prints each floating end in card px, ready for `capture.mjs --zoom`, with the start of its `d` so you can find it in the build; `--out` rings them on a 2× shot of the card. Run it on both themes and in every pose the figure rests in, and fix every line until it prints `line ends: 0`. The fix table (sideSeam, edge-to-edge lines, rib seams, ruler strips, closed vent slots, drawing under a part) is in `verify-audit.md`.

## Audit

Screenshots catch what you think to look at. A figure with pipes, cables and round parts also needs the geometry checked, because a cable through a duct or a part drawn over the thing in front of it is invisible at 1× and obvious at 4×. Wire `kit/audit.mjs` into the build (`kit.md`, section 12): helpers put into one `A.recorder(P, { order, spring })`, the build calls `A.settle(R, P)` and ends with `A.auditOrExit(R, P)`, then run `node examples/raptor-engine/build.mjs --audit`.

It prints `audit passed` or `audit failed: n problems` and exits non-zero on any failure. Every line counts, including what happens in mid-flight and `items with no shape`, except two lists that are there to be read: `in passing` and `free ends apart`. Depth order and pass-through (tube against everything, solid against solid) are checked on the same replayed frames: every frame of the springs opening and closing until they settle, every frame of a reversal 8 ms either side of each stagger boundary, and the prefix states; depth uses every fourth of those frames. Passing looks like zero on every line — `clearance`, `clearance apart`, `terminals`, `loose ends`, `screen folds`, `support`, `depth order`, `through in mid-flight`, `self-overlap`, `wobble`, `saddles off their host apart`, `stand-in shapes`, `crowding` — then `audit passed`. What each failure line means and how to fix it is in `verify-audit.md`.

A zero audit is necessary, not sufficient: it can't see a seam, a staircase or a texture that stops, and it only checks what you recorded. A stand-in shape that silences it is a bug, which is why it fails one. Run the line check, then look.

## Orbit (3D figures)

Turning groups (`references/3d.md`) add the orbit audit and browser checks, light and dark. Run the full audit in the background (`node build.mjs --light --audit > audit.txt 2>&1 &`): a 28-part figure took 85 s `--quick`, 17 minutes full, past a 10-minute shell timeout. Quick undersamples, `--only=…` ends `turn audit partial`; only full `turn audit passed` counts. Then `turn-check.mjs` `--fidelity`, `--order` (`--states` for every hinge and clip), `--pops` (0.02° path per hinge), `--lines`, `--perf` at 1440 and 390×4 CPU — each runs its control first, and a control that doesn't fail means the check is broken. Read orbit sheets 0–345° at 15°, 0.1° across the three largest order changes, clips slowed: spider angles, vanishing parts, lines ending on outlines. Commands and the 3D checklist: `verify-audit.md`.

## Close-ups

The owner found the Raptor's faults on a close-up of the light theme: cables over the main duct, a stepped bell, bolt rows that stopped dead. Shoot that close-up yourself, everywhere, before anyone else does.

List the junctions — every flange, tee, elbow, ball joint, clamp, valve, bellows, band, saddle pad, crossing, curved body, `bandsOf` band joint and texture end; on flat parts every seam, tick row, rib end, hose joint, sliding rod and window with text or shader content — and shoot each at 4× in both themes, assembled (`--zoom x,y,w,h` card px) and apart if it comes apart (drive there, wait for rest: the Raptor's readout starts `apart ·` only once every spring has arrived). Look in this order: line through or into something; nearer crossing line drawn behind; bend, end or clamp on another outline; flange off or sunk into its port; stepping tone, scallops, pale wedge; band ending on a straight cut; ribs/dots/rules stopping mid-surface; hairline at a chunk joint; seam notching the outline or stopping short; hose texture restarting; rod outline breaking in motion; text crossing its window; shader spilling past a rim. Compare with the previous round's shot. Shaders: same regions during the effect, plus slowed sheets (`webgl.md`, section 9).

Last, the detail pass: sweep at 4× in a grid of crops (the subject and mechanism for a Figure, the whole drawing for a Hero or an Epic; `SKILL.md`, workflow step 1) and look for any face, corner or stretch of base with nothing true on it. Every figure is highly detailed (`SKILL.md`, "Every creation is highly detailed"): add the real parts that belong there (screws, seams, bevels, label plates, scales, the brackets that hold things), never decoration that belongs to no part.

## Light-theme shaders

Light is the shipping theme, and on paper a glow is ink. Every light conversion so far failed review first on something a picture of one frame doesn't show: ink that rose while the light fell, a pale flash before the glow, a salmon stage, a fringe beside a stroke. So measure the ink as well as looking at it (`webgl.md`, section 8): preload the `ink.js` hook in `verify-closeups-light.md`, which logs per frame the mean ink one canvas region lays on white, `255 − lum(rgb + 255 − a)`, read back in the same task as the draw. Measure once per region that matters (a cavity, the core, an area only the fallback covers), slowed, across first light, every phase change and the fade-out. Ink follows the physical quantity monotonically: up as the light comes in, down as it goes, no hump at a hand-off and no dip at first light.

Also: colour along a heating/cooling ramp runs dull red → orange → yellow → near-white with the rim cooler than the centre and no salmon or grey stage; a cross-section of ink peaks on the axis and falls to translucent edges (edge-heavy is a hollow, outlined flame); crop every place ink meets an SVG stroke at 8–16× in light for a pale gap, ink over the line, or a stroke the ink cleared; and check both paths nested — dark matches its baseline (every light change is gated on `uLight`), and a dark plate on a light page works with and without WebGL, because a `:not([data-theme="dark"])` rule can reach through the page into a dark plate.

## The review checklist
**It is an object**
- [ ] At a glance it reads as one real, well-made thing, and you can name it.
- [ ] Its mechanism maps to the concept: what moves and what that means can be said in one sentence.
- [ ] It isn't a stack of abstract plates and isn't one plain slab.

**Parts and volume**
- [ ] 30–60 solids for an inline figure; a hero subject that really has more parts can go far past that (the Raptor has about 270). Every part rests on another and has a job.
- [ ] Sides shaded and tops lighter; bevels on the main slabs; a halo under the base and under lifted parts.
- [ ] Small details belong to parts: screws at the corners of plates, grooves, rulers, knurls, label plates.

**Lines**
- [ ] At 4×, every line ends on a face, another line or a terminal dot. Nothing stops in the air.
- [ ] No leader lines, balloons, dimension arrows or floating labels; at most one engraved label.
- [ ] Painter's order is right everywhere: nothing behind shows through, springs and frames are split.
- [ ] **Audit zero.** With pipes, cables or round parts, `node build.mjs --audit` ends `audit passed` (above), no interlock hidden with a key bias, every excused pair (`allow`, `crowd`) looked at at 8×.
- [ ] No pipe or cable passes through another pipe, cable or solid; crossings in depth order, nearer line on top, on straights, well apart in depth.
- [ ] No line runs across the subject's face where it could run beside the structure; no bend pinches to a V on screen; no bend, end or clamp lands on another line's outline, assembled or apart.
- [ ] Every flange sits on its port (on a saddle pad if the port is curved); every collar, clamp, band, bellows and valve gaps the pipe it wraps; every valve and bellows sits on a straight; no route doubles back on screen; every end, apart too, ends on a flange, coupling, connector or terminal dot.
- [ ] **Junction close-ups** shot at 4× in both themes, assembled and apart, each PNG read ("Close-ups").
- [ ] **No staircase.** Every curved surface is smooth-shaded at 4×: no stepped tone blocks, no scalloped terraces, no pale wedge, no band that ends on a straight cut, no kink at a band joint; waisted bodies follow their true outline; seams meet the outline without a nick.
- [ ] **Line ends zero** on both themes and in every resting pose; every `free` end is an allowed kind ("Line ends").
- [ ] **Shapes are true.** No stand-in shapes: what is recorded is what is drawn, including rods that slide.
- [ ] **No abrupt texture ends.** Every row of ribs, bolt dots, rule lines or grooves ends on a real edge or fades out; none stops at full strength in the middle of a surface, flat faces included. Seams on boxes wrap their corners, rib rows end on their seams, ticks sit on a ruler strip, and a texture on a hose follows its cross-section and runs through every chunk joint. Pipe stripes run onto their end caps and show no hairline at any chunk joint, also on a strongly curved tapered tube (a volute).

**Tone and colour**
- [ ] Base `lo`, structure `mid`, subject `hi`, exactly one `lit` accent.
- [ ] Monochrome unless colour is the subject.

**Card and words**
- [ ] `Fig n` / title / hint / live readout are in the corners, with legend keys and a caption under the card.
- [ ] Every number is true and comes from the model. The readout changes as things move, and its words and numbers come from the same instant: a phase word from the model next to a number from a lagging gauge reads `relief 85 bar` before the valve has cracked.
- [ ] Text the machine displays fits its window at its widest string and is clipped to it.

**Motion and access**
- [ ] Eased, calm, no snapping; an idle tour; pauses on interaction.
- [ ] Stops offscreen; still under `--reduced`; no console errors (including React key warnings).
- [ ] Keyboard works, the focus ring shows, and `aria-valuetext` reads the state in words.

**Shaders (if the figure has one; `references/webgl.md`)**
- [ ] A contact sheet across every transition (start, each phase change, steady, stop), slowed with `["slow", 0.05]` (or `--preload` with `window.__driveSpeed=0.04` for an effect that starts on load) so every frame of each crossfade shows: no sudden colour switch, no one-frame flash, nothing cut out, and brightness never rises during a fade-out.
- [ ] 2× and 4× crops where the effect meets the SVG: no seams, hard edges, banding, dark collars or double lines; things on a plane register with that plane's lines.
- [ ] The canvas's outer rows and columns read alpha 0 in every phase.
- [ ] Without WebGL (`--no-webgl`) the SVG alone still reads; under reduced motion you get one still, representative frame; the loop stops when idle and offscreen.
- [ ] **Light theme** (`webgl.md`, section 8): glows read through saturation (saturated body, pale core, coloured rim), never dark or brown ink; what light falls on is tinted over a darker cavity ground; hot bodies in blackbody order, no salmon; smoke and steam light grey; no halos in empty air; the ink, stroke and nested-path checks above pass; fallback shows the same inks and ground with no dip at hand-over.

**Composition**
- [ ] Centred, filling about 55–65% of the card; it doesn't touch the corner labels.
- [ ] Still readable at 390 px with no sideways scroll, with a part selected and during a burn, not only at rest: the longest readout must not run under the controls.

## Common faults and fixes

Symptom-to-fix is in `verify-faults.md`; audit and line-end fix tables are in `verify-audit.md`.

## Detail Files

Open with `muse.read` as needed.

- `~/workspace/custom-skills/anatomy_illustration/references/verify-capture-drive.md` — the full `drive.mjs` action table and timing traps. Open when an action's exact behaviour or slowed-sheet timing matters.
- `~/workspace/custom-skills/anatomy_illustration/references/verify-audit.md` — line-end fix table, every audit line's meaning and fix, orbit audit, browser checks, 3D checklist. Open when a check fails or a figure turns.
- `~/workspace/custom-skills/anatomy_illustration/references/verify-closeups-light.md` — junction close-up procedure with apart-shot example, light-theme ink measurement with the `ink.js` hook. Open before a close-up sweep or light-theme shader work.
- `~/workspace/custom-skills/anatomy_illustration/references/verify-faults.md` — common faults and fixes, symptom by symptom. Open when the checklist or a close-up shows one.
