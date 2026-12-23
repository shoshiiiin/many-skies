// The start page's window into the other sky. Two pictures of the same place, one under the sun and one under the moon:
// the title and a glass lens show the one you are not looking at. Plain WebGL, drawn only while something moves.
const LENS = 0.21;
/** Where the lens rests, in the picture: over the hero on the roof. */
const REST = { x: 0.462, y: 0.5 };
const FOCUS = { x: 0.5, y: 0.42 };
const VERTEX = `attribute vec2 a; varying vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;
const FRAGMENT = `precision highp float;
#define FOCUS ${FOCUS.x},${FOCUS.y}
 varying vec2 v;
uniform sampler2D tDay,tNight,tText; uniform vec2 uSize,uFit; uniform vec3 uLens; uniform float uFade;
vec2 cover(vec2 p){ return (p/uSize-vec2(FOCUS))*uFit+vec2(FOCUS); }
vec3 day(vec2 p){ return texture2D(tDay,cover(p)).rgb; }
vec3 night(vec2 p){ return texture2D(tNight,cover(p)).rgb; }
float text(vec2 p){ return texture2D(tText,p/uSize).r; }
void main(){
  vec2 p=v*uSize, l=p-uLens.xy; float r=max(uLens.z,1.), d=length(l)-r, in_=smoothstep(1.,-1.,d)*step(2.,uLens.z);
  vec2 n=l/max(length(l),1.); float rim=pow(clamp(1.+d/(r*.3),0.,1.),2.4);
  vec2 by=n*rim*r*.38*in_, q=p-by-l*.1*in_;
  float e=1.2; float t=text(q); vec2 g=vec2(text(q+vec2(e,0.))-text(q-vec2(e,0.)),text(q+vec2(0.,e))-text(q-vec2(0.,e)));
  float other=abs(in_-t);
  vec3 split=vec3(1.,.985,.97);
  vec3 a=vec3(day(p-by*split.x-l*.1*in_).r,day(q).g,day(p-by*split.z-l*.1*in_).b), b=vec3(night(p-by*split.x-l*.1*in_).r,night(q).g,night(p-by*split.z-l*.1*in_).b);
  b=mix(b,b*b*.7+b*vec3(.18,.22,.5),t*(1.-in_)*.55);
  vec3 c=mix(a,b,other);
  float edge=clamp(length(g)*.9,0.,1.); c+=edge*(.1+.5*max(dot(g/max(length(g),1e-3),vec2(.5,-.86)),0.));
  float shine=smoothstep(2.2,.4,abs(d+1.4)); c+=vec3(1.,.93,.8)*shine*(.25+.75*pow(abs(dot(n,normalize(vec2(-.5,.86)))),3.))*step(2.,uLens.z);
  c+=vec3(.75,.82,1.)*rim*in_*.1;
  float drop=step(2.,uLens.z)*(1.-in_)*smoothstep(46.,0.,length(l-vec2(0.,-14.))-r)*.34; c*=1.-drop;
  float low=smoothstep(.62,0.,v.y); c=mix(c,vec3(.043,.051,.11),low*low*.94*(1.-in_*.25)*uFade);
  gl_FragColor=vec4(c,1.);
}`;

const load = (src) =>
  new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => fail(new Error(`could not load ${src}`));
    image.src = src;
  });

/** Draws the heading into a canvas at the place where the page has put it. */
function textOf(title, box, ratio) {
  const canvas = document.createElement('canvas'),
    pen = canvas.getContext('2d'),
    style = getComputedStyle(title);
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);
  pen.fillStyle = 'black';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.scale(ratio, ratio);
  pen.fillStyle = 'white';
  pen.font = `${style.fontWeight} ${parseFloat(style.fontStretch) > 112 ? 'expanded' : 'normal'} ${style.fontSize} ${style.fontFamily}`;
  if ('letterSpacing' in pen) pen.letterSpacing = style.letterSpacing;
  const ascent = pen.measureText('x').fontBoundingBoxAscent,
    range = document.createRange(),
    node = title.firstChild,
    parts = 'letterSpacing' in pen ? /\S+/g : /\S/g;
  for (const word of node.data.matchAll(parts)) {
    range.setStart(node, word.index);
    range.setEnd(node, word.index + word[0].length);
    const r = range.getBoundingClientRect();
    pen.fillText(word[0], r.left - box.left, r.top - box.top + ascent);
  }
  return canvas;
}

export async function createLens(canvas, title, pictures) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const [day, night] = await Promise.all([...pictures.map(load), document.fonts.ready]);
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const place = (name) => gl.getUniformLocation(program, name),
    upload = (unit, name, source) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [key, value] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, key, value);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.uniform1i(place(name), unit);
    };
  upload(0, 'tDay', day);
  upload(1, 'tNight', night);
  upload(2, 'tText', textOf(title, canvas.getBoundingClientRect(), 1));

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let box, ratio, home, frame, last;
  const lens = { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 },
    goal = { x: 0, y: 0, r: 0 };

  function draw() {
    gl.uniform3f(place('uLens'), lens.x * ratio, lens.y * ratio, lens.r * ratio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** Critically damped springs: the lens follows the pointer and comes to rest without wobbling. */
  function tick(now) {
    const dt = Math.min(0.033, (now - (last ?? now - 16)) / 1000);
    last = now;
    let still = true;
    for (const [k, v, stiff] of [
      ['x', 'vx', 13],
      ['y', 'vy', 13],
      ['r', 'vr', 9],
    ]) {
      lens[v] += ((goal[k] - lens[k]) * stiff * stiff - 2 * stiff * lens[v]) * dt;
      lens[k] += lens[v] * dt;
      if (Math.abs(goal[k] - lens[k]) > 0.1 || Math.abs(lens[v]) > 0.5) still = false;
    }
    draw();
    frame = still ? null : requestAnimationFrame(tick);
  }
  const wake = () => {
    if (calm) {
      Object.assign(lens, goal);
      draw();
    } else if (!frame) {
      last = null;
      frame = requestAnimationFrame(tick);
    }
  };
  function resize() {
    box = canvas.getBoundingClientRect();
    ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const wide = canvas.width / canvas.height / (day.width / day.height);
    gl.uniform2f(place('uSize'), canvas.width, canvas.height);
    const fit = { x: Math.min(1, wide), y: Math.min(1, 1 / wide) };
    gl.uniform2f(place('uFit'), fit.x, fit.y);
    gl.uniform1f(place('uFade'), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, textOf(title, box, ratio));
    const r = Math.max(74, Math.min(box.width, box.height) * LENS);
    home = {
      x: ((REST.x - FOCUS.x) / fit.x + FOCUS.x) * box.width,
      y: ((REST.y - FOCUS.y) / fit.y + FOCUS.y) * box.height,
      r,
    };
    Object.assign(goal, home);
    Object.assign(lens, home, calm ? {} : { r: lens.r });
    draw();
    wake();
  }
  const host = canvas.parentElement;
  host.addEventListener('pointermove', (e) => {
    const b = canvas.getBoundingClientRect();
    Object.assign(goal, { x: e.clientX - b.left, y: b.bottom - e.clientY });
    wake();
  });
  host.addEventListener('pointerleave', () => {
    Object.assign(goal, home);
    wake();
  });
  addEventListener('resize', resize);
  // If the graphics card drops the page, the still picture and the plain title take over.
  canvas.addEventListener('webglcontextlost', () => {
    delete canvas.dataset.ready;
    delete title.dataset.window;
  });
  resize();
  canvas.dataset.ready = '';
  title.dataset.window = '';
}
