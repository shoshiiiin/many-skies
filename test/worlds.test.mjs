import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const worlds = JSON.parse(readFileSync(new URL('worlds.json', root), 'utf8'));

test('every listed world has a page, a cover and texts in English and German', () => {
  for (const world of worlds) {
    assert.match(world.path, /^worlds\/[a-z0-9-]+\/$/);
    assert.ok(existsSync(new URL(`${world.path}index.html`, root)), `${world.id}: index.html is missing`);
    assert.match(world.cover, /^(?:media|worlds)\/[\w./-]+\.(?:jpg|png|webp)$/);
    assert.doesNotMatch(world.cover, /\.\./);
    assert.ok(existsSync(new URL(world.cover, root)), `${world.id}: cover is missing`);
    for (const lang of ['en', 'de'])
      assert.ok(world.title[lang] && world.summary[lang], `${world.id}: ${lang} text is missing`);
  }
});

test('every world folder is listed', () => {
  // a folder that only forwards to a renamed world does not count
  const isForward = (name) =>
      readFileSync(new URL(`worlds/${name}/index.html`, root), 'utf8').includes('location.replace('),
    folders = readdirSync(new URL('worlds/', root), { withFileTypes: true }).filter(
      (f) => f.isDirectory() && !isForward(f.name),
    );
  assert.deepEqual(folders.map((f) => f.name).sort(), worlds.map((w) => w.id).sort());
});

test('pages use relative paths and pin every script from another host', () => {
  for (const world of worlds)
    for (const file of readdirSync(new URL(world.path, root)).filter((f) => f.endsWith('.html'))) {
      const html = readFileSync(new URL(world.path + file, root), 'utf8');
      assert.doesNotMatch(html, /(?:src|href)=["']?\/(?!\/)/, `${world.id}/${file}: absolute path`);
      const urls = [...html.matchAll(/https:\/\/cdn[^"'\s]+\.js/g)].map((m) => m[0]);
      for (const url of new Set(urls)) {
        assert.match(url, /@\d+\.\d+\.\d+/, `${file}: ${url} has no fixed version`);
        assert.ok(html.includes('integrity'), `${file}: no integrity hashes`);
      }
    }
});
