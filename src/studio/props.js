// Interactive things in the room: monitor (turns on its stand, screen tilts), the desk items you can pick
// up (keyboard, mouse, pen, pencil cup, journal), two plants whose leaves spring when brushed, and the chair.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DESK, WIN } from './room.js';
import { wallpaper } from './textures.js';
import { buildChair } from './chair.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
function shadowed(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }

export function buildMonitor(scene) {
  const alu = std({ color: '#c9c4bc', metalness: 0.9, roughness: 0.3 });
  const monitor = new THREE.Group();                       // pivots on the stand's foot: drag sideways to turn
  monitor.position.set(0.45, DESK.top, -2.12);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.012, 0.18, 3, 0.005), alu);
  foot.position.y = 0.006;
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.36, 0.028, 3, 0.01), alu);
  neck.position.set(0, 0.19, -0.03);
  const head = new THREE.Group();                          // tilts on the hinge: drag up/down
  head.position.set(0, 0.36, -0.01);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.4, 0.022, 4, 0.008), std({ color: '#d7d2ca', metalness: 0.6, roughness: 0.35 }));
  body.position.set(0, 0.02, 0.012);
  const walls = { day: wallpaper('day'), sunset: wallpaper('sunset'), night: wallpaper('night'), storm: wallpaper('storm') };
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { tA: { value: walls.day }, tB: { value: walls.day }, uMix: { value: 0 }, uBright: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tA, tB; uniform float uMix, uBright; varying vec2 vUv;
      void main(){ vec3 c = mix(texture2D(tA, vUv).rgb, texture2D(tB, vUv).rgb, uMix);
        float v = smoothstep(.0, .04, vUv.x) * smoothstep(1., .96, vUv.x) * smoothstep(.0, .04, vUv.y) * smoothstep(1., .96, vUv.y);
        gl_FragColor = vec4(c * uBright * (.85 + .15 * v), 1.); }`,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.635, 0.37), screenMat);
  screen.position.set(0, 0.02, 0.0235);
  head.add(body, screen);
  monitor.add(foot, neck, head);
  scene.add(shadowed(monitor));
  screen.castShadow = false;
  // the screen lights the desk and wall in front of it
  const glow = new THREE.RectAreaLight('#cfe0ff', 3, 0.62, 0.36);
  glow.position.set(0, 0.02, 0.03); glow.rotation.y = Math.PI; // RectAreaLight faces -z; turn it to face the room
  head.add(glow);
  return { monitor, head, screenMat, walls, glow, targets: [foot, neck, body, screen] };
}

// desk items: each is a group whose origin sits on the desk surface, so lifting = raising y
export function buildDeskItems(scene) {
  const items = [];
  const add = (obj, x, z, yaw, kind) => { obj.position.set(x, DESK.top, z); obj.rotation.y = yaw; scene.add(shadowed(obj)); items.push({ obj, kind, home: obj.position.clone() }); return obj; };

  // keyboard: walnut case, beige keycaps with a few darker modifiers
  const kb = new THREE.Group();
  const kbCase = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.024, 0.14, 3, 0.008), std({ color: '#6b4226', roughness: 0.45 }));
  kbCase.position.y = 0.012; kb.add(kbCase);
  const keyGeo = new RoundedBoxGeometry(0.0235, 0.012, 0.0235, 2, 0.004);
  const keys = new THREE.InstancedMesh(keyGeo, std({ color: '#efe6d2', roughness: 0.6 }), 15 * 5);
  const dark = new THREE.Color('#7b6f62'), light = new THREE.Color('#efe6d2'), m = new THREE.Matrix4();
  let k = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) {
    m.makeTranslation(-0.175 + c * 0.025, 0.03, -0.05 + r * 0.025);
    keys.setMatrixAt(k, m); keys.setColorAt(k, (c === 0 || c === 14 || r === 4) ? dark : light); k++;
  }
  kb.add(keys);
  add(kb, 0.42, -1.86, 0.02, 'keyboard');

  const mouse = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), std({ color: '#1b1b1b', roughness: 0.4 }));
  mouse.scale.set(0.032, 0.018, 0.05); mouse.position.y = 0.012;
  const mouseG = new THREE.Group(); mouseG.add(mouse);
  const pad = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.003, 0.2, 2, 0.002), std({ color: '#1f2224', roughness: 0.9 }));
  pad.position.set(0.86, DESK.top + 0.0015, -1.86); pad.receiveShadow = true; scene.add(pad);
  add(mouseG, 0.86, -1.86, 0.1, 'mouse');

  // fountain pen: teal barrel, silver cap and clip
  const pen = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0055, 0.1, 16), std({ color: '#0f4b4a', roughness: 0.25, metalness: 0.2 }));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.055, 16), std({ color: '#c9c9c9', metalness: 1, roughness: 0.2 }));
  cap.position.y = 0.075;
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.02, 12), std({ color: '#d8b76a', metalness: 1, roughness: 0.25 }));
  nib.position.y = -0.06; nib.rotation.x = Math.PI;
  pen.add(barrel, cap, nib); pen.rotation.z = Math.PI / 2; pen.position.y = 0.007;
  const penG = new THREE.Group(); penG.add(pen);
  add(penG, -0.12, -1.8, 0.5, 'pen');

  // ceramic pencil cup with pencils
  const cupG = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.04, 0], [0.042, 0.01], [0.042, 0.11], [0.038, 0.11], [0.036, 0.012], [0, 0.012]].map(([r, y]) => new THREE.Vector2(r, y)), 32),
    std({ color: '#8b7b6a', roughness: 0.75 }));
  cupG.add(cup);
  const pencilCols = ['#d9a531', '#2e5a43', '#a33a2c', '#d9a531'];
  pencilCols.forEach((col, i) => {
    const p = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.16, 6), std({ color: col, roughness: 0.6 }));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.018, 6), std({ color: '#d9c09a', roughness: 0.8 }));
    tip.position.y = 0.089; p.add(body, tip);
    const a = i * 1.7;
    p.position.set(Math.cos(a) * 0.015, 0.1, Math.sin(a) * 0.015); p.rotation.set(Math.sin(a) * 0.18, 0, Math.cos(a) * 0.18);
    cupG.add(p);
  });
  add(cupG, -0.55, -2.14, 0, 'cup');

  // journal with an elastic band
  const jr = new THREE.Group();
  const book = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.022, 0.21, 2, 0.004), std({ color: '#4a3424', roughness: 0.7 }));
  book.position.y = 0.011;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.153, 0.024, 0.006), std({ color: '#1a1a1a', roughness: 0.6 }));
  band.position.set(0, 0.011, 0.07);
  jr.add(book, band);
  add(jr, -0.3, -1.92, -0.3, 'journal');
  return items;
}

// leafy plants: every leaf hangs on its own pivot with a spring, so brushing past makes them sway
function heartLeaf(size) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(size * 0.55, size * 0.15, size * 0.6, size * 0.75, 0, size);
  s.bezierCurveTo(-size * 0.6, size * 0.75, -size * 0.55, size * 0.15, 0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -Math.abs(x) * 0.5 + Math.sin((y / size) * Math.PI) * size * 0.12); } // cup + arch
  g.computeVertexNormals();
  return g;
}
export function buildPlants(scene) {
  const leafMat = std({ color: '#3f7a3c', roughness: 0.5, side: THREE.DoubleSide });
  const stemMat = std({ color: '#4a6a32', roughness: 0.7 });
  const plants = [];
  const plant = (pos, potR, potH, potCol, nLeaves, reach, leafSize) => {
    const g = new THREE.Group(); g.position.copy(pos);
    const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [potR * 0.8, 0], [potR, potH * 0.9], [potR * 1.05, potH], [potR * 0.95, potH], [0, potH * 0.9]].map(([r, y]) => new THREE.Vector2(r, y)), 28),
      std({ color: potCol, roughness: 0.85 }));
    g.add(pot);
    const leaves = [];
    for (let i = 0; i < nLeaves; i++) {
      const a = (i / nLeaves) * Math.PI * 2 + Math.random() * 0.5, out = reach * (0.5 + Math.random() * 0.5), up = potH + reach * (0.3 + Math.random() * 0.9);
      const pivot = new THREE.Group(); pivot.position.y = potH * 0.95;
      pivot.rotation.set(0, a, 0);
      const stemCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, up * 0.7, out * 0.3), new THREE.Vector3(0, up - potH, out));
      pivot.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.003, 4), stemMat));
      const leaf = new THREE.Mesh(heartLeaf(leafSize * (0.7 + Math.random() * 0.5)), leafMat);
      leaf.position.copy(stemCurve.getPoint(1)); leaf.rotation.set(-0.9 - Math.random() * 0.5, 0, (Math.random() - 0.5) * 0.6);
      pivot.add(leaf);
      g.add(pivot);
      leaves.push({ pivot, base: pivot.rotation.clone(), ax: 0, az: 0, vx: 0, vz: 0, mesh: leaf });
    }
    scene.add(shadowed(g));
    plants.push({ group: g, leaves });
  };
  plant(new THREE.Vector3(WIN.x + 0.33, WIN.y0, -0.55), 0.07, 0.12, '#a0583a', 11, 0.22, 0.09); // on the sill
  plant(new THREE.Vector3(-2.0, 0, 0.75), 0.17, 0.32, '#b49c7c', 16, 0.75, 0.2);              // floor, by the window
  return plants;
}

export function updatePlants(plants, dt, t) {
  for (const p of plants) for (const l of p.leaves) {
    // damped spring + a whisper of breeze
    l.vx += (-l.ax * 60 - l.vx * 5) * dt; l.vz += (-l.az * 60 - l.vz * 5) * dt;
    l.ax += l.vx * dt; l.az += l.vz * dt;
    const breeze = Math.sin(t * 1.3 + l.base.y * 3) * 0.015;
    l.pivot.rotation.x = l.base.x + l.ax + breeze; l.pivot.rotation.z = l.base.z + l.az;
  }
}

export function buildChairProp(scene) {
  const c = buildChair();
  c.chair.position.set(0.15, 0, -1.35);
  c.swivel.rotation.y = Math.PI - 0.55; // turned toward the desk, at an angle like the reference
  scene.add(c.chair);
  return c;
}
