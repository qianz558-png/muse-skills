# WebGL worked examples and minimal page

Detail for `webgl.md` sections 2 and 6: the two worked layer stacks (Raptor engine, ripple tank) and a complete minimal page. Open this when deciding which layer a part belongs in, splitting an effect across canvases, or starting a shader page from scratch.

## Raptor engine stack

```
back SVG    deck, feet, flame cone, deluge ring, columns, ladder, cable tray
canvas      .rp-plume: plume volume, shock (back half), flash, splash, ground ring, steam behind the engine
front SVG   every engine item (depth-sorted .it groups), pipes, harness, crosshead
glow SVG    .rp-glow: the two nozzle-lip rims, screen-blended so they can only add light
canvas      .rp-veil: steam and shock samples that lie in front of the engine
div         .rp-flash: a CSS radial gradient (closest-side) for the ignition flash
```

The effect passes both behind and in front of the engine, so it is split across two canvases. The engine proxy is `engineR(z)`, a radius function of the bell, chamber and pumps. `inFront(p, V)` says whether sample `p` lies between the engine and the viewer; `side(front, veil)` sends each sample to one canvas or the other, weighted `f` to the front canvas and `1 − f` to the back, so each sample is drawn exactly once and there is no seam. Make the proxy generous: outside the real silhouette both layers look the same.

Parts the plume covers but that stay in the back SVG are modelled in the shader as occluders: the columns are opaque boxes (`columnNear`), so every air integral starts at `max(tGround, tColumn)`; the deluge ring is a torus inside `groundHit`, so the splash lights its inner side (`max(dot(n, toPlume), 0.)`) and leaves its outer side dark. Without that, haze painted over the near column's front face and the flat splash took the ring's volume away.

The glow rims sit in their own overlay SVG at the exact lip, screen-blended in dark. A blurred orange rim in normal blend over the white-hot core read as a dim brown collar under the lip, and drawn slightly off the lip it made a double arc.

## Ripple tank stack

```
back SVG    base plate, feet, ruler, label plate, paper sheet with tape, lamp cable over the base edge, SVG fallback pattern
canvas      .rt-paper-gl: lamp light on the paper and base, caustics, shadows of the legs, post, bridge, motor, control box and foam beach, refraction
middle SVG  post, arm, lamp and its cables, control box, motor cable down the left leg in clips, legs with levelling screws,
            far rails, three corner posts, far glass, foam beach, plain-water fill
canvas      .rt-water-gl: window reflection and room-light glints, meniscus tilt at the walls, dipper contact rings,
            the water band behind the near glass, glass tint, the lamp's beam (dark only)
front SVG   far caps, motor cable over the bridge, far pillar and spring, bar, dippers, motor, near spring, near rails,
            glass bottom, water lines, near glass, near caps, motor cable on the rim, near corner post, near pillar, beam
```

Two canvases sit at two depths because there are two effects at two heights: light on the paper (under the legs) and the water surface (inside the tank). The control box stands on the base beside the tank, below the water canvas, so it lives in the middle SVG; the near corner post is painted after the caps it stands on.

A part that both covers and is covered is split into pieces, each sent to its layer and slot: the motor cable is three groups of `tubePieces` — over the bridge in the front SVG before the bar, along the near rim in the front SVG after the near caps, and down the left leg to the control box in the middle SVG.

Registration: the tank passes `inside`, `outside`, `paper`, `base`, `round`, `z` and the plans of everything that casts a shadow through `DATA` into `fixed` uniforms, evaluates paper and water with `onFloor` at their heights and the near glass with `onWallX`/`onWallY`, and fades the refraction shift to zero within a few units of a leg (`legClear`) so refracted paper never slides out from behind a leg the middle SVG draws.

Blending: only `.rt-paper-gl` is screen-blended in dark; the water canvas stays normal-blended because it darkens the paper seen through it.

The SVG fallback draws crests and nodal lines as lines (`patternOf` in `model.mjs`), clipped to the drawn outline of the tank's shadow on the paper, hidden with `.rt-stage[data-gl] .rt-fallback { display: none }` once WebGL runs. The Raptor without WebGL still shows the engine, with a rim light and a CSS deck glow.

## Stack CSS

```css
.fx-stage { position: relative; touch-action: pan-y; }
.fx-stage > svg, .fx-stage > canvas { display: block; width: 100%; height: auto; }
.fx-stage > .fx-layer { position: absolute; inset: 0; height: 100% !important; pointer-events: none; }
.iso:not([data-theme="light"]) .fx-gl { mix-blend-mode: screen; }
```

The Raptor's front SVG takes hover on its parts only (`pointer-events: none` on the SVG, `visiblePainted` on items). Note the nested-theme trap for `:not([data-theme="dark"])` selectors in `webgl.md` section 8.5 before copying that last rule.

## Minimal page: a hot plate on a deck

The plate registers with an SVG ring of radius 40 (`k.ring(0, 0, 40, 0, P, 72)`), and the glow stops at the deck's rounded edge, since there is nothing beyond it to light.

`build.mjs`:
```js
const P = k.fitProjection(points, W, H, { pad: 28, azimuth: 40 });
const DECK = { x: -90, y: -90, w: 180, d: 180, r: 8 };
const DATA = { W, H, camera: glCamera(P), plateR: 40, deck: [DECK.w / 2, DECK.r] };
const backSvg = k.figureSvg({ width: W, height: H, label: LABEL, body: back });
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="iso-svg fx-layer" viewBox="0 0 ${W} ${H}" aria-hidden="true">${front.join("")}</svg>`;
const stage = `<div class="fx-stage" tabindex="0">${backSvg}<canvas class="fx-layer fx-gl" aria-hidden="true"></canvas>${frontSvg}</div>`;
const page = k.pageHtml({ title, theme, body: `<style>${CSS}</style>${k.plateHtml({ ...card, body: stage })}`, script: kitScript() + glScript() + LIVE.replace("__DATA__", JSON.stringify(DATA)) });
```

`live.js`:
```js
const D = __DATA__;
const stage = document.querySelector(".fx-stage");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const LIGHT = document.body.dataset.theme === "light" ? 1 : 0;
const FRAGMENT = `
uniform float uHeat;
uniform float uLight;
const float R=${D.plateR.toFixed(1)};
const vec2 DECK=vec2(${D.deck[0].toFixed(1)},${D.deck[1].toFixed(1)});
float deckDist(vec2 p){vec2 q=abs(p)-DECK.x+DECK.y;return length(max(q,0.))+min(max(q.x,q.y),0.)-DECK.y;}
void main(){
  vec2 vb=viewOf(gl_FragCoord.xy);
  float px=pixelOf()/uCam.z;
  vec3 p=onFloor(vb,0.);
  float r=length(p.xy);
  float disc=1.-smoothstep(R-.7*px,R+.7*px,r);
  float onDeck=1.-smoothstep(-.7*px,.7*px,deckDist(p.xy));
  float halo=exp(-pow(r/(R*1.6),2.))*onDeck;
  vec3 col=tonemap(vec3(1.,.42,.12)*(disc*.9+halo*.35)*uHeat,1.2);
  float a=max(col.r,max(col.g,col.b));
  vec4 dark=vec4(col,a);
  vec4 light=vec4(vec3(.62,.24,.08)*a*.8,a*.8);
  gl_FragColor=mix(dark,light,uLight);
}`;
const layer = glLayer({ canvas: stage.querySelector(".fx-gl"), fragment: FRAGMENT, view: [D.W, D.H], camera: D.camera, uniforms: ["uHeat"], fixed: { uLight: LIGHT } });
if (layer) stage.setAttribute("data-gl", "");
const heat = { x: 0, v: 0 };
let target = 1, clock = 0, last = 0, frame = 0, visible = false;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  clock += dt;
  const moving = settle(heat, target, dt, 0.35, still.matches);
  if (layer) heat.x > 1e-3 ? layer.draw({ uHeat: heat.x }, still.matches ? 0.8 : clock) : layer.clear();
  frame = visible && moving ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
```

Without `uTime` animation this loop stops once the heat has settled. With an animated field (flicker, flow), keep running while the effect is above its activity threshold and visible, and stop otherwise. The light branch and the `document.body.dataset.theme` read above are only the minimal shape of a theme switch; a real glow on paper follows `webgl.md` sections 8 and 8.5, not a dark colour scaled down.
