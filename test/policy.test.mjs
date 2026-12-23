// Every page carries a content security policy: only our own code and the listed, hashed library files may run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pages, policyFor, withPolicy } from '../tools/policy.mjs';

const directives = (html) =>
  Object.fromEntries(
    html
      .match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)[1]
      .split('; ')
      .map((d) => [d.split(' ')[0], d.split(' ').slice(1)]),
  );

test('there are pages to protect', () => assert.ok(pages().length >= 9));

for (const file of pages()) {
  const html = readFileSync(file, 'utf8'),
    name = file.split('/many-skies/').at(-1);
  test(`${name}: policy is there and up to date (npm run policy)`, () => assert.equal(withPolicy(html), html));
  test(`${name}: nothing dangerous is allowed`, () => {
    const d = directives(html);
    assert.deepEqual(d['default-src'], ["'none'"]);
    assert.deepEqual(d['base-uri'], ["'none'"]);
    assert.deepEqual(d['form-action'], ["'none'"]);
    for (const source of Object.values(d).flat())
      assert.doesNotMatch(source, /unsafe|^\*$|^https?:$|localhost/, `${name}: ${source}`);
    // whole hosts would let in every package on npm, so only single files count
    for (const source of d['script-src'].filter((s) => s.startsWith('http')))
      assert.match(source, /^https:\/\/cdn\.jsdelivr\.net\/npm\/(?:@[\w-]+\/)?[\w-]+@\d+\.\d+\.\d+\/.+\.js$/);
  });
  test(`${name}: the policy comes before anything that loads`, () => {
    const at = html.indexOf('Content-Security-Policy');
    for (const tag of ['<script', '<link', '<style', '<img']) {
      const first = html.indexOf(tag);
      assert.ok(first < 0 || at < first, tag);
    }
  });
  test(`${name}: no code or styles in attributes`, () => assert.doesNotMatch(html, /\s(?:on[a-z]+|style)\s*=\s*["']/));
}

test('models may read the pictures they carry inside', () => {
  for (const file of pages()) {
    const d = directives(readFileSync(file, 'utf8'));
    for (const own of ['blob:', 'data:']) assert.ok(d['connect-src'].includes(own) && d['img-src'].includes(own));
    assert.ok(!d['script-src'].some((s) => ['blob:', 'data:'].includes(s)), 'never for code');
  }
});

test('a changed inline script needs a new policy', () => {
  const page = (code) => `<head><meta charset="utf-8"><script>${code}</script></head>`;
  assert.notEqual(policyFor(page('a()')), policyFor(page('b()')));
  assert.notEqual(withPolicy(withPolicy(page('a()')).replace('a()', 'evil()')), withPolicy(page('a()')));
});
