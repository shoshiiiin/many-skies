import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, NODES, SLOTS, reset, learn, canLearn, pointsLeft, assign, cleanSkills } from '../src/island/skills.js';
import { LEGENDS, SELF, unlocked } from '../src/island/legends.js';
import { roll, total, giftsOf, cleanItem, WEAR, STATS, RARE } from '../src/island/loot.js';
import { cleanFigure, randomFigure, address, shadeOf, FIGURE } from '../src/island/look.js';
import { stick, read, kindOf, nearest } from '../src/island/pad.js';
import { WORLD_TEXTS } from '../src/island/texts.js';
import { makeRandom } from '../src/noise.js';
import { ICONS } from '../src/island/icons.js';
const T = WORLD_TEXTS.de,
  rich = (home = 'schatten') => ({ level: 60, rifts: 5, extra: 0, ...reset(home) });

test('Every skill has a name, a symbol and a reachable path', () => {
  let w = rich();
  for (let i = 0; i < 40; i++) for (const id of Object.keys(NODES)) w = learn(id, w);
  assert.equal(w.learned.length, Object.keys(NODES).length);
  for (const id of w.learned) {
    assert.equal(T.skills[id].length, 2);
    assert.ok(ICONS.includes(id), id);
  }
});
test('All six houses are open to every origin', () => {
  for (const home of Object.keys(HOUSES))
    for (const h of Object.values(HOUSES)) {
      const w = rich(home);
      assert.ok(w.learned.includes(h.nodes[0].id) || canLearn(h.nodes[0].id, w));
    }
});
test('Nothing is learned without points or without the prerequisite', () => {
  const poor = { level: 1, rifts: 0, extra: 0, ...reset('glut') };
  assert.equal(pointsLeft(poor), 0);
  assert.equal(learn('feuer', poor), poor);
  assert.equal(canLearn('stern', rich()), false);
});
test('Learning costs exactly the price in points and resetting gives them back', () => {
  const w = rich(),
    n = learn('feuer', learn('glutauge', w));
  assert.equal(pointsLeft(w) - pointsLeft(n), NODES.feuer.cost + NODES.glutauge.cost);
  assert.equal(pointsLeft({ ...n, ...reset('schatten') }), pointsLeft(w));
});
test('Active skills go to free slots, reassigning swaps', () => {
  const w = learn('schritt', rich());
  assert.deepEqual(w.bar, ['doppel', 'schritt', null, null]);
  assert.deepEqual(assign(w.bar, 0, 'schritt'), ['schritt', 'doppel', null, null]);
});
test('Unknown and duplicate entries are dropped from the skills', () =>
  assert.deepEqual(
    cleanSkills({ home: 'glut', learned: ['feuer', 'constructor'], bar: ['feuer', 'feuer', 'glutauge', 'stern'] }),
    { home: 'glut', learned: ['glutauge', 'feuer'], bar: ['feuer', null, null, null] },
  ));
test('Every legend has four active skills and passive gifts', () => {
  for (const f of Object.values(LEGENDS)) {
    assert.equal(f.bar.length, SLOTS);
    assert.ok(f.bar.every((k) => NODES[k]?.aktiv));
    assert.ok(f.gifts.every((k) => NODES[k] && !NODES[k].aktiv));
  }
  assert.deepEqual(unlocked({ forms: ['mira'] }), [SELF, 'mira']);
});
test('Loot is always valid and chests are never empty', () => {
  const r = makeRandom(3);
  for (let i = 0; i < 400; i++) {
    const item = roll('truhe', 1 + (i % 20), r);
    assert.deepEqual(cleanItem(item), item);
    assert.equal(Object.keys(item.stats).length, item.rare + 1);
    assert.equal(!!item.gift, item.rare === 3);
  }
});
test('Bosses give better loot than echoes', () => {
  const mean = (s) => {
      const r = makeRandom(9);
      let n = 0,
        sum = 0;
      for (let i = 0; i < 3000; i++) {
        const it = roll(s, 5, r);
        if (it) {
          n++;
          sum += it.rare;
        }
      }
      return [n, sum / n];
    },
    [ne, e] = mean('echo'),
    [nb, b] = mean('boss');
  assert.ok(nb > ne * 3 && b > e * 1.4);
});
test('Equipped items add up', () => {
  const a = { slot: 'faust', rare: 0, stats: { kraft: 5 } },
    b = { slot: 'stirn', rare: 3, stats: { kraft: 7, ruhe: 2 }, gift: 'rinde' },
    sum = total({ faust: a, stirn: b, schal: null });
  assert.deepEqual([sum.kraft, sum.ruhe, sum.mond], [12, 2, 0]);
  assert.deepEqual(giftsOf({ faust: a, stirn: b }), ['rinde']);
  assert.equal(WEAR.length, 4);
  assert.equal(RARE.length, T.rare.length);
  assert.deepEqual(Object.keys(STATS), Object.keys(T.stat));
});
test('Random characters are allowed characters', () => {
  const r = makeRandom(5);
  for (let i = 0; i < 50; i++) {
    const f = randomFigure(r);
    assert.deepEqual(cleanFigure(f), f);
  }
  assert.deepEqual(cleanFigure(null), FIGURE);
  assert.equal(shadeOf('#ffffff', 0.5), '#808080');
});
test('The form of address inserts the right word', () => {
  assert.equal(address('{Sie|Er} rennt mit {ihr|ihm}.', 'er'), 'Er rennt mit ihm.');
  assert.equal(address('{Sie|Er} rennt.', 'sie'), 'Sie rennt.');
  assert.equal(address('Hallo {name}', 'er'), 'Hallo {name}');
});
const pad = (o) => ({ id: '', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array(17).fill({ value: 0 }), ...o }),
  down = (...i) => Array.from({ length: 17 }, (_, k) => ({ value: i.includes(k) ? 1 : 0 }));
test('The dead zone swallows jitter, full deflection stays one', () => {
  assert.deepEqual(stick(0.1, 0.05), [0, 0]);
  assert.ok(Math.abs(Math.hypot(...stick(0, -1)) - 1) < 1e-9);
  assert.deepEqual(stick(NaN, 1), [0, 0]);
});
test('Standard layout: buttons and triggers are read', () => {
  const s = read(pad({ buttons: down(0, 6, 12), axes: [0, -1, 0.5, 0] }));
  assert.ok(s.down.a && s.down.lt && s.down.up && !s.down.b);
  assert.equal(s.left[1], -1);
  assert.ok(s.right[0] > 0);
});
test('Without standard layout: A stays A, the d-pad comes from the hat', () => {
  const s = read(pad({ mapping: '', buttons: down(0, 6), axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, -1] }));
  assert.ok(s.down.a && s.down.lb && s.down.up && !s.down.down);
});
test('Controllers are recognized by name', () => {
  assert.equal(kindOf('Xbox Wireless Controller (Vendor: 045e)'), 'xbox');
  assert.equal(kindOf('Wireless Controller (Vendor: 054c)'), 'ps');
  assert.equal(kindOf('Luna Controller'), 'luna');
  assert.equal(kindOf('irgendwas'), 'xbox');
});
test('In the menu you move to the next field in that direction', () => {
  const l = [
    { x: 0, y: 100 },
    { x: 90, y: 40 },
    { x: 300, y: 5 },
    { x: 0, y: -50 },
  ];
  assert.equal(nearest({ x: 0, y: 0 }, l, 1, 0), l[1]);
  assert.equal(nearest({ x: 0, y: 0 }, l, 0, 1), l[1]);
  assert.equal(nearest({ x: 0, y: 0 }, l, 0, -1), l[3]);
  assert.equal(nearest({ x: 0, y: 0 }, [], 1, 0), null);
});
