import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, fresh, load, write, openStore, powerOf, levelOf, hardness } from '../src/island/save.js';
import { WORLD_TEXTS } from '../src/island/texts.js';
import { PLACE, RIFTS } from '../src/island/terrain.js';
import { stepsOf, stepIndex, openRift, stageOf, moodOf, PATHS_ALL, FORK, ENDS, SPOT } from '../src/island/steps.js';
import { LEGENDS } from '../src/island/legends.js';

const paths = (o, at = '') =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? paths(v, `${at}${k}.`)
      : [Array.isArray(v) ? `${at}${k}#${v.length}` : at + k],
  );
const T = WORLD_TEXTS.de;

test('German and English have the same texts', () =>
  assert.deepEqual(paths(WORLD_TEXTS.de).sort(), paths(WORLD_TEXTS.en).sort()));
test('Conversations have the same speakers and moods in both languages', () => {
  for (const [k, lines] of Object.entries(T.talk))
    assert.deepEqual(
      lines.map((l) => [l[0], l[2]]),
      WORLD_TEXTS.en.talk[k].map((l) => [l[0], l[2]]),
      k,
    );
});
test('Every speaker has a name', () => {
  for (const lines of Object.values(T.talk)) for (const [who] of lines) assert.ok(who === 'ich' || T.who[who], who);
});
test('Forms of address are complete in every text', () => {
  const all = JSON.stringify(WORLD_TEXTS)
    .match(/\{[^{}"]*\|?[^{}"]*\}/g)
    .filter((s) => s.includes('|'));
  assert.ok(all.length > 10);
  for (const s of all) assert.match(s, /^\{[^{}|]+\|[^{}|]+\}$/);
});
test('Every path starts the same, ends at the great rift and has places and chapters for each step', () => {
  for (const p of PATHS_ALL) {
    const l = stepsOf(p);
    assert.deepEqual(l.slice(0, FORK), stepsOf('dorf').slice(0, FORK));
    assert.equal(l.at(-1).rift, 'krater');
    assert.equal(new Set(l.map((s) => s.id)).size, l.length);
    for (const s of l) {
      if (s.spot) assert.ok(SPOT[s.spot], s.id);
      if (s.rift)
        assert.ok(
          RIFTS.some((r) => r.id === s.rift),
          s.id,
        );
      assert.ok(T.acts.start[s.act] ?? T.acts[p][s.act - T.acts.start.length], `${p} ${s.id}`);
    }
  }
});
test('Every path closes all five rifts exactly once', () => {
  for (const p of PATHS_ALL)
    assert.deepEqual(
      stepsOf(p)
        .filter((s) => s.rift)
        .map((s) => s.rift)
        .sort(),
      RIFTS.map((r) => r.id).sort(),
    );
});
test('Only the rift of the current step is ever open', () => {
  assert.equal(openRift(stepIndex('wiese'), 'dorf'), 'wiese');
  assert.equal(openRift(stepIndex('faden'), 'dorf'), null);
  assert.equal(openRift(99, 'frei'), null);
});
test('Placement and mood apply to every step on every path', () => {
  for (const p of PATHS_ALL)
    for (let i = 0; i <= stepsOf(p).length; i++) {
      assert.ok(stageOf(i, {}, p));
      assert.ok(T.barks[moodOf(i, {}, p)], `${p} ${i}`);
    }
  assert.equal(moodOf(99, {}, 'riss', 'naht'), 'still');
});
test('Every ending has a text', () => {
  for (const e of ENDS) assert.equal(T.endings[e].length, 2);
});
test('Legends come from rifts or steps that exist', () => {
  for (const [k, f] of Object.entries(LEGENDS)) {
    assert.ok(T.forms[k] && T.formLock[k]);
    assert.ok(f.from.rift ? RIFTS.some((r) => r.id === f.from.rift) : stepIndex(f.from.step) >= 0, k);
  }
});
test('A broken save is discarded instead of loaded', () => {
  const s = clean({
    shrines: ['klippe', 'gibtsnicht', 7],
    rifts: 'kaputt',
    cranes: [-4, 1e9, 'x'],
    xp: 'viel',
    last: '<b>',
    story: 500,
    path: 'constructor',
    ende: 'x',
    form: 'mira',
    forms: ['mira', '__proto__'],
    bag: [null, { slot: 'x' }, { slot: 'faust', rare: 9 }],
    worn: { faust: { slot: 'schal', rare: 1, stats: {} } },
    skills: { home: 'toString', learned: ['feuer', 'nix'], bar: ['nix', 'feuer', 'feuer'] },
    figure: { hair: 'url(x)', size: 99, call: 'es' },
    chests: ['a', 3],
    extra: -5,
  });
  assert.ok(s.shrines.every((id) => PLACE[id]));
  assert.deepEqual(
    [s.rifts, s.xp, s.path, s.ende, s.bag, s.worn.faust, s.chests, s.extra],
    [[], 0, null, null, [], null, [3], 0],
  );
  assert.equal(s.story, FORK - 1);
  assert.deepEqual([s.forms, s.form], [['mira'], 'mira']);
  assert.equal(s.skills.home, 'schatten');
  assert.deepEqual(s.skills.bar, [null, 'feuer', null, null]);
  assert.ok(s.figure.size <= 1.18 && s.figure.hair.startsWith('#'));
  assert.equal(s.figure.call, 'sie');
});
test('A fresh save passes validation unchanged', () =>
  assert.deepEqual(clean(JSON.parse(JSON.stringify(fresh()))), fresh()));
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
test('Loading brings you back to the exact place where you stopped', () => {
  const store = memory(),
    here = { x: 351.25, y: 14.5, z: -334, yaw: 1.5 };
  assert.ok(write(store, { ...fresh(), story: 3, here }));
  assert.deepEqual([load(store).here, load(store).story], [here, 3]);
});
test('A place outside the island or with broken numbers is dropped, the rest of the save stays', () => {
  const good = { x: 1, y: 2, z: 3, yaw: 0 };
  for (const here of [
    null,
    'x',
    [],
    {},
    { ...good, x: 5000 },
    { ...good, y: -90 },
    { ...good, z: null },
    { ...good, yaw: '1' },
  ]) {
    const s = clean({ ...fresh(), story: 2, xp: 90, here });
    assert.deepEqual([s.here, s.story, s.xp], [null, 2, 90], JSON.stringify(here));
  }
});
test('Saves from before places were stored still load', () => {
  const { here, ...old } = fresh();
  assert.equal(here, null);
  assert.equal(clean({ ...old, story: 4, shrines: ['klippe'] }).story, 4);
  assert.equal(clean(old).here, null);
});
test('A browser that blocks storage does not stop the game', () => {
  const store = openStore(() => {
    throw new Error('blocked');
  });
  assert.equal(load(store), null);
  assert.equal(write(store, fresh()), false);
});
test('Old saves without a story keep shrines and level', () => {
  const s = clean({ shrines: ['klippe', 'hafen'], rifts: ['wiese'], cranes: [1, 2], xp: 300, met: true });
  assert.deepEqual([s.shrines.length, s.rifts, s.xp, s.story, s.made], [2, [], 300, 0, false]);
});
test('More experience never makes you weaker, and enemies grow more slowly than you do', () => {
  let last = 0;
  for (let xp = 0; xp < 2000; xp += 50) {
    const p = powerOf(xp);
    assert.ok(p >= last);
    last = p;
    assert.ok(hardness(levelOf(xp)) <= p + 1e-9);
  }
});
