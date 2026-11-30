// A real venetian blind: instanced slats that cast shadows. Lowered slats hang evenly down to the bottom
// rail; the rest stack tightly under the head rail, exactly like pulling the cord.
import * as THREE from 'three';
import { WIN } from './room.js';

const N = 46, SLAT_D = 0.05, STACK = 0.007, TILT = 0.42;

export class Blinds {
  constructor(scene) {
    this.level = 0.3;          // fraction of the opening covered (0 = fully up)
    this.target = 0.3;
    const x = WIN.x + 0.11, width = WIN.z1 - WIN.z0 + 0.04, zc = (WIN.z0 + WIN.z1) / 2;
    this.top = WIN.y1 - 0.03;
    this.span = WIN.y1 - WIN.y0 - 0.06;
    const mat = new THREE.MeshStandardMaterial({ color: '#cbb89a', roughness: 0.55, metalness: 0.05, emissive: '#ffcf96', emissiveIntensity: 0 });
    this.mat = mat;
    const slatGeo = new THREE.BoxGeometry(SLAT_D, 0.0035, width);
    this.slats = new THREE.InstancedMesh(slatGeo, mat, N);
    this.slats.castShadow = true; this.slats.receiveShadow = true;
    this.slats.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.head = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, width + 0.02), mat);
    this.head.position.set(x, this.top + 0.02, zc);
    this.rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, width), mat);
    this.rail.castShadow = this.head.castShadow = true;
    this.cords = [];
    const cordMat = new THREE.MeshStandardMaterial({ color: '#e8dcc6', roughness: 0.9 });
    for (const dz of [-width * 0.3, width * 0.3]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1, 4), cordMat);
      c.position.set(x, 0, zc + dz); this.cords.push(c);
    }
    this.pull = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.05, 10), cordMat); // the cord's toggle
    this.group = new THREE.Group();
    this.group.add(this.slats, this.head, this.rail, this.pull, ...this.cords);
    scene.add(this.group);
    this.x = x; this.zc = zc; this.width = width;
    this.targets = [this.slats, this.rail, this.head, this.pull]; // grab any of these to pull
    this.layout();
  }

  get bottomY() { return this.top - 0.03 - this.level * this.span; }

  layout() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), TILT), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    const down = Math.round(this.level * (N - 1)), stackBottom = this.top - (N - down) * STACK;
    for (let i = 0; i < N; i++) {
      let y;
      if (i < N - down) y = this.top - i * STACK;                            // stacked under the head rail
      else y = stackBottom - ((i - (N - down) + 1) / Math.max(1, down)) * (stackBottom - this.bottomY - 0.012);
      p.set(this.x, y, this.zc);
      m.compose(p, q, s);
      this.slats.setMatrixAt(i, m);
    }
    this.slats.instanceMatrix.needsUpdate = true;
    this.rail.position.set(this.x, this.bottomY, this.zc);
    const len = this.top - this.bottomY;
    for (const c of this.cords) { c.scale.y = len; c.position.y = this.top - len / 2; }
    this.pull.position.set(this.x + 0.02, this.bottomY - 0.06, this.zc + this.width * 0.45);
  }

  // spring toward the target with a little overshoot so the pull feels physical
  update(dt, sunIntensity) {
    this.vel = (this.vel || 0) + ((this.target - this.level) * 90 - (this.vel || 0) * 14) * dt;
    this.level = Math.min(1, Math.max(0, this.level + this.vel * dt));
    this.layout();
    this.mat.emissiveIntensity = 0.12 * sunIntensity; // light glowing through the thin slats
  }
}
