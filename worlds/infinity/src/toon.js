// Anime lighting: hard light edge, colored shadows, slight brush texture. All surfaces use this material.
import * as THREE from 'three';
import { NOISE_GLSL } from './noise.js';

export const U = {
  uTime: { value: 0 },
  uWind: { value: 0.25 },
  uSun: { value: new THREE.Vector3(-0.62, 0.52, 0.58).normalize() },
  /** 0 sun side, 1 moon side */ uMoon: { value: 0 },
  uEclipse: { value: 0 },
};
const ramp = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0, 40, 200, 235, 255]), 8, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export function toon({
  side = THREE.FrontSide,
  vDecl = '',
  vMain = '',
  fDecl = '',
  fColor = '',
  fEnd = '',
  uniforms = {},
  key = 'std',
  brush = 0.16,
  ...rest
} = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side, ...rest });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute float emit; varying float vEmit; varying vec3 vWp; uniform float uTime,uWind; ${vDecl}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n vEmit=emit; ${vMain}\n vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWp=(modelMatrix*wq).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vEmit; varying vec3 vWp; uniform float uTime,uWind,uMoon; uniform vec3 uSun; ${NOISE_GLSL}\n${fDecl}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n{ float br=vn(vWp.xz*1.3+vWp.y*vec2(1.7,.9))*.6+vn(vWp.xy*4.1+vWp.z*3.)*.4; diffuseColor.rgb*=1.+(br-.5)*${brush.toFixed(3)}; }\n${fColor}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{ vec3 vd=normalize(vViewPosition); float rim=pow(1.-clamp(dot(normal,vd),0.,1.),3.); vec3 sv=normalize((viewMatrix*vec4(uSun,0.)).xyz); outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.8)*rim*smoothstep(-.1,.5,dot(normal,sv))*.55; outgoingLight+=diffuseColor.rgb*vEmit*(1.+uMoon*1.5); }\n${fEnd}\n#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `${key}|${brush}`;
  return m;
}
/** Ink line: the same shape, slightly inflated, drawn from the inside. */
export const ink = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { uW: { value: 0.016 } },
  vertexShader:
    'uniform float uW; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); p.xyz+=n*uW*clamp(-p.z*.16,.6,3.); gl_Position=projectionMatrix*p; }',
  fragmentShader: 'void main(){ gl_FragColor=vec4(.075,.045,.085,1.); }',
});
