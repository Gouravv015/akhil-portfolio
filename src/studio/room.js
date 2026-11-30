// The room's architecture and static furniture. Metres, y up, floor at 0.
// Left wall (x = -2.4) holds the window; the desk stands against the back wall (z = -2.4).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';

export const ROOM = { x0: -2.4, x1: 3.2, z0: -2.4, z1: 3.5, h: 2.8 };
export const WIN = { x: -2.47, z0: -2.05, z1: -0.15, y0: 0.85, y1: 2.45 }; // opening in the left wall
export const DESK = { x0: -0.75, x1: 1.5, z0: -2.36, z1: -1.64, top: 0.76 };

export function buildRoom(scene) {
  const plaster = T.plaster(), planks = T.floorPlanks(), wood = T.walnut(), rugT = T.rug();
  const wallMat = new THREE.MeshStandardMaterial({ map: plaster.map, bumpMap: plaster.bump, bumpScale: 1.2, roughness: 0.92, color: '#ffffff' });
  const floorMat = new THREE.MeshStandardMaterial({ map: planks.map, bumpMap: planks.bump, bumpScale: 0.6, roughness: 0.62 });
  const woodMat = new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bump, bumpScale: 0.4, roughness: 0.48 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#2a1d15', roughness: 0.55 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: '#1d221e', roughness: 1 });

  const box = (w, h, d, mat, x, y, z, { cast = true, receive = true, parent = scene } = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive;
    parent.add(m);
    return m;
  };
  const { x0, x1, z0, z1, h } = ROOM, t = 0.15;

  // floor, ceiling, rug
  const floor = box(x1 - x0, 0.02, z1 - z0, floorMat, (x0 + x1) / 2, -0.01, (z0 + z1) / 2, { cast: false });
  box(x1 - x0 + 1, t, z1 - z0 + 1, ceilMat, (x0 + x1) / 2, h + t / 2, (z0 + z1) / 2);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.9), new THREE.MeshStandardMaterial({ map: rugT.map, bumpMap: rugT.bump, bumpScale: 1.5, roughness: 0.95 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0.15, 0.004, -0.55); rug.receiveShadow = true;
  scene.add(rug);

  // back + right walls
  box(x1 - x0 + 2 * t, h, t, wallMat, (x0 + x1) / 2, h / 2, z0 - t / 2);
  box(t, h, z1 - z0, wallMat, x1 + t / 2, h / 2, (z0 + z1) / 2);
  // left wall around the window opening, so sunlight can only come in through the glass
  const lx = x0 - t / 2;
  box(t, WIN.y0, WIN.z1 - WIN.z0, wallMat, lx, WIN.y0 / 2, (WIN.z0 + WIN.z1) / 2);
  box(t, h - WIN.y1, WIN.z1 - WIN.z0, wallMat, lx, (WIN.y1 + h) / 2, (WIN.z0 + WIN.z1) / 2);
  box(t, h, WIN.z0 - z0 + t, wallMat, lx, h / 2, (z0 - t + WIN.z0) / 2);
  box(t, h, z1 - WIN.z1, wallMat, lx, h / 2, (WIN.z1 + z1) / 2);
  // baseboards
  const base = new THREE.MeshStandardMaterial({ color: '#1f2a22', roughness: 0.7 });
  box(x1 - x0, 0.09, 0.018, base, (x0 + x1) / 2, 0.045, z0 + 0.009);
  box(0.018, 0.09, z1 - z0, base, x0 + 0.009, 0.045, (z0 + z1) / 2);

  // window frame: outer frame, centre mullion, transom, deep sill
  const fx = x0 - 0.02, wz = (WIN.z0 + WIN.z1) / 2, wy = (WIN.y0 + WIN.y1) / 2, wzLen = WIN.z1 - WIN.z0, wyLen = WIN.y1 - WIN.y0;
  box(0.12, 0.07, wzLen + 0.14, frameMat, fx, WIN.y1 + 0.035, wz);
  box(0.12, 0.07, wzLen + 0.14, frameMat, fx, WIN.y0 - 0.035, wz);
  box(0.12, wyLen, 0.07, frameMat, fx, wy, WIN.z0 - 0.035);
  box(0.12, wyLen, 0.07, frameMat, fx, wy, WIN.z1 + 0.035);
  box(0.09, wyLen, 0.055, frameMat, fx - 0.01, wy, wz);
  box(0.09, 0.05, wzLen, frameMat, fx - 0.01, WIN.y0 + wyLen * 0.74, wz);
  box(0.3, 0.045, wzLen + 0.3, woodMat, x0 + 0.1, WIN.y0 - 0.02, wz);

  // desk: walnut top, square legs, drawer pedestal on the right
  const d = DESK, dz = (d.z0 + d.z1) / 2, dw = d.x1 - d.x0, dd = d.z1 - d.z0;
  const deskTop = box(dw, 0.04, dd, woodMat, (d.x0 + d.x1) / 2, d.top - 0.02, dz);
  for (const [x, z] of [[d.x0 + 0.05, d.z0 + 0.05], [d.x0 + 0.05, d.z1 - 0.05], [d.x1 - 0.05, d.z0 + 0.05], [d.x1 - 0.05, d.z1 - 0.05]]) box(0.05, d.top - 0.04, 0.05, woodMat, x, (d.top - 0.04) / 2, z);
  box(0.46, 0.6, dd - 0.06, woodMat, d.x1 - 0.3, 0.42, dz);
  for (let i = 0; i < 3; i++) box(0.42, 0.17, 0.01, woodMat, d.x1 - 0.3, 0.2 + i * 0.19, d.z1 - 0.02);

  // sideboard on the right with books, a vase of dry branches and the mushroom lamp
  const sb = { x: 2.3, z: -2.15, w: 1.2, d: 0.42, h: 0.78 };
  box(sb.w, sb.h, sb.d, woodMat, sb.x, sb.h / 2, sb.z);
  const spines = ['#6b2f24', '#c8b79a', '#2f4250', '#7a5a2a', '#3b4a3a', '#8c3b2e'];
  let bx = sb.x - 0.55;
  for (let i = 0; i < 6; i++) { const w = 0.035 + Math.random() * 0.025, hh = 0.2 + Math.random() * 0.08; box(w, hh, 0.17, new THREE.MeshStandardMaterial({ color: spines[i], roughness: 0.8 }), bx, sb.h + hh / 2, sb.z + 0.02); bx += w + 0.004; }
  for (let i = 0; i < 3; i++) box(0.24, 0.035, 0.17, new THREE.MeshStandardMaterial({ color: spines[(i + 2) % 6], roughness: 0.8 }), sb.x + 0.5, sb.h + 0.018 + i * 0.036, sb.z + 0.05);
  const vase = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0.01], [0.065, 0.08], [0.04, 0.16], [0.03, 0.2], [0.035, 0.22]].map(([r, y]) => new THREE.Vector2(r, y)), 24),
    new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.35 }));
  vase.position.set(sb.x - 0.12, sb.h, sb.z); vase.castShadow = true; scene.add(vase);
  const twigMat = new THREE.MeshStandardMaterial({ color: '#7a5532', roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const a = Math.random() * 6.28, len = 0.35 + Math.random() * 0.3;
    const pts = [new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(Math.cos(a) * 0.06, 0.2 + len * 0.5, Math.sin(a) * 0.06), new THREE.Vector3(Math.cos(a) * 0.16, 0.2 + len, Math.sin(a) * 0.16)];
    const twig = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.004, 4), twigMat);
    twig.position.copy(vase.position); twig.castShadow = true; scene.add(twig);
    for (let k = 0; k < 6; k++) { // little dried buds
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshStandardMaterial({ color: '#b0703a', roughness: 0.8 }));
      bud.position.copy(new THREE.CatmullRomCurve3(pts).getPoint(0.4 + k * 0.1)).add(vase.position); scene.add(bud);
    }
  }

  // mushroom lamp: lathed dome over a ceramic stem; the dome glows, a point light fills the corner
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#f3dcc0', emissive: '#ffb066', emissiveIntensity: 1, roughness: 0.4, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0.16], [0.07, 0.155], [0.12, 0.13], [0.145, 0.09], [0.15, 0.07], [0.0, 0.07]].map(([r, y]) => new THREE.Vector2(r, y)), 40), shadeMat);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.08, 24), new THREE.MeshStandardMaterial({ color: '#e8dccb', roughness: 0.35, emissive: '#ffb066', emissiveIntensity: 0.2 }));
  stem.position.y = 0.04;
  const lamp = new THREE.Group(); lamp.add(dome, stem);
  lamp.position.set(sb.x + 0.38, sb.h, sb.z - 0.02); lamp.scale.setScalar(1.25);
  scene.add(lamp);
  const lampLight = new THREE.PointLight('#ffad62', 3, 6, 1.8);
  lampLight.position.set(lamp.position.x, sb.h + 0.07, lamp.position.z + 0.05);
  scene.add(lampLight);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialGlow(), color: '#ffb36b', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(lamp.position.x, sb.h + 0.13, lamp.position.z + 0.02); glow.scale.setScalar(0.9);
  scene.add(glow);

  return { floor, rug, deskTop, lamp: { light: lampLight, shade: shadeMat, glow }, sideboard: sb, woodMat };
}

export function radialGlow() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
export { RoundedBoxGeometry };
