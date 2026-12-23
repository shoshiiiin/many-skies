// The rules of counting. Knows nothing about requests, so the tests can run it with plain SQLite.
import { createHash, randomBytes } from 'node:crypto';

export const KINDS = ['visits', 'players'];
/** Schools and mobile networks share an address, bots invent browsers: more than this per day and network is not counted. */
export const MOST_PER_NETWORK = 25;

/**
 * How much of a hash is kept, in hexadecimal digits. On purpose so little that many thousands of addresses fit every
 * value: even with a restored backup and the key of that day nobody can tell who it was. The price is that about one
 * person in a few thousand is overlooked on a busy day.
 */
const NETWORK_DIGITS = 4,
  PERSON_DIGITS = 2;

const dayOf = (now) => new Date(now).toISOString().slice(0, 10);

/** The part of an address that belongs to one household: all of IPv4, the first half of IPv6. */
export function network(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::'),
    left = head ? head.split(':') : [],
    right = tail ? tail.split(':') : [],
    gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array(gap).fill('0'), ...right]
    .slice(0, 4)
    .map((part) => (parseInt(part, 16) || 0).toString(16))
    .join(':');
}

/**
 * @param {{exec(query: string, ...values: unknown[]): {toArray(): object[]}}} sql  SQLite storage of a Durable Object
 * @param {() => string} newSalt  only replaced in tests
 */
export function createTally(sql, newSalt = () => randomBytes(32).toString('hex')) {
  sql.exec('CREATE TABLE IF NOT EXISTS totals (kind TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS day (date TEXT PRIMARY KEY, salt TEXT NOT NULL) WITHOUT ROWID');
  sql.exec(
    'CREATE TABLE IF NOT EXISTS seen (kind TEXT, network TEXT, person TEXT, PRIMARY KEY (kind, network, person)) WITHOUT ROWID',
  );
  const first = (query, ...values) => sql.exec(query, ...values).toArray()[0];

  /** Drops yesterday's salt together with everything hashed with it. Tells whether today's guests are still kept. */
  function forget(now) {
    const kept = first('SELECT date FROM day LIMIT 1')?.date;
    if (kept === dayOf(now)) return true;
    sql.exec('DELETE FROM seen');
    sql.exec('DELETE FROM day');
    return false;
  }
  /** Random and new every day, so nobody can be followed from one day to the next. */
  function saltOf(now) {
    const today = dayOf(now);
    sql.exec('INSERT OR IGNORE INTO day (date, salt) VALUES (?, ?)', today, newSalt());
    return first('SELECT salt FROM day WHERE date = ?', today).salt;
  }
  function totals() {
    const found = Object.fromEntries(
      sql
        .exec('SELECT kind, n FROM totals')
        .toArray()
        .map(({ kind, n }) => [kind, n]),
    );
    return Object.fromEntries(KINDS.map((kind) => [kind, found[kind] ?? 0]));
  }
  function add(kind, { ip, agent }, now) {
    if (!KINDS.includes(kind)) throw new Error(`Unknown kind: ${kind}`);
    forget(now);
    const salt = saltOf(now),
      hash = (text, digits) => createHash('sha256').update(`${salt}|${text}`).digest('hex').slice(0, digits),
      home = hash(network(ip), NETWORK_DIGITS),
      person = hash(`${network(ip)}|${agent}`, PERSON_DIGITS);
    const known = first('SELECT 1 AS yes FROM seen WHERE kind = ? AND network = ? AND person = ?', kind, home, person),
      { n } = first('SELECT count(*) AS n FROM seen WHERE kind = ? AND network = ?', kind, home);
    if (!known && n < MOST_PER_NETWORK) {
      sql.exec('INSERT INTO seen (kind, network, person) VALUES (?, ?, ?)', kind, home, person);
      sql.exec('INSERT INTO totals (kind, n) VALUES (?, 1) ON CONFLICT (kind) DO UPDATE SET n = n + 1', kind);
    }
    return totals();
  }
  return { add, totals, forget };
}
