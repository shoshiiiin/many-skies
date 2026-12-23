// Every language must say everything English says: same keys, same lists, same blanks to fill in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FALLBACK, NAMES, pickLanguage, withFallback } from '../assets/language.js';
import { TEXTS as RUNNER } from '../worlds/infinity/src/texts.js';
import { TEXTS as CHAPTER } from '../worlds/infinity/src/chapter/texts.js';
import { WORLD_TEXTS, OWN_TEXTS } from '../worlds/infinity/src/island/texts.js';
import { TEXTS as SCENE } from '../worlds/infinity/src/scene/language.js';
import { STORY } from '../worlds/infinity/src/island/story-texts.js';
import { WAYS } from '../worlds/infinity/src/island/path-texts.js';
import { ROLES } from '../worlds/infinity/src/island/role-texts.js';
import { TEXTS as HUB } from '../assets/hub-texts.js';

const root = new URL('../', import.meta.url);
const SETS = {
  hub: HUB,
  runner: RUNNER,
  chapter: CHAPTER,
  island: OWN_TEXTS,
  story: STORY,
  paths: WAYS,
  roles: ROLES,
  scene: SCENE,
};

/** All places where a translation is missing, too much, empty or has other blanks than the original. */
function gaps(base, other, path = '') {
  if (typeof base === 'function') return typeof other === 'function' ? [] : [`${path}: must be a function`];
  if (Array.isArray(base) || (typeof base === 'object' && base !== null)) {
    if (typeof other !== 'object' || other === null) return [`${path}: missing`];
    return [...new Set([...Object.keys(base), ...Object.keys(other)])].flatMap((key) =>
      key in base ? gaps(base[key], other[key], `${path}.${key}`) : [`${path}.${key}: not in English`],
    );
  }
  if (typeof base !== 'string' || base === '') return []; // empty in English on purpose
  if (typeof other !== 'string' || !other.trim()) return [`${path}: missing`];
  const blanks = (text) =>
    [...new Set(text.match(/\{\w+\}/g) ?? [])].filter((b) => !/^\{(?:sie|er|ihr|ihm|ihn|name)\}$/i.test(b)).sort();
  return blanks(base).join() === blanks(other).join() ? [] : [`${path}: other blanks than in English`];
}

for (const [name, texts] of Object.entries(SETS))
  test(`${name}: every language is complete`, () => {
    assert.ok(texts[FALLBACK], 'English is missing');
    for (const [code, own] of Object.entries(texts))
      if (code !== FALLBACK) assert.deepEqual(gaps(texts[FALLBACK], own, code), []);
  });

test('every world is described in every language of the start page', () => {
  const worlds = JSON.parse(readFileSync(new URL('worlds.json', root), 'utf8'));
  for (const world of worlds)
    for (const code of Object.keys(HUB)) assert.ok(world.title[code] && world.summary[code], `${world.id}: ${code}`);
});

test('every language has a name for the switch', () => {
  for (const code of Object.keys(HUB)) assert.ok(NAMES[code], code);
});

test('the game speaks English unless the address asks for another language', () => {
  assert.equal(pickLanguage(['en', 'de'], { search: '' }), 'en');
  assert.equal(pickLanguage(['en', 'de'], { search: '?lang=de' }), 'de');
  assert.equal(pickLanguage(['en', 'de'], { search: '?lang=de-AT' }), 'de');
  assert.equal(pickLanguage(['en', 'de'], { search: '?lang=xx' }), 'en');
});

test('a half finished language falls back to English, text by text', () => {
  assert.deepEqual(withFallback({ a: 'eins', deep: {} }, { a: 'one', b: 'two', deep: { c: 'three' } }), {
    a: 'eins',
    b: 'two',
    deep: { c: 'three' },
  });
  assert.equal(WORLD_TEXTS.en.title, 'Infinity');
});

test('no visible text is written into a page or a script', () => {
  const pages = readdirSync(new URL('worlds/infinity/', root)).filter((f) => f.endsWith('.html') && f !== 'scene.html');
  for (const page of pages) {
    const body = readFileSync(new URL(`worlds/infinity/${page}`, root), 'utf8').split('<body')[1];
    const words = body
      .replace(/<script[\s\S]*?<\/script>|<kbd>[^<]*<\/kbd>/g, '')
      .match(/>[^<>]*\p{L}{2,}[^<>]*</gu)
      ?.filter((t) => !t.startsWith(' data-'));
    assert.deepEqual(
      (words ?? []).filter((t) => t.trim().length > 3),
      [],
      page,
    );
    assert.doesNotMatch(body, /aria-label="[^"]*\p{L}/u, page);
  }
  const german = readdirSync(new URL('worlds/infinity/src/', root), { recursive: true })
    .filter((f) => f.endsWith('.js') && !/texts\.js$|language\.js$/.test(f))
    .filter((f) =>
      /['"`][^'"`\n]*[äöüß][^'"`\n]*['"`]/.test(
        readFileSync(new URL(`worlds/infinity/src/${f}`, root), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''),
      ),
    );
  assert.deepEqual(german, []);
});
