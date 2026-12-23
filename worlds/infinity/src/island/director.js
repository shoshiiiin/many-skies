// Leads through the story: one step after another, with conversations, races, duels and decisions.
// If the hero falls, the current step is aborted and starts over; what was already seen is not repeated.
import * as THREE from 'three';
import { clamp, damp } from '../noise.js';
import { MOON, SUN } from '../rpg/rules.js';
import { stepsOf, SPOT, stageOf, moodOf, stepIndex, openRift } from './steps.js';
import { RIFTS } from './terrain.js';
import { TOUGH, TOUGH_BOSS } from './save.js';
import { GOLD, SILVER } from '../palette/chapter.js';
import { T } from './texts.js';
import { LIGHT_COLORS } from '../palette/light.js';
const CANCEL = Symbol('abgebrochen'),
  DECIDE = 12,
  BEFORE = { wiese: ['s_wiese', 'first'], tore: ['s_tor'] },
  AFTER = {
    wiese: 's_schnitt',
    bambus: 's_bambus',
    pfeiler: { dorf: 's_pfeiler', riss: 'r_pfeiler', frei: 'f_pfeiler' },
    tore: { dorf: 's_tor2', riss: 'r_tore', frei: 'f_tore' },
  },
  SAY = { rat: 'f_rat', pakt: 'r_pakt' },
  MASTER_POINTS = 2,
  GOAL = { licht1: 'licht', licht2: 'licht', rennen: 'start', nacht: 'heim' },
  VILLAGERS = ['maren', 'fischer', 'baecker'],
  JUN_PACE = 16,
  STRIKE = 3.4,
  LIGHT = 13;
export function createStory({
  S,
  state,
  foes,
  keeper,
  arena,
  solids,
  cast,
  props,
  shadows,
  fight,
  fx,
  sound,
  spirits,
  companions,
  free,
  say,
  wait,
  until,
  put,
  get,
  keep,
  g,
  quest: questOf,
}) {
  const A = {
      busy: false,
      goal: null,
      phase: null,
      race: null,
      duel: false,
      ally: false,
      seen: new Set(),
      bark: null,
      barkWait: 3,
      light: 6,
    },
    v = new THREE.Vector3();
  let stop = null,
    halt = null;
  const fresh = () => {
      halt = new Promise((_, no) => {
        stop = () => no(CANCEL);
      });
      halt.catch(() => {});
    },
    live = (p) => Promise.race([p, halt]);
  fresh();
  const path = () => get().path ?? 'dorf',
    steps = () => stepsOf(path()),
    count = () => steps().length,
    scene = (i) => stageOf(i, get().fate, path(), get().ende),
    choose = async (key, options) => {
      A.busy = true;
      return live(
        g.ask(
          T.choose[key],
          options.map((k) => [k, ...T.choose[k]]),
        ),
      );
    };
  const far = (o) => Math.hypot(o.x - S.pos.x, o.z - S.pos.z),
    spotAt = (s) => ({ ...s, y: solids.ground(s.x, s.z) }),
    goal = (key, at = null) => {
      A.goal = { key, at: at && (at.y === undefined ? spotAt(at) : at) };
    },
    pause = (t) => live(wait(t)),
    when = (f) => {
      const mine = halt;
      return live(until(() => mine !== halt || f()));
    };
  async function talk(key) {
    if (A.seen.has(key)) return;
    A.busy = true;
    await live(say(key));
    A.seen.add(key);
  }
  const calm = () =>
    free() && S.state === 'ground' && !questOf().A.rift && !questOf().A.camp && !foes.fighting && !questOf().A.mark;
  async function arrive(s, spot = SPOT[s.spot]) {
    A.busy = false;
    goal(GOAL[s.id] ?? s.id, spot);
    await when(() => far(spot) < s.r && calm());
    A.busy = true;
  }
  const night = () => {
      if (state.side !== MOON) fight.turn();
    },
    gloom = (k) => {
      state.gloomTo = k;
    };
  // ---- Fights
  const crowd = () => foes.pool.some((f) => foes.open(f) || f.mode === 'rise');
  function pack(at, n, body, r = 6) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + 0.5,
        x = at.x + Math.sin(a) * r,
        z = at.z + Math.cos(a) * r;
      foes.spawn([x, solids.ground(x, z), z], { body: body + questOf().level() * TOUGH, yaw: a + Math.PI });
    }
  }
  async function clearPack() {
    await when(() => !crowd());
    const end = state.clock + DECIDE;
    await when(() => !foes.kneeling.length || state.clock > end);
    for (const f of foes.kneeling) foes.leave(f);
    await pause(0.8);
  }
  async function duel(id, spot, body, moves, tone) {
    const p = cast.list[id];
    arena.at = [spot.x, solids.ground(spot.x, spot.z), spot.z];
    arena.r = spot.r;
    keeper.reset();
    A.busy = A.duel = true;
    const f = foes.spawn([p.pos.x, p.pos.y, p.pos.z], {
      who: p.id,
      body: body + questOf().level() * TOUGH_BOSS,
      boss: true,
      yaw: p.yaw,
    });
    Object.assign(f, { auto: true, moves, tone, mute: true });
    g.announce(T.who[id]);
    fight.shake(0.5);
    await when(() => f.mode === 'kneel');
    A.duel = false;
    await pause(1.1);
    return f;
  }
  const decide = (f, key, words = key) => {
    goal('wahl');
    f.keep = true;
    f.labels = { give: T.labels[`${words}Give`], take: T.labels[`${words}Take`] };
    f.mute = false;
    return live(
      new Promise((done) => {
        f.onChoice = done;
      }),
    ).then((which) => {
      keep({ fate: { ...get().fate, [key]: which } });
      return which;
    });
  };
  const swallow = (id) => {
      const p = cast.list[id].foe;
      v.copy(p.pos).setY(p.pos.y + 1);
      fx.burst(v, { n: 46, color: LIGHT_COLORS.foe.swallowSpark, speed: 4, up: 7, g: -1, life: 1.5 });
      cast.back(id);
      cast.away(id);
    },
    vanish = (...ids) => {
      for (const id of ids) {
        const p = cast.list[id];
        v.copy(p.pos).setY(p.pos.y + 1);
        fx.burst(v, { n: 34, color: LIGHT_COLORS.foe.summonSpark, speed: 4, up: 6, g: 1, life: 1.1 });
        fx.ring(v, 3, LIGHT_COLORS.foe.summonRing, { life: 0.6 });
        cast.away(id);
      }
      sound.play('shadow');
    };
  const enter = (id, x, z, yaw) => {
      cast.place(id, x, z, yaw);
      cast.poof(cast.list[id]);
    },
    facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  // ---- Race
  async function race() {
    const { line } = props,
      jun = cast.place(
        'jun',
        line[0][0] + 1.6,
        line[0][1] + 1.2,
        facing({ x: line[0][0], z: line[0][1] }, { x: line[12][0], z: line[12][1] }),
      );
    put({ at: [line[0][0] - 1.4, solids.top(line[0][0] - 1.4, line[0][1], 9), line[0][1]], yaw: jun.yaw });
    props.rings(true);
    S.frozen = true;
    for (const [i, t] of T.count.entries()) {
      if (i === 3) break;
      g.banner(t);
      sound.play('ring', { n: 0 });
      await pause(0.75);
    }
    S.frozen = false;
    sound.play('ring', { n: 5 });
    g.banner(T.count[3]);
    g.tip('rennen', 5);
    goal('rennen', SPOT.ziel);
    const r = (A.race = { jun: 0, me: 0, won: null });
    await when(() => r.won !== null && far(SPOT.ziel) < 9);
    const { won } = r;
    endRace();
    if (won) questOf().gain(40);
    await pause(0.5);
    await when(() => S.state === 'ground');
    return won;
  }
  function endRace() {
    A.race = null;
    props.rings(false);
    g.banner(null);
    cast.list.jun.speed = 0;
  }
  function raceTick(dt) {
    const r = A.race,
      { line } = props,
      end = line.length - 4;
    let best = 28;
    for (let i = Math.max(0, r.me - 8); i < Math.min(line.length, r.me + 45); i++) {
      const d = Math.hypot(line[i][0] - S.pos.x, line[i][1] - S.pos.z);
      if (d < best) {
        best = d;
        r.me = i;
      }
    }
    const p = cast.list.jun,
      pace = r.jun < end ? JUN_PACE + clamp((r.me - r.jun) / 10, -2.2, 2.4) : 0;
    p.speed = damp(p.speed, pace, 3, dt);
    r.jun = Math.min(end, r.jun + p.speed * dt);
    const i = Math.floor(r.jun),
      u = r.jun - i,
      a = line[i],
      b = line[Math.min(line.length - 1, i + 1)],
      c = line[Math.min(line.length - 1, i + 4)];
    p.pos.x = a[0] + (b[0] - a[0]) * u;
    p.pos.z = a[1] + (b[1] - a[1]) * u;
    p.pos.y = damp(p.pos.y, Math.max(-0.9, solids.top(p.pos.x, p.pos.z, p.pos.y + 1.6)), 16, dt);
    if (c !== a) p.yaw = Math.atan2(c[0] - p.pos.x, c[1] - p.pos.z);
    if (r.won === null) {
      if (far(SPOT.ziel) < 9) r.won = true;
      else if (r.jun >= end) r.won = false;
      if (r.jun > 25) g.banner(r.me >= r.jun ? T.tips.vorn : T.tips.hinten);
    }
    const hit = props.pass(S.pos);
    if (hit) {
      state.runTime = 2;
      state.flow = 1;
      fx.ring(hit, 5, GOLD, { life: 0.5, flat: false });
      r.rings = (r.rings ?? 0) + 1;
      sound.play('ring', { n: r.rings - 1 });
    }
  }
  // ---- The steps
  const ACTION = {
    async intro() {
      if (!get().met) {
        await pause(2.6);
        await talk('s_intro');
        keep({ met: true });
      }
      A.busy = false;
      g.tip('start', 7);
      goal('shrine', g.shrine('klippe'));
      await when(() => get().shrines.includes('klippe'));
      await pause(2);
      await when(calm);
    },
    async dorf(s) {
      await arrive(s, { ...SPOT.platz });
      await talk('s_dorf');
    },
    async rennen(s) {
      await arrive(s);
      const won = await race();
      await talk(won ? 's_sieg' : 's_verloren');
    },
    async pim(s) {
      await arrive(s);
      await talk('s_pim0');
      goal('pim');
      pack(SPOT.pim, 3, 26, 7);
      await clearPack();
      await talk('s_pim');
    },
    async probe(s) {
      await arrive(s);
      await talk('s_probe');
      goal('duell');
      await duel(
        'jun',
        SPOT.probe,
        88,
        [
          ['slash', 'fan', 'leap'],
          ['slash', 'leap', 'slash', 'fan'],
        ],
        SILVER,
      );
      const jun = cast.back('jun');
      await talk('s_keiner');
      const a = facing(S.pos, jun.pos);
      enter('vesper', jun.pos.x + Math.sin(a) * 2.6 + 1.4, jun.pos.z + Math.cos(a) * 2.6, a + Math.PI);
      gloom(0.8);
      await talk('s_vesper0');
      const way = await choose('weg', ['dorf', 'riss', 'frei']);
      keep({ path: way });
      if (way === 'riss') {
        await talk('r_geh');
        vanish('vesper');
      } else vanish('vesper', 'jun');
      gloom(0);
      await pause(0.7);
      if (way !== 'riss') await talk('s_pfeiler0');
      if (way === 'frei') await talk('f_geh');
      vanish('oda');
    },
    async nacht(s) {
      A.busy = false;
      goal('heim', SPOT.nord);
      await when(() => far(SPOT.nord) < 150 && free());
      night();
      gloom(1);
      await arrive(s);
      await talk('s_nacht');
      goal('nacht');
      if (A.phase !== 'oda') {
        pack(SPOT.nord, 3, 34, 6.5);
        await clearPack();
        pack(SPOT.nord, 4, 34, 6.5);
        await clearPack();
        A.phase = 'oda';
      }
      const { x, z } = SPOT.nord;
      if (!A.seen.has('s_oda2')) {
        enter('vesper', x + 1, z - 6.5, 0);
        cast.place('oda', x - 0.6, z - 3.4, Math.PI);
        await talk('s_oda1');
        state.ink = 0.14;
        sound.play('chapter');
        vanish('vesper');
      }
      cast.place('oda', x, z - 4, 0);
      cast.echo(true);
      fx.ring(v.copy(cast.list.oda.pos).setY(cast.list.oda.pos.y + 0.3), 7, LIGHT_COLORS.rift.glow, { life: 1 });
      await talk('s_oda2');
      goal('odaEcho');
      const f = await duel(
          'oda',
          SPOT.nord,
          112,
          [
            ['fan', 'leap', 'rain'],
            ['leap', 'fan', 'slash', 'rain'],
          ],
          LIGHT_COLORS.rift.glow,
        ),
        which = await decide(f, 'oda');
      await pause(0.5);
      if (which === 'give') {
        cast.back('oda');
        cast.echo(false);
        fx.ring(v.copy(f.pos).setY(f.pos.y + 0.4), 9, GOLD, { life: 1 });
        gloom(0);
        await talk('s_odaHeil');
      } else {
        swallow('oda');
        cast.echo(false);
        await talk('s_odaLeer');
      }
      gloom(0);
      await talk('s_spur');
    },
    async gipfel(s) {
      await arrive(s);
      await talk('s_gipfel');
      goal('duell');
      await duel(
        'jun',
        SPOT.gipfel,
        150,
        [
          ['slash', 'leap', 'fan'],
          ['slash', 'rain', 'slash', 'leap'],
        ],
        SILVER,
      );
      const jun = cast.back('jun', 'Fixing_Kneeling');
      await talk('s_gipfel2');
      const a = facing(jun.pos, S.pos) + 2.4;
      enter('vesper', jun.pos.x + Math.sin(a) * 2.3, jun.pos.z + Math.cos(a) * 2.3, facing(jun.pos, S.pos));
      gloom(0.8);
      await talk('s_gipfel3');
      vanish('vesper', 'jun');
      gloom(0);
      await pause(0.6);
    },
    async rand(s) {
      await arrive(s);
      await talk(get().fate.oda === 'take' ? 's_randLeer' : 's_rand');
    },
    // ---- The path with Jun
    async raub(s) {
      await arrive(s);
      await talk('r_raub');
      goal('raub');
      const f = await duel(
          'oda',
          SPOT.nord,
          105,
          [
            ['fan', 'slash', 'leap'],
            ['slash', 'fan', 'leap', 'rain'],
          ],
          GOLD,
        ),
        which = await decide(f, 'oda', 'raub');
      await pause(0.5);
      if (which === 'give') {
        cast.back('oda', 'Fixing_Kneeling');
        await talk('r_raubGive');
      } else {
        swallow('oda');
        await talk('r_raubTake');
      }
    },
    // ---- The hero's own path: the masters of the old houses
    async mira(s) {
      await master(
        s,
        'mira',
        120,
        [
          ['fan', 'slash', 'fan'],
          ['rain', 'fan', 'slash', 'fan'],
        ],
        LIGHT_COLORS.tone.ember,
      );
    },
    async goran(s) {
      await master(
        s,
        'goran',
        165,
        [
          ['leap', 'leap', 'fan'],
          ['leap', 'rain', 'leap', 'cut'],
        ],
        LIGHT_COLORS.tone.amber,
      );
    },
    async grund() {
      A.busy = false;
      goal('grund', SPOT.grund);
      await when(() => (questOf().A.hold || (get().rifts.includes('krater') && far(SPOT.grund) < 14)) && free());
      A.busy = true;
      await FINALE[path()](SPOT.grund);
    },
  };
  async function master(s, id, body, moves, tone) {
    cast.away('gast');
    await arrive(s);
    cast.guest(id);
    const [x, , z] = cast.near(S.yaw, 4.5);
    enter(id, x, z, facing({ x, z }, S.pos));
    await talk(`f_${id}0`);
    goal('meister');
    await duel(id, SPOT[s.spot], body, moves, tone);
    cast.back(id);
    await talk(`f_${id}1`);
    vanish(id);
    const taught = MASTER_POINTS * (['mira', 'goran'].indexOf(id) + 1);
    if (get().extra < taught) {
      keep({ extra: taught });
      g.points();
    }
  }
  const finish = async (which) => {
      keep({ ende: which, story: count() });
      shade();
      cast.stage(scene(count()));
      A.busy = false;
      await live(g.ending(which));
    },
    home = (jun) =>
      spirits.send(
        v
          .copy(S.pos)
          .setY(S.pos.y + 1)
          .clone(),
        jun.pos.clone().setY(jun.pos.y + 1),
        LIGHT_COLORS.tone.pale,
      ),
    toCliff = (key) =>
      live(
        g.curtain(() => {
          put({ at: g.cliff(), yaw: Math.PI });
          cast.stage(scene(count()));
        }),
      ).then(() => talk(key));
  const FINALE = {
    async riss({ x, z }) {
      enter('vesper', x, z - 7, 0);
      if (!A.phase) A.phase = await choose('pakt', ['sturz', 'naht']);
      if (A.phase === 'naht') {
        await talk('r_naht0');
        goal('duell');
        await duel(
          'jun',
          SPOT.grund,
          170,
          [
            ['slash', 'fan', 'slash', 'leap'],
            ['slash', 'cut', 'slash', 'rain'],
          ],
          SILVER,
        );
        cast.back('jun', 'Fixing_Kneeling');
        await talk('r_naht1');
        questOf().close();
        await live(
          g.curtain(() => {
            keep({ ende: 'naht', story: count() });
            cast.stage(scene(count()));
            shade();
          }),
        );
        return finish('naht');
      }
      await talk('r_sturz0');
      goal('vesper');
      A.ally = true;
      const f = await duel(
        'vesper',
        SPOT.grund,
        230,
        [
          ['cut', 'fan', 'leap'],
          ['cut', 'leap', 'cut', 'rain'],
        ],
        LIGHT_COLORS.tone.red,
      );
      A.ally = false;
      const which = await decide(f, 'vesper');
      await pause(0.4);
      if (which === 'give') {
        cast.back('vesper', 'Fixing_Kneeling');
        await pause(1.2);
        vanish('vesper');
      } else swallow('vesper');
      questOf().close();
      home(cast.list.jun);
      keep({ fate: { ...get().fate, jun: 'give' } });
      shade();
      await talk('r_sturz1');
      return finish('sturz');
    },
    async frei({ x, z }) {
      ['oda', 'maren', 'fischer', 'baecker'].forEach((id, i) => {
        if (get().fate[id] === 'take') return;
        const a = Math.PI + (i - 1.5) * 0.55,
          px = x + Math.sin(a) * -13,
          pz = z - Math.cos(a) * 13;
        enter(id, px, pz, facing({ x: px, z: pz }, { x, z }));
      });
      enter('jun', x + 2, z - 5, facing({ x: x + 2, z: z - 5 }, S.pos));
      await talk('f_jun');
      if (!A.phase) A.phase = await choose('schere', ['teilen', 'duell']);
      let which = 'give';
      if (A.phase === 'duell') {
        goal('duell');
        const f = await duel(
          'jun',
          SPOT.grund,
          165,
          [
            ['slash', 'fan', 'slash', 'leap'],
            ['slash', 'cut', 'slash', 'rain'],
          ],
          SILVER,
        );
        which = await decide(f, 'jun');
        await pause(0.5);
      } else keep({ fate: { ...get().fate, jun: 'give' } });
      questOf().close();
      if (which === 'take') {
        swallow('jun');
        shade();
        await talk('s_endTake');
        return finish('dorfBoese');
      }
      if (A.phase === 'duell') cast.back('jun');
      home(cast.list.jun);
      shade();
      await talk('f_teilen');
      return finish('frei');
    },
    async dorf({ x, z }) {
      if (A.phase !== 'jun') {
        enter('vesper', x, z - 7, 0);
        await talk('s_vesper');
        goal('vesper');
        const f = await duel(
            'vesper',
            SPOT.grund,
            190,
            [
              ['cut', 'fan', 'leap'],
              ['cut', 'leap', 'cut', 'rain'],
            ],
            LIGHT_COLORS.tone.red,
          ),
          which = await decide(f, 'vesper');
        await pause(0.4);
        if (which === 'give') {
          cast.back('vesper', 'Fixing_Kneeling');
          await talk('s_vesperGive');
          vanish('vesper');
        } else {
          swallow('vesper');
          await talk('s_vesperTake');
        }
        A.phase = 'jun';
      }
      enter('jun', x + 2, z - 5, facing({ x: x + 2, z: z - 5 }, S.pos));
      await talk('s_jun');
      goal('duell');
      const f = await duel(
          'jun',
          SPOT.grund,
          150,
          [
            ['slash', 'fan', 'slash', 'leap'],
            ['slash', 'cut', 'slash', 'rain'],
          ],
          SILVER,
        ),
        which = await decide(f, 'jun');
      await pause(0.5);
      const good = which === 'give';
      questOf().close();
      if (good) {
        home(cast.back('jun'));
        shade();
        await talk('s_endGive');
        keep({ ende: 'dorfGut', story: count() });
        await toCliff('s_klippe');
      } else {
        swallow('jun');
        shade();
        await talk('s_endTake');
      }
      return finish(good ? 'dorfGut' : 'dorfBoese');
    },
  };
  /** Places where there is only talking. */
  const visit = async (s) => {
    await arrive(s);
    await talk(SAY[s.id] ?? `s_${s.id}`);
  };
  async function rift(s) {
    const r = RIFTS.find((q) => q.id === s.rift);
    A.busy = false;
    goal('rift', { x: r.x, z: r.z, y: r.y });
    await when(() => get().rifts.includes(s.rift));
    await pause(1.8);
    await when(calm);
    const after = AFTER[s.id];
    await talk(after?.[path()] ?? after);
  }
  /** Who casts how many shadows tells how far the story has come. */
  function shade() {
    const { jun } = get().fate,
      none = get().ende === 'naht';
    shadows[0].on = jun !== 'give' && !none;
    g.ownShadow(!none);
    shadows[1].on = jun === 'take';
    cast.shadow('jun', jun === 'give');
  }
  async function run() {
    let act = -1;
    while (get().story < count()) {
      const i = get().story,
        s = steps()[i];
      cast.echo(false);
      A.ally = false;
      cast.stage(scene(i));
      shade();
      props.lanterns(i >= stepIndex('licht1'));
      if (s.act !== act && s.id !== 'rennen') {
        act = s.act;
        g.act(act);
      }
      try {
        await (ACTION[s.id] ?? (s.rift ? rift : visit))(s);
        keep({ story: Math.max(get().story, i + 1) });
        A.phase = null;
        A.seen.clear();
      } catch (e) {
        if (e !== CANCEL) throw e;
        await wait(0.3);
        await until(() => S.down <= 0);
      }
      A.busy = false;
    }
    A.goal = null;
    cast.stage(scene(count()));
    shade();
    props.lanterns(true);
  }
  // ---- Companions in combat and voices in the village
  function help(dt) {
    if (!foes.fighting || (A.duel && !A.ally) || S.frozen || S.down > 0) return;
    for (const p of cast.team()) {
      if (p.id === 'jun') {
        p.strike -= dt;
        const t = p.strike < 0 && !p.hop && foes.nearest(S.pos, 24);
        if (!t) continue;
        p.strike = STRIKE;
        const a = Math.atan2(p.pos.x - t.pos.x, p.pos.z - t.pos.z);
        cast.jump(p, [t.pos.x + Math.sin(a) * 1.5, t.pos.y, t.pos.z + Math.cos(a) * 1.5], 0.36, 1.5);
        p.hop.done = () => {
          if (!foes.open(t)) return;
          p.clip = 'Punch_Cross';
          wait(0.45).then(() => {
            p.clip = null;
          });
          fx.arc(v.copy(t.pos).setY(t.pos.y + 1.2), p.yaw, 0.4, 2, SILVER);
          fight.struck(
            t,
            { side: t.rules.body > 0 ? SUN : MOON, dmg: 8, both: true, push: 5 },
            { x: t.pos.x - p.pos.x, z: t.pos.z - p.pos.z },
          );
        };
      }
      if (p.id === 'pim') {
        A.light -= dt;
        if (A.light > 0) continue;
        A.light = LIGHT;
        fight.heal(14);
        fx.ring(v.copy(p.pos).setY(p.pos.y + 1), 11, LIGHT_COLORS.lightRing, { life: 0.8 });
        const t = foes.nearest(p.pos, 11);
        if (t && !t.boss) foes.stun(t, 1.5);
      }
    }
  }
  function voices(dt) {
    A.barkWait -= dt;
    if (A.bark && A.barkWait < 0) {
      A.bark = null;
      A.barkWait = 3 + Math.random() * 4;
    }
    if (!free() || foes.fighting || A.race) {
      A.bark = null;
      return;
    }
    const mood = moodOf(get().story, get().fate, path(), get().ende);
    for (const id of VILLAGERS) {
      const p = cast.list[id];
      if (p.mode !== 'stand') continue;
      const d = p.pos.distanceTo(S.pos);
      if (d > 12) continue;
      const to = Math.atan2(S.pos.x - p.pos.x, S.pos.z - p.pos.z);
      p.face = ['warm', 'nacht', 'still'].includes(mood) ? to : to + Math.PI * (d < 7 ? 0.8 : 0.45);
      p.mood =
        mood === 'warm'
          ? { happy: 0.6 }
          : mood === 'still'
            ? {}
            : mood === 'kalt'
              ? { angry: 0.5 }
              : { surprised: 0.6 };
      if (!A.bark && A.barkWait < 0 && d < 9 && !A.busy) {
        const list = T.barks[mood];
        A.bark = { p, text: list[Math.floor(Math.random() * list.length)] };
        A.barkWait = 3.4;
      }
    }
  }
  return {
    A,
    run,
    get step() {
      return steps()[get().story]?.id ?? 'frei';
    },
    get rift() {
      return openRift(get().story, path());
    },
    get skipWaves() {
      return !!A.phase;
    },
    goal: () => A.goal,
    async before(r) {
      for (const key of BEFORE[r.id] ?? [])
        if (!A.seen.has(key)) {
          await say(key);
          A.seen.add(key);
        }
    },
    /** The hero has fallen or travelled: abort the current step. */
    reset() {
      if (get().story >= count()) return;
      A.busy = A.duel = A.ally = false;
      endRace();
      S.frozen = false;
      for (const id of ['jun', 'oda', 'vesper', 'gast']) if (cast.busy(cast.list[id])) cast.back(id);
      gloom(0);
      stop();
      fresh();
    },
    /** Given back at the shrine: whoever was devoured comes home. */
    async undo() {
      const f = get().fate,
        id = ['oda', 'jun', 'vesper'].find((k) => f[k] === 'take');
      if (!id) return;
      keep({ fate: { ...f, [id]: 'give' } });
      if (get().story >= count()) {
        cast.stage(scene(count()));
        shade();
      } else if (id === 'oda' && !A.busy) {
        const at = scene(get().story).oda;
        if (Array.isArray(at)) cast.place('oda', ...at);
      }
      if (id !== 'vesper') await say(`s_${id}Zurueck`);
    },
    update(dt) {
      if (A.race) raceTick(dt);
      help(dt);
      voices(dt);
      void companions;
    },
  };
}
