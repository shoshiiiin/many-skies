// The numbers on the start screens: who is counted, and that a broken counter never gets in the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { count, countLine, serviceFor } from '../assets/counter.js';

const HOME = { hostname: 'shoshiiiin.github.io', search: '' };
const answering =
  (body, ok = true, calls = []) =>
  async (url, options) => {
    calls.push([options.method, new URL(url).pathname]);
    return { ok, json: async () => body };
  };

test('only the real page counts, copies and local work do not', () => {
  assert.ok(serviceFor(HOME).startsWith('https://'));
  assert.equal(serviceFor({ hostname: 'someone-else.github.io', search: '' }), null);
  assert.equal(serviceFor({ hostname: 'localhost', search: '' }), null);
});
test('a visit is reported and answers with both numbers', async () => {
  const calls = [];
  const totals = await count('visit', {
    place: HOME,
    nav: {},
    send: answering({ visits: 7, players: 2 }, true, calls),
  });
  assert.deepEqual([totals, calls], [{ visits: 7, players: 2 }, [['POST', '/visit']]]);
});
test('whoever asks not to be tracked is not counted but sees the numbers', async () => {
  for (const nav of [{ doNotTrack: '1' }, { globalPrivacyControl: true }]) {
    const calls = [];
    assert.ok(await count('play', { place: HOME, nav, send: answering({ visits: 7, players: 2 }, true, calls) }));
    assert.deepEqual(calls, [['GET', '/']]);
  }
});
test('a counter that is down, slow or talks nonsense shows nothing', async () => {
  const down = async () => {
    throw new TypeError('Failed to fetch');
  };
  for (const send of [down, answering({}, false), answering({ visits: '<b>', players: 1 }), answering(null)])
    assert.equal(await count('visit', { place: HOME, nav: {}, send }), null);
});
test('numbers are written the way the language does', () => {
  const totals = { visits: 12345, players: 1 };
  assert.equal(countLine(totals, 'Visits: {visits} · Players: {players}', 'en'), 'Visits: 12,345 · Players: 1');
  assert.equal(countLine(totals, 'Besuche: {visits} · Gespielt: {players}', 'de'), 'Besuche: 12.345 · Gespielt: 1');
});
