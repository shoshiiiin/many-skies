// What is always there: wind that grows with speed, birds by day, crickets by night, the sea at the coast,
// the hum of an open rift.
const BIRDS = [2093, 2349, 2637, 3136, 3520];

export function createAmbience(engine) {
  const { ctx, white, output, tone } = engine,
    out = output('ambience', { gain: 1, wet: 0.12 });
  // Real wind has almost nothing up high. Without this ceiling it sounds like a badly tuned radio.
  const soft = ctx.createBiquadFilter(),
    ceiling = ctx.createBiquadFilter();
  soft.type = ceiling.type = 'lowpass';
  soft.frequency.value = ceiling.frequency.value = 1500;
  soft.Q.value = ceiling.Q.value = 0.4;
  soft.connect(ceiling).connect(out);
  function bed({ type, f, q, rate = 1 }) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = white;
    source.loop = true;
    source.playbackRate.value = rate;
    filter.type = type;
    filter.frequency.value = f;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(soft);
    source.start(0, Math.random() * 1.5);
    return { filter, gain };
  }
  const wind = bed({ type: 'bandpass', f: 420, q: 0.7 }),
    air = bed({ type: 'bandpass', f: 900, q: 2.2, rate: 0.8 }),
    sea = bed({ type: 'lowpass', f: 620, q: 0.4, rate: 0.6 }),
    hum = ctx.createOscillator(),
    humGain = ctx.createGain(),
    humFilter = ctx.createBiquadFilter();
  hum.type = 'sawtooth';
  hum.frequency.value = 55;
  humFilter.type = 'lowpass';
  humFilter.frequency.value = 210;
  humGain.gain.value = 0;
  hum.connect(humFilter).connect(humGain).connect(out);
  hum.start();
  let clock = 0,
    bird = 2,
    cricket = 0;

  /** speed in m/s, night 0..1, coast 0..1 (at the water), rift 0..1 (close to an open one), calm: nobody is fighting */
  return function update(dt, { speed = 0, height = 0, glide = false, night = 0, coast = 0, rift = 0, calm = true }) {
    clock += dt;
    const t = ctx.currentTime,
      rush = Math.min(1, (glide ? speed + 9 : speed) / 26),
      gust = 0.78 + 0.22 * Math.sin(clock * 0.9 + Math.sin(clock * 0.31) * 2),
      whistle = Math.sin(clock * 0.57 + Math.sin(clock * 0.23) * 3),
      set = (param, v, time = 0.3) => param.setTargetAtTime(v, t, time);
    set(wind.gain.gain, (0.03 + rush * 0.22 + Math.min(0.06, height * 0.0015)) * gust);
    set(wind.filter.frequency, 300 + rush * 340 + gust * 90);
    set(air.gain.gain, rush ** 2 * (glide ? 0.2 : 0.08) * gust, 0.5);
    set(air.filter.frequency, 760 + rush * 240 + whistle * 190, 0.5);
    set(sea.gain.gain, coast * (0.16 + 0.1 * Math.sin(clock * 0.75)), 0.5);
    set(humGain.gain, rift * (0.24 + 0.06 * Math.sin(clock * 3.1)));
    set(hum.frequency, 52 + 5 * Math.sin(clock * 0.9));
    bird -= dt;
    if (bird < 0) {
      bird = 1.6 + Math.random() * 4.5;
      if (night < 0.3 && calm && height < 60) {
        const f = BIRDS[Math.floor(Math.random() * BIRDS.length)],
          n = 2 + Math.floor(Math.random() * 4),
          place = output('ambience', { gain: 0.5, wet: 0.5, pan: Math.random() * 1.6 - 0.8 });
        for (let i = 0; i < n; i++)
          tone(place, t + 0.05 + i * 0.11, { f: f * (i % 2 ? 1.12 : 1), to: f * 1.25, a: 0.012, d: 0.055, v: 0.045 });
      }
    }
    cricket -= dt;
    if (cricket < 0) {
      cricket = 0.55 + Math.random() * 0.5;
      if (night > 0.7 && calm && height < 60) {
        const place = output('ambience', { gain: 0.5, wet: 0.2, pan: Math.random() * 1.6 - 0.8 });
        for (let i = 0; i < 3; i++) tone(place, t + 0.03 + i * 0.045, { f: 4350, a: 0.006, d: 0.022, v: 0.03 });
      }
    }
  };
}
