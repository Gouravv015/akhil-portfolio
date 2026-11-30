// Volumetric sun shafts. A depth map is rendered from the sun each frame; the post pass marches each
// camera ray through the room and only gathers light where that depth map says the sun reaches. So
// shafts exist exactly where light gets in: between the blind's slats, past the window frame, around
// the plants, and vanish when the blind is closed. Dust motes use the same test, so they only sparkle
// inside the beams.
import * as THREE from 'three';
import { ROOM } from './room.js';

export const FX_LAYER = 1; // things the sun's depth map ignores (glass, glows, dust)

export function createVolumetric(renderer) {
  const lightCam = new THREE.OrthographicCamera(-4.5, 4.5, 4.5, -4.5, 0.5, 30);
  lightCam.layers.set(0);
  const lightRT = new THREE.WebGLRenderTarget(1024, 1024);
  lightRT.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.FloatType);
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const lightVP = new THREE.Matrix4();

  function renderLightDepth(scene, sun) {
    lightCam.position.copy(sun.position);
    lightCam.lookAt(sun.target.position);
    lightCam.updateMatrixWorld();
    lightVP.multiplyMatrices(lightCam.projectionMatrix, lightCam.matrixWorldInverse);
    const prevOverride = scene.overrideMaterial, prevTarget = renderer.getRenderTarget(), prevShadow = renderer.shadowMap.autoUpdate;
    scene.overrideMaterial = depthOnly;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(lightRT);
    renderer.clear();
    renderer.render(scene, lightCam);
    scene.overrideMaterial = prevOverride;
    renderer.shadowMap.autoUpdate = prevShadow;
    renderer.setRenderTarget(prevTarget);
  }

  const lightUniforms = { tLight: { value: lightRT.depthTexture }, uLightVP: { value: lightVP } };
  const LIGHT_GLSL = /* glsl */`
    uniform sampler2D tLight; uniform mat4 uLightVP;
    float sunVis(vec3 p){
      vec4 c = uLightVP * vec4(p, 1.); vec3 n = c.xyz / c.w; vec2 uv = n.xy * .5 + .5;
      if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
      return step(n.z * .5 + .5 - .0015, texture2D(tLight, uv).r);
    }
    float inRoom(vec3 p){ return step(${ROOM.x0.toFixed(2)}, p.x) * step(p.x, ${ROOM.x1.toFixed(2)}) * step(0., p.y) * step(p.y, ${ROOM.h.toFixed(2)}) * step(${ROOM.z0.toFixed(2)}, p.z); }`;

  const pass = new THREE.ShaderMaterial({
    uniforms: {
      ...lightUniforms,
      tColor: { value: null }, tDepth: { value: null },
      uProjInv: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
      uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uScatter: { value: 1 }, uTime: { value: 0 },
      uHaze: { value: new THREE.Color('#000') },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tColor, tDepth; uniform mat4 uProjInv, uView; uniform vec3 uCam, uSunDir, uSunColor, uHaze; uniform float uScatter, uTime;
      varying vec2 vUv;
      ${LIGHT_GLSL}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        float n = i.x + i.y * 57. + i.z * 113.;
        #define H(o) fract(sin(n + o) * 43758.5453)
        return mix(mix(mix(H(0.), H(1.), f.x), mix(H(57.), H(58.), f.x), f.y), mix(mix(H(113.), H(114.), f.x), mix(H(170.), H(171.), f.x), f.y), f.z); }
      void main(){
        vec3 col = texture2D(tColor, vUv).rgb;
        float z = texture2D(tDepth, vUv).r;
        vec4 v = uProjInv * vec4(vUv * 2. - 1., z * 2. - 1., 1.); v /= v.w;
        vec3 wp = (uView * v).xyz;
        vec3 rd = wp - uCam; float len = min(length(rd), 9.); rd = normalize(rd);
        const int STEPS = 40;
        float stepL = len / float(STEPS), jitter = hash(gl_FragCoord.xy + fract(uTime) * 61.);
        float acc = 0.;
        for (int i = 0; i < STEPS; i++) {
          vec3 p = uCam + rd * (float(i) + jitter) * stepL;
          float dens = .55 + .9 * noise3(p * 3.1 + vec3(uTime * .05, -uTime * .03, 0.)); // drifting dust in the air
          acc += sunVis(p) * inRoom(p) * dens;
        }
        acc *= stepL;
        float mu = dot(rd, -uSunDir), g = .45;
        float phase = .35 + (1. - g*g) / pow(1. + g*g - 2.*g*mu, 1.5) * .08;  // brighter looking toward the sun
        col += uSunColor * acc * phase * uScatter;
        col += uHaze * len * .02;
        gl_FragColor = vec4(col, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass);
  quad.frustumCulled = false;
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // dust motes floating in the window's light
  const N = 700, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = ROOM.x0 + Math.random() * 3.2; pos[i * 3 + 1] = 0.2 + Math.random() * 2.3; pos[i * 3 + 2] = ROOM.z0 + Math.random() * 3.2; seed[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { ...lightUniforms, uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uAmount: { value: 1 } },
    vertexShader: /* glsl */`
      ${LIGHT_GLSL}
      attribute float seed; uniform float uTime; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(uTime * .21 + seed * 40.) * .12, sin(uTime * .13 + seed * 17.) * .08 + mod(uTime * .006 + seed, .3), cos(uTime * .17 + seed * 23.) * .12);
        vA = sunVis(p) * (.4 + .6 * sin(uTime * 2. + seed * 60.) * .5 + .3);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (1.5 + seed * 2.5) * (3. / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAmount; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(uColor * vA * uAmount * smoothstep(.5, .0, d), 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.layers.set(FX_LAYER); dust.frustumCulled = false;

  function composite(camera, colorTex, depthTex, out, sun, scatter, t) {
    const u = pass.uniforms;
    u.tColor.value = colorTex; u.tDepth.value = depthTex;
    u.uProjInv.value.copy(camera.projectionMatrixInverse);
    u.uView.value.copy(camera.matrixWorld);
    u.uCam.value.copy(camera.position);
    u.uSunDir.value.subVectors(sun.target.position, sun.position).normalize();
    u.uSunColor.value.copy(sun.color).multiplyScalar(sun.intensity * 0.035);
    u.uScatter.value = scatter;
    u.uTime.value = t;
    renderer.setRenderTarget(out);
    renderer.render(postScene, postCam);
  }

  return { renderLightDepth, composite, dust, dustMat, pass };
}
