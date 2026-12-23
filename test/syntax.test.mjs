import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const files = ['assets', 'worlds']
  .flatMap((folder) => readdirSync(join(root, folder), { recursive: true }).map((f) => join(root, folder, f)))
  .filter((f) => /\.m?js$/.test(f) && !f.includes('node_modules'));

test('every script can be parsed', async () => {
  const results = await Promise.allSettled(files.map((f) => run(process.execPath, ['--check', f])));
  const broken = results.flatMap((r, i) => (r.status === 'rejected' ? [`${files[i]}: ${r.reason.stderr}`] : []));
  assert.deepEqual(broken, []);
});

test('every relative import points to a file', () => {
  // tools/scenes.mjs runs inside the game page, so its paths start at the world folder
  const missing = files
    .filter((f) => !f.includes('/tools/'))
    .flatMap((f) =>
      [...readFileSync(f, 'utf8').matchAll(/(?:from|import\()\s*'(\.{1,2}\/[^']+)'/g)]
        .map((m) => m[1])
        .filter((path) => !existsSync(join(dirname(f), path)))
        .map((path) => `${f}: ${path}`),
    );
  assert.deepEqual(missing, []);
});
