// Akhil's portfolio as a 3D studio: a real Three.js room (CC0 scanned models) behind refractive glass UI.
// Clicking the monitor, books or camera flies the camera there and opens Work, About or Contact.
import * as THREE from 'three';
import gsap from 'gsap';
import './studio.css';
import { createWorld } from './studio/world.js';
import { selfCheck as rainCheck } from './studio/rain.js';
import { SECTIONS } from './studio/sections.js';

const MAX_CARDS = 14;
const canvas = document.querySelector('.room');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const quadGeo = new THREE.PlaneGeometry(2, 2);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (mat) => { const sc = new THREE.Scene(); sc.add(new THREE.Mesh(quadGeo, mat)); return sc; };
if (import.meta.env.DEV) rainCheck();

const world = createWorld(renderer);
// the room fades in once the models are in; until then a quiet progress line
const loader = Object.assign(document.createElement('p'), { className: 'loader', textContent: 'Setting up the studio…' });
document.body.append(loader);
world.onProgress = (p) => { loader.textContent = `Setting up the studio… ${Math.round(p * 100)}%`; };
world.ready.catch((e) => { console.error(e); }).finally(() => { document.body.classList.add('ready'); setTimeout(() => loader.remove(), 1200); });

// ---------- presets: where the sun/moon sits, light colours and levels, screen, rain, dust in the air ----------
const C = (h) => new THREE.Color(h);
const PRESETS = {
  morning:   { sunEl: 0.42, sunAz: 0.35, sunI: 7,   sunC: C('#ffdcae'), skyC: C('#b9c9bb'), groundC: C('#3a2618'), amb: 0.55, skyTint: C('#fff4e4'), skyI: 1.0,  lamp: 0.35, scr: 1.0, scrC: C('#e4ecff'), rain: 0, scatter: 1.0, wall: 'day' },
  afternoon: { sunEl: 0.85, sunAz: 0.05, sunI: 9,   sunC: C('#fff6e8'), skyC: C('#d4e2d8'), groundC: C('#4a3220'), amb: 0.8,  skyTint: C('#ffffff'), skyI: 1.25, lamp: 0.0,  scr: 1.0, scrC: C('#eef3ff'), rain: 0, scatter: 0.8, wall: 'day' },
  sunset:    { sunEl: 0.24, sunAz: 0.5,  sunI: 8,   sunC: C('#ff7a32'), skyC: C('#6e6488'), groundC: C('#2a1812'), amb: 0.22, skyTint: C('#ffa878'), skyI: 0.9,  lamp: 1.4,  scr: 0.9, scrC: C('#ffd2b4'), rain: 0, scatter: 0.45, wall: 'sunset' },
  storm:     { sunEl: 0.6,  sunAz: 0.2,  sunI: 0.5, sunC: C('#9fb2c8'), skyC: C('#7f93a3'), groundC: C('#1d2226'), amb: 0.32, skyTint: C('#8796a4'), skyI: 0.55,  lamp: 1.5,  scr: 0.8, scrC: C('#a9c0ff'), rain: 1, scatter: 0.12, wall: 'storm' },
  night:     { sunEl: 0.55, sunAz: 0.4,  sunI: 0.9, sunC: C('#7f9cff'), skyC: C('#2b3a6e'), groundC: C('#0c0d14'), amb: 0.1,  skyTint: C('#3c55a8'), skyI: 0.28, lamp: 2.4,  scr: 0.85, scrC: C('#6f8fff'), rain: 0, scatter: 0.35, wall: 'night' },
};
const COLORS = ['sunC', 'skyC', 'groundC', 'skyTint', 'scrC'];
const L = { ...Object.fromEntries(Object.entries(PRESETS.morning).map(([k, v]) => [k, v instanceof THREE.Color ? v.clone() : v])) };
delete L.wall;
let current = 'morning';

function setPreset(name, instant = false) {
  current = name;
  world.setWallpaper(PRESETS[name].wall);
  const p = PRESETS[name], dur = instant ? 0 : 1.8, ease = 'power2.inOut';
  const nums = {};
  Object.keys(p).forEach((k) => { if (!COLORS.includes(k)) nums[k] = p[k]; });
  gsap.to(L, { ...nums, duration: dur, ease, overwrite: true });
  COLORS.forEach((k) => gsap.to(L[k], { r: p[k].r, g: p[k].g, b: p[k].b, duration: dur, ease, overwrite: true }));
  cards.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.preset === name)));
  const to = levels[name];
  brightTween?.kill();
  if (instant) setBright(to);
  else brightTween = gsap.to({ v: bright }, { v: to, duration: dur, ease, onUpdate() { setBright(this.targets()[0].v); } });
}
// each preset's light level (its card shows it); dragging the brightness rewrites the active one
const levels = { morning: .78, storm: .36, afternoon: 1, sunset: .64, night: .22 };
let brightTween = null;
const userBright = (v) => { brightTween?.kill(); setBright(v); };


// ---------- glass pass ----------
const glassMat = new THREE.ShaderMaterial({
  uniforms: {
    tScene: { value: world.output }, uRes: { value: new THREE.Vector2() }, uDpr: { value: 1 },
    uRects: { value: Array.from({ length: MAX_CARDS }, () => new THREE.Vector4()) },
    uSel: { value: new Array(MAX_CARDS).fill(0) },
    uTime: { value: 0 }, uHov: { value: new Array(MAX_CARDS).fill(0) },
    uPress: { value: Array.from({ length: MAX_CARDS }, () => new THREE.Vector4()) }, uCount: { value: 0 }, uRad: { value: 22 }, uA: { value: new Array(MAX_CARDS).fill(1) },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */`
    uniform sampler2D tScene; uniform vec2 uRes; uniform float uDpr;
    uniform vec4 uRects[${MAX_CARDS}]; uniform float uSel[${MAX_CARDS}]; uniform int uCount;
    uniform float uHov[${MAX_CARDS}];
    uniform vec4 uPress[${MAX_CARDS}]; // press point px (xy), hold 0..1, seconds since release (-1 while held)
    uniform float uTime;
    uniform float uRad; uniform float uA[${MAX_CARDS}];
    varying vec2 vUv;
    float sdRB(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
    float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 frost(vec2 uv){
      vec2 o = 3.0 * uDpr / uRes;
      return (textureLod(tScene, uv, 2.5).rgb * 2.0 + textureLod(tScene, uv + vec2(o.x, o.y), 2.0).rgb
        + textureLod(tScene, uv - vec2(o.x, o.y), 2.0).rgb + textureLod(tScene, uv + vec2(o.x, -o.y), 2.0).rgb
        + textureLod(tScene, uv + vec2(-o.x, o.y), 2.0).rgb) / 6.0;
    }
    void main(){
      vec2 p = gl_FragCoord.xy;
      vec3 col = texture2D(tScene, vUv).rgb;
      float r = uRad * uDpr;
      float best = 1e5; vec4 R = vec4(0.); float sel = 0.; vec4 PR = vec4(0.); float hov = 0.; float uAlpha = 0.;
      for (int i = 0; i < ${MAX_CARDS}; i++) {
        if (i >= uCount) break;
        if (uA[i] < .005) continue;           // hidden panes don't exist
        vec4 rc = uRects[i];
        float d = sdRB(p - rc.xy - rc.zw * .5, rc.zw * .5, r);
        if (d < best) { best = d; R = rc; sel = uSel[i]; PR = uPress[i]; hov = uHov[i]; uAlpha = uA[i]; }
      }
      vec2 c = R.xy + R.zw * .5, hb = R.zw * .5;
      float sh = sdRB(p + vec2(0., 10. * uDpr) - c, hb, r);
      col *= 1.0 - uAlpha * 0.32 * smoothstep(34. * uDpr, -8. * uDpr, sh) * step(0., best);

      if (best < 1.0 && uCount > 0) {
        float d = -best;
        vec2 e = vec2(1., 0.);
        vec2 n = normalize(vec2(sdRB(p + e.xy - c, hb, r) - sdRB(p - e.xy - c, hb, r),
                                sdRB(p + e.yx - c, hb, r) - sdRB(p - e.yx - c, hb, r)) + 1e-5);
        float edge = 1.0 - smoothstep(0., 18. * uDpr, d);
        float bend = edge * edge * edge;
        vec2 off = -n * bend * 42. * uDpr + (c - p) * 0.05;

        // touch: while held, a soft prismatic orb blooms and swirls under the finger, bulging the glass;
        // on release a slow ripple rolls out to the rim and everything eases away
        vec3 iri = vec3(0.);
        float hold = PR.z, ra = PR.w;
        float ripEnv = ra < 0. ? 0. : smoothstep(0., .12, ra) * (1. - smoothstep(.75, 1.8, ra));
        float edgeFlare = 0.;
        if (hold > .002 || ripEnv > .002) {
          vec2 rel = p - PR.xy;
          float dist = length(rel), ang = atan(rel.y, rel.x);
          float m = min(hb.x, hb.y);
          float Ro = m * (.38 + .5 * hold);
          vec3 orbC = .5 + .5 * cos(ang + uTime * .9 + dist / Ro * .9 + vec3(0., 2.1, 4.2));
          orbC = mix(orbC, vec3(1., .55, .85), .35);               // pink/violet/cyan lean
          float shell = exp(-pow((dist - Ro * .6) / (Ro * .5), 2.));
          float core = exp(-pow(dist / (Ro * .5), 2.)) * .3;
          iri += orbC * (shell * .5 + core) * hold;
          off += rel / Ro * shell * 10. * uDpr * hold;              // lens bulge under the finger
          if (ripEnv > .002) {
            float reach = length(hb) * 2.1;
            float k = clamp(ra / 1.3, 0., 1.);
            float R = Ro * .6 + (reach - Ro * .6) * (1. - pow(1. - k, 3.));
            float w = 18. * uDpr + R * .18;
            float band = exp(-pow((dist - R) / w, 2.));
            vec3 hue = .55 + .45 * cos(6.2831 * (ang / 6.2831 + dist / (reach * .6) - ra * .3 + vec3(0., .33, .67)));
            hue = mix(hue, vec3(1., .62, .9), .3);
            iri += hue * band * .35 * ripEnv;
            edgeFlare = band * ripEnv;
            off += normalize(rel + 1e-4) * band * 14. * uDpr * ripEnv;
          }
        }
        vec2 uv = (p + off) / uRes;
        vec2 ca = n * bend * 4.0 * uDpr / uRes;
        vec3 g = vec3(frost(uv + ca).r, frost(uv).g, frost(uv - ca).b);
        g = mix(g, vec3(dot(g, vec3(.3, .59, .11))), 0.2) * (0.76 + sel * 0.06) + 0.01;
        float ny = (p.y - c.y) / hb.y;
        g += 0.03 * smoothstep(-0.1, 1.0, ny);
        g += edge * 0.05;
        float rim = 1.0 - smoothstep(0., 1.5 * uDpr, d);
        float key = max(dot(n, normalize(vec2(-0.6, 0.8))), 0.);
        float bounce = max(dot(n, normalize(vec2(0.5, -0.85))), 0.);
        g += rim * (vec3(0.3 + 0.8 * key) + vec3(1.0, 0.82, 0.6) * 0.5 * bounce) * (1.0 + sel * 0.8);
        g += exp(-pow((d - 4. * uDpr) / (2.4 * uDpr), 2.)) * (0.05 + 0.14 * key); // glossy bevel inside the rim
        g += sel * vec3(0.25, 0.45, 1.0) * 0.25 * smoothstep(0.6, 1.0, -ny) * edge;
        vec3 rimHue = .6 + .4 * cos(6.2831 * (atan(n.y, n.x) / 6.2831 + uTime * .15 + vec3(0., .33, .67)));
        g += iri + rimHue * (rim * 1.2 + edge * .3) * edgeFlare + hold * (.05 + rim * .35 * rimHue);
        g += hov * (rimHue * (rim * .55 + edge * .06) + .02);  // hover: rim catches a faint rainbow
        col = mix(col, g, uAlpha * smoothstep(1.0, -1.0, best));
      }
      // film finish: soft vignette + grain, then filmic tone mapping
      vec2 vq = vUv - .5; col *= mix(.62, 1., smoothstep(.85, .2, length(vq * vec2(1.1, 1.3))));
      col += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .012;
      gl_FragColor = vec4(max(col, 0.), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const glassScene = pass(glassMat);

// ---------- UI ----------
const grid = document.querySelector('.grid');
const cards = [...document.querySelectorAll('.card')];
const panes = [...document.querySelectorAll('.glass')];
const slider = document.querySelector('.slider');
const fill = slider.querySelector('.fill');
const toggle = document.querySelector('.toggle');
const order = ['morning', 'storm', 'afternoon', 'sunset', 'night'];
let bright = 0.5;

const press = panes.map(() => ({ x: 0, y: 0, hold: 0, down: false, sinceUp: -1 }));
function pressDown(i, cx, cy) {
  const dpr = glassMat.uniforms.uDpr.value;
  Object.assign(press[i], { x: cx * dpr, y: (innerHeight - cy) * dpr, down: true, sinceUp: -1 });
  panes[i].classList.add('held'); // DOM text can't be refracted by the shader, so it gets a soft prismatic ghost
}
function pressUp(i) {
  if (!press[i].down) return;
  Object.assign(press[i], { down: false, sinceUp: 0 });
  panes[i].classList.remove('held');
}
panes.forEach((el, i) => { if (!el.classList.contains('panel')) el.addEventListener('pointerdown', (e) => pressDown(i, e.clientX, e.clientY)); });
const fadeOf = panes.map((el) => el.closest('.grid') || el); // whose CSS opacity the glass follows
const hover = panes.map(() => 0);
let hovered = -1;
panes.forEach((el, i) => {
  el.addEventListener('pointerenter', () => { hovered = i; });
  el.addEventListener('pointerleave', () => { if (hovered === i) hovered = -1; });
});
['pointerup', 'pointercancel'].forEach((t) => addEventListener(t, () => panes.forEach((_, i) => pressUp(i))));
cards.forEach((c) => c.addEventListener('click', (e) => {
  if (e.detail === 0) { // keyboard: a short press from the centre
    const i = panes.indexOf(c), b = c.getBoundingClientRect();
    pressDown(i, b.left + b.width / 2, b.top + b.height / 2);
    setTimeout(() => pressUp(i), 220);
  }
  setPreset(c.dataset.preset);
}));

function setBright(v) {
  bright = Math.min(1, Math.max(0, v));
  levels[current] = bright;
  const pct = cards.find((c) => c.dataset.preset === current)?.querySelector('.pct');
  if (pct) pct.firstChild.nodeValue = String(Math.round(bright * 100));
  fill.style.height = `${bright * 100}%`;
  slider.classList.toggle('low', bright < 0.2);
  slider.setAttribute('aria-valuenow', String(Math.round(bright * 100)));
}
slider.addEventListener('pointerdown', (e) => {
  slider.setPointerCapture(e.pointerId);
  const move = (ev) => { const b = slider.getBoundingClientRect(); userBright(1 - (ev.clientY - b.top) / b.height); };
  move(e);
  slider.addEventListener('pointermove', move);
  slider.addEventListener('pointerup', () => slider.removeEventListener('pointermove', move), { once: true });
});
slider.addEventListener('keydown', (e) => {
  const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key];
  if (step) { e.preventDefault(); e.stopPropagation(); userBright(bright + step); }
});

const setOpen = (open) => {
  if (open) closeSection();
  grid.classList.toggle('off', !open); toggle.setAttribute('aria-expanded', String(open));
};
toggle.addEventListener('click', () => setOpen(grid.classList.contains('off')));

// ---------- sections: the camera flies to the object, the glass panel slides in ----------
const panel = document.querySelector('.panel'), panelBody = panel.querySelector('.panel-body');
const navBtns = [...document.querySelectorAll('[data-open]')];
const tag = document.querySelector('.tag');
let section = null, returnFocus = null;
function openSection(name) {
  if (!SECTIONS[name]) return;
  if (section !== name) { panelBody.innerHTML = SECTIONS[name].html(); panelBody.scrollTop = 0; }
  section = name;
  setOpen(false);
  returnFocus = document.activeElement;
  world.focus(name);
  panel.classList.add('open'); panel.inert = false;
  document.body.classList.add('focused');
  navBtns.forEach((b) => b.setAttribute('aria-current', String(b.dataset.open === name)));
  panel.querySelector('.close').focus({ preventScroll: true });
}
function closeSection() {
  if (!section) return;
  section = null;
  world.focus(null);
  panel.classList.remove('open'); panel.inert = true;
  document.body.classList.remove('focused');
  navBtns.forEach((b) => b.setAttribute('aria-current', 'false'));
  returnFocus?.focus?.({ preventScroll: true });
}
navBtns.forEach((b) => b.addEventListener('click', () => (section === b.dataset.open ? closeSection() : openSection(b.dataset.open))));
panel.querySelector('.close').addEventListener('click', closeSection);
world.onOpen = openSection;
const hashOpen = location.hash.slice(1); // /#work deep-links into a section
if (SECTIONS[hashOpen]) world.ready.then(() => openSection(hashOpen));

addEventListener('keydown', (e) => {
  if (e.target.closest?.('.panel') && e.key !== 'Escape') return; // let the panel scroll with arrow keys
  if (e.key === 'Escape') { if (section) closeSection(); else setOpen(false); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const i = order.indexOf(current) + (e.key === 'ArrowDown' ? 1 : -1);
    setPreset(order[(i + order.length) % order.length]);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') userBright(bright + (e.key === 'ArrowRight' ? 0.05 : -0.05));
});


// ---------- the room: pick things up, roll the chair, pull the blind, turn the monitor, brush the plants;
// dragging empty space sideways dims or brightens (on narrow screens it pans to reach the window) ----------
const view = { x: 0, y: 0, pan: 0, lean: 0 };
let roomDrag = null, lastPt = null;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const kind = world.pointerDown(e.clientX, e.clientY);
  if (!kind && section) { closeSection(); return; }
  roomDrag = kind ? null : { x: e.clientX, y: e.clientY, panning: innerWidth < 760 };
  if (kind) canvas.style.cursor = kind === 'blinds' ? 'ns-resize' : 'grabbing';
});
addEventListener('pointermove', (e) => {
  view.x = e.clientX / innerWidth - 0.5; view.y = e.clientY / innerHeight - 0.5;
  const vx = lastPt ? e.clientX - lastPt.x : 0, vy = lastPt ? e.clientY - lastPt.y : 0;
  lastPt = { x: e.clientX, y: e.clientY };
  if (roomDrag) {
    if (roomDrag.panning) view.pan = THREE.MathUtils.clamp(view.pan + vx * -0.004, -1.2, 0.4);
    else userBright(bright + vx / 600);
    return;
  }
  if (e.target !== canvas && !world.isDragging()) return;
  const cur = world.pointerMove(e.clientX, e.clientY, vx, vy);
  canvas.style.cursor = cur || (innerWidth < 760 ? 'grab' : 'ew-resize');
});
const endRoomDrag = () => { roomDrag = null; world.pointerUp(); };
addEventListener('pointerup', endRoomDrag);
addEventListener('pointercancel', endRoomDrag);

// ---------- loop ----------
function resize() {
  const dpr = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  world.resize(innerWidth, innerHeight, dpr);
  glassMat.uniforms.uRes.value.set(innerWidth * dpr, innerHeight * dpr);
  glassMat.uniforms.uDpr.value = dpr;
}
addEventListener('resize', resize);
resize();
const start = new URLSearchParams(location.search).get('p'); // ?p=night opens straight into a preset
setPreset(PRESETS[start] ? start : 'morning', true);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clock = new THREE.Clock();
let lastT = 0;
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime(), dt = Math.min(t - lastT, 0.1);
  lastT = t;
  renderer.toneMappingExposure = 0.55 + bright * 0.75;
  let hx = 0;
  if (hovered >= 0) { const r = panes[hovered].getBoundingClientRect(); hx = (r.left + r.width / 2) / innerWidth - 0.5; }
  view.lean += (hx - view.lean) * Math.min(1, dt * 3);
  world.stepWallpaper(dt);
  world.update(dt, reduced ? 0 : t, L, reduced ? { x: 0, y: 0, pan: view.pan, lean: 0 } : view);
  world.render(t, L);

  // panes follow the DOM boxes every frame, so CSS hover/press transforms bend the glass too
  panes.forEach((_, i) => { hover[i] += ((hovered === i ? 1 : 0) - hover[i]) * (1 - Math.exp(-dt * 6)); });
  const g = glassMat.uniforms, dpr = g.uDpr.value, H = innerHeight;
  g.uCount.value = Math.min(panes.length, MAX_CARDS);
  panes.slice(0, MAX_CARDS).forEach((el, i) => {
    const r = el.getBoundingClientRect();
    g.uRects.value[i].set(r.left * dpr, (H - r.bottom) * dpr, r.width * dpr, r.height * dpr);
    g.uA.value[i] = +getComputedStyle(fadeOf[i]).opacity;
    g.uSel.value[i] = el.getAttribute('aria-pressed') === 'true' ? 1 : 0;
    g.uHov.value[i] = reduced ? 0 : hover[i];
    // ease the bloom: rises while held, a quick tap still swells to ~0.75 before it fades slowly
    const pr = press[i];
    if (pr.sinceUp >= 0) pr.sinceUp += dt;
    const target = pr.down ? 1 : pr.sinceUp >= 0 && pr.sinceUp < 0.3 ? Math.max(pr.hold, 0.75) : 0;
    const rate = target > pr.hold ? (pr.down ? 3.2 : 7) : 1.3;
    pr.hold += (target - pr.hold) * (1 - Math.exp(-dt * rate));
    g.uPress.value[i].set(pr.x, pr.y, reduced ? 0 : pr.hold, pr.sinceUp >= 0 && pr.sinceUp < 2 ? pr.sinceUp : -1);
  });
  // hover label over clickable objects
  const h = world.hoverAt;
  tag.classList.toggle('on', !!h);
  if (h) { tag.textContent = h.label ? `${h.label} · all skills` : SECTIONS[h.section].tag; tag.style.left = `${h.x}px`; tag.style.top = `${h.y}px`; }
  g.uTime.value = t;
  renderer.setRenderTarget(null);
  renderer.render(glassScene, quadCam);
});
