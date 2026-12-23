// The sound desk: three groups (music, effects, ambience) with their own volume, one shared room, a safety limiter,
// and the basic building blocks tone() and noise(). Everything is computed, there are no sound files.
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const MAX_VOICES = 90,
  FAR = 95;

export function createEngine(volumes) {
  const ctx = new AudioContext(),
    master = ctx.createGain(),
    glue = ctx.createDynamicsCompressor(),
    limit = ctx.createDynamicsCompressor(),
    room = ctx.createConvolver(),
    roomGain = ctx.createGain(),
    listener = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
  let endings = []; // when each sounding voice stops

  Object.entries({ threshold: -20, ratio: 2.6, knee: 12, attack: 0.012, release: 0.22 }).forEach(
    ([k, v]) => (glue[k].value = v),
  );
  Object.entries({ threshold: -4, ratio: 20, knee: 0, attack: 0.002, release: 0.09 }).forEach(
    ([k, v]) => (limit[k].value = v),
  );
  master.gain.value = 0.9;
  master.connect(glue).connect(limit).connect(ctx.destination);

  const white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
    samples = white.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  room.buffer = makeRoom(ctx, 2.4);
  roomGain.gain.value = 0.55;
  room.connect(roomGain).connect(master);

  // Each group has a direct way and a way through the room; both follow the same volume.
  const group = (name) => {
      const direct = ctx.createGain(),
        send = ctx.createGain(),
        trim = ctx.createGain();
      direct.gain.value = send.gain.value = volumes[name];
      direct.connect(trim).connect(master);
      send.connect(room);
      return [name, { direct, send, trim }];
    },
    groups = Object.fromEntries(Object.keys(volumes).map(group));

  /** A place in the mix. dest: where a sound goes; wet: how much of the room; at: position in the world. */
  function output(bus, { gain = 1, wet = 0.15, at = null, pan = 0 } = {}) {
    let level = gain,
      side = pan;
    if (at) {
      const dx = at.x - listener.x,
        dz = at.z - listener.z,
        d = Math.hypot(dx, (at.y ?? listener.y) - listener.y, dz);
      if (d > FAR) return null;
      level *= (1 / (1 + (d / 13) ** 1.5)) * Math.min(1, (FAR - d) / 25);
      side = d > 0.5 ? ((dx * listener.rx + dz * listener.rz) / d) * 0.75 : 0;
    }
    const node = ctx.createGain(),
      panner = ctx.createStereoPanner();
    node.gain.value = level;
    panner.pan.value = Math.max(-1, Math.min(1, side));
    node.connect(panner).connect(groups[bus].direct);
    if (wet > 0) {
      const send = ctx.createGain();
      send.gain.value = wet;
      panner.connect(send).connect(groups[bus].send);
    }
    return node;
  }

  /** Starts a source and stops it again. */
  const run = (source, from, to, offset) => {
    endings.push(to);
    offset === undefined ? source.start(from) : source.start(from, offset);
    source.stop(to);
  };
  /** Too much at once turns to mush and costs time, so further sounds are left out. */
  const isFull = () => {
    if (endings.length >= MAX_VOICES) endings = endings.filter((t) => t > ctx.currentTime);
    return endings.length >= MAX_VOICES;
  };
  function shape(param, t, { a = 0.005, h = 0, d = 0.2, v = 0.2 }) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
    if (h) param.setValueAtTime(Math.max(v, 0.0002), t + a + h);
    param.exponentialRampToValueAtTime(0.0001, t + a + h + d);
    return t + a + h + d + 0.05;
  }
  /** One oscillator with an envelope. f → to glides, bend is the curve time, fm adds a metallic edge. */
  function tone(out, t, { f = 440, to = f, glide = null, type = 'sine', fm = null, cut = null, detune = 0, ...env }) {
    if (!out || isFull()) return;
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      end = shape(g.gain, t, env);
    o.type = type;
    o.detune.value = detune;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + (glide ?? end - t));
    if (fm) {
      const m = ctx.createOscillator(),
        depth = ctx.createGain();
      m.frequency.value = f * fm.ratio;
      depth.gain.setValueAtTime(f * fm.depth, t);
      depth.gain.exponentialRampToValueAtTime(1, t + (fm.d ?? env.d ?? 0.2));
      m.connect(depth).connect(o.frequency);
      m.start(t);
      m.stop(end);
    }
    if (cut) {
      const b = ctx.createBiquadFilter();
      b.type = 'lowpass';
      b.frequency.value = cut;
      o.connect(b).connect(g);
    } else o.connect(g);
    g.connect(out);
    run(o, t, end);
  }
  /** Filtered noise with an envelope; the filter glides from f to "to". */
  function noise(out, t, { f = 1000, to = f, q = 1, type = 'bandpass', rate = 1, ...env }) {
    if (!out || isFull()) return;
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      end = shape(g.gain, t, env);
    s.buffer = white;
    s.loop = true;
    s.playbackRate.value = rate;
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (to !== f) b.frequency.exponentialRampToValueAtTime(Math.max(to, 20), end);
    s.connect(b).connect(g).connect(out);
    run(s, t, end, Math.random() * 1.5);
  }
  /** Plays a prepared buffer, for plucked strings. */
  function sample(out, t, buffer, { v = 0.5, rate = 1 }) {
    if (!out || isFull()) return;
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.value = v;
    s.connect(g).connect(out);
    run(s, t, t + buffer.duration / rate);
  }
  return {
    ctx,
    white,
    output,
    tone,
    noise,
    sample,
    listener,
    /** Where the ears are: position and the direction to the right. */
    listen(x, y, z, rx, rz) {
      Object.assign(listener, { x, y, z, rx, rz });
    },
    setVolume(name, value) {
      for (const way of [groups[name].direct, groups[name].send])
        way.gain.setTargetAtTime(value, ctx.currentTime, 0.05);
    },
    /** Evens out pieces that are louder or softer by nature. */
    trim(name, value, t) {
      groups[name].trim.gain.setTargetAtTime(value, t, 0.25);
    },
  };
}

/** An echo as if between mountains: noise that dies away and gets darker, different left and right. */
function makeRoom(ctx, seconds) {
  const n = Math.floor(ctx.sampleRate * seconds),
    buffer = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n,
        dark = 0.25 + 0.7 * k;
      soft = soft * dark + (Math.random() * 2 - 1) * (1 - dark);
      d[i] = soft * (1 - k) ** 2.6 * Math.min(1, i / (ctx.sampleRate * 0.012));
    }
  }
  return buffer;
}
