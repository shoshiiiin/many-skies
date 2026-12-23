// Records the trailer straight from the running game: real gameplay, real HUD, real sound.
// The clock is moved by hand, so every frame is exact no matter how fast the computer is.
//
//   npm start                                    (in another terminal)
//   node worlds/infinity/tools/record.mjs <folder with playwright> <output folder> [scene ...]
//
// Needs Playwright with Chromium and ffmpeg. Set CHROME to use a browser of your own.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { SCENES } from './scenes.mjs';

const [playwright, out, ...only] = process.argv.slice(2);
if (!out) throw new Error('usage: node record.mjs <folder with playwright> <output folder> [scene ...]');
/** Length of a bar in seconds, and exact lengths per scene when the cut follows real music. */
const cut = process.env.CUT ? JSON.parse(await readFile(process.env.CUT, 'utf8')) : {},
  BAR = cut.bar ?? (60 / 140) * 4,
  STILLS = Number(process.env.STILLS ?? 0);
const { chromium } = createRequire(playwright.endsWith('/') ? playwright : `${playwright}/`)('playwright');
const FPS = 60,
  SIZE = { width: 1920, height: 1080 },
  RATE = 48000;
const URL_ = `${process.env.GAME ?? 'http://localhost:4900'}/worlds/infinity/?test&lang=en`;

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

/** Camera, words and small helpers for the scenes. */
function stage() {
  const style = document.createElement('style');
  style.textContent = `
    #sound,#tip,#grab,#act,#place,#marker,#funde,#banner,#goal{display:none!important}
    body.clean>*:not(#view,#words,#big){visibility:hidden!important}
    #words,#big{position:fixed;z-index:90;pointer-events:none;color:var(--text)}
    #words{left:96px;bottom:88px;max-width:24ch;font:680 68px/1.04 var(--font);font-stretch:var(--wide);letter-spacing:-.035em;text-shadow:0 2px 3px rgb(4 6 18/.5),0 6px 50px rgb(4 6 18/.75);text-wrap:balance}
    #words.name{font-size:112px;font-weight:760;max-width:none;letter-spacing:-.045em}
    body:not(.clean) #words{left:0;right:0;margin:auto;bottom:auto;top:92px;max-width:22ch;text-align:center}
    #hud{zoom:1.35}
    #ask{zoom:1.3}
    #words i{display:inline-block;overflow:hidden;font-style:normal;padding:.06em .12em .16em 0;margin:-.06em 0 -.16em;vertical-align:bottom}
    #words i b{display:inline-block;font-weight:inherit}
    #big{left:0;right:0;top:50%;text-align:center;display:grid;gap:26px;justify-items:center;translate:0 -58%}
    #big h1{font-size:300px;letter-spacing:-.05em}
    #big p{font:640 40px/1.2 var(--font);text-shadow:0 2px 24px rgb(4 6 18/.8)}
    #big small{font:640 34px/1 var(--font);color:var(--text-soft);text-shadow:0 2px 20px rgb(4 6 18/.8)}`;
  document.head.append(style);
  const words = Object.assign(document.createElement('p'), { id: 'words' }),
    big = Object.assign(document.createElement('div'), { id: 'big' }),
    title = document.createElement('h1'),
    line = document.createElement('p'),
    small = document.createElement('small');
  title.dataset.glass = 'letters';
  big.append(title, line, small);
  document.body.append(words, big);
  window.G.glass.add(title);
  const done = new Set(),
    out = (k) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 4;
  /** Only the hero: her two companions step out of the picture. */
  window.alone = () => Object.values(window.G.companions.list).forEach((c) => (c.here = c.g.visible = false));
  window.once = (name, fn) => done.has(name) || (done.add(name), fn());
  window.ease = (k) => k * k * (3 - 2 * k);
  /** Film camera: position, target, lens, and how much it trembles. */
  window.shot = (p, l, fov = 50, shake = 0) => {
    const t = window.reel.clock * 34,
      n = (s) => (Math.sin(t * 1.3 + s) + Math.sin(t * 2.1 + s * 2.7)) * 0.5 * shake;
    window.G.state.shot = {
      p: [p[0] + n(0), p[1] + n(2), p[2] + n(4)],
      l: [l[0] + n(1), l[1] + n(3), l[2] + n(5)],
      fov,
      free: true,
    };
    window.G.cam.fresh = true;
  };
  /** One line of text, word by word, on the beat of the reader. */
  window.words = (text, t, from, to, kind = '') => {
    if (words.dataset.text !== text) {
      words.dataset.text = text;
      words.className = kind;
      words.replaceChildren(
        ...text.split(' ').flatMap((w) => {
          const mask = document.createElement('i'),
            word = document.createElement('b');
          word.textContent = w;
          mask.append(word);
          return [mask, ' '];
        }),
      );
    }
    words.querySelectorAll('b').forEach((b, i) => {
      b.style.transform = `translateY(${(1 - out((t - from - i * 0.07) / 0.55)) * 115}%)`;
    });
    words.style.opacity = t < from ? 0 : Math.min(1, Math.max(0, (to - t) / 0.3));
  };
  window.bigTitle = (text, t, from, to, isLast = false) => {
    title.textContent = text;
    line.textContent = isLast ? 'Play free in your browser. Build the next world with us.' : '';
    small.textContent = isLast ? 'github.com/shoshiiiin/many-skies' : '';
    const k = out((t - from) / 0.7);
    title.style.opacity = t < from ? 0 : Math.min(1, k * 1.6, Math.max(0, (to - t) / 0.3));
    title.style.fontSize = `${Math.round(300 + 70 * (1 - k))}px`; // glass letters are drawn at their real size, so no transform
    line.style.opacity = isLast ? out((t - 1.1) / 0.8) : 0;
    small.style.opacity = isLast ? out((t - 1.7) / 0.8) : 0;
  };
}

async function record(browser, name) {
  const { bars, setup, frame, talk, hud } = SCENES[name],
    seconds = (cut.scenes?.find((c) => c.name === name)?.frames ?? bars * BAR * FPS) / FPS,
    page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log(`${name}: ${e.message}`));
  await page.addInitScript(prepare, { rate: RATE });
  await page.goto(talk ? `${URL_}&talk` : URL_);
  await page.waitForFunction(() => window.boot && document.body.dataset.mode === 'title', null, { timeout: 90000 });
  await page.evaluate(async (s) => {
    window.G.ratio(1);
    window.G.state.save.name = 'Suri';
    await window.boot();
    window.reel.seconds = s;
  }, seconds);
  await page.evaluate(stage);
  await page.evaluate(`(${setup})()`);
  await page.evaluate((hud) => {
    // The trailer has one piece of music for all scenes; here only the world itself is heard.
    document.body.classList.toggle('clean', !hud);
    window.G.act('sound');
    window.G.sound.volume('music', 0);
    window.reel.clock = 0;
  }, !!hud);
  await page.evaluate(`window.reel.scene = ${frame}`);
  await page.evaluate(() => {
    // Menus are already open when their scene begins.
    for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime < 1e5) a.finish();
  });
  if (STILLS) {
    // Quick look: runs through the scene without filming and keeps a few pictures.
    const frames = Math.round(seconds * 30),
      wanted = new Set(Array.from({ length: STILLS }, (_, i) => Math.round(((i + 0.5) / STILLS) * frames)));
    for (let i = 0; i < frames; i++) {
      await page.evaluate(
        ([t, u, beat]) => {
          window.reel.scene(t, u, beat);
          window.reel.frame(1 / 30);
        },
        [i / 30, i / frames, (i / 30 / BAR) * 4],
      );
      if (wanted.has(i))
        await page.screenshot({ path: `${out}/${name}-${String(i).padStart(3, '0')}.jpg`, quality: 85 });
    }
    await page.close();
    console.log(`${name}: looked at`);
    return;
  }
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
      ([t, dt, u, beat]) => {
        window.reel.scene(t, u, beat);
        window.reel.frame(dt);
      },
      [i / FPS, 1 / FPS, i / frames, (i / FPS / BAR) * 4],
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
const names = only.length ? only : Object.keys(SCENES),
  waiting = [...names];
const work = async () => {
  for (let name = waiting.shift(); name; name = waiting.shift())
    await record(browser, name).catch((e) => console.log(`${name} FAILED: ${e.message}`));
};
await Promise.all(Array.from({ length: STILLS ? 3 : 2 }, work));
await browser.close();
console.log('done');
