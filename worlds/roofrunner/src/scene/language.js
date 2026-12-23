// The page is written in English; this swaps in German where the browser or ?lang=de asks for it.
const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language ?? 'en';
const isGerman = asked.startsWith('de');
const GERMAN = {
  '#play': 'Abspielen',
  '#again': 'Nochmal',
  '#bar small': 'Ziehen dreht die Kamera',
  '#load b': 'Papierdrache',
  '#fail p': 'Die Szene konnte nicht geladen werden. Lade die Seite neu.',
};

export const WORDS = isGerman ? { play: 'Abspielen', pause: 'Pause' } : { play: 'Play', pause: 'Pause' };

if (isGerman) {
  document.documentElement.lang = 'de';
  document.title = 'Papierdrache, eine Szene';
  document.querySelector('#view').ariaLabel = 'Kurze Kampfszene über den Dächern im Abendlicht';
  document.querySelector('#line').ariaLabel = 'Stelle in der Szene';
  for (const [selector, text] of Object.entries(GERMAN)) document.querySelector(selector).textContent = text;
}
