// The page is written in English; every other language replaces the texts here.
import { pickLanguage, withFallback } from '../../../../assets/language.js';

export const TEXTS = {
  en: {
    title: 'Paper Dragon, a scene',
    play: 'Play',
    pause: 'Pause',
    labels: {
      '#view': 'A short fight above the roofs in the evening light',
      '#line': 'Position in the scene',
    },
    texts: {
      '#play': 'Play',
      '#again': 'Again',
      '#bar small': 'Drag to turn the camera',
      '#load b': 'Paper Dragon',
      '#fail p': 'The scene could not be loaded. Please reload the page.',
    },
  },
  de: {
    title: 'Papierdrache, eine Szene',
    play: 'Abspielen',
    pause: 'Pause',
    labels: {
      '#view': 'Kurze Kampfszene über den Dächern im Abendlicht',
      '#line': 'Stelle in der Szene',
    },
    texts: {
      '#play': 'Abspielen',
      '#again': 'Nochmal',
      '#bar small': 'Ziehen dreht die Kamera',
      '#load b': 'Papierdrache',
      '#fail p': 'Die Szene konnte nicht geladen werden. Lade die Seite neu.',
    },
  },
};
const lang = pickLanguage(Object.keys(TEXTS));
export const WORDS = withFallback(TEXTS[lang], TEXTS.en);

if (globalThis.document) {
  document.documentElement.lang = lang;
  document.title = WORDS.title;
  for (const [selector, text] of Object.entries(WORDS.texts)) document.querySelector(selector).textContent = text;
  for (const [selector, text] of Object.entries(WORDS.labels)) document.querySelector(selector).ariaLabel = text;
}
