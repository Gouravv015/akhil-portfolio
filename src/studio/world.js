// Assembles the 3D studio: room, blinds, glass + rain, props, lights, volumetrics, and every interaction.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { buildRoom, DESK, ROOM, WIN } from './room.js';
import { Blinds } from './blinds.js';
import { RainSim } from './rain.js';
import { buildGlass } from './glassWindow.js';
import { buildMonitor, buildDeskItems, updatePlants } from './props.js';
import { loadModels, loadEnvironment } from './models.js';
import { createVolumetric, FX_LAYER } from './volumetric.js';
import { buildSprayer } from './sprayer.js';
import { buildBoard, buildCalendar, buildFlipClock, skillAt } from './desk.js';

const CHAIR_BOUNDS = { x0: -1.9, x1: 2.2, z0: -1.4, z1: 1.3 };

export function createWorld(renderer) {
  RectAreaLightUniformsLib.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 60);
  camera.layers.enable(FX_LAYER);
  const CAM_BASE = new THREE.Vector3(-0.5, 1.68, 1.75), LOOK = new THREE.Vector3(-0.1, 1.38, -2.4); // front-on: board, desk, window on the left
  camera.position.copy(CAM_BASE); camera.lookAt(LOOK);

  const room = buildRoom(scene);
  room.lamp.glow.layers.set(FX_LAYER);
  const blinds = new Blinds(scene);
  const rain = new RainSim();
  const { glass, mat: glassMat } = buildGlass(scene, rain.texture);
  glass.layers.set(FX_LAYER);
  const mon = buildMonitor(scene);
  const items = buildDeskItems(scene);
  let plants = [], chair = null;
  const spray = buildSprayer(scene);
  const board = buildBoard(scene), calendar = buildCalendar(scene), flipClock = buildFlipClock(scene);

  // lights: sun/moon through the window, sky fill, lamp (in room.js), monitor (in props.js)
  const sun = new THREE.DirectionalLight('#ffe2b8', 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 0.5, far: 30 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  sun.target.position.set(-0.4, 0.4, -1.1);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#a9bcae', '#3a2618', 0.5);
  scene.add(hemi);
  // sunlight bouncing off the lit floor and sill fills the room warmly (cheap stand-in for GI)
  const bounce = new THREE.PointLight('#ffcf9c', 0, 7, 1.2);
  bounce.position.set(-1.3, 0.35, -0.9);
  scene.add(bounce);
  const flashLight = new THREE.DirectionalLight('#cfdcff', 0);
  flashLight.position.set(-8, 4, -1); flashLight.target.position.set(0, 0.5, -1);
  scene.add(flashLight, flashLight.target);

  const vol = createVolumetric(renderer);
  scene.add(vol.dust);

  // render targets: scene (HDR + depth), then the composited frame the UI glass samples
  const sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  sceneRT.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType);
  const outRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });

  function resize(w, h, dpr) {
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 64 : 48; // wide enough for the window; taller on portrait screens
    camera.updateProjectionMatrix();
    for (const k in views) delete views[k]; // camera stops depend on the aspect
    sceneRT.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
    outRT.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
  }

  // ---------------- interaction ----------------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane();
  const setRay = (x, y) => { ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const onPlane = (y) => { plane.set(new THREE.Vector3(0, 1, 0), -y); return ray.ray.intersectPlane(plane, new THREE.Vector3()); };
  const groups = [
    { kind: 'blinds', objs: blinds.targets, cursor: 'ns-resize' },
    { kind: 'monitor', objs: mon.targets, cursor: 'grab' },
    ...items.map((it) => ({ kind: 'item', item: it, objs: [it.obj], cursor: 'grab' })),
    { kind: 'spray', objs: [spray.bottle], cursor: 'grab' },
    // the portfolio: pinned papers, the calendar (About), the monitor (Skills, also turns when dragged)
    { kind: 'link', section: 'work', paper: 'projects', objs: [board.targets.projects, board.targets.note1, board.targets.note2], cursor: 'pointer' },
    { kind: 'link', section: 'experience', paper: 'experience', objs: [board.targets.experience], cursor: 'pointer' },
    { kind: 'link', section: 'contact', paper: 'contact', objs: [board.targets.contact], cursor: 'pointer' },
    { kind: 'link', section: 'about', objs: calendar.targets, cursor: 'pointer' },
  ];
  // the real models stream in; once they land they join the room and the pick list
  const ready = Promise.all([loadModels(scene, room.lamp, (p) => api.onProgress?.(p)), loadEnvironment(renderer, scene)]).then(([m]) => {
    chair = m.chair; plants = m.plants;
    lastChair.copy(chair.chair.position); homeQ.copy(spray.bottle.quaternion);
    groups.push({ kind: 'chair', objs: [chair.chair], cursor: 'grab' });
  });
  // what each section's camera stop frames
  const sectionObj = { work: board.papers.projects.sheet, experience: board.papers.experience.sheet, contact: board.papers.contact.sheet, about: calendar.obj, skills: mon.head };
  groups.find((g) => g.kind === 'monitor').section = 'skills';
  function pick(x, y) {
    scene.updateMatrixWorld(); // a click can arrive before the next frame has posed things
    setRay(x, y);
    let best = null;
    for (const g of groups) {
      const h = ray.intersectObjects(g.objs, true)[0];
      if (h && (!best || h.distance < best.hit.distance)) best = { g, hit: h };
    }
    return best;
  }

  const chairVel = new THREE.Vector3();
  let drag = null, swivelKick = 0;
  const monState = { yaw: 0, tilt: 0 };
  for (const it of items) Object.assign(it, { lift: 0, vy: 0, carried: false, tiltX: 0, tiltZ: 0, landed: true });

  // the mister: once picked up it is the cursor; every press is a trigger pump at whatever you point at.
  // Pressing on the sill where it lives puts it back (right-click also does).
  let held = false, puffIn = 0;
  const aim = new THREE.Vector3(), isBottle = (o) => { for (; o; o = o.parent) if (o === spray.bottle) return true; return false; };
  function aimAt(x, y) {
    setRay(x, y); // FX layer (glass, mist, dust) is skipped by the raycaster's default layer
    const h = ray.intersectObjects(scene.children, true).find((i) => !isBottle(i.object));
    aim.copy(h ? h.point : ray.ray.at(3, new THREE.Vector3()));
  }
  function pump() {
    spray.puff(aim);
    const lp = new THREE.Vector3();
    for (const p of plants) for (const l of p.leaves) {
      const d = l.mesh.getWorldPosition(lp).distanceTo(aim);
      if (d > 0.4) continue;
      const k = 1 - d / 0.4;
      l.wet = Math.min(1, l.wet + 0.5 * k);
      l.vx += (Math.random() - 0.3) * 2.2 * k; l.vz += (Math.random() - 0.5) * 2.2 * k; // the mist knocks the leaves
    }
    puffIn = 0.42;
  }
  const putBack = () => { held = false; drag = null; };
  addEventListener('contextmenu', (e) => { if (held) { e.preventDefault(); putBack(); } });

  function pointerDown(x, y) {
    if (held) {
      aimAt(x, y);
      if (aim.distanceTo(spray.home) < 0.3) { putBack(); return 'spray'; }
      drag = { kind: 'spraying' }; pump();
      return 'spray';
    }
    const p = pick(x, y);
    if (!p) return null;
    const { g, hit } = p;
    if (g.kind === 'spray') { held = true; aimAt(x, y); return 'spray'; }
    drag = { kind: g.kind, x, y, last: { x, y, t: performance.now() }, section: g.section, moved: false };
    if (g.kind === 'link') return 'link';
    if (g.kind === 'chair') {
      drag.h = hit.point.y; drag.off = hit.point.clone().sub(chair.chair.position); chairVel.set(0, 0, 0);
    } else if (g.kind === 'blinds') {
      drag.level0 = blinds.target; drag.y0 = hit.point.y;
    } else if (g.kind === 'monitor') {
      drag.yaw0 = monState.yaw; drag.tilt0 = monState.tilt;
    } else if (g.kind === 'item') {
      const it = g.item; drag.item = it;
      const local = it.obj.worldToLocal(hit.point.clone());
      // grabbing the keyboard by an end turns it; anywhere else lifts and carries
      drag.rotate = it.kind === 'keyboard' && Math.abs(local.x) > 0.14;
      if (drag.rotate) drag.angle0 = Math.atan2(hit.point.z - it.obj.position.z, hit.point.x - it.obj.position.x) + it.obj.rotation.y;
      else { it.carried = true; it.landed = false; drag.off = new THREE.Vector3(hit.point.x - it.obj.position.x, 0, hit.point.z - it.obj.position.z); }
      drag.yaw0 = it.obj.rotation.y;
    }
    return g.kind;
  }

  function pointerMove(x, y, vx, vy) {
    if (held) { aimAt(x, y); return 'crosshair'; }
    if (!drag) {
      brush(x, y, vx, vy);
      const p = pick(x, y);
      hover = p?.g.section || null; hoverPaper = p?.g.paper || null;
      hoverLabel = p?.g.kind === 'monitor' && p.hit.object === mon.targets[3] && p.hit.uv ? skillAt(p.hit.uv) : null;
      return p ? (hover ? 'pointer' : p.g.cursor) : null;
    }
    if (Math.hypot(x - drag.x, y - drag.y) > 6) drag.moved = true;
    if (drag.kind === 'link') return 'pointer';
    setRay(x, y);
    if (drag.kind === 'chair') {
      const f = onPlane(drag.h);
      if (f) {
        const prev = chair.chair.position.clone();
        chair.chair.position.set(f.x - drag.off.x, 0, f.z - drag.off.z);
        clampChair();
        const now = performance.now(), k = 16 / Math.max(1, now - drag.last.t);
        chairVel.subVectors(chair.chair.position, prev).multiplyScalar(k); drag.last.t = now;
        swivelKick += (chair.chair.position.x - prev.x) * 2;
      }
    } else if (drag.kind === 'blinds') {
      const f = ray.ray.intersectPlane(plane.set(new THREE.Vector3(1, 0, 0), -blinds.x), new THREE.Vector3());
      if (f) blinds.target = THREE.MathUtils.clamp(drag.level0 + (drag.y0 - f.y) / blinds.span, 0, 1);
    } else if (drag.kind === 'monitor') {
      monState.yaw = THREE.MathUtils.clamp(drag.yaw0 + (x - drag.x) * 0.006, -0.8, 0.8);
      monState.tilt = THREE.MathUtils.clamp(drag.tilt0 + (y - drag.y) * 0.004, -0.3, 0.25);
    } else if (drag.kind === 'item') {
      const it = drag.item;
      if (drag.rotate) {
        const f = onPlane(DESK.top + 0.02);
        if (f) it.obj.rotation.y = drag.angle0 - Math.atan2(f.z - it.obj.position.z, f.x - it.obj.position.x);
      } else {
        const f = onPlane(DESK.top + 0.1);
        if (f) {
          const nx = THREE.MathUtils.clamp(f.x - drag.off.x, DESK.x0 + 0.08, DESK.x1 - 0.08), nz = THREE.MathUtils.clamp(f.z - drag.off.z, DESK.z0 + 0.08, DESK.z1 - 0.04);
          it.tiltZ = THREE.MathUtils.clamp(-(nx - it.obj.position.x) * 12, -0.35, 0.35); it.tiltX = THREE.MathUtils.clamp((nz - it.obj.position.z) * 12, -0.35, 0.35);
          it.obj.position.x = nx; it.obj.position.z = nz;
        }
      }
    }
    return 'grabbing';
  }

  function pointerUp() {
    if (drag?.section && !drag.moved) {
      if (drag.section === 'about' && focus === 'about') calendar.flip();   // in the About view, clicks turn the pages
      else { if (drag.section === 'about') calendar.flip(); api.onOpen?.(drag.section); }
      if (drag.paper) board.poke(drag.paper);
    }
    if (drag?.kind === 'item' && !drag.rotate) { drag.item.carried = false; drag.item.vy = 0; }
    drag = null;
  }

  // brushing a plant: pointer velocity pushes the leaves under it (and their neighbours, softly)
  function brush(x, y, vx, vy) {
    if (Math.abs(vx) + Math.abs(vy) < 1) return;
    setRay(x, y);
    for (const p of plants) {
      const h = ray.intersectObjects(p.leaves.map((l) => l.mesh), false)[0];
      if (!h) continue;
      for (const l of p.leaves) {
        const near = l.mesh === h.object ? 1 : 0.25;
        l.vz += -vx * 0.04 * near; l.vx += vy * 0.04 * near;
      }
    }
  }

  function clampChair() {
    const P = chair.chair.position, B = CHAIR_BOUNDS;
    if (P.x < B.x0 || P.x > B.x1) chairVel.x *= -0.35;
    if (P.z < B.z0 || P.z > B.z1) chairVel.z *= -0.35;
    P.x = THREE.MathUtils.clamp(P.x, B.x0, B.x1); P.z = THREE.MathUtils.clamp(P.z, B.z0, B.z1);
  }

  // ---------------- per-frame ----------------
  const lastChair = new THREE.Vector3();
  const aimer = new THREE.Object3D(), homeQ = spray.bottle.quaternion.clone();
  let focus = null, hover = null, hoverPaper = null, hoverLabel = null;
  const views = {};
  // a section's camera stop: square on to its object, at a distance that fits it, shifted so it sits left of the panel
  function viewFor(name) {
    const b = new THREE.Box3().setFromObject(sectionObj[name]), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    const portrait = camera.aspect < 1, dist = Math.max(0.55, Math.max(sz.x, sz.y) * (portrait ? 2.6 : 1.9));
    const side = portrait ? 0 : dist * 0.48, lift = { about: 0.12, skills: 0.24 }[name] || 0; // look down a touch at desk things, over the chair back
    return [c.clone().add(new THREE.Vector3(side, lift + 0.02, dist)), c.clone().add(new THREE.Vector3(side, lift * 0.2, 0))];
  }
  const lookCur = LOOK.clone(), lookWant = new THREE.Vector3(), hoverPt = new THREE.Vector3(), hb = new THREE.Box3();
  const camTarget = new THREE.Vector3();
  let flash = 0, nextFlash = 4;

  function update(dt, t, L, view) {
    // lighting from the tweened preset values
    const el = L.sunEl, az = L.sunAz;
    sun.position.copy(sun.target.position).add(new THREE.Vector3(-Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(12));
    sun.color.copy(L.sunC); sun.intensity = L.sunI;
    hemi.color.copy(L.skyC); hemi.groundColor.copy(L.groundC); hemi.intensity = L.amb * 4;
    bounce.color.copy(L.sunC); bounce.intensity = L.sunI * (1 - blinds.level * 0.7) * 0.9;
    room.lamp.light.intensity = L.lamp * 22; room.lamp.shade.emissiveIntensity = 0.15 + L.lamp * 1.4; room.lamp.glow.material.opacity = Math.min(1, L.lamp * 0.6);
    mon.glow.intensity = L.scr * 9; mon.glow.color.copy(L.scrC); mon.screenMat.uniforms.uBright.value = L.scr;
    blinds.update(dt, L.sunI * (1 - blinds.level * 0.6) / 6);

    // lightning while it rains: the flash comes through the glass and lights the room cool
    if (L.rain > 0.5 && t > nextFlash) { flash = 1; nextFlash = t + 3 + Math.random() * 7; }
    flash *= Math.exp(-dt * 7);
    const fl = flash * (Math.random() > 0.3 ? 1 : 0.3);
    flashLight.intensity = fl * 7;

    rain.step(Math.min(dt, 0.05), L.rain);
    const gu = glassMat.uniforms;
    gu.uRain.value = L.rain; gu.uSky.value.copy(L.skyTint); gu.uSkyI.value = L.skyI; gu.uFlash.value = fl; gu.uTime.value = t; gu.uFog.value = L.rain * 0.4;
    gu.uRoom.value.setRGB(0.12, 0.08, 0.05).multiplyScalar(0.3 + L.lamp);

    // monitor follows its drag with a soft spring
    mon.monitor.rotation.y += (monState.yaw - mon.monitor.rotation.y) * Math.min(1, dt * 10);
    mon.head.rotation.x += (monState.tilt - mon.head.rotation.x) * Math.min(1, dt * 10);

    // desk items: carried ones float up and sway; released ones fall, bounce and settle
    for (const it of items) {
      const o = it.obj;
      if (it.carried) { it.lift += (0.1 - it.lift) * Math.min(1, dt * 12); }
      else if (!it.landed) {
        it.vy -= 9.8 * dt; it.lift += it.vy * dt;
        if (it.lift <= 0) { it.lift = 0; it.vy = -it.vy * 0.28; if (Math.abs(it.vy) < 0.15) { it.vy = 0; it.landed = true; } }
      }
      it.tiltX *= Math.exp(-dt * 6); it.tiltZ *= Math.exp(-dt * 6);
      o.position.y = DESK.top + it.lift;
      o.rotation.x = it.tiltX; o.rotation.z = it.tiltZ;
    }

    // chair inertia, caster swivel/roll, seat twist
    if (chair) {
    if (!drag || drag.kind !== 'chair') { chair.chair.position.add(chairVel); chairVel.multiplyScalar(0.92); clampChair(); }
    const dx = chair.chair.position.x - lastChair.x, dz = chair.chair.position.z - lastChair.z, dist = Math.hypot(dx, dz);
    lastChair.copy(chair.chair.position);
    if (dist > 1e-5) {
      const heading = Math.atan2(dx, dz);
      for (const c of chair.casters) {
        const d = Math.atan2(Math.sin(heading - c.rotation.y), Math.cos(heading - c.rotation.y));
        c.rotation.y += d * Math.min(1, dt * 10);
        c.userData.wheels.rotation.x += dist / 0.03;
      }
    }
    swivelKick *= Math.exp(-dt * 3);
    chair.swivel.rotation.y = Math.PI + THREE.MathUtils.clamp(swivelKick, -0.6, 0.6); // squared up to the desk
    }

    updatePlants(plants, dt, t);
    board.update(dt, focus ? null : hoverPaper); calendar.update(dt); flipClock.update(dt);

    // mister: held, it floats a little in front of what it aims at, nozzle pointed at it; otherwise it goes home
    const bp = spray.bottle;
    if (held) {
      const back = camera.position.clone().sub(aim).normalize();
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0); // held off to the side so you see the mist cross to the leaves
      const want = aim.clone().addScaledVector(back, Math.min(0.5, camera.position.distanceTo(aim) * 0.4)).addScaledVector(right, 0.28).add(new THREE.Vector3(0, -0.3, 0));
      bp.position.lerp(want, Math.min(1, dt * 12));
      aimer.position.copy(bp.position); aimer.lookAt(aim.x, aim.y - 0.26, aim.z);
      bp.quaternion.slerp(aimer.quaternion, Math.min(1, dt * 12));
      if (drag?.kind === 'spraying' && (puffIn -= dt) <= 0) pump();
    } else {
      bp.position.lerp(spray.home, Math.min(1, dt * 8));
      bp.quaternion.slerp(homeQ, Math.min(1, dt * 8));
    }
    spray.update(dt);
    // wet leaves: glossy and a shade darker, dripping now and then, drying over ~half a minute
    for (const p of plants) for (const l of p.leaves) {
      if (l.wet < 0.01) continue;
      l.wet *= Math.exp(-dt / 30);
      const m = l.mesh.material;
      m.roughness = l.r0 * (1 - 0.8 * l.wet); m.color.copy(l.c0).multiplyScalar(1 - 0.3 * l.wet);
      if (Math.random() < l.wet * dt * 1.2) spray.drip(l.mesh.getWorldPosition(new THREE.Vector3()));
    }

    // camera: gentle parallax toward the pointer, leaning toward a hovered card, panning on narrow screens
    // (or glide to a section's camera stop, keeping a whisper of parallax)
    if (focus) { const V = views[focus] ||= viewFor(focus); camTarget.copy(V[0]).add(new THREE.Vector3(view.x * 0.04, -view.y * 0.02, 0)); lookWant.copy(V[1]); }
    else { camTarget.copy(CAM_BASE).add(new THREE.Vector3(view.x * 0.25 + view.pan, -view.y * 0.1, view.x * -0.08)); lookWant.set(LOOK.x + view.pan * 0.6 + view.lean * 0.3, LOOK.y, LOOK.z); }
    const k = Math.min(1, dt * (focus ? 2.2 : 3));
    camera.position.lerp(camTarget, k); lookCur.lerp(lookWant, k);
    camera.lookAt(lookCur);
    scene.environmentIntensity = 0.05 + L.amb * 0.7;
    // where to float the hover label: above the hovered object, in screen pixels
    if (hover && sectionObj[hover] && !focus) {
      hb.setFromObject(sectionObj[hover]); hb.getCenter(hoverPt); hoverPt.y = hb.max.y + 0.06; hoverPt.project(camera);
      api.hoverAt = { section: hover, label: hoverLabel, x: (hoverPt.x + 1) / 2 * innerWidth, y: (1 - hoverPt.y) / 2 * innerHeight };
    } else api.hoverAt = null;
    vol.dustMat.uniforms.uTime.value = t;
    vol.dustMat.uniforms.uColor.value.copy(sun.color).multiplyScalar(sun.intensity * 0.05);
    vol.dustMat.uniforms.uAmount.value = L.scatter;
  }

  function render(t, L) {
    vol.renderLightDepth(scene, sun);
    renderer.setRenderTarget(sceneRT);
    renderer.clear();
    renderer.render(scene, camera);
    vol.pass.uniforms.uHaze.value.copy(L.skyC).multiplyScalar(L.amb * 0.05);
    vol.composite(camera, sceneRT.texture, sceneRT.depthTexture, outRT, sun, L.scatter, t);
    renderer.setRenderTarget(null);
  }

  function setWallpaper(name) {
    const u = mon.screenMat.uniforms, next = mon.walls[name];
    if (u.tB.value === next && u.uMix.value > 0.5) return;
    u.tA.value = u.uMix.value > 0.5 ? u.tB.value : u.tA.value; u.tB.value = next; u.uMix.value = 0;
  }
  function stepWallpaper(dt) { const u = mon.screenMat.uniforms; u.uMix.value = Math.min(1, u.uMix.value + dt * 0.8); }

  const api = { scene, camera, blinds, items, mon, rain, ready, resize, update, render, output: outRT.texture, pointerDown, pointerMove, pointerUp, setWallpaper, stepWallpaper,
    isDragging: () => !!drag, get chair() { return chair; }, focus: (name) => { focus = name; hover = null; hoverPaper = null; }, onOpen: null, onProgress: null, hoverAt: null };
  return api;
}

export { ROOM, WIN };
