// A plant mister. It sits on the sill; pick it up and it follows the pointer, aiming where you point.
// Each press is one trigger pump: a cone of fine mist leaves the nozzle, and leaves it lands on bounce,
// turn glossy-wet, drip for a while and slowly dry.
import * as THREE from 'three';
import { WIN } from './room.js';
import { radialGlow } from './room.js';
import { FX_LAYER } from './volumetric.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const NOZZLE = new THREE.Vector3(0, 0.215, 0.055);   // tip of the nozzle, bottle-local
const MAX = 900;

export function buildSprayer(scene) {
  const bottle = new THREE.Group();
  // translucent green plastic body with the water level showing through
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.037, 0.01], [0.037, 0.12], [0.03, 0.145], [0.016, 0.16], [0.016, 0.172], [0, 0.172]].map(([r, y]) => new THREE.Vector2(r, y)), 32),
    std({ color: '#8fc4ad', roughness: 0.18, transparent: true, opacity: 0.55, depthWrite: false }));
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.085, 28), std({ color: '#5f9fa0', roughness: 0.1, transparent: true, opacity: 0.6 }));
  water.position.y = 0.047;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.16, 6), std({ color: '#e8e8e8', roughness: 0.5 }));
  tube.position.y = 0.09;
  // white trigger head: collar, shroud, nozzle and the trigger lever
  const white = std({ color: '#f1efe9', roughness: 0.4 });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.018, 20), white);
  collar.position.y = 0.18;
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.07), white);
  shroud.position.set(0, 0.207, 0.018);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.014, 12), std({ color: '#2f7d6a', roughness: 0.4 }));
  nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 0.215, 0.05);
  const trigger = new THREE.Group(); trigger.position.set(0, 0.19, 0.04);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.05, 0.008), std({ color: '#2f7d6a', roughness: 0.4 }));
  lever.position.set(0, -0.025, 0.004); lever.rotation.x = -0.25; trigger.add(lever);
  bottle.add(body, water, tube, collar, shroud, nozzle, trigger);
  bottle.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  bottle.scale.setScalar(1.25);
  const home = new THREE.Vector3(WIN.x + 0.3, WIN.y0, -1.0);
  bottle.position.copy(home); bottle.rotation.y = Math.PI / 2 + 0.4;
  scene.add(bottle);

  // mist + drips: one additive point cloud, particles recycled round-robin
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3);
  const vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), life0 = new Float32Array(MAX), grav = new Float32Array(MAX);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -99;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mist = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.03, map: radialGlow(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mist.layers.set(FX_LAYER); mist.frustumCulled = false;
  scene.add(mist);
  let next = 0;
  function emit(p, v, t, g) {
    const i = next; next = (next + 1) % MAX;
    pos.set([p.x, p.y, p.z], i * 3); vel.set([v.x, v.y, v.z], i * 3);
    life[i] = life0[i] = t; grav[i] = g;
  }

  const tmp = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  function puff(aim) {
    const tip = bottle.localToWorld(NOZZLE.clone());
    dir.subVectors(aim, tip); const dist = dir.length(); dir.normalize();
    side.crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(); up.crossVectors(side, dir);
    for (let k = 0; k < 90; k++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 0.28, s = 2.4 + Math.random() * 1.6;
      tmp.copy(dir).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize().multiplyScalar(s);
      emit(tip, tmp, Math.min(0.9, dist / s * 1.6) * (0.6 + Math.random() * 0.5), 1.2);
    }
    squeeze = 1;
  }
  let squeeze = 0;

  function update(dt) {
    squeeze *= Math.exp(-dt * 9);
    trigger.rotation.x = -squeeze * 0.5;
    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const j = i * 3, drag = grav[i] > 5 ? 1 : Math.exp(-dt * 3.2);   // mist slows in the air; drips just fall
      vel[j] *= drag; vel[j + 1] = vel[j + 1] * drag - grav[i] * dt; vel[j + 2] *= drag;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      if (pos[j + 1] < 0.002) life[i] = 0;
      const a = life[i] <= 0 ? 0 : Math.min(1, life[i] / life0[i] * 1.5) * (grav[i] > 5 ? 0.9 : 0.5);
      col[j] = col[j + 1] = col[j + 2] = a;
      if (life[i] <= 0) pos[j + 1] = -99;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  }

  return { bottle, home, puff, update, drip: (p) => emit(p, tmp.set(0, -0.2, 0), 1.2, 9.8), nozzleTip: () => bottle.localToWorld(NOZZLE.clone()) };
}
