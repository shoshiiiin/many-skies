// Start page: lists every world from worlds.json.
import { FALLBACK, NAMES, pickLanguage, withFallback } from './language.js';
import { TEXTS } from './hub-texts.js';
import { createLens } from './lens.js';
import { count, showCount } from './counter.js';

const REPO = 'https://github.com/shoshiiiin/many-skies';
const LINKS = {
  repo: REPO,
  guide: `${REPO}/blob/main/CONTRIBUTING.md`,
  credits: `${REPO}/blob/main/CREDITS.md`,
  privacy: `${REPO}/blob/main/docs/PRIVACY.md`,
};

const lang = pickLanguage(Object.keys(TEXTS));
const t = withFallback(TEXTS[lang], TEXTS[FALLBACK]);
const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const button = (text, href) => make('a', { className: 'button', textContent: text, href });
const inLanguage = (texts) => texts[lang] ?? texts[FALLBACK];
const urlOf = (world) => `${world.path}?lang=${lang}`;

document.documentElement.lang = lang;
for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
for (const e of document.querySelectorAll('[data-label]')) e.ariaLabel = t[e.dataset.label];
for (const e of document.querySelectorAll('[data-link]')) e.href = LINKS[e.dataset.link];
document.querySelector('#languages').append(
  ...Object.keys(TEXTS).map((code) => {
    const link = make('a', { href: `?lang=${code}`, lang: code, hreflang: code, textContent: NAMES[code] ?? code });
    if (code === lang) link.setAttribute('aria-current', 'true');
    return link;
  }),
);

count('visit').then((totals) => showCount(document.querySelector('#count'), totals, t.count, lang));

const worlds = await (await fetch('worlds.json')).json();
document.querySelector('#play').href = urlOf(worlds[0]);
document
  .querySelector('#worlds')
  .append(
    ...worlds.map((world) =>
      make(
        'li',
        {},
        make('img', { src: world.cover, alt: '', loading: 'lazy' }),
        make(
          'div',
          { className: 'plate' },
          make('h3', { textContent: inLanguage(world.title) }),
          make('p', { textContent: inLanguage(world.summary) }),
          button(t.playWorld, urlOf(world)),
        ),
      ),
    ),
    make(
      'li',
      { className: 'open' },
      make('h3', { textContent: t.openTitle }),
      make('p', { textContent: t.openText }),
      button(t.openLink, `${REPO}/issues/new?template=world.yml`),
    ),
  );

createLens(document.querySelector('#sky'), document.querySelector('h1'), [
  'media/skies-day.webp',
  'media/skies-night.webp',
]).catch((e) => console.warn(`The start page shows its still picture instead: ${e.message}`));
