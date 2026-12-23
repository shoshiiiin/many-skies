// Takes the same pictures of the game again and again: fixed places, fixed clock, fixed randomness.
// Run it before and after a change that must not alter the look, then compare the two folders:
//
//   npm start                                       (in another terminal)
//   node worlds/infinity/tools/snapshots.mjs <folder with playwright> <output folder> [compare folder]
//
// Set CHROME to use a browser of your own. The comparison needs ffmpeg.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const [playwright, out, before] = process.argv.slice(2);
if (!out) throw new Error('usage: node snapshots.mjs <folder with playwright> <output folder> [compare folder]');
const { chromium } = createRequire(playwright.endsWith('/') ? playwright : `${playwright}/`)('playwright');
const HOST = process.env.GAME ?? 'http://localhost:4900';
const WORLD = `${HOST}/worlds/infinity/`;
const SIZE = { width: 1280, height: 720 };

/** Same random numbers on every run, and no glass: only the world itself is compared. */
function seed() {
  const ask = window.matchMedia.bind(window);
  window.matchMedia = (q) => (q.includes('reduced-transparency') ? { matches: true } : ask(q));
  let a = 20261223;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLACES = {
  cliff: [50, 742, Math.PI],
  village: [351, 372, Math.PI],
  square: [330, 300, 0.6],
  tree: [40, 90, 3.6],
  grove: [-410, 460, 2.4],
  summit: [-620, -200, 0.8],
  islands: [500, -300, 3],
  crater: [-70, -530, 3],
  meadow: [60, 560, 0],
};
const LEGENDS = ['jun', 'oda', 'mira', 'niemand', 'kiran', 'goran'];
const SKILLS = [
  'feuer',
  'spiegel',
  'schwarzfeuer',
  'hand',
  'gewitter',
  'doppel',
  'kugel',
  'wirbel',
  'bluete',
  'wall',
  'ahne',
  'stoss',
  'stern',
];

async function open(browser, path) {
  const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log(`${path}: ${e.message}`));
  await page.addInitScript(seed);
  await page.goto(WORLD + path);
  return page;
}
const shoot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });

async function island(browser) {
  const page = await open(browser, '?test&lang=en');
  await page.waitForFunction(() => window.boot && document.body.dataset.mode === 'title', null, { timeout: 60000 });
  await page.addStyleTag({ content: 'body>*:not(#view){display:none!important}' });
  await page.evaluate(async () => {
    window.G.ratio(1);
    await window.boot();
  });
  for (const [name, [x, z, yaw]] of Object.entries(PLACES)) {
    await page.evaluate(([x, z, yaw]) => window.at(x, z, yaw, 0.15), [x, z, yaw]);
    await shoot(page, `island-${name}-sun`);
    await page.evaluate(async () => {
      window.G.act('turn');
      await window.run(150);
    });
    await shoot(page, `island-${name}-moon`);
    await page.evaluate(async () => {
      window.G.act('turn');
      await window.run(60);
    });
  }
  await page.evaluate(async (forms) => {
    window.G.keep({ forms });
    await window.at(60, 560, 0, 0.1);
  }, LEGENDS);
  for (const id of LEGENDS) {
    await page.evaluate(async (id) => {
      window.G.become(id);
      await window.run(50);
      window.G.cam.yaw += Math.PI - 0.5;
      await window.run(2);
    }, id);
    await shoot(page, `legend-${id}`);
  }
  await page.evaluate(() => window.G.become('selbst'));
  for (const id of SKILLS) {
    await page.evaluate((id) => window.castSkill(id, 20), id);
    await shoot(page, `skill-${id}`);
  }
  await page.close();
}

async function others(browser) {
  for (const [name, path] of [
    ['chapter', 'chapter1.html?test&lang=en'],
    ['runner', 'runner.html?test&lang=en'],
  ]) {
    const page = await open(browser, path);
    await page.waitForFunction(() => window.G && document.body.dataset.mode !== 'loading', null, { timeout: 60000 });
    await page.addStyleTag({ content: 'body>*:not(#view){display:none!important}' });
    for (let i = 0; i < 4; i++) {
      await page.evaluate(async (i) => {
        if (i) for (let n = 0; n < 90; n++) window.G.step(1 / 60);
        for (let n = 0; n < 2; n++) window.G.draw?.();
        await window.pic?.();
      }, i);
      await shoot(page, `${name}-${i}`);
    }
    await page.close();
  }
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
});
await Promise.all([island(browser), others(browser)].map((p) => p.catch((e) => console.log(`FAILED: ${e.message}`))));
await browser.close();

if (before) {
  const { readdir } = await import('node:fs/promises');
  let different = 0;
  for (const f of (await readdir(out)).filter((f) => f.endsWith('.png'))) {
    const raw = (dir) =>
      execFileSync('ffmpeg', ['-loglevel', 'error', '-i', `${dir}/${f}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {
        maxBuffer: 1e8,
      });
    const [a, b] = [raw(before), raw(out)];
    let max = 0,
      count = 0;
    for (let i = 0; i < a.length; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (d > 2) count++;
      if (d > max) max = d;
    }
    if (count) different++;
    if (count) console.log(`${f}: ${((count / a.length) * 100).toFixed(3)} % differ, at most ${max}`);
  }
  console.log(different ? `${different} pictures differ` : 'all pictures are the same');
}
console.log('done');
