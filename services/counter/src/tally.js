// The rules of counting. Knows nothing about requests, so the tests can run it with plain SQLite.
import { createHash, randomBytes } from 'node:crypto';

export const KINDS = ['visits', 'players'];
/** Schools and mobile networks share an address, bots invent browsers: more than this per day and network is not counted. */
export const MOST_PER_NETWORK = 25;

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
 */
export function createTally(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS totals (kind TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS day (date TEXT PRIMARY KEY, salt TEXT NOT NULL) WITHOUT ROWID');
  sql.exec(
    'CREATE TABLE IF NOT EXISTS seen (kind TEXT, network TEXT, person TEXT, PRIMARY KEY (kind, network, person)) WITHOUT ROWID',
  );
  const first = (query, ...values) => sql.exec(query, ...values).toArray()[0];

  /** Drops yesterday's salt together with everything hashed with it. */
  function forget(now) {
    const today = dayOf(now);
    if (!first('SELECT date FROM day WHERE date <> ?', today)) return;
    sql.exec('DELETE FROM seen');
    sql.exec('DELETE FROM day');
  }
  /** Random and new every day, so nobody can be followed from one day to the next. */
  function saltOf(now) {
    const today = dayOf(now);
    sql.exec('INSERT OR IGNORE INTO day (date, salt) VALUES (?, ?)', today, randomBytes(32).toString('hex'));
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
      hash = (text) => createHash('sha256').update(`${salt}|${text}`).digest('hex').slice(0, 32),
      home = hash(network(ip)),
      person = hash(`${network(ip)}|${agent}`);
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
