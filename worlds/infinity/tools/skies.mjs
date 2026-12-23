// The two pictures behind the start page: the same roof under the sun and under the moon.
//
//   npm start                                       (in another terminal)
//   node worlds/infinity/tools/skies.mjs <folder with playwright> <output folder>
//
// Set CHROME to use a browser of your own.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const [playwright, out] = process.argv.slice(2);
if (!out) throw new Error('usage: node skies.mjs <folder with playwright> <output folder>');
const { chromium } = createRequire(playwright.endsWith('/') ? playwright : `${playwright}/`)('playwright');
const HOST = process.env.GAME ?? 'http://localhost:4900';
const HERO = [306, 321, -2.4, 0.1, 17.5];
const SHOT = { p: [318, 17.4, 335.5], l: [271, 21.6, 300], fov: 50 };

await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto(`${HOST}/worlds/infinity/?test&lang=en`);
await page.waitForFunction(() => window.boot && document.body.dataset.mode === 'title', null, { timeout: 60000 });
await page.addStyleTag({ content: 'body>*:not(#view){display:none!important}' });
await page.evaluate(
  async ([hero, shot]) => {
    window.G.ratio(2);
    await window.boot();
    await window.at(...hero);
    window.G.state.shot = shot;
    await window.run(40);
  },
  [HERO, SHOT],
);
for (const sky of ['day', 'night']) {
  if (sky === 'night')
    await page.evaluate(async () => {
      window.G.act('turn');
      await window.run(150);
    });
  const png = (await page.screenshot()).toString('base64');
  const webp = await page.evaluate(async (png) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()),
      canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
    canvas.getContext('2d').drawImage(picture, 0, 0);
    return canvas.toDataURL('image/webp', 0.82).split(',')[1];
  }, png);
  await writeFile(`${out}/skies-${sky}.webp`, Buffer.from(webp, 'base64'));
}
await browser.close();
console.log('done');
