// Procedural textures (canvas): the studio ships no image files for the room, everything is painted here.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function tex(c, { srgb = true, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

// value noise -> grey canvas, used for bump/roughness so surfaces never look flat
function noiseCanvas(size, scales, contrast = 1) {
  return canvas(size, size, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (const [cell, alpha] of scales) {
      for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
        const v = 128 + (Math.random() - 0.5) * 255 * contrast;
        g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
        g.beginPath(); g.ellipse(x + rnd(0, cell), y + rnd(0, cell), cell * rnd(0.6, 1.4), cell * rnd(0.6, 1.4), rnd(0, 3), 0, 7); g.fill();
      }
    }
  });
}

export function plaster() {
  // deep green limewash: cloudy patches, darker trowel marks
  const color = canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#2f3d33'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const r = rnd(20, 140), v = rnd(-14, 14);
      g.fillStyle = `rgba(${47 + v},${63 + v},${52 + v},${rnd(0.04, 0.14)})`;
      g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), r, r * rnd(0.4, 1), rnd(0, 3), 0, 7); g.fill();
    }
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(20,30,24,${rnd(0.03, 0.09)})`; g.lineWidth = rnd(4, 18);
      g.beginPath(); const x = rnd(0, w), y = rnd(0, h);
      g.moveTo(x, y); g.quadraticCurveTo(x + rnd(-90, 90), y + rnd(-50, 50), x + rnd(-160, 160), y + rnd(-60, 60)); g.stroke();
    }
  });
  const bump = noiseCanvas(512, [[48, 0.18], [12, 0.22], [3, 0.25]]);
  return { map: tex(color, { repeat: [2, 1.4] }), bump: tex(bump, { srgb: false, repeat: [4, 3] }) };
}

function woodGrain(w, h, base, dark, planks = 0) {
  return canvas(w, h, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const rows = planks || 1, ph = h / rows;
    for (let p = 0; p < rows; p++) {
      const y0 = p * ph, tint = rnd(-10, 10);
      g.fillStyle = `rgba(${tint > 0 ? 255 : 0},${tint > 0 ? 220 : 0},${tint > 0 ? 180 : 0},${Math.abs(tint) / 140})`;
      g.fillRect(0, y0, w, ph);
      for (let i = 0; i < ph * 0.9; i++) {
        const y = y0 + rnd(0, ph), amp = rnd(1, 6), f = rnd(0.002, 0.01), off = rnd(0, 100);
        g.strokeStyle = dark.replace('A', rnd(0.05, 0.22).toFixed(2)); g.lineWidth = rnd(0.5, 2.2);
        g.beginPath();
        for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * f + off) * amp + Math.sin(x * f * 3.1) * amp * 0.3);
        g.stroke();
      }
      for (let k = 0; k < 2; k++) { // knots
        const kx = rnd(0, w), ky = y0 + rnd(ph * 0.2, ph * 0.8);
        for (let r = 14; r > 2; r -= 3) { g.strokeStyle = dark.replace('A', '0.18'); g.beginPath(); g.ellipse(kx, ky, r * 2.2, r * 0.7, 0, 0, 7); g.stroke(); }
      }
      if (planks) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, y0, w, 2); const cut = rnd(0, w); g.fillRect(cut, y0, 2, ph); }
    }
  });
}
export function walnut() {
  const c = woodGrain(1024, 512, '#5b3520', 'rgba(30,14,6,A)');
  return { map: tex(c), bump: tex(c, { srgb: false }) };
}
export function floorPlanks() {
  const c = woodGrain(1024, 1024, '#3a2417', 'rgba(15,8,4,A)', 8);
  return { map: tex(c, { repeat: [3, 3] }), bump: tex(c, { srgb: false, repeat: [3, 3] }) };
}
export function rug() {
  // one rug, one border: a fine jute weave over the whole thing
  const c = canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#8a6a48'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
      const v = (((x / 3 | 0) + (y / 3 | 0)) % 2 ? 16 : -16) + rnd(-12, 12);
      g.fillStyle = `rgb(${138 + v},${106 + v * 0.9},${72 + v * 0.7})`;
      g.fillRect(x, y, 3, 3);
    }
    g.strokeStyle = 'rgba(60,40,24,0.45)'; g.lineWidth = 14; g.strokeRect(26, 26, w - 52, h - 52);
  });
  return { map: tex(c), bump: tex(c, { srgb: false }) };
}
export function leatherGrain() {
  return tex(noiseCanvas(256, [[6, 0.3], [2, 0.4]]), { srgb: false, repeat: [3, 3] });
}

// ---- the view outside: misty layered pine forest, painted in two depth layers ----
function pine(g, x, base, height, color, lit) {
  const tiers = Math.max(4, Math.floor(height / 10));
  g.fillStyle = color;
  g.fillRect(x - 1.5, base - height * 0.2, 3, height * 0.25);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, y = base - t * height, wdt = (1 - t) * height * 0.3 + 3, hh = height / tiers * 2.4;
    g.beginPath(); g.moveTo(x - wdt, y);
    for (let k = 0; k <= 6; k++) { const s = k / 6; g.lineTo(x - wdt + s * wdt * 2, y + (k % 2 ? 3 : -1) * (1 - t)); } // ragged needle edge
    g.lineTo(x, y - hh); g.closePath(); g.fill();
    if (lit) { g.fillStyle = lit; g.beginPath(); g.moveTo(x - wdt * 0.9, y - 1); g.lineTo(x, y - hh); g.lineTo(x - wdt * 0.2, y - 1); g.fill(); g.fillStyle = color; }
  }
}
export function forestFar() {
  const c = canvas(2048, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#e6ece4'); sky.addColorStop(0.45, '#cfdcd1'); sky.addColorStop(1, '#9db2a2');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sunGlow = g.createRadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, w * 0.5);
    sunGlow.addColorStop(0, 'rgba(255,244,220,0.7)'); sunGlow.addColorStop(1, 'rgba(255,244,220,0)');
    g.fillStyle = sunGlow; g.fillRect(0, 0, w, h);
    const layers = [['#b7c8ba', 0.46, 150, 3], ['#a0b5a4', 0.54, 180, 2], ['#86a08b', 0.63, 220, 1.2], ['#677f6c', 0.73, 260, 0.6], ['#4b6150', 0.84, 300, 0]];
    for (const [col, yb, ht, blur] of layers) {
      g.filter = blur ? `blur(${blur}px)` : 'none';
      const lit = blur < 1 ? 'rgba(190,200,150,0.35)' : null;
      for (let x = -20; x < w + 20; x += rnd(8, 22)) pine(g, x, h * yb + rnd(-12, 12), ht * rnd(0.55, 1.25), col, lit);
      g.fillStyle = col; g.fillRect(0, h * yb, w, h);
      g.filter = 'none';
      // mist band between layers
      const m = g.createLinearGradient(0, h * yb - 60, 0, h * yb + 40);
      m.addColorStop(0, 'rgba(220,230,224,0)'); m.addColorStop(1, 'rgba(220,230,224,0.35)');
      g.fillStyle = m; g.fillRect(0, h * yb - 60, w, 100);
    }
  });
  return tex(c);
}
export function forestNear() {
  // close trees and leaves with transparency, so they parallax in front of the far layer
  const c = canvas(2048, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const x = rnd(0, w), tw = rnd(16, 34);
      g.fillStyle = `rgb(${rnd(30, 45)},${rnd(34, 48)},${rnd(28, 36)})`;
      g.fillRect(x, rnd(0, h * 0.3), tw, h);
    }
    for (let i = 0; i < 2600; i++) {
      const x = rnd(0, w), y = rnd(0, h * 0.95), r = rnd(6, 26), v = rnd(-20, 20);
      g.fillStyle = `rgba(${52 + v},${84 + v},${48 + v},${rnd(0.35, 0.9)})`;
      g.beginPath(); g.ellipse(x, y, r, r * rnd(0.5, 1), rnd(0, 3), 0, 7); g.fill();
    }
    // leave gaps so the far forest shows through
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) { g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(60, 220), rnd(40, 160), 0, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  });
  return tex(c);
}

// ---- monitor wallpapers: a mountain lake, painted per time of day ----
export function wallpaper(kind) {
  const P = {
    day: { sky: ['#9bb6cf', '#f2dfc8'], far: '#7d7a8c', snow: '#f6efe8', near: '#2e3c3a', lake: ['#c7c6cc', '#2f4048'], sun: null },
    sunset: { sky: ['#5c4b7a', '#f39a6b'], far: '#5d4a62', snow: '#ffd2b8', near: '#2a2333', lake: ['#e8a184', '#2b2236'], sun: ['#ffd9a0', 0.62] },
    night: { sky: ['#0b1430', '#25366a'], far: '#1c2547', snow: '#9fb2e8', near: '#0b1022', lake: ['#2b3c74', '#070b1a'], sun: ['#e9eeff', 0.2] },
    storm: { sky: ['#3d4a58', '#7f8c99'], far: '#3d4651', snow: '#c4ccd4', near: '#1f2629', lake: ['#6e7882', '#1c2328'], sun: null },
  }[kind];
  const c = canvas(1024, 600, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, P.sky[0]); sky.addColorStop(1, P.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    if (P.sun) { g.fillStyle = P.sun[0]; g.beginPath(); g.arc(w * 0.72, h * P.sun[1] * 0.6, 22, 0, 7); g.fill(); }
    if (kind === 'night') for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0.2, 0.9)})`; g.fillRect(rnd(0, w), rnd(0, h * 0.5), 1.5, 1.5); }
    const ridge = (pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h * 0.64); pts.forEach(([x, y]) => g.lineTo(x * w, y * h)); g.lineTo(w, h * 0.64); g.fill(); };
    ridge([[0, 0.5], [0.18, 0.4], [0.33, 0.47], [0.5, 0.14], [0.64, 0.42], [0.8, 0.34], [1, 0.48]], P.far);
    g.fillStyle = P.snow; g.beginPath(); g.moveTo(0.5 * w, 0.14 * h); g.lineTo(0.45 * w, 0.26 * h); g.lineTo(0.49 * w, 0.24 * h); g.lineTo(0.53 * w, 0.29 * h); g.lineTo(0.56 * w, 0.25 * h); g.fill();
    const mist = g.createLinearGradient(0, h * 0.45, 0, h * 0.62);
    mist.addColorStop(0, 'rgba(255,255,255,0)'); mist.addColorStop(1, kind === 'night' ? 'rgba(120,140,200,0.25)' : 'rgba(255,255,255,0.45)');
    g.fillStyle = mist; g.fillRect(0, h * 0.45, w, h * 0.2);
    g.fillStyle = P.near;
    for (let x = 0; x < w; x += 7) { const t = rnd(14, 46); g.beginPath(); g.moveTo(x - 4, h * 0.64); g.lineTo(x + 3, h * 0.64 - t); g.lineTo(x + 10, h * 0.64); g.fill(); }
    const lake = g.createLinearGradient(0, h * 0.64, 0, h);
    lake.addColorStop(0, P.lake[0]); lake.addColorStop(1, P.lake[1]);
    g.fillStyle = lake; g.fillRect(0, h * 0.64, w, h);
    g.globalAlpha = 0.25; g.scale(1, -1); g.drawImage(g.canvas, 0, 0, w, h * 0.64, 0, -h * 1.28, w, h * 0.64); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  });
  return tex(c);
}

// radial "drop" sprite: RG = surface normal, B = thickness, A = coverage. Drawn many times per frame by the rain sim.
export function dropSprite(size = 64) {
  return canvas(size, size, (g, w) => {
    const img = g.createImageData(w, w), r = w / 2;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - r) / r, dy = (y + 0.5 - r) / r, d2 = dx * dx + dy * dy, i = (y * w + x) * 4;
      if (d2 >= 1) { img.data[i + 3] = 0; continue; }
      const hgt = Math.sqrt(1 - d2);
      img.data[i] = 128 + dx * 127; img.data[i + 1] = 128 + dy * 127; img.data[i + 2] = hgt * 255;
      img.data[i + 3] = 255 * Math.min(1, (1 - d2) * 6);
    }
    g.putImageData(img, 0, 0);
  });
}
