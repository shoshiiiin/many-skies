// Puts the recorded scenes and the music together.
//
//   node worlds/infinity/tools/cut.mjs plan  <folder>                          writes cut.json, before recording: CUT=<folder>/cut.json
//   python3 worlds/infinity/tools/mix.py <folder> <music.wav> <first bar> <folder>/mix.wav
//   node worlds/infinity/tools/cut.mjs film  <folder> <out.mp4>                joins the pictures, sets the loudness for the web
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { CUT, SCENES } from './scenes.mjs';

const FPS = 60,
  BAR = (60 / 140) * 4,
  LOUDNESS = -14, // LUFS, what video sites expect
  CEILING = 0.82;
/** How loud each scene speaks next to the music, in decibels. Everything not named is quiet. */
const SOUND = {
    turn: 0,
    fight: -2,
    boss: -2,
    choice: 2,
    breath: 2,
    roof: 2,
    shadows: 2,
    face: 2,
    end: -2,
    create: -8,
    skills: -6,
    glide: -8,
  },
  QUIET = -4;

function run(args) {
  const { status, stderr } = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8' });
  if (status !== 0) throw new Error(stderr.slice(-1500));
  return stderr;
}

/** Cuts fall on whole pictures, and rounding never adds up. */
export function plan() {
  let bars = 0;
  const frameAt = (b) => Math.round(b * BAR * FPS),
    scenes = CUT.map((name) => {
      const from = frameAt(bars);
      bars += SCENES[name].bars;
      return { name, at: from / FPS, frames: frameAt(bars) - from, sound: SOUND[name] ?? QUIET };
    });
  return {
    bar: BAR,
    total: frameAt(bars) / FPS,
    scenes,
    music: -2,
    duck: 4,
    hits: [
      [8, -5],
      [20, -7],
      [32, -4],
    ],
    swells: [
      [8, 2.4, -13],
      [20, 1.7, -14],
      [26, 0.9, -19],
      [32, 1.7, -12],
    ],
  };
}

async function film(folder, out) {
  const { scenes, total } = JSON.parse(await readFile(`${folder}/cut.json`, 'utf8'));
  await writeFile(`${folder}/list.txt`, scenes.map(({ name }) => `file '${name}.video.mp4'`).join('\n'));
  // One fixed step up for the whole film. Automatic loudness would lift the quiet beginning and flatten the story.
  const heard = Number(
      run(['-i', `${folder}/mix.wav`, '-af', 'ebur128', '-f', 'null', '-']).match(
        /I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:\s)/,
      )[1],
    ),
    louder = LOUDNESS - heard;
  run([
    ...['-f', 'concat', '-safe', '0', '-i', `${folder}/list.txt`, '-i', `${folder}/mix.wav`],
    ...['-vf', `fade=in:st=0:d=0.5,fade=out:st=${total - 0.7}:d=0.7`],
    ...[
      '-af',
      `volume=${louder}dB,aresample=192000,alimiter=limit=${CEILING}:attack=4:release=60:level=false,aresample=48000`,
    ],
    ...[
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      process.env.CRF ?? '18',
      ...(process.env.RATE ? ['-maxrate', process.env.RATE, '-bufsize', process.env.RATE] : []),
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    ],
    ...['-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', String(total), out],
  ]);
  console.log(run(['-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-']).split('Summary:').at(-1));
}

const [what, folder, out] = process.argv.slice(2);
if (what === 'plan' && folder) await writeFile(`${folder}/cut.json`, JSON.stringify(plan(), null, 2));
else if (what === 'film' && out) await film(folder, out);
else throw new Error('usage: node cut.mjs plan <folder> | film <folder> <out.mp4>');
