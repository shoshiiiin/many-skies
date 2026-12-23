// Writes the content security policy into every page. Run: npm run policy
// The browser then refuses all code that is not ours, not hashed here or not listed in the page's import map.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE } from '../assets/counter.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const META = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/;
const INLINE = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;

export const pages = () => [
  join(ROOT, 'index.html'),
  ...readdirSync(join(ROOT, 'worlds'), { recursive: true })
    .filter((f) => f.endsWith('.html') && !f.includes('node_modules'))
    .map((f) => join(ROOT, 'worlds', f)),
];

export function policyFor(html) {
  const inline = [...html.matchAll(INLINE)].map(
      ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
    ),
    map = html.match(/<script type="importmap">([\s\S]*?)<\/script>/),
    libraries = Object.keys(map ? JSON.parse(map[1]).integrity : {});
  return Object.entries({
    'default-src': ["'none'"],
    'script-src': ["'self'", ...libraries, ...inline],
    'style-src': ["'self'"],
    'font-src': ["'self'"],
    'img-src': ["'self'", 'blob:', 'data:'], // blob: textures inside the 3D models
    'connect-src': ["'self'", 'blob:', 'data:', SERVICE], // models carry their pictures inside; none of this leaves the browser
    'worker-src': ["'self'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
  })
    .map(([name, sources]) => [name, ...sources].join(' '))
    .join('; ');
}

/** The page with its current policy, right behind the charset. */
export function withPolicy(html) {
  const bare = html.replace(META, '');
  return bare.replace(
    /<meta charset="utf-8">/,
    (charset) => `${charset}<meta http-equiv="Content-Security-Policy" content="${policyFor(bare)}">`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  for (const file of pages()) writeFileSync(file, withPolicy(readFileSync(file, 'utf8')));
