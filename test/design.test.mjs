// Guards the design system: colours, distances and type sizes live in token files, 3D colours in palette files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');
const files = ['assets', 'worlds']
  .flatMap((folder) => readdirSync(join(root, folder), { recursive: true }).map((f) => join(folder, f)))
  .filter((f) => !f.includes('node_modules') && !f.includes('/tools/') && !f.includes('/test/'));
const isTokens = (f) => f.endsWith('tokens.css'),
  isPalette = (f) => /\/palette\//.test(f);
const styles = files.filter((f) => f.endsWith('.css')),
  scripts = files.filter((f) => f.endsWith('.js'));
const withoutComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');

/** Every match with its place, so the message says exactly what to move. */
const find = (list, pattern) =>
  list.flatMap((file) =>
    withoutComments(read(file))
      .split('\n')
      .flatMap((line, i) => [...line.matchAll(pattern)].map((m) => `${relative('.', file)}:${i + 1}  ${m[0].trim()}`)),
  );

const CSS_COLOUR = /#[0-9a-f]{3,8}\b(?![^{]*\{)|\b(?:rgb|hsl|oklch|lab)a?\([^)]*\)/gi;
const JS_COLOUR = /'#[0-9a-f]{3,8}'|"#[0-9a-f]{3,8}"|\b0x[0-9a-f]{6}\b(?!\s*\))|'(?:rgb|hsl)a?\([^']*\)'/gi;

test('stylesheets take every colour from a token', () => {
  assert.deepEqual(
    find(
      styles.filter((f) => !isTokens(f)),
      CSS_COLOUR,
    ),
    [],
  );
});

test('stylesheets take type sizes, gaps and paddings from tokens', () => {
  const fixed =
    /(?:^|\s)(?:gap|row-gap|column-gap|padding(?:-\w+)*|margin(?:-\w+)*):[^;]*?\b(?:[5-9]|\d{2,})px[^;]*|font-size:\s*\d+px[^;]*/g;
  const allowed = /safe-area|calc\(|max\(|clamp\(|em\b/;
  assert.deepEqual(
    find(
      styles.filter((f) => !isTokens(f)),
      fixed,
    ).filter((hit) => !allowed.test(hit) && !/font-size: (?:11|2\d|3\d|4\d)px/.test(hit)),
    [],
  );
});

test('every token that is used exists', () => {
  const known = new Set(styles.flatMap((f) => [...read(f).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])));
  // set from scripts: position, angle, fill level and the colours of skills and loot
  for (const m of scripts.flatMap((f) => [...read(f).matchAll(/setProperty\('(--[\w-]+)'/g)])) known.add(m[1]);
  const missing = styles.flatMap((f) =>
    [...read(f).matchAll(/var\((--[\w-]+)(\s*,)?/g)]
      .filter((m) => !m[2] && !known.has(m[1]))
      .map((m) => `${f}: ${m[1]}`),
  );
  assert.deepEqual([...new Set(missing)], []);
});

test('scripts take every colour from a palette file', () => {
  assert.deepEqual(
    find(
      scripts.filter((f) => !isPalette(f)),
      JS_COLOUR,
    ),
    [],
  );
});

test('pages carry no inline styles', () => {
  const pages = ['index.html', ...files.filter((f) => f.endsWith('.html'))];
  assert.deepEqual(find(pages, /<style|\sstyle="/g), []);
});

const channel = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  luminance = (hex) =>
    [0.2126, 0.7152, 0.0722].reduce(
      (s, w, i) => s + w * channel(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255),
      0,
    ),
  contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

test('text stays readable on every accent and on glass', () => {
  const token = (name, css = read('assets/tokens.css') + read('worlds/infinity/ui/tokens.css')) =>
    css.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`))[1];
  for (const name of ['--sun', '--sun-light', '--moon', '--text'])
    assert.ok(contrast(luminance(token(name)), luminance(token('--on-light'))) > 7, `dark text on ${name}`);
  // The shader never lets glass get brighter than "cap" (linear), so white text keeps its contrast over any scenery.
  const kinds = [...read('worlds/infinity/src/glass/index.js').matchAll(/(clear|frost|vessel): \{[^}]*cap: ([\d.]+)/g)];
  assert.equal(kinds.length, 3, 'the kinds of glass were not found');
  for (const [, kind, cap] of kinds) assert.ok(contrast(1, Number(cap)) >= 5.7, `white text on ${kind} glass`);
});
