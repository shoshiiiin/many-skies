// One place that decides which language is shown. English is complete and the fallback for everything.
//
// To add a language: put its texts next to "en" and "de" in every texts file (the tests list what is missing),
// add its name here, and it appears in the switch on the start page.
export const FALLBACK = 'en';
export const NAMES = { en: 'English', de: 'Deutsch' };

/** English, unless the address asks for something else: ?lang=de. The browser's own language is not used on purpose. */
export function pickLanguage(available, place = globalThis.location) {
  const asked = new URLSearchParams(place?.search ?? '').get('lang')?.toLowerCase().split('-')[0];
  return available.includes(asked) ? asked : FALLBACK;
}

/** Texts of one language, with English filled in wherever something is not translated yet. */
export function withFallback(texts, base) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return texts ?? base;
  return Object.fromEntries(
    [...new Set([...Object.keys(base), ...Object.keys(texts ?? {})])].map((key) => [
      key,
      key in base ? withFallback(texts?.[key], base[key]) : texts[key],
    ]),
  );
}
