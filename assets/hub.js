// Start page: lists every world from worlds.json. Texts are in English and German.
const REPO = 'https://github.com/shoshiiiin/many-skies';
const LINKS = { repo: REPO, guide: `${REPO}/blob/main/CONTRIBUTING.md`, credits: `${REPO}/blob/main/CREDITS.md` };
const TEXTS = {
  en: {
    lead: 'Anime-inspired games in your browser, built in the open. Every world has its own sky, its own rules and its own story. One day you will walk from one into the next.',
    play: 'Play Roofrunner',
    build: 'Build with us',
    worlds: 'Worlds',
    playWorld: 'Play',
    openTitle: 'Your sky is missing',
    openText:
      'Pirates between floating seas? Hunters in a city of gates? Sorcerers after school? Bring the idea, we build it together.',
    openLink: 'Pitch a world',
    ideaTitle: 'Where this is going',
    idea1:
      'We grew up with shows about ninja, pirates, sorcerers and hunters. We want games that feel like that, with characters and stories of our own.',
    idea2:
      'First come single worlds. Then two of us on the same island. Then rifts that connect the worlds, so your character can travel between their stories.',
    guide: 'How to contribute',
    credits: 'Credits',
    other: 'Deutsch',
  },
  de: {
    lead: 'Spiele im Geist der Anime, direkt im Browser und offen entwickelt. Jede Welt hat ihren eigenen Himmel, ihre Regeln und ihre Geschichte. Eines Tages läufst du von einer in die nächste.',
    play: 'Dachläufer spielen',
    build: 'Mitbauen',
    worlds: 'Welten',
    playWorld: 'Spielen',
    openTitle: 'Dein Himmel fehlt noch',
    openText:
      'Piraten zwischen schwebenden Meeren? Jäger in einer Stadt voller Tore? Magier nach Schulschluss? Bring die Idee mit, wir bauen sie zusammen.',
    openLink: 'Welt vorschlagen',
    ideaTitle: 'Wohin es geht',
    idea1:
      'Wir sind mit Serien über Ninja, Piraten, Magier und Jäger aufgewachsen. Wir wollen Spiele, die sich so anfühlen, mit eigenen Figuren und eigenen Geschichten.',
    idea2:
      'Zuerst einzelne Welten. Dann zu zweit auf derselben Insel. Dann Risse, die die Welten verbinden, damit deine Figur zwischen ihren Geschichten reisen kann.',
    guide: 'So machst du mit',
    credits: 'Mitwirkende und Lizenzen',
    other: 'English',
  },
};

const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language ?? 'en';
const lang = asked.startsWith('de') ? 'de' : 'en';
const t = TEXTS[lang];
const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const button = (text, href) => make('a', { className: 'button', textContent: text, href });

document.documentElement.lang = lang;
for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
for (const e of document.querySelectorAll('[data-link]')) e.href = LINKS[e.dataset.link];

const worlds = await (await fetch('worlds.json')).json();
const urlOf = (world) => `${world.path}?lang=${lang}`;
document.querySelector('#play').href = urlOf(worlds[0]);
document
  .querySelector('#worlds')
  .append(
    ...worlds.map((world) =>
      make(
        'li',
        {},
        make('img', { src: world.cover, alt: '', loading: 'lazy' }),
        make('h3', { textContent: world.title[lang] }),
        make('p', { textContent: world.summary[lang] }),
        button(t.playWorld, urlOf(world)),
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

const other = document.querySelector('#lang');
other.textContent = t.other;
other.addEventListener('click', () => location.assign(`?lang=${lang === 'de' ? 'en' : 'de'}`));
