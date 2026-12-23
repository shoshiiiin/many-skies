# Counter

A Cloudflare Worker with one Durable Object. It keeps two numbers, visits and players. What it stores and for how long: [docs/PRIVACY.md](../../docs/PRIVACY.md).

| Request | Does |
| --- | --- |
| `POST /visit` | counts a visit, at most once per person and day, and returns both numbers |
| `POST /play` | the same for starting a new character |
| `GET /` | returns both numbers without counting |

Only pages listed in `ORIGINS` get an answer. The counting rules are in `src/tally.js` and run in `npm test` without Cloudflare.

**Try it locally:** run `npx wrangler@4 dev --port 8787 --var ORIGINS:http://localhost:4900` in this folder, `npm start` in the main folder, then open `http://localhost:4900/?count`.

**Your own copy:** change the address in `assets/counter.js` and `ORIGINS` in `wrangler.jsonc`, then run `npx wrangler@4 deploy`.
