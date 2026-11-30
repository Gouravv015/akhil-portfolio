// Real furniture and props (Poly Haven, CC0), loaded as glTF and set into the room at real-world scale.
// Everything here replaces what used to be modelled in code: chair, plants, sideboard, lamp, decor.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { DESK, WIN, ROOM } from './room.js';

const BASE = 'studio/assets/';
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // models are meshopt-compressed GLBs with WebP textures
const load = (id) => gltf.loadAsync(`${BASE}models/${id}.glb`).then((g) => {
  g.scene.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g.scene;
});
const place = (scene, obj, x, y, z, yaw = 0, s = 1) => { obj.position.set(x, y, z); obj.rotation.y = yaw; obj.scale.setScalar(s); scene.add(obj); return obj; };

export function loadEnvironment(renderer, scene) {
  return new RGBELoader().loadAsync(`${BASE}hdri/brown_photostudio_02_1k.hdr`).then((hdr) => {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(hdr).texture;
    hdr.dispose(); pm.dispose();
  });
}

export async function loadModels(scene, lamp, onProgress = () => {}) {
  const ids = ['modern_arm_chair_01', 'gallinera_table', 'potted_plant_02', 'potted_plant_04', 'desk_lamp_arm_01',
    'book_encyclopedia_set_01', 'Camera_01', 'standing_picture_frame_01', 'hanging_picture_frame_02', 'ceramic_vase_01'];
  let done = 0;
  const m = Object.fromEntries(await Promise.all(ids.map((id) => load(id).then((o) => { onProgress(++done / ids.length); return [id, o]; }))));

  // desk chair: the group moves (dragging), the swivel turns. The model's seat faces its -x, so it is turned a
  // quarter so the swivel's +z is the seat's front, like the old chair, and world.js keeps aiming it at the desk.
  const chairGroup = new THREE.Group(), swivel = new THREE.Group();
  m.modern_arm_chair_01.rotation.y = Math.PI / 2; swivel.add(m.modern_arm_chair_01);
  chairGroup.add(swivel); chairGroup.position.set(0.22, 0, -1.2); scene.add(chairGroup);
  const seatAnchor = new THREE.Object3D(); seatAnchor.position.set(0, 0.48, 0); swivel.add(seatAnchor); // where a character sits later
  const chair = { chair: chairGroup, swivel, casters: [], seatAnchor };

  // sideboard on the back wall, right of the desk: encyclopedias, a camera, a photo, vase, framed print above
  const SB = { x: 2.3, z: -2.1, h: 0.49 };
  place(scene, m.gallinera_table, SB.x, 0, SB.z, 0, 1.25);
  const top = SB.h * 1.25;
  place(scene, m.book_encyclopedia_set_01, SB.x - 0.45, top, SB.z + 0.02, 0, 1);
  place(scene, m.Camera_01, SB.x + 0.08, top, SB.z + 0.08, -0.4, 1);
  place(scene, m.standing_picture_frame_01, SB.x + 0.08, top, SB.z - 0.1, -0.2, 1);
  place(scene, m.ceramic_vase_01, SB.x + 0.38, top, SB.z - 0.02, 0, 0.9);
  place(scene, m.hanging_picture_frame_02, SB.x, 1.55, ROOM.z0 + 0.005, 0, 1.15);

  // desk: arm lamp on the left (the bulb rig goes in its head); desk.js adds the flip clock and calendar
  const lampObj = place(scene, m.desk_lamp_arm_01, DESK.x0 + 0.16, DESK.top, DESK.z0 + 0.22, Math.PI * 0.75);
  lampObj.updateMatrixWorld(true);
  const lb = new THREE.Box3().setFromObject(lampObj);
  // the head is the far end of the arm: highest, furthest from the base
  lamp.rig.position.set(THREE.MathUtils.lerp(lb.min.x, lb.max.x, 0.75), lb.max.y - 0.09, THREE.MathUtils.lerp(lb.min.z, lb.max.z, 0.75));

  // plants: the foliage node springs when brushed and gets wet when misted
  const plant = (obj, x, y, z, s, leafName) => {
    place(scene, obj, x, y, z, Math.random() * 6.28, s);
    const mesh = obj.getObjectByName(leafName);
    mesh.material = mesh.material.clone();
    return { group: obj, leaves: [{ pivot: mesh, mesh, base: mesh.rotation.clone(), ax: 0, az: 0, vx: 0, vz: 0, wet: 0, c0: mesh.material.color.clone(), r0: mesh.material.roughness }] };
  };
  const plants = [
    plant(m.potted_plant_04, WIN.x + 0.33, WIN.y0, -0.55, 1.1, 'potted_plant_04_plant'),
    plant(m.potted_plant_02, -2.0, 0, -0.05, 1.35, 'potted_plant_02_leaves'),
  ];

  return { chair, plants };
}
