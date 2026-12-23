// Counts visits and players and shows both numbers. What is sent and kept: docs/PRIVACY.md.
export const SERVICE = 'https://many-skies-counter.shoshin-business.workers.dev';
const HOME = 'shoshiiiin.github.io',
  LOCAL = 'http://localhost:8787',
  PATIENCE = 6000;

/** Copies of this repo and local work never count. Locally, ?count talks to a counter started with wrangler. */
export function serviceFor(place) {
  if (place.hostname === HOME) return SERVICE;
  return place.hostname === 'localhost' && new URLSearchParams(place.search).has('count') ? LOCAL : null;
}
/** Whoever asks not to be tracked sees the numbers without being counted. */
const optedOut = (nav) => nav.globalPrivacyControl === true || nav.doNotTrack === '1';

const isTotals = (v) => [v?.visits, v?.players].every((n) => Number.isSafeInteger(n) && n >= 0);

/**
 * Reports a visit or the start of a game. Never throws: a missing counter must not disturb the game.
 * @param {'visit' | 'play'} what
 * @returns {Promise<{visits: number, players: number} | null>}
 */
export async function count(what, { place = location, nav = navigator, send = fetch } = {}) {
  const service = serviceFor(place);
  if (!service) return null;
  const [path, method] = optedOut(nav) ? ['', 'GET'] : [what, 'POST'];
  try {
    const answer = await send(`${service}/${path}`, {
      method,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      signal: AbortSignal.timeout(PATIENCE),
    });
    const totals = answer.ok ? await answer.json() : null;
    return isTotals(totals) ? totals : null;
  } catch {
    return null; // offline, blocked or down: the line simply stays hidden
  }
}

export const countLine = (totals, text, lang) =>
  text.replace(/\{(visits|players)\}/g, (_, key) => new Intl.NumberFormat(lang).format(totals[key]));

export function showCount(element, totals, text, lang) {
  if (!totals) return;
  element.textContent = countLine(totals, text, lang);
  element.hidden = false;
}
