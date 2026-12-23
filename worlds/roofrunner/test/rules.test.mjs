import { toLocal } from '../src/rpg/clips.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSoul, deed, sideOf, stageOf, keepScar, mood, makeUp } from '../src/rpg/soul.js';
import { stats, cleanTech, FIRST, BODIES, SPIRITS } from '../src/rpg/tech.js';
import { newFoe, strike, strikeBoth, isDown, gain, might, guard, SUN, MOON } from '../src/rpg/rules.js';
import { clean, fresh, load, write } from '../src/rpg/save.js';
import { TEXTS } from '../src/chapter/texts.js';
const at = (value) => ({ ...newSoul(), value, peak: value });
test('Deeds lead to the final form on both sides and no further', () => {
  let a = newSoul(),
    b = newSoul();
  for (let i = 0; i < 20; i++) {
    a = deed(a, { amount: 9 });
    b = deed(b, { amount: -9 });
  }
  assert.deepEqual([a.value, stageOf(a.value), sideOf(a.value)], [100, 4, 'einklang']);
  assert.deepEqual([b.value, stageOf(b.value), sideOf(b.value)], [-100, 4, 'finsternis']);
});
test('A turn reports the side left behind exactly once', () => {
  let s = deed(at(-50), { amount: 40 });
  assert.equal(s.turning, 'finsternis');
  s = keepScar(s, 'r');
  s = deed(s, { amount: 5 });
  assert.equal(s.turning, null);
  assert.equal(s.scar, 'r');
});
test('Small excursions leave no scar', () => assert.equal(deed(at(-20), { amount: 30 }).turning, null));
test('People remember and forgive after amends are made', () => {
  const s = deed(newSoul(), { amount: -6, who: 'haru' });
  assert.equal(mood(s, 'haru'), 'angst');
  assert.equal(mood(makeUp(s, 'haru', 4), 'haru'), 'fremd');
});
test('Sun hits only the body, moon only the mind', () => {
  let f = newFoe(30);
  f = strike(f, SUN, 50).foe;
  assert.deepEqual([f.body, f.mind], [0, 30]);
  assert.equal(strike(f, SUN, 10).dealt, 0);
  assert.equal(isDown(f), false);
  f = strike(f, MOON, 30).foe;
  assert.equal(isDown(f), true);
});
test('Hits do not mutate the old enemy', () => {
  const f = Object.freeze(newFoe(30));
  strike(f, SUN, 5);
  assert.equal(f.body, 30);
});
test('A technique hits both halves', () => {
  const r = strikeBoth(newFoe(100), MOON, 50);
  assert.deepEqual([r.foe.mind, r.foe.body, r.dealt], [50, 70, 80]);
});
test('Switching sides grants double energy, strikes into thin air grant none', () => {
  assert.ok(Math.abs(gain(0, 1, 5) - 2 * gain(0, 9, 5)) < 1e-9);
  assert.equal(gain(0.4, 0, 0), 0.4);
  assert.equal(gain(0.99, 0, 5), 1);
});
test('Both paths pay off differently', () => {
  assert.ok(might(at(-50)) > might(at(50)));
  assert.ok(guard(at(50)) < guard(at(-50)));
  assert.equal(might(newSoul()), 1);
});
test('Every combination of body and mind yields a usable technique', () => {
  const seen = new Set();
  for (const body of Object.keys(BODIES))
    for (const spirit of Object.keys(SPIRITS)) {
      const s = stats({ body, spirit });
      assert.ok(s.damage > 0 && s.radius > 0);
      seen.add(JSON.stringify(s));
    }
  assert.equal(seen.size, 9);
  assert.equal(cleanTech({ body: 'constructor', spirit: 'drache' }), null);
  assert.equal(cleanTech({ ...FIRST, name: 'x'.repeat(99) }).name.length, 18);
});
test('A save survives saving, junk is dropped', () => {
  const m = new Map(),
    store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) },
    s = { ...fresh(), step: 3, taken: 2, tech: { ...FIRST, name: 'Glutfeder' } };
  write(store, s);
  assert.deepEqual(load(store), s);
  const c = clean({
    look: { name: '<b>Mo</b>', outfit: 'url(x)' },
    tech: { body: 'x' },
    soul: { value: 1e9 },
    step: -4,
    taken: 'viel',
  });
  assert.equal(c.look.outfit, 'teich');
  assert.ok(!c.look.name.includes('<'));
  assert.deepEqual([c.tech, c.taken, c.soul.value, c.step], [null, 0, 100, 0]);
  m.set('dachlaeufer.rpg.2', '{kaputt');
  assert.equal(load(store), null);
});
test('German and English have the same texts', () => {
  const keys = (o, p = '') =>
    Object.entries(o)
      .flatMap(([k, v]) =>
        Array.isArray(v) ? [`${p}${k}#${v.length}`] : v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [p + k],
      )
      .sort();
  assert.deepEqual(keys(TEXTS.de), keys(TEXTS.en));
});
test('toLocal converts world rotations relative to the parent joint', () => {
  const s = Math.SQRT1_2 * 32767,
    D = new Int16Array([0, s, 0, s, 0, s, 0, s, 0, 0, 0, 32767]); // parent 90°, child 90° in world space, grandchild 0° in world space
  const L = toLocal(D, [-1, 0, 1], 1).map((v) => Math.round(v / 3276.7));
  assert.deepEqual([...L.slice(0, 4)], [0, 7, 0, 7]);
  assert.deepEqual([...L.slice(4, 8)], [0, 0, 0, 10]);
  assert.deepEqual(
    [...L.slice(8, 12)].map((v) => v + 0),
    [0, -7, 0, 7],
  );
});
