// Records the trailer straight from the running game: real gameplay, real HUD, real sound.
// The clock is moved by hand, so every frame is exact no matter how fast the computer is.
//
//   npm start                                    (in another terminal)
//   node worlds/roofrunner/tools/record.mjs <folder with playwright> <output folder> [scene ...]
//
// Needs Playwright with Chromium and ffmpeg. Set CHROME to use a browser of your own.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { SCENES } from './scenes.mjs';

const [playwright, out, ...only] = process.argv.slice(2);
if (!out) throw new Error('usage: node record.mjs <folder with playwright> <output folder> [scene ...]');
const { chromium } = createRequire(playwright.endsWith('/') ? playwright : `${playwright}/`)('playwright');
const FPS = 60,
  SIZE = { width: 1920, height: 1080 },
  RATE = 48000;
const URL_ = `${process.env.GAME ?? 'http://localhost:4900'}/worlds/roofrunner/?test&lang=en`;

/** Runs before the game: sound is rendered offline on the game clock, long timers wait for it too. */
function prepare({ rate }) {
  const now = window.setTimeout.bind(window),
    timers = [];
  window.reel = { clock: 0, audio: null, seconds: 1 };
  window.setTimeout = (fn, ms = 0, ...a) => {
    if (ms < 300) return now(fn, ms, ...a);
    timers.push({ at: window.reel.clock + ms / 1000, fn });
    return -timers.length;
  };
  window.AudioContext = function () {
    const ctx = new OfflineAudioContext(2, Math.ceil(rate * window.reel.seconds), rate);
    Object.defineProperty(ctx, 'currentTime', { get: () => window.reel.clock });
    ctx.resume = ctx.suspend = () => Promise.resolve();
    window.reel.audio = ctx;
    return ctx;
  };
  const started = new WeakSet();
  window.reel.frame = (dt) => {
    const { G } = window;
    window.reel.clock += dt;
    for (const t of timers.splice(0)) t.at <= window.reel.clock ? t.fn() : timers.push(t);
    for (const a of document.getAnimations()) {
      if (!started.has(a)) {
        started.add(a);
        a.pause();
        a.currentTime = 0;
      }
      const { endTime } = a.effect.getComputedTiming(),
        next = (a.currentTime ?? 0) + dt * 1000;
      if (next >= endTime) a.finish();
      else a.currentTime = next;
    }
    if (G.ui.talking) G.ui.advance();
    G.step(dt);
    G.draw();
  };
  window.reel.wav = async () => {
    const buffer = await window.reel.audio.startRendering(),
      n = buffer.length,
      data = new DataView(new ArrayBuffer(44 + n * 4));
    const text = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
    text(0, 'RIFF');
    data.setUint32(4, 36 + n * 4, true);
    text(8, 'WAVEfmt ');
    [
      [16, 16, 4],
      [20, 1, 2],
      [22, 2, 2],
      [24, rate, 4],
      [28, rate * 4, 4],
      [32, 4, 2],
      [34, 16, 2],
    ].forEach(([o, v, size]) => (size === 4 ? data.setUint32(o, v, true) : data.setUint16(o, v, true)));
    text(36, 'data');
    data.setUint32(40, n * 4, true);
    const [l, r] = [buffer.getChannelData(0), buffer.getChannelData(1)];
    for (let i = 0; i < n; i++)
      [l, r].forEach((c, k) => data.setInt16(44 + i * 4 + k * 2, Math.max(-1, Math.min(1, c[i])) * 32767, true));
    const bytes = new Uint8Array(data.buffer);
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(s);
  };
}

/** Caption in the lettering of the game. */
function captions() {
  const box = document.createElement('div');
  box.id = 'caption';
  box.style.cssText =
    'position:fixed;left:0;right:0;top:9vh;z-index:90;font:400 82px/1.05 Brush,cursive;color:#fff3dd;text-align:center;white-space:pre-line;-webkit-text-stroke:.13em #2a1c33;paint-order:stroke fill;pointer-events:none;opacity:0';
  document.body.append(box);
  const style = document.createElement('style');
  style.textContent = '#sound,#tip,#grab,#act,#place{display:none!important}';
  document.head.append(style);
  window.caption = (text, t, from, to) => {
    const k = Math.min(1, Math.max(0, (t - from) / 0.25)) * Math.min(1, Math.max(0, (to - t) / 0.25));
    if (k > 0) box.textContent = text;
    box.style.opacity = k;
    box.style.scale = 0.92 + 0.08 * k;
  };
}

async function record(browser, name) {
  const { seconds, setup, frame, talk } = SCENES[name],
    page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log(`${name}: ${e.message}`));
  await page.addInitScript(prepare, { rate: RATE });
  await page.goto(talk ? `${URL_}&talk` : URL_);
  await page.waitForFunction(() => window.boot && document.body.dataset.mode === 'title', null, { timeout: 90000 });
  await page.evaluate(captions);
  await page.evaluate(async (s) => {
    window.G.ratio(1);
    window.G.state.save.name = 'Suri';
    await window.boot();
    window.reel.seconds = s;
  }, seconds);
  await page.evaluate(`(${setup})()`);
  await page.evaluate(() => {
    window.G.act('sound');
    window.reel.clock = 0;
  });
  await page.evaluate(`window.reel.scene = ${frame}`);
  const video = `${out}/${name}.video.mp4`;
  const encoder = spawn(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      FPS,
      '-c:v',
      'mjpeg',
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-crf',
      '14',
      '-preset',
      'fast',
      '-pix_fmt',
      'yuv420p',
      video,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const cdp = await page.context().newCDPSession(page),
    frames = Math.round(seconds * FPS),
    begun = Date.now();
  for (let i = 0; i < frames; i++) {
    await page.evaluate(
      ([t, dt]) => {
        window.reel.scene(t);
        window.reel.frame(dt);
      },
      [i / FPS, 1 / FPS],
    );
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, optimizeForSpeed: true });
    if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => encoder.stdin.once('drain', r));
  }
  encoder.stdin.end();
  await new Promise((r) => encoder.on('close', r));
  await writeFile(`${out}/${name}.wav`, Buffer.from(await page.evaluate(() => window.reel.wav()), 'base64'));
  await page.close();
  console.log(`${name}: ${frames} frames in ${Math.round((Date.now() - begun) / 1000)} s`);
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
});
const names = only.length ? only : Object.keys(SCENES);
for (const name of names) await record(browser, name).catch((e) => console.log(`${name} FAILED: ${e.message}`));
await browser.close();
console.log('done');
