// Sky of the open world: a bright day with painted clouds, and behind it a silver night. AIR_GLSL is also the distance haze.
import * as THREE from 'three';
import { U } from '../toon.js';
import { NOISE_GLSL, makeRandom } from '../noise.js';
import { LIGHT_COLORS } from '../palette/light.js';

/** Color of the air in view direction. Needs uSun and uMoon. */
export const AIR_GLSL = /* glsl */ `
vec3 airAt(vec3 d,float moon){ float y=max(d.y,0.), s=max(dot(d,uSun),0.), side=dot(normalize(d.xz+1e-4),normalize(uSun.xz))*.5+.5;
  vec3 day=mix(mix(vec3(.38,.68,.88),vec3(.95,.83,.66),pow(side,5.)*.75),vec3(.12,.42,.85),smoothstep(0.,.26,y)); day=mix(day,vec3(.045,.2,.6),smoothstep(.22,.95,y)); day+=vec3(1.,.74,.4)*(pow(s,10.)*.16+pow(s,60.)*.4);
  vec3 night=mix(mix(vec3(.05,.085,.23),vec3(.12,.19,.42),side*side),vec3(.02,.035,.13),smoothstep(0.,.35,y)); night=mix(night,vec3(.006,.01,.045),smoothstep(.3,1.,y)); night+=vec3(.25,.42,.95)*(pow(s,10.)*.2+pow(s,70.)*.5); return mix(day,night,moon); }
vec3 air(vec3 d){ return airAt(d,uMoon); }`;

export function createSky(scene) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 28),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...U },
      vertexShader:
        'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uTime,uMoon,uEclipse; ${NOISE_GLSL} ${AIR_GLSL}
      float puff(vec2 q){ vec2 w=vec2(vn(q*2.6+3.),vn(q*2.6+11.))-.5; q+=w*.22; float n=vn(q)*.5+vn(q*2.2+5.)*.27+vn(q*4.7+1.)*.15+vn(q*9.5)*.08; return n; }
      void main(){ vec3 d=normalize(vD); float y=d.y, s=max(dot(d,uSun),0.); vec3 c=air(d);
        // cumulus clouds: grid by sky direction, seamless because it is computed on the circle
        vec2 q=d.xz/max(y+.16,.05); q=q*.95+vec2(uTime*.004,uTime*.0015); float lift=smoothstep(.12,.3,y)*smoothstep(.98,.6,y), n=puff(q), up=puff(q+normalize(uSun.xz)*.13);
        float body=smoothstep(.6,.625,n)*lift, core=smoothstep(.65,.67,n)*lift, lit=smoothstep(-.02,.05,n-up);
        vec3 white=mix(vec3(1.1,1.04,.96),vec3(.2,.27,.55),uMoon), shade=mix(vec3(.55,.7,.9),vec3(.055,.08,.22),uMoon); vec3 cl=mix(shade,white,max(lit,1.-core)); cl=mix(cl,c,smoothstep(.22,.02,y)*.65); c=mix(c,cl,body*.7); c+=mix(vec3(.5,.36,.2),vec3(.3,.45,.9),uMoon)*body*(1.-core)*pow(s,6.)*1.2;
        // stars
        float az=atan(d.x,-d.z); vec2 g=vec2(az*150.,asin(clamp(y,-1.,1.))*150.), i=floor(g); float hs=h12(i); vec2 o=fract(g)-.5-(vec2(h12(i+3.),h12(i+9.))-.5)*.6; c+=vec3(.9,.95,1.2)*step(.95,hs)*smoothstep(.17*hs,.0,length(o))*(.6+.4*sin(uTime*2.+hs*90.))*smoothstep(.02,.18,y)*uMoon*(1.-body);
        // the disc turns over like a coin: sun in front, moon behind
        vec3 rx=normalize(cross(vec3(0.,1.,0.),uSun)), ry=cross(uSun,rx); float turn=max(abs(cos(uMoon*3.14159)),.05), R=mix(.05,.13,uMoon); vec2 e=vec2(dot(d,rx)/turn,dot(d,ry))/R; float r=length(e), disc=smoothstep(1.,.97,r)*step(0.,dot(d,uSun)), cr=smoothstep(.5,.62,vn(e*2.1+4.))*.22+smoothstep(.55,.62,vn(e*4.3+11.))*.16;
        vec3 moon=vec3(1.5,1.7,2.1)*(1.-cr)*mix(.7,1.,smoothstep(-.9,.5,dot(e,vec2(-.55,.6)))); c=mix(c,mix(vec3(5.,4.2,2.8),moon,step(.5,uMoon)),disc*(1.-body*.5)); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  scene.add(m);
  createClouds(scene);
  return m;
}

/** Painted cloud tower: many circles in four layers. Red = light, alpha = shape. */
function cloudTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d'),
    r = makeRandom(seed),
    puffs = [],
    towers = Array.from({ length: 5 }, () => [150 + r() * 724, 0.45 + r() * 0.55]);
  for (const [cx, high] of towers)
    for (let i = 0; i < 46; i++) {
      const t = r(),
        up = t ** 0.8 * high * 370,
        spread = (1 - t * 0.72) * 150;
      puffs.push([cx + (r() - 0.5) * 2 * spread, 446 - up, 18 + r() * 44 * (1.1 - t * 0.5)]);
    }
  puffs.sort((a, b) => a[1] - b[1]);
  for (const [dx, dy, tone, size] of [
    [0, 9, 70, 1.05],
    [-5, 0, 135, 1],
    [-11, -9, 205, 0.84],
    [-17, -17, 255, 0.58],
  ]) {
    g.fillStyle = `rgb(${tone},${tone},${tone})`;
    for (const [x, y, q] of puffs) {
      g.beginPath();
      g.arc(x + dx, y + dy, q * size, 0, 6.3);
      g.fill();
    }
  }
  g.globalCompositeOperation = 'destination-out';
  const f = g.createLinearGradient(0, 360, 0, 470);
  f.addColorStop(0, 'transparent');
  f.addColorStop(1, LIGHT_COLORS.skyMaskSolid);
  g.fillStyle = f;
  g.fillRect(0, 350, 1024, 162);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
function createClouds(scene) {
  const r = makeRandom(12),
    maps = [3, 9, 21, 44].map(cloudTexture),
    group = new THREE.Group();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + r() * 0.2,
      d = 2350 + r() * 300,
      wide = 620 + r() * 760,
      m = new THREE.Mesh(
        new THREE.PlaneGeometry(wide, wide / 2),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { ...U, map: { value: maps[i % 4] } },
          vertexShader:
            'varying vec2 u; varying vec3 d; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); d=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }',
          fragmentShader: `varying vec2 u; varying vec3 d; uniform sampler2D map; uniform vec3 uSun; uniform float uMoon; ${AIR_GLSL} void main(){ vec4 t=texture2D(map,u); if(t.a<.02) discard; float l=t.r/max(t.a,.01); vec3 v=normalize(d), day=mix(mix(vec3(.42,.62,.9),vec3(.74,.86,1.),smoothstep(.3,.6,l)),vec3(1.12,1.06,.98),smoothstep(.6,.95,l)), night=mix(vec3(.03,.05,.17),vec3(.17,.24,.52),smoothstep(.35,.95,l)); vec3 c=mix(day,night,uMoon); c=mix(air(v),c,smoothstep(-.02,.2,v.y)*.8+.12); gl_FragColor=vec4(c,t.a); }`,
        }),
      );
    m.position.set(Math.sin(a) * d, wide * 0.16 + 40 + r() * 200, Math.cos(a) * d);
    m.lookAt(0, m.position.y, 0);
    m.renderOrder = -9;
    group.add(m);
  }
  scene.add(group);
  return group;
}
