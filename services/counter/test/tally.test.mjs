import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createTally, network, MOST_PER_NETWORK } from '../src/tally.js';

/** The storage of a Durable Object, played by Node's own SQLite. */
function storage() {
  const db = new DatabaseSync(':memory:');
  return {
    db,
    exec(query, ...values) {
      const rows = db.prepare(query).all(...values);
      return { toArray: () => rows };
    },
  };
}
const DAY = 86_400_000,
  NOON = Date.UTC(2026, 11, 23, 12);
const guest = (ip = '203.0.113.7', agent = 'Firefox') => ({ ip, agent });

test('starts at zero', () => assert.deepEqual(createTally(storage()).totals(), { visits: 0, players: 0 }));

test('the same person counts once a day, on the next day again', () => {
  const tally = createTally(storage());
  for (let i = 0; i < 5; i++) tally.add('visits', guest(), NOON + i);
  assert.equal(tally.totals().visits, 1);
  tally.add('visits', guest(), NOON + DAY);
  assert.equal(tally.totals().visits, 2);
});

test('visiting and playing are counted apart', () => {
  const tally = createTally(storage());
  tally.add('visits', guest(), NOON);
  assert.deepEqual(tally.add('players', guest(), NOON), { visits: 1, players: 1 });
});

test('two browsers behind one address are two people', () => {
  const tally = createTally(storage());
  tally.add('visits', guest('203.0.113.7', 'Firefox'), NOON);
  tally.add('visits', guest('203.0.113.7', 'Safari'), NOON);
  assert.equal(tally.totals().visits, 2);
});

test('one network cannot push the number up by inventing browsers', () => {
  const tally = createTally(storage());
  for (let i = 0; i < MOST_PER_NETWORK * 3; i++) tally.add('visits', guest('203.0.113.7', `bot ${i}`), NOON);
  assert.equal(tally.totals().visits, MOST_PER_NETWORK);
});

test('unknown things are not counted', () => {
  const tally = createTally(storage());
  assert.throws(() => tally.add('visits; drop table totals', guest(), NOON));
  assert.deepEqual(tally.totals(), { visits: 0, players: 0 });
});

test('addresses are never stored, and nothing about a person survives the day', () => {
  const store = storage(),
    tally = createTally(store);
  tally.add('visits', guest('203.0.113.7', 'Firefox'), NOON);
  const dump = () => JSON.stringify(['day', 'seen', 'totals'].map((t) => store.db.prepare(`SELECT * FROM ${t}`).all()));
  assert.doesNotMatch(dump(), /203\.0\.113|Firefox/);
  tally.forget(NOON + 1000);
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM seen').get().n, 1, 'the running day stays');
  tally.forget(NOON + DAY);
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM seen').get().n, 0);
  assert.equal(store.db.prepare('SELECT count(*) AS n FROM day').get().n, 0);
  assert.equal(tally.totals().visits, 1);
});

test('totals survive a restart', () => {
  const store = storage();
  createTally(store).add('players', guest(), NOON);
  assert.equal(createTally(store).totals().players, 1);
});

test('an IPv6 household is one network, however the address is written', () => {
  assert.equal(network('2001:db8:1:2:aaaa::1'), network('2001:0db8:0001:0002:ffff:1:2:3'));
  assert.notEqual(network('2001:db8:1:2::1'), network('2001:db8:1:3::1'));
  assert.equal(network('2001:db8::1'), '2001:db8:0:0');
  assert.equal(network('203.0.113.7'), '203.0.113.7');
});
