import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { barsOf, CHORDS, CUES, MELODIES } from '../src/audio/score.js';
import { pickCue, createMood } from '../src/audio/mood.js';
import { cleanSettings, GROUPS } from '../src/audio/index.js';
import { createEffects } from '../src/audio/effects.js';

const src = new URL('../src/', import.meta.url);

const NAMES = Object.keys(createEffects({ tone() {}, noise() {} }));

test('every bar of every melody is exactly four beats long', () => {
  for (const [name, melody] of Object.entries(MELODIES))
    assert.deepEqual([...new Set(barsOf(melody).map((b) => +b.toFixed(3)))], [4], name);
});

test('every piece of music has a tempo, a loudness and chords that exist', () => {
  for (const [name, cue] of Object.entries(CUES)) {
    assert.ok(cue.tempo > 40 && cue.tempo < 200 && cue.level > 0, name);
    for (const chord of cue.chords)
      for (const [side, known] of Object.entries(CHORDS)) assert.ok(chord in known, `${name}: ${chord} under ${side}`);
  }
});

test('every sound that is played exists', () => {
  // every quoted word up to the options or the end of the call, so both sides of "a ? 'x' : 'y'" count
  const used = readdirSync(src, { recursive: true })
    .filter((f) => f.endsWith('.js') && (!f.startsWith('audio') || f.endsWith('interface.js')))
    .flatMap((f) =>
      [...readFileSync(new URL(f, src), 'utf8').matchAll(/sound\??\.play\(([^{;]*)/g)].flatMap((call) =>
        [...call[1].replace(/[=!]== '\w+'/g, '').matchAll(/'(\w+)'/g)].map((m) => `${m[1]} (${f})`),
      ),
    );
  assert.ok(used.length > 30);
  assert.deepEqual(
    used.filter((u) => !NAMES.includes(u.split(' ')[0])),
    [],
  );
});

test('the music fits what happens', () => {
  assert.equal(pickCue({ title: true }), 'title');
  assert.equal(pickCue({ fighting: true }), 'fight');
  assert.equal(pickCue({ fighting: true, boss: true }), 'boss');
  assert.equal(pickCue({ village: true }), 'village');
  assert.equal(pickCue({}), 'wander');
});

test('a short break in the fight does not stop the fight music', () => {
  const mood = createMood();
  assert.equal(mood(0.1, { fighting: true }), 'fight');
  assert.equal(mood(1, {}), 'fight');
  assert.notEqual(mood(6, {}), 'fight');
});

test('broken sound settings fall back to safe values', () => {
  for (const bad of [null, 'x', 7, { music: 99, effects: 'loud', ambience: -3 }]) {
    const settings = cleanSettings(bad);
    for (const g of GROUPS) assert.ok(settings[g] >= 0 && settings[g] <= 1, g);
  }
});
