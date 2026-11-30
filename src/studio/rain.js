// Rain on the window pane, simulated as real droplets in pane pixels (y down = gravity):
// impacts splash and wobble, tiny droplets pop out and roll to a stop, touching drops merge (volume is
// conserved), drops past a critical size slide down in fits and starts, leaving bead trails, and
// everything slowly evaporates once the rain stops. The result is painted as a normal map each frame.
import * as THREE from 'three';
import { dropSprite } from './textures.js';

const W = 512, H = 432, MAX = 1100, SLIDE_R = 5.2, G = 520;
const rnd = (a, b) => a + Math.random() * (b - a);

export class RainSim {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.sprite = dropSprite(64);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter; this.texture.generateMipmaps = false;
    this.drops = [];
    this.spawnAcc = 0;
    this.t = 0;
  }

  add(x, y, r, vx = 0, vy = 0, jig = 0) {
    if (this.drops.length >= MAX) { // forget the smallest resting bead
      let k = 0;
      for (let i = 1; i < this.drops.length; i++) if (this.drops[i].r < this.drops[k].r) k = i;
      this.drops.splice(k, 1);
    }
    const d = { x, y, r, vx, vy, jig, slide: false, stick: 0, trail: 0, seed: Math.random() * 100 };
    this.drops.push(d);
    return d;
  }

  impact() {
    const x = rnd(-10, W + 10), y = rnd(-10, H * 0.95), r = Math.random() < 0.12 ? rnd(3.5, 6) : rnd(1, 3.2);
    this.add(x, y, r, 0, 0, 1);
    // the splash: a few micro droplets thrown out radially, they skid and stop ("pop back")
    const n = r > 2.5 ? 2 + (Math.random() * 3 | 0) : Math.random() < 0.5 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(40, 140);
      this.add(x + Math.cos(a) * r, y + Math.sin(a) * r, rnd(0.5, 1.2), Math.cos(a) * sp, Math.sin(a) * sp, 0.6);
    }
  }

  step(dt, rain, wind = 0.15) {
    this.t += dt;
    this.spawnAcc += rain * 120 * dt;
    while (this.spawnAcc >= 1) { this.impact(); this.spawnAcc -= 1; }
    const drops = this.drops;

    for (const d of drops) {
      d.jig *= Math.exp(-dt * 7);
      if (!d.slide && d.r > SLIDE_R + Math.sin(d.seed) * 0.8) d.slide = true;
      if (d.slide) {
        // glass isn't uniform: patches of friction make a sliding drop hesitate, then lurch on
        if (d.stick > 0) { d.stick -= dt; d.vy *= 0.6; }
        else if (Math.random() < dt * 1.4) d.stick = rnd(0.05, 0.35);
        else d.vy = Math.min(d.vy + G * dt, 60 + d.r * 22);
        d.vx += (Math.sin(this.t * 3 + d.seed) * 8 + wind * 30 - d.vx) * dt * 3;
        // leave beads behind and lose a little mass doing it
        d.trail += Math.abs(d.vy) * dt;
        if (d.trail > d.r * 1.6) {
          d.trail = 0;
          if (Math.random() < 0.7) { this.add(d.x + rnd(-1, 1), d.y - d.r * 0.9, rnd(0.6, Math.min(1.8, d.r * 0.35))); d.r = Math.sqrt(Math.max(1, d.r * d.r - 0.6)); }
        }
      } else {
        d.vx *= Math.exp(-dt * 12); d.vy *= Math.exp(-dt * 12); // splash droplets skid to a stop
      }
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (rain < 0.05) d.r -= dt * 0.25; // evaporating
    }

    // merge touching drops (spatial hash), conserving area
    const grid = new Map(), cell = 16;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]; if (d.r <= 0) continue;
      const cx = d.x / cell | 0, cy = d.y / cell | 0;
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const list = grid.get((cx + ox) * 9999 + (cy + oy));
        if (!list) continue;
        for (const j of list) {
          const e = drops[j]; if (e.r <= 0) continue;
          const dx = d.x - e.x, dy = d.y - e.y, rr = (d.r + e.r) * 0.82;
          if (dx * dx + dy * dy < rr * rr) {
            const [big, small] = d.r >= e.r ? [d, e] : [e, d];
            const a = big.r * big.r, b = small.r * small.r;
            big.x = (big.x * a + small.x * b) / (a + b); big.y = (big.y * a + small.y * b) / (a + b);
            big.r = Math.sqrt(a + b); big.jig = Math.max(big.jig, 0.5);
            small.r = 0;
          }
        }
      }
      if (d.r > 0) { const k = cx * 9999 + cy; (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    }
    this.drops = drops.filter((d) => d.r > 0.35 && d.y < H + 30);
    this.draw();
  }

  draw() {
    const g = this.g;
    g.clearRect(0, 0, W, H);
    for (const d of this.drops) {
      const wob = 1 + Math.sin(this.t * 38 + d.seed) * 0.28 * d.jig;
      const sx = d.slide ? 0.86 : wob, sy = d.slide ? 1.3 : 2 - wob; // sliding drops stretch into teardrops
      const r = d.r;
      g.drawImage(this.sprite, d.x - r * sx, d.y - r * sy * (d.slide ? 1.25 : 1), 2 * r * sx, 2 * r * sy);
    }
    this.texture.needsUpdate = true;
  }
}

// self-check: two touching drops merge into one with the summed area
export function selfCheck() {
  const s = new RainSim();
  s.add(100, 100, 3); s.add(103, 100, 3);
  s.step(0.016, 0);
  const one = s.drops.length === 1 && Math.abs(s.drops[0].r - Math.sqrt(18)) < 0.2;
  console.assert(one, 'rain merge failed', s.drops);
  return one;
}
