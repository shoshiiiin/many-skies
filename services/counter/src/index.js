// Counts visits and players. No cookies, no stored addresses: see docs/PRIVACY.md.
import { DurableObject } from 'cloudflare:workers';
import { createTally, network } from './tally.js';

const ROUTES = { '/visit': 'visits', '/play': 'players' };
const LONGEST_AGENT = 300;

export class Counter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.tally = createTally(ctx.storage.sql);
  }
  totals() {
    return this.tally.totals();
  }
  async add(kind, guest) {
    const now = Date.now(),
      result = this.ctx.storage.transactionSync(() => this.tally.add(kind, guest, now));
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(nextMidnight(now));
    return result;
  }
  /** Shortly after midnight UTC: forget everyone who was here yesterday, even if nobody comes today. */
  async alarm() {
    const now = Date.now();
    if (this.tally.forget(now)) await this.ctx.storage.setAlarm(nextMidnight(now));
  }
}
const nextMidnight = (now) => new Date(now).setUTCHours(24, 0, 5, 0);

const answer = (status, body, origin) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
      ...(origin && { 'Access-Control-Allow-Origin': origin }),
    },
  });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url),
      origin = request.headers.get('Origin');
    if (!env.ORIGINS.split(',').includes(origin)) return answer(403, { error: 'This counter belongs to Many Skies.' });
    const counter = env.COUNTER.getByName('many-skies');
    try {
      const kind = request.method === 'POST' && Object.hasOwn(ROUTES, pathname) ? ROUTES[pathname] : null;
      const reads = request.method === 'GET' && pathname === '/';
      if (!kind && !reads) return answer(404, { error: 'Not found' }, origin);
      const ip = request.headers.get('CF-Connecting-IP') ?? '',
        { success } = await env.LIMIT.limit({ key: network(ip) });
      if (!success) return answer(429, { error: 'Too many requests' }, origin);
      if (reads) return answer(200, await counter.totals(), origin);
      const agent = (request.headers.get('User-Agent') ?? '').slice(0, LONGEST_AGENT);
      return answer(200, await counter.add(kind, { ip, agent }), origin);
    } catch (e) {
      console.error(JSON.stringify({ message: 'counting failed', path: pathname, error: String(e) }));
      return answer(500, { error: 'The counter is taking a break.' }, origin);
    }
  },
};
