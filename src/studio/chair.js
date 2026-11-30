// A 3D swivel office chair (aluminium-group style): ribbed leather on a polished frame, 5-star base
// with swivelling twin-wheel casters. Metres; origin at the floor under the column; seat faces +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

function leatherGrain() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 110 + Math.random() * 40;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, Math.random() * 1.6 + 0.3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

export function buildChair(envMap = null) {
  const grain = leatherGrain();
  const leather = new THREE.MeshPhysicalMaterial({
    color: '#4d392d', roughness: 0.38, bumpMap: grain, bumpScale: 0.6,
    clearcoat: 0.85, clearcoatRoughness: 0.22, sheen: 0.7, sheenColor: new THREE.Color('#9a7b64'), sheenRoughness: 0.5,
    envMap, envMapIntensity: 1.1,
  });
  const alu = new THREE.MeshStandardMaterial({ color: '#b3aea6', metalness: 1, roughness: 0.24, envMap, envMapIntensity: 0.85 });
  const black = new THREE.MeshStandardMaterial({ color: '#111', metalness: 0.2, roughness: 0.55, envMap, envMapIntensity: 0.4 });
  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };

  const chair = new THREE.Group();
  const swivel = new THREE.Group(); // everything above the base turns on the column
  chair.add(swivel);

  // --- base: 5 polished legs, sloping down to swivelling twin-wheel casters ---
  const casters = [];
  const legGeo = new THREE.BoxGeometry(0.05, 0.03, 0.3);
  legGeo.translate(0, 0, 0.15);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = mesh(legGeo, alu);
    leg.position.set(0, 0.11, 0);
    leg.rotation.set(-0.12, a, 0, 'YXZ');
    chair.add(leg);
    const caster = new THREE.Group();
    caster.position.set(Math.sin(a) * 0.32, 0.03, Math.cos(a) * 0.32);
    const fork = mesh(new THREE.BoxGeometry(0.04, 0.03, 0.035), black);
    fork.position.y = 0.035;
    caster.add(fork);
    const wheels = new THREE.Group();
    for (const s of [-1, 1]) {
      const w = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 20), black);
      w.rotation.z = Math.PI / 2;
      w.position.x = s * 0.012;
      wheels.add(w);
    }
    wheels.position.z = -0.015;
    caster.add(wheels);
    caster.userData.wheels = wheels;
    chair.add(caster);
    casters.push(caster);
  }
  const hub = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 24), alu);
  hub.position.y = 0.12;
  chair.add(hub);

  // --- gas column with a black shroud ---
  const shroud = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 24), black);
  shroud.position.y = 0.2;
  swivel.add(shroud);
  const column = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 20), alu);
  column.position.y = 0.33;
  swivel.add(column);
  const plate = mesh(new THREE.BoxGeometry(0.22, 0.03, 0.26), black);
  plate.position.set(0, 0.42, -0.02);
  swivel.add(plate);

  // --- ribbed leather sling: seat ribs run side to side, back ribs stack up ---
  const SEAT_Y = 0.47, W = 0.46;
  // one continuous padded pan, with shallow-seamed ribs on top (not separate bars)
  const seatPan = mesh(new RoundedBoxGeometry(W, 0.05, 0.47, 4, 0.02), leather);
  seatPan.position.set(0, SEAT_Y - 0.012, -0.0);
  swivel.add(seatPan);
  for (let i = 0; i < 5; i++) {
    const rib = mesh(new RoundedBoxGeometry(W - 0.01, 0.05, 0.094, 4, 0.012), leather);
    rib.position.set(0, SEAT_Y + (i === 0 ? 0.008 : 0), 0.19 - i * 0.092);
    rib.rotation.x = i === 0 ? -0.12 : 0; // waterfall front edge
    swivel.add(rib);
  }
  const back = new THREE.Group();
  back.position.set(0, SEAT_Y + 0.04, -0.24);
  back.rotation.x = -0.16; // reclined a touch
  const backPan = mesh(new RoundedBoxGeometry(W - 0.02, 0.54, 0.045, 4, 0.02), leather);
  backPan.position.set(0, 0.3, -0.012);
  back.add(backPan);
  for (let i = 0; i < 6; i++) {
    const rib = mesh(new RoundedBoxGeometry(W - 0.03, 0.088, 0.05, 4, 0.012), leather);
    rib.position.set(0, 0.07 + i * 0.086, 0);
    back.add(rib);
  }
  const headBar = mesh(new RoundedBoxGeometry(W + 0.03, 0.05, 0.06, 4, 0.02), alu);
  headBar.position.set(0, 0.6, 0);
  back.add(headBar);
  swivel.add(back);

  // --- side frames: polished rails along the seat that sweep up into the back ---
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.018);
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, SEAT_Y - 0.005, 0.23),
      new THREE.Vector3(x, SEAT_Y - 0.01, 0.0),
      new THREE.Vector3(x, SEAT_Y + 0.0, -0.2),
      new THREE.Vector3(x, SEAT_Y + 0.12, -0.27),
      new THREE.Vector3(x, SEAT_Y + 0.4, -0.33),
      new THREE.Vector3(x, SEAT_Y + 0.66, -0.36),
    ]);
    const rail = mesh(new THREE.TubeGeometry(path, 48, 0.014, 10, false), alu);
    rail.scale.set(1, 1, 1);
    swivel.add(rail);
    // armrest: a chrome hoop with a black pad on top
    const arm = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, SEAT_Y + 0.02, -0.16),
      new THREE.Vector3(x + s * 0.015, SEAT_Y + 0.2, -0.1),
      new THREE.Vector3(x + s * 0.02, SEAT_Y + 0.22, 0.08),
      new THREE.Vector3(x + s * 0.01, SEAT_Y + 0.05, 0.16),
    ]);
    swivel.add(mesh(new THREE.TubeGeometry(arm, 40, 0.011, 8, false), alu));
    const pad = mesh(new RoundedBoxGeometry(0.05, 0.025, 0.2, 3, 0.012), black);
    pad.position.set(x + s * 0.018, SEAT_Y + 0.225, -0.01);
    swivel.add(pad);
  }

  // the seat sits where a character will go later
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, SEAT_Y + 0.03, 0);
  swivel.add(seatAnchor);
  return { chair, swivel, casters, seatAnchor };
}

