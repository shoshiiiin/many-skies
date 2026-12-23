// Liquid glass for the interface. The page lays out plain elements; this reads where they are and draws the glass
// beneath them, straight from the finished picture of the world. So the world really bends at the rims, the light
// on the edges comes from the sun or the moon, and vessels hold liquid that sloshes when the hero moves.
//
// In HTML:  data-glass="clear | frost | vessel | ring | letters"
//           data-parts=".selector"   several shapes in one piece of glass
//           data-merge="14"          how far apart (px) two shapes start to flow into each other
//           data-pour="1"            brightness of the liquid
// In CSS:   border-radius            the shape
//           --fill: 0..1             how full a vessel is; --flow: x lets it fill from the left
//           --tone: <hex colour>     colour of the liquid and of the glow
//           --lit: 0..1              glow, for hover and selection
import * as THREE from 'three';
import { COPY, DOWN, LETTERS, MAX_PARTS, PANE, QUAD, UP } from './shaders.js';
import { rasterize } from './letters.js';

const FULL = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const MARGIN = 40;
/** frost: how milky; tint: how much ink; cap: the brightest the glass may get, so white text stays readable;
    sat: how much colour of the world comes through. */
const KINDS = {
  clear: { frost: 0.62, tint: 0.42, cap: 0.13, edge: 15, bend: 30, shadow: 0.3, sat: 0.85 },
  frost: { frost: 1, tint: 0.68, cap: 0.062, edge: 26, bend: 60, shadow: 0.42, sat: 0.62 },
  vessel: { frost: 0.5, tint: 0.46, cap: 0.11, edge: 18, bend: 34, shadow: 0.34, sat: 0.85 },
  ring: { frost: 0.5, tint: 0.24, cap: 0.16, edge: 11, bend: 26, shadow: 0.34, sat: 1 },
};
/** What happens to the world behind an open menu: darker, darker towards the bottom, out of focus. */
const BACKDROP = {
  title: { corner: 0.62 },
  look: { dim: 0.12 },
  rolle: { dim: 0.12 },
  forge: { dim: 0.3, blur: 0.8 },
  pause: { dim: 0.34, blur: 1 },
  map: { dim: 0.4, blur: 1 },
  end: { dim: 0.12, corner: 0.7 },
  won: { dim: 0.1, corner: 0.7 },
  ask: { dim: 0.12, foot: 0.62 },
  wheel: { dim: 0.42, blur: 1 },
};
const NONE = { dim: 0, foot: 0, corner: 0, blur: 0 };

const prefers = (query) => matchMedia(query).matches;
export const isWanted = () =>
  !prefers('(prefers-reduced-transparency: reduce)') && !prefers('(prefers-contrast: more)');

export function createGlass(renderer, { calm = false } = {}) {
  const root = document.documentElement;
  if (!isWanted()) return null;
  root.dataset.liquid = 'on';
  let isBroken = false;
  // A graphics card that cannot compile the glass gets plain panels instead of invisible ones.
  renderer.debug.onShaderError = (gl, program) => {
    console.warn('a shader did not compile, so there is no glass:', gl.getProgramInfoLog(program));
    isBroken = true;
    delete root.dataset.liquid;
  };
  const half = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }),
    sharp = half(),
    down = [half(), half(), half(), half(), half()],
    up = [half(), half(), half()],
    scene = new THREE.Scene(),
    eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
    size = new THREE.Vector2(1, 1),
    sun = new THREE.Vector2(-0.5, -0.86);
  quad.frustumCulled = false;
  scene.add(quad);

  const colours = new Map(),
    colour = (text) => {
      if (!colours.has(text)) colours.set(text, new THREE.Color(text || 'white'));
      return colours.get(text);
    },
    token = (name) => colour(getComputedStyle(root).getPropertyValue(name).trim());
  const light = {
      tSharp: { value: sharp.texture },
      tMid: { value: down[1].texture },
      tSoft: { value: up[2].texture },
      uSize: { value: size },
      uSun: { value: sun },
      uInk: { value: token('--glass-ink') },
      uGold: { value: token('--sun-light') },
      uSilver: { value: token('--moon-light') },
      uMoon: { value: 0 },
      uTime: { value: 0 },
    },
    material = (uniforms, vertexShader, fragmentShader, blended = false) =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        transparent: blended,
      }),
    step = () => ({ t: { value: null }, p: { value: new THREE.Vector2() } }),
    copy = material(
      {
        t: { value: sharp.texture },
        tSoft: { value: up[2].texture },
        uDim: { value: 0 },
        uFoot: { value: 0 },
        uCorner: { value: 0 },
        uBlur: { value: 0 },
      },
      FULL,
      COPY,
    ),
    shrink = material(step(), FULL, DOWN),
    grow = material(step(), FULL, UP),
    list = (make) => Array.from({ length: MAX_PARTS }, make),
    pane = material(
      {
        ...light,
        uBox: { value: new THREE.Vector4() },
        uAlpha: { value: 1 },
        uShape: { value: list(() => new THREE.Vector4()) },
        uTrait: { value: list(() => new THREE.Vector4()) },
        uTone: { value: list(() => new THREE.Color()) },
        uCount: { value: 0 },
        uSlosh: { value: new THREE.Vector3() },
        ...Object.fromEntries(
          ['uMerge', 'uEdge', 'uBend', 'uFrost', 'uTint', 'uCap', 'uPour', 'uShadow', 'uSat'].map((k) => [
            k,
            { value: 0 },
          ]),
        ),
      },
      QUAD,
      PANE,
      true,
    ),
    letters = material(
      {
        ...light,
        uBox: { value: new THREE.Vector4() },
        uAlpha: { value: 1 },
        tText: { value: null },
        tDome: { value: null },
        uNight: { value: token('--sky-night') },
        uDusk: { value: token('--sky-dusk') },
        uDawn: { value: token('--sky-dawn') },
        uDay: { value: token('--sky-day') },
      },
      QUAD,
      LETTERS,
      true,
    );

  function pass(mat, target) {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
  }
  function filter(mat, from, to) {
    mat.uniforms.t.value = from.texture ?? from;
    mat.uniforms.p.value.set(0.5 / to.width, 0.5 / to.height);
    pass(mat, to);
  }

  const hosts = [...document.querySelectorAll('[data-glass]')],
    glow = new WeakMap(),
    texts = new Map(),
    slosh = { tilt: 0, speed: 0, swell: 0 };
  let back = { ...NONE },
    visible = [],
    dt = 0;

  const isShown = (e) =>
    !e.hidden && (e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? e.offsetParent !== null);
  function opacityOf(e) {
    let a = 1;
    for (let q = e; q && q !== document.body; q = q.parentElement) a *= Number(getComputedStyle(q).opacity);
    return a;
  }
  const backdropFor = () => {
    const { mode } = document.body.dataset;
    if (document.querySelector('#ask.on')) return BACKDROP.ask;
    if (document.querySelector('#rad.on')) return BACKDROP.wheel;
    return BACKDROP[mode] ?? NONE;
  };

  function readPart(e, i) {
    const r = e.getBoundingClientRect(),
      s = getComputedStyle(e),
      u = pane.uniforms,
      w = r.width / 2,
      h = r.height / 2,
      radius = s.borderTopLeftRadius.endsWith('%') ? Math.min(w, h) : parseFloat(s.borderTopLeftRadius) || 0,
      fill = s.getPropertyValue('--fill'),
      want = Number(s.getPropertyValue('--lit')) || 0,
      lit = calm ? want : (glow.get(e) ?? 0) + (want - (glow.get(e) ?? 0)) * (1 - Math.exp(-14 * dt));
    glow.set(e, lit);
    u.uShape.value[i].set(r.left + w, r.top + h, w, h);
    u.uTrait.value[i].set(
      Math.min(radius, w, h),
      fill === '' ? -1 : Math.min(1, Math.max(0, Number(fill))),
      s.getPropertyValue('--flow').trim() === 'x' ? 1 : 0,
      lit,
    );
    u.uTone.value[i].copy(colour(s.getPropertyValue('--tone').trim()));
    return r;
  }
  function drawPane(host) {
    const u = pane.uniforms,
      { glass, parts, merge, pour } = host.dataset,
      kind = KINDS[glass],
      shapes = (
        parts ? [...host.querySelectorAll(parts)].filter((e) => !e.hidden && e.getClientRects().length) : [host]
      ).slice(0, MAX_PARTS);
    if (!shapes.length) return;
    const box = [1e5, 1e5, -1e5, -1e5];
    shapes.forEach((e, i) => {
      const r = readPart(e, i);
      box[0] = Math.min(box[0], r.left);
      box[1] = Math.min(box[1], r.top);
      box[2] = Math.max(box[2], r.right);
      box[3] = Math.max(box[3], r.bottom);
    });
    u.uBox.value.set(box[0] - MARGIN, box[1] - MARGIN, box[2] + MARGIN, box[3] + MARGIN);
    u.uCount.value = shapes.length;
    u.uMerge.value = Number(merge ?? 0);
    u.uPour.value = Number(pour ?? 0.62);
    // Small things need a thinner rim, otherwise there is no calm middle left.
    const smallest = Math.min(...shapes.map((_, i) => Math.min(u.uShape.value[i].z, u.uShape.value[i].w)));
    u.uEdge.value = Math.min(kind.edge, smallest * 0.8);
    u.uBend.value = kind.bend * Math.min(1, u.uEdge.value / kind.edge + 0.2);
    for (const k of ['Frost', 'Tint', 'Cap', 'Shadow', 'Sat']) u[`u${k}`].value = kind[k.toLowerCase()];
    u.uAlpha.value = opacityOf(parts ? shapes[0] : host);
    u.uSlosh.value.set(slosh.tilt, 0, slosh.swell);
    pass(pane, null);
  }
  function drawLetters(host) {
    const known = texts.get(host),
      r = host.getBoundingClientRect(),
      key = `${host.textContent}|${host.offsetWidth}|${size.x}|${document.fonts.status}`;
    if (!host.textContent.trim() || !r.width) return;
    if (known?.key !== key) {
      known?.map.dispose();
      const map = new THREE.CanvasTexture(rasterize(host, MARGIN));
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      const dome = known?.dome ?? [half(), half(), half(), half()],
        { width: w, height: h } = map.image;
      dome.forEach((t, i) => t.setSize(Math.max(2, w >> [1, 2, 3, 1][i]), Math.max(2, h >> [1, 2, 3, 1][i])));
      filter(shrink, map, dome[0]);
      filter(shrink, dome[0], dome[1]);
      filter(grow, dome[1], dome[3]);
      texts.set(host, { key, map, dome });
    }
    const { map, dome } = texts.get(host),
      u = letters.uniforms;
    u.tText.value = map;
    u.tDome.value = dome[3].texture;
    u.uBox.value.set(r.left - MARGIN, r.top - MARGIN, r.right + MARGIN, r.bottom + MARGIN);
    u.uAlpha.value = opacityOf(host);
    pass(letters, null);
  }

  return {
    resize(w, h, ratio) {
      const W = Math.round(w * ratio),
        H = Math.round(h * ratio);
      size.set(w, h);
      sharp.setSize(W, H);
      down.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
      up.forEach((t, i) => t.setSize(Math.max(2, W >> (4 - i)), Math.max(2, H >> (4 - i))));
    },
    /** Once per frame. side: 0 sun, 1 moon; light: where it stands on screen; push: sideways jolt of the hero. */
    update(delta, { moon = 0, sunAt = null, push = 0, jolt = 0 } = {}) {
      dt = delta;
      light.uTime.value += calm ? 0 : dt;
      light.uMoon.value = moon;
      if (sunAt) {
        sun.set(sunAt.x, -Math.abs(sunAt.y) - 0.35).normalize();
      }
      if (!calm) {
        const pull = Math.max(-0.5, Math.min(0.5, push * 0.02));
        slosh.speed += ((pull - slosh.tilt) * 70 - slosh.speed * 5) * Math.min(dt, 0.033);
        slosh.tilt += slosh.speed * Math.min(dt, 0.033);
        slosh.swell = Math.min(1.6, slosh.swell * Math.exp(-1.8 * dt) + Math.abs(pull) * dt * 3 + jolt);
      }
      const want = { ...NONE, ...backdropFor() },
        k = calm ? 1 : 1 - Math.exp(-9 * dt);
      back = Object.fromEntries(Object.keys(NONE).map((q) => [q, back[q] + (want[q] - back[q]) * k]));
    },
    /** Glass for an element that was not on the page at the start. */
    add(element) {
      hosts.push(element);
    },
    /** Where the finished picture has to go. null means: straight to the screen, there is no glass to draw. */
    get target() {
      visible = isBroken ? [] : hosts.filter(isShown);
      const isPlain = !visible.length && Object.values(back).every((q) => q < 0.004);
      return isPlain ? null : sharp;
    },
    draw() {
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      down.forEach((t, i) => filter(shrink, i ? down[i - 1] : sharp, t));
      up.forEach((t, i) => filter(grow, i ? up[i - 1] : down[4], t));
      copy.uniforms.uDim.value = back.dim;
      copy.uniforms.uFoot.value = back.foot;
      copy.uniforms.uCorner.value = back.corner;
      copy.uniforms.uBlur.value = back.blur;
      pass(copy, null);
      for (const host of visible) host.dataset.glass === 'letters' ? drawLetters(host) : drawPane(host);
      renderer.autoClear = auto;
    },
  };
}
