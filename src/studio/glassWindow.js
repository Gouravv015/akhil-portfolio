// The window glass. It renders the view outside itself: the ray from the camera through each pixel is
// bent by the water drop under it (a tiny inverted lens), then hits two painted forest layers at depth
// (so the view parallaxes as the camera moves). Between drops the wet glass is fogged; a rain curtain
// falls outside; lightning flashes it all.
import * as THREE from 'three';
import { WIN } from './room.js';
import { forestFar, forestNear } from './textures.js';

export function buildGlass(scene, dropsTex) {
  const zLen = WIN.z1 - WIN.z0, yLen = WIN.y1 - WIN.y0;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tDrops: { value: dropsTex }, tFar: { value: forestFar() }, tNear: { value: forestNear() },
      uRain: { value: 0 }, uSky: { value: new THREE.Color('#ffffff') }, uSkyI: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 },
      uFog: { value: 0 }, uRoom: { value: new THREE.Color('#2a2420') },
    },
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec2 vUv;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDrops, tFar, tNear; uniform float uRain, uSkyI, uFlash, uTime, uFog; uniform vec3 uSky, uRoom;
      varying vec3 vW; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // where a ray leaving the window hits a vertical layer at x = X, as that layer's uv
      vec2 layerUv(vec3 o, vec3 d, float X, vec2 zr, vec2 yr){
        float t = (X - o.x) / d.x; vec3 h = o + d * t;
        return vec2((h.z - zr.x) / (zr.y - zr.x), (h.y - yr.x) / (yr.y - yr.x));
      }
      vec3 outside(vec3 o, vec3 d, float blur){
        vec3 far = textureLod(tFar, layerUv(o, d, -16., vec2(-26., 14.), vec2(-6., 14.)), blur).rgb;
        vec4 near = textureLod(tNear, layerUv(o, d, -5.5, vec2(-9., 7.), vec2(-1., 7.)), blur * 0.8);
        return mix(far, near.rgb, near.a);
      }
      void main(){
        vec4 dr = texture2D(tDrops, vUv);
        vec2 n = dr.rg * 2. - 1.;
        float cover = dr.a, thick = dr.b;
        vec3 d = normalize(vW - cameraPosition);
        // a drop is a lens: bend the ray hard, inverting the view inside it
        vec3 dd = normalize(d + vec3(0., -n.y, n.x) * 0.55 * cover);
        float wet = clamp(uRain * 1.4 + uFog, 0., 1.);
        float blur = mix(0., 2.2, wet) * (1. - cover * 0.9);
        vec3 col = outside(vW, dd, blur);
        // rain curtain beyond the glass
        if (uRain > 0.01) {
          vec2 q = vec2(vUv.x * 140. + vUv.y * 10., vUv.y * 3.);
          float id = floor(q.x), sy = fract(q.y + uTime * (2.5 + hash(vec2(id, 1.))) + hash(vec2(id, 5.)));
          float streak = smoothstep(.0, .25, sy) * smoothstep(.55, .25, sy) * step(.55, hash(vec2(id, 9.))) * smoothstep(.5, .0, abs(fract(q.x) - .5));
          col = mix(col, vec3(.75, .8, .85), streak * .18 * uRain * (1. - cover));
          col = mix(col, vec3(.5, .56, .6), wet * .1);              // haze on wet glass
        }
        col *= uSky * uSkyI;
        // drop shading: bright rim of refracted light, darker thin edges, a little specular
        float rim = smoothstep(.0, .35, thick) * (1. - smoothstep(.35, .9, thick));
        col *= 1. - cover * (1. - smoothstep(.05, .4, thick)) * .45;
        col += cover * pow(max(dot(n, normalize(vec2(-.45, -.7))), 0.), 6.) * .35 * uSkyI;
        col += cover * rim * .05 * uSkyI;
        // faint reflection of the warm room on the glass, stronger when it's dark outside
        float fres = pow(1. - abs(d.x), 3.);
        col += uRoom * (0.05 + fres * 0.25) * (1. - min(uSkyI, 1.) * 0.7);
        col += uFlash * vec3(.85, .9, 1.) * (1. - cover * .4);
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(zLen, yLen), mat);
  glass.rotation.y = Math.PI / 2;                       // faces into the room (+x)
  glass.position.set(WIN.x - 0.03, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2);
  scene.add(glass);
  return { glass, mat };
}
