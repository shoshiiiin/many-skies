// The local server hands out files of this repo and nothing else, whatever a downloaded world tries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, readdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findFile, isLocalHost } from '../tools/files.mjs';

const top = realpathSync(mkdtempSync(join(tmpdir(), 'many-skies-'))),
  root = join(top, 'repo');
mkdirSync(join(root, 'worlds'), { recursive: true });
mkdirSync(join(root, '.git'));
writeFileSync(join(top, 'private.json'), '{}');
writeFileSync(join(root, 'index.html'), '');
writeFileSync(join(root, 'worlds', 'a.json'), '{}');
writeFileSync(join(root, '.git', 'config.json'), '{}');
symlinkSync(join(top, 'private.json'), join(root, 'worlds', 'link.json'));
symlinkSync(join(root, '.git', 'config.json'), join(root, 'worlds', 'hidden.json'));
symlinkSync(top, join(root, 'worlds', 'out'));

test('files of the repo are found', async () => {
  assert.equal((await findFile(root, '/')).file, join(root, 'index.html'));
  assert.equal((await findFile(root, '/worlds/a.json')).file, join(root, 'worlds', 'a.json'));
  assert.equal((await findFile(root, '/worlds')).redirect, '/worlds/');
});
for (const path of [
  '/../private.json',
  '/%2e%2e/private.json',
  '/..%2fprivate.json',
  '/worlds/link.json',
  '/worlds/hidden.json',
  '/worlds/out/private.json',
  '/.git/config.json',
  '/missing.json',
  '/%',
])
  test(`${path} is refused`, () => assert.rejects(findFile(root, path)));

test('only addresses of this computer are answered', () => {
  for (const host of ['localhost:4900', '127.0.0.1:4900', 'localhost']) assert.ok(isLocalHost(host), host);
  for (const host of ['evil.example', 'localhost.evil.example:4900', undefined]) assert.ok(!isLocalHost(host), host);
});

test('the repo itself contains no symbolic links', () => {
  const repo = fileURLToPath(new URL('../', import.meta.url));
  const links = readdirSync(repo, { recursive: true, withFileTypes: true }).filter(
    (f) => f.isSymbolicLink() && !/node_modules|\.git|\.claude/.test(f.parentPath + f.name),
  );
  assert.deepEqual(
    links.map((f) => f.name),
    [],
  );
});
