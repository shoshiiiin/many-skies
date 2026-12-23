// The one door to all sound: sound.play('hitBody', { at }), sound.scene({ ... }) once per frame, volumes and mute.
// Nothing is created before the first key press or click, because browsers only allow sound after that.
import { createEngine } from './engine.js';
import { createInstruments } from './instruments.js';
import { createMusic } from './music.js';
import { createEffects, DEFAULT, LEVELS, ROUTES } from './effects.js';
import { createAmbience } from './ambience.js';

const KEY = 'roofrunner-sound';
const VOLUMES = { music: 0.7, effects: 0.85, ambience: 0.7 };
export const GROUPS = Object.keys(VOLUMES);

/** Settings from the last visit; anything that is not a number from 0 to 1 is ignored. */
export function cleanSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    on: r.on !== false,
    ...Object.fromEntries(GROUPS.map((g) => [g, Number.isFinite(r[g]) ? Math.min(1, Math.max(0, r[g])) : VOLUMES[g]])),
  };
}
function load() {
  try {
    return cleanSettings(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return cleanSettings(null);
  }
}

export function createSound({ remember = true } = {}) {
  let settings = remember ? load() : cleanSettings({ on: false }),
    desk = null,
    listener = () => {};
  const last = new Map();

  function boot() {
    const engine = createEngine(Object.fromEntries(GROUPS.map((g) => [g, settings[g]])));
    desk = {
      engine,
      music: createMusic(engine, createInstruments(engine)),
      effects: createEffects(engine),
      ambience: createAmbience(engine),
    };
  }
  function store(change) {
    settings = { ...settings, ...change };
    if (!remember) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Private windows may refuse to store; the setting then only lasts for this visit.
    }
  }
  function apply() {
    if (settings.on && !desk) boot();
    if (desk) settings.on ? desk.engine.ctx.resume() : desk.engine.ctx.suspend();
    listener(settings.on);
  }
  const api = {
    onChange(fn) {
      listener = fn;
    },
    get isPlaying() {
      return settings.on && desk !== null && desk.engine.ctx.state !== 'suspended';
    },
    get settings() {
      return settings;
    },
    /** Call on the first click: starts the sound unless the player had switched it off. */
    wake() {
      if (settings.on && remember) apply();
    },
    toggle() {
      store({ on: !api.isPlaying });
      apply();
      return settings.on;
    },
    volume(group, value) {
      store({ [group]: Math.min(1, Math.max(0, value)) });
      desk?.engine.setVolume(group, settings[group]);
    },
    suspend() {
      desk?.engine.ctx.suspend();
    },
    resume() {
      if (settings.on) desk?.engine.ctx.resume();
    },
    /** Plays one effect. at: { x, y, z } in the world, otherwise it sounds close and centred. */
    play(name, options = {}) {
      if (!desk || !settings.on) return;
      const effect = desk.effects[name];
      if (!effect) throw new Error(`unknown sound: ${name}`);
      const { bus, wet, gap } = { ...DEFAULT, ...ROUTES[name] },
        t = desk.engine.ctx.currentTime;
      if (t - (last.get(name) ?? -1) < gap) return;
      last.set(name, t);
      const out = desk.engine.output(bus, { wet, at: options.at, gain: LEVELS[name] * (options.gain ?? 1) });
      if (out) effect(out, t + 0.005, options);
    },
    /** Once per frame: which music, which sky, how fast, and where the ears are. */
    scene(dt, { music = null, side = 'sonne', speed = 0, camera = null, ...air }) {
      if (!desk || !settings.on) return;
      if (camera) {
        const m = camera.matrixWorld.elements;
        desk.engine.listen(m[12], m[13], m[14], m[0], m[2]);
      }
      desk.music.want(music);
      desk.music.sky(side);
      desk.music.update(dt, speed);
      desk.ambience(dt, { speed, ...air });
    },
  };
  return api;
}
