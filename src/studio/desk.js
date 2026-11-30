// The portfolio lives on the desk and the wall above it:
// - a cork board with pinned papers: Projects, Experience, a Contact card, and metric sticky notes
// - a tent flip calendar (About me): each click flips a page over the top ring
// - a split-flap clock showing Akhil's time in Ahmedabad
// - the monitor's desktop: his skills as app icons (Simple Icons, CC0; a few brands aren't in the set, so they get lettered tiles)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as si from 'simple-icons';
import { DESK, ROOM } from './room.js';
import { projects } from '../content.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const TYPE = '"Courier New", Courier, monospace', SANS = '"Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// wrap text to a width, return the y after the last line
function wrap(g, text, x, y, maxW, lh) {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t;
  }
  g.fillText(line, x, y);
  return y + lh;
}
function paperBase(g, w, h, tint = '#f6f2e9') {
  g.fillStyle = tint; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(90,70,40,${Math.random() * 0.035})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } // paper tooth
}

// ---------------- cork board ----------------
const ITEMS = {
  projects: { w: 0.34, h: 0.44, x: -0.4, y: 0.02, rot: -0.03, pin: '#c8362b' },
  experience: { w: 0.3, h: 0.38, x: 0.04, y: 0.05, rot: 0.025, pin: '#2a5bd7' },
  contact: { w: 0.24, h: 0.15, x: 0.46, y: 0.17, rot: -0.04, pin: '#e2b100' },
  note1: { w: 0.11, h: 0.11, x: 0.4, y: -0.12, rot: 0.06, pin: '#2f9e5b' },
  note2: { w: 0.11, h: 0.11, x: 0.56, y: -0.1, rot: -0.07, pin: '#c8362b' },
};
function projectsSheet() {
  return canvas(680, 880, (g, w, h) => {
    paperBase(g, w, h);
    g.fillStyle = '#1f1d1a'; g.font = `bold 46px ${TYPE}`; g.fillText('PROJECTS', 50, 90);
    g.fillRect(50, 108, w - 100, 3);
    let y = 170;
    for (const p of projects) {
      g.fillStyle = p.color; g.beginPath(); g.arc(62, y - 12, 10, 0, 7); g.fill();
      g.fillStyle = '#1f1d1a'; g.font = `bold 30px ${TYPE}`; g.fillText(p.title, 86, y);
      g.fillStyle = '#3b362f'; g.font = `21px ${TYPE}`; y = wrap(g, p.tag.toLowerCase(), 86, y + 32, w - 140, 26) + 34;
    }
    g.fillStyle = '#8a8378'; g.font = `italic 22px ${SERIF}`; g.fillText('click for the case studies →', 50, h - 50);
  });
}
function experienceSheet() {
  return canvas(600, 760, (g, w, h) => {
    paperBase(g, w, h, '#f3f0ea');
    g.fillStyle = '#1f1d1a'; g.font = `bold 42px ${TYPE}`; g.fillText('EXPERIENCE', 44, 84);
    g.fillRect(44, 100, w - 88, 3);
    const rows = [['JUL 2026 — NOW', 'AI Software Engineer Intern', 'Productsquads · Praveg.ai'], ['2023 — 2027', 'B.Tech, Computer Science', 'Parul University · CGPA 8.2'],
      ['CERTIFICATE', 'ML + Deep Learning', 'DeepLearning.AI'], ['CERTIFICATE', 'Data Science / Analytics', 'IBM · Google']];
    let y = 160;
    for (const [when, what, where] of rows) {
      g.fillStyle = '#2a5bd7'; g.font = `bold 20px ${TYPE}`; g.fillText(when, 44, y);
      g.fillStyle = '#1f1d1a'; g.font = `bold 27px ${TYPE}`; y = wrap(g, what, 44, y + 36, w - 88, 32);
      g.fillStyle = '#3b362f'; g.font = `22px ${TYPE}`; g.fillText(where, 44, y - 2);
      y += 58;
    }
  });
}
function contactCard() {
  return canvas(720, 450, (g, w, h) => {
    paperBase(g, w, h, '#fbfaf6');
    g.strokeStyle = 'rgba(200,54,43,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 96); g.lineTo(w, 96); g.stroke(); // index-card rule
    g.strokeStyle = 'rgba(42,91,215,.18)'; g.lineWidth = 2;
    for (let y = 150; y < h; y += 52) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#1f1d1a'; g.font = `bold 44px ${TYPE}`; g.fillText('CONTACT', 40, 70);
    g.font = `30px ${TYPE}`; g.fillText('akhilsaurabh65@gmail.com', 40, 192);
    g.fillStyle = '#3b362f'; g.font = `26px ${TYPE}`; g.fillText('LinkedIn · GitHub · LeetCode', 40, 296);
    g.fillText('Ahmedabad, India (IST)', 40, 348);
  });
}
function sticky(color, big, small) {
  return canvas(300, 300, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, 'rgba(255,255,255,.18)'); grd.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26221b'; g.textAlign = 'center';
    g.font = `bold 60px ${SANS}`; g.fillText(big, w / 2, 150);
    g.font = `26px ${SANS}`; wrap(g, small, w / 2, 200, w - 40, 30);
  });
}
// a sheet that bows a little off the board and curls at the free corners
function paperGeo(w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 10, 12), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w + 0.5, y = p.getY(i) / h + 0.5;
    p.setZ(i, Math.sin(x * Math.PI) * 0.003 + Math.pow(1 - y, 3) * 0.012 * (Math.abs(x - 0.5) * 2));
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildBoard(scene) {
  const W = 1.5, H = 0.86, X = (DESK.x0 + DESK.x1) / 2, Y = 1.9, Z = ROOM.z0 + 0.02;
  const board = new THREE.Group(); board.position.set(X, Y, Z); board.scale.set(1.14, 1.14, 1); // ~1.7 x 1 m
  const cork = canvas(1024, 600, (g, w, h) => {
    g.fillStyle = '#b58a5a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const v = Math.random(); g.fillStyle = v < 0.5 ? `rgba(90,55,25,${0.08 + v * 0.3})` : `rgba(235,200,150,${(v - 0.5) * 0.35})`;
      g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 2.2, 0, 7); g.fill();
    }
  });
  const corkMesh = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.012), std({ map: cork, roughness: 0.95, bumpMap: cork, bumpScale: 2 }));
  corkMesh.receiveShadow = true; board.add(corkMesh);
  const frameMat = std({ color: '#6b4a2e', roughness: 0.55 });
  for (const [w, h, x, y] of [[W + 0.06, 0.03, 0, H / 2 + 0.015], [W + 0.06, 0.03, 0, -H / 2 - 0.015], [0.03, H, W / 2 + 0.015, 0], [0.03, H, -W / 2 - 0.015, 0]]) {
    const f = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.03, 2, 0.006), frameMat); f.position.set(x, y, 0.008); f.castShadow = f.receiveShadow = true; board.add(f);
  }
  const maps = { projects: projectsSheet(), experience: experienceSheet(), contact: contactCard(),
    note1: sticky('#f7dc6f', '87%', 'RAG answer accuracy, from 56%'), note2: sticky('#f5a9c4', '90%', 'agent groundedness, from 45%') };
  const papers = {};
  for (const [key, it] of Object.entries(ITEMS)) {
    // each paper hangs from its pin: hovering lifts the bottom off the cork, a click sends it swinging
    const pivot = new THREE.Group(); pivot.position.set(it.x, it.y + it.h / 2 - 0.025, 0.014); pivot.rotation.z = it.rot;
    const sheet = new THREE.Mesh(paperGeo(it.w, it.h), std({ map: maps[key], roughness: 0.88, side: THREE.DoubleSide }));
    sheet.position.y = -it.h / 2 + 0.025; sheet.castShadow = true; sheet.receiveShadow = true;
    const pin = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 12), std({ color: it.pin, roughness: 0.25 }));
    head.position.z = 0.012; head.scale.z = 0.8;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.014, 6), std({ color: '#cfcac0', metalness: 0.9, roughness: 0.3 }));
    shaft.rotation.x = Math.PI / 2; shaft.position.z = 0.004;
    pin.add(head, shaft); pin.traverse((m) => { m.castShadow = true; });
    pivot.add(sheet, pin); board.add(pivot);
    papers[key] = { pivot, sheet, lift: 0, v: 0, hover: 0, swing: 0 };
  }
  scene.add(board);

  function update(dt, hovered) {
    for (const [key, p] of Object.entries(papers)) {
      const want = hovered === key ? -0.16 : 0;            // lift the bottom toward the viewer
      p.v += ((want - p.lift) * 90 - p.v * 11) * dt; p.lift += p.v * dt;
      p.swing *= Math.exp(-dt * 2.2);
      p.pivot.rotation.x = p.lift;
      p.pivot.rotation.z = ITEMS[key].rot + Math.sin(performance.now() / 160) * p.swing;
    }
  }
  const poke = (key) => { if (papers[key]) papers[key].swing = 0.08; };
  return { board, papers, update, poke, targets: Object.fromEntries(Object.entries(papers).map(([k, p]) => [k, p.sheet])) };
}

// ---------------- flip calendar (About me) ----------------
const PAGES = [
  ['ABOUT ME', 'Akhil', 'AI Software Engineer'],
  ['WHAT I BUILD', 'Agents', 'and RAG systems for production'],
  ['BASED IN', 'Ahmedabad', 'Gujarat, India'],
  ['NOW', 'Jul 2026', 'AI SWE Intern · Productsquads'],
  ['STUDYING', '2023–27', 'B.Tech CSE · Parul University'],
  ['LEETCODE', '1688', '500+ problems solved'],
];
function calendarPage([top, big, small], i) {
  return canvas(512, 460, (g, w, h) => {
    paperBase(g, w, h, '#fbf9f4');
    g.fillStyle = ['#c8362b', '#2a5bd7', '#2f9e5b', '#e07a1f', '#7a2cff', '#1f1d1a'][i % 6]; g.fillRect(0, 0, w, 92);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold 38px ${SANS}`; g.fillText(top, w / 2, 62);
    g.fillStyle = '#1f1d1a'; g.font = `bold ${big.length > 6 ? 92 : 128}px ${SANS}`; g.fillText(big, w / 2, 268);
    g.fillStyle = '#3b362f'; g.font = `30px ${SANS}`; wrap(g, small, w / 2, 340, w - 60, 36);
    g.fillStyle = '#a49c8f'; g.font = `22px ${SANS}`; g.fillText(`${i + 1} / ${PAGES.length}`, w / 2, h - 22);
  });
}
export function buildCalendar(scene) {
  const A = 0.33, L = 0.17, W = 0.2;                      // tent half-angle, face length, width
  const cal = new THREE.Group(); cal.position.set(DESK.x1 - 0.26, DESK.top, DESK.z0 + 0.26); cal.rotation.y = -0.3; cal.scale.setScalar(1.3);
  const apexY = Math.cos(A) * L;
  const boardMat = std({ color: '#2b2a28', roughness: 0.6 });
  for (const s of [-1, 1]) {                               // the two stiff boards of the A-frame
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, L, 0.004), boardMat);
    b.position.set(0, apexY / 2, s * Math.sin(A) * L / 2); b.rotation.x = -s * A; b.castShadow = b.receiveShadow = true;
    cal.add(b);
  }
  // wire rings along the apex
  const ringMat = std({ color: '#d8d4cc', metalness: 0.9, roughness: 0.25 });
  for (let i = 0; i < 9; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0012, 6, 16), ringMat);
    r.position.set(-W / 2 + 0.02 + i * (W - 0.04) / 8, apexY + 0.002, 0); r.rotation.y = Math.PI / 2; cal.add(r);
  }
  const pages = PAGES.map((pg, i) => {
    const pivot = new THREE.Group(); pivot.position.y = apexY + 0.002;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.01, L - 0.012), std({ map: calendarPage(pg, i), roughness: 0.85, side: THREE.DoubleSide }));
    mesh.position.set(0, -(L - 0.012) / 2 - 0.004, 0.003 + (PAGES.length - i) * 0.0006); mesh.castShadow = true;
    pivot.add(mesh); cal.add(pivot);
    pivot.rotation.x = -A;                                  // hanging down the front face
    return { pivot, mesh, angle: -A, target: -A };
  });
  scene.add(cal);
  let page = 0;
  function flip() {
    if (page < pages.length - 1) { pages[page].target = A - Math.PI * 2; page++; }   // over the top ring to the back
    else { pages.forEach((p) => { p.target = -A; }); page = 0; }                        // last page: all back to the front
  }
  function update(dt) {
    for (const p of pages) {
      // flipped pages sit at A - 2π, so easing back to -A carries them forward over the top ring, never through the stand
      p.angle += (p.target - p.angle) * Math.min(1, dt * 5.5);
      p.pivot.rotation.x = p.angle;
    }
  }
  return { obj: cal, flip, update, get page() { return page; }, targets: pages.map((p) => p.mesh) };
}

// ---------------- split-flap clock (Akhil's local time) ----------------
function digitHalves(d) {
  const full = document.createElement('canvas'); full.width = 160; full.height = 220;
  const g = full.getContext('2d');
  g.fillStyle = '#1c1d1f'; g.beginPath(); g.roundRect(0, 0, 160, 220, 16); g.fill();
  g.fillStyle = '#f1ede4'; g.font = `bold 170px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(d), 80, 118);
  const half = (top) => canvas(160, 110, (h) => {
    h.drawImage(full, 0, top ? 0 : 110, 160, 110, 0, 0, 160, 110);
    h.fillStyle = top ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.18)'; h.fillRect(0, 0, 160, 110);
    h.fillStyle = '#000'; h.fillRect(0, top ? 106 : 0, 160, 4);     // the gap between the flaps
  });
  return { top: half(true), bottom: half(false) };
}
export function buildFlipClock(scene) {
  const DIG = Array.from({ length: 10 }, (_, d) => digitHalves(d));
  const clock = new THREE.Group(); clock.position.set(DESK.x0 + 0.5, DESK.top, DESK.z0 + 0.2); clock.rotation.y = 0.2; clock.scale.setScalar(1.3);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.1, 0.07, 4, 0.012), std({ color: '#e9e4da', roughness: 0.45 }));
  body.position.y = 0.05; body.castShadow = body.receiveShadow = true; clock.add(body);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.012), new THREE.MeshBasicMaterial({ transparent: true, map: canvas(400, 48, (g) => {
    g.fillStyle = '#6d675d'; g.font = `bold 30px ${SANS}`; g.textAlign = 'center'; g.fillText('AHMEDABAD · IST', 200, 36);
  }) }));
  label.position.set(0, 0.009, 0.0352); clock.add(label);
  const CW = 0.042, CH = 0.064, gapY = 0.0545;
  const mk = (tex, y) => new THREE.Mesh(new THREE.PlaneGeometry(CW, CH / 2), std({ map: tex, roughness: 0.4 }));
  const digits = [-0.075, -0.03, 0.03, 0.075].map((x) => {
    const g = new THREE.Group(); g.position.set(x, gapY, 0.0355); clock.add(g);
    const top = mk(DIG[0].top), bottom = mk(DIG[0].bottom);
    top.position.y = CH / 4; bottom.position.y = -CH / 4;
    const flapT = new THREE.Group(), flapB = new THREE.Group();   // hinged on the middle line
    const ft = mk(DIG[0].top), fb = mk(DIG[0].bottom);
    ft.position.set(0, CH / 4, 0.0008); fb.position.set(0, -CH / 4, 0.0008);
    flapT.add(ft); flapB.add(fb); g.add(top, bottom, flapT, flapB);
    flapT.visible = flapB.visible = false;
    return { top, bottom, ft, fb, flapT, flapB, val: 0, t: 1 };
  });
  // colon
  for (const y of [0.012, -0.012]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.003, 12), std({ color: '#2a2b2d' })); d.position.set(0, gapY + y, 0.0352); clock.add(d); }
  scene.add(clock);

  const set = (dg, v) => {
    if (v === dg.val) return;
    const old = dg.val; dg.val = v; dg.t = 0;
    dg.top.material.map = DIG[v].top; dg.bottom.material.map = DIG[old].bottom;
    dg.ft.material.map = DIG[old].top; dg.fb.material.map = DIG[v].bottom;
    dg.flapT.visible = dg.flapB.visible = true;
  };
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function update(dt) {
    const [hh, mm] = fmt.format(new Date()).split(':');
    const s = hh + mm;
    digits.forEach((dg, i) => set(dg, +s[i]));
    for (const dg of digits) {
      if (dg.t >= 1) continue;
      dg.t = Math.min(1, dg.t + dt * 2.6);
      const k = dg.t;
      // first half: the old top falls forward to flat; second half: the new bottom finishes the fall
      dg.flapT.rotation.x = k < 0.5 ? Math.PI * k : Math.PI / 2; dg.flapT.visible = k < 0.5;          // + tips the top edge toward the viewer
      dg.flapB.rotation.x = k < 0.5 ? -Math.PI / 2 : -Math.PI / 2 * (1 - (k - 0.5) * 2); dg.flapB.visible = k >= 0.5;
      if (k >= 1) { dg.bottom.material.map = DIG[dg.val].bottom; dg.flapT.visible = dg.flapB.visible = false; }
    }
  }
  update(0); digits.forEach((d) => { d.t = 1; d.bottom.material.map = DIG[d.val].bottom; d.flapT.visible = d.flapB.visible = false; });
  return { obj: clock, update };
}

// ---------------- monitor desktop: skills as app icons ----------------
export const SKILLS = [
  ['Python', si.siPython], ['TypeScript', si.siTypescript], ['LangGraph', si.siLanggraph], ['LangChain', si.siLangchain], ['LlamaIndex', null, '#8b5cf6', 'LI'], ['MCP', si.siModelcontextprotocol],
  ['Qdrant', si.siQdrant], ['Langfuse', null, '#e11d48', 'LF'], ['FastAPI', si.siFastapi], ['Pydantic', si.siPydantic], ['React', si.siReact], ['Next.js', si.siNextdotjs],
  ['PostgreSQL', si.siPostgresql], ['MongoDB', si.siMongodb], ['Redis', si.siRedis], ['Neo4j', si.siNeo4j], ['AWS', null, '#ff9900', 'AWS'], ['Docker', si.siDocker],
  ['TensorFlow', si.siTensorflow], ['Hugging Face', si.siHuggingface], ['scikit-learn', si.siScikitlearn], ['GitHub Actions', si.siGithubactions], ['Streamlit', si.siStreamlit], ['Tailwind', si.siTailwindcss],
];
export const ICON_GRID = { cols: 6, rows: 4, x0: 0.06, y0: 0.15, x1: 0.94, y1: 0.93 }; // in screen uv (y down)
export function desktop(wallpaperTex) {
  return canvas(1280, 746, (g, w, h) => {
    g.drawImage(wallpaperTex.image, 0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, w, h);
    // menu bar
    g.fillStyle = 'rgba(20,22,24,.55)'; g.fillRect(0, 0, w, 40);
    g.fillStyle = '#fff'; g.font = `bold 22px ${SANS}`; g.fillText('Akhil’s toolkit', 22, 28);
    g.font = `20px ${SANS}`; g.textAlign = 'right'; g.fillText('Skills · click a tile to see the full list', w - 22, 28); g.textAlign = 'left';
    const { cols, rows, x0, y0, x1, y1 } = ICON_GRID, cw = (x1 - x0) * w / cols, ch = (y1 - y0) * h / rows, S = 96;
    SKILLS.forEach(([name, icon, color, letters], i) => {
      const cx = x0 * w + (i % cols + 0.5) * cw, cy = y0 * h + (Math.floor(i / cols) + 0.42) * ch;
      g.save();
      g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
      g.fillStyle = icon ? '#fbfaf7' : color; g.beginPath(); g.roundRect(cx - S / 2, cy - S / 2, S, S, 22); g.fill();
      g.restore();
      if (icon) {
        g.save(); g.translate(cx - 30, cy - 30); g.scale(60 / 24, 60 / 24);
        g.fillStyle = `#${icon.hex}`; g.fill(new Path2D(icon.path)); g.restore();
      } else {
        g.fillStyle = '#fff'; g.font = `bold ${letters.length > 2 ? 30 : 38}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letters, cx, cy + 2);
        g.textBaseline = 'alphabetic';
      }
      g.fillStyle = '#fff'; g.font = `600 19px ${SANS}`; g.textAlign = 'center';
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6; g.fillText(name, cx, cy + S / 2 + 28); g.shadowBlur = 0; g.textAlign = 'left';
    });
  });
}
// which skill sits under a uv on the screen (uv y up, as raycasts report it)
export function skillAt(uv) {
  const { cols, rows, x0, y0, x1, y1 } = ICON_GRID, u = uv.x, v = 1 - uv.y;
  if (u < x0 || u > x1 || v < y0 || v > y1) return null;
  const i = Math.floor((v - y0) / (y1 - y0) * rows) * cols + Math.floor((u - x0) / (x1 - x0) * cols);
  return SKILLS[i]?.[0] || null;
}
