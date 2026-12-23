import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bake,
  PLACE,
  RIFTS,
  CAMPS,
  PATHS,
  WATER,
  HALF,
  ISLES,
  WINDS,
  spline,
  plantTrees,
} from '../src/island/terrain.js';
const t0 = performance.now(),
  W = await bake(),
  ms = performance.now() - t0;
test('The island is a valid surface everywhere and sea at the edge', () => {
  assert.ok(W.height.every(Number.isFinite));
  for (let a = 0; a < 6.28; a += 0.1)
    assert.ok(W.ground(Math.cos(a) * (HALF - 10), Math.sin(a) * (HALF - 10)) < WATER - 2);
});
test('Places and arenas are flat and dry', () => {
  for (const p of [...Object.values(PLACE), ...RIFTS])
    for (let a = 0; a < 6.28; a += 0.5) {
      const h = W.ground(p.x + Math.cos(a) * p.r * 0.85, p.z + Math.sin(a) * p.r * 0.85);
      assert.ok(Math.abs(h - p.y) < 0.8, `${p.id ?? ''} ${p.x},${p.z}: ${h} statt ${p.y}`);
    }
});
test('Camps are on land', () => {
  for (const [x, z] of CAMPS) assert.ok(W.ground(x, z) > 0.5, `${x},${z}: ${W.ground(x, z)}`);
});
test('Paths have no wall across them', () => {
  for (const p of PATHS) {
    let last = null;
    for (const [x, z] of spline(p, 2)) {
      const h = W.ground(x, z);
      if (last !== null)
        assert.ok(Math.abs(h - last) < 5.5, `Stufe ${(h - last).toFixed(1)} bei ${x.toFixed(0)},${z.toFixed(0)}`);
      last = h;
    }
  }
});
test('Sky islands float above the rock and can be reached with an updraft', () => {
  for (const [x, y, z] of ISLES) assert.ok(y > W.ground(x, z) + 6);
  assert.ok(WINDS.every(([x, z, , top]) => top > W.ground(x, z) + 20));
});
test('The forest is the same every time and affordable', () => {
  const again = plantTrees(W.ground, W.detail);
  assert.equal(again.length, W.trees.length);
  assert.deepEqual(again[77], W.trees[77]);
  assert.ok(W.trees.length > 3000 && W.trees.length < 12000, String(W.trees.length));
});
test('The world is computed quickly', () => assert.ok(ms < 9000, `${ms.toFixed(0)} ms`));
console.log(`Gelände ${ms.toFixed(0)} ms, ${W.trees.length} Bäume`);
