"""Mixes the trailer: one piece of music, the sounds of every scene, and a few big hits made from scratch.

    python3 mix.py <folder with the recorded scenes> <music.wav> <start of the first bar in seconds> <out.wav>

Needs numpy and scipy. Levels are in decibels; the last step (loudness for the web) is done by ffmpeg in cut.mjs.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt

RATE = 48000
gain = lambda db: 10 ** (db / 20)
noise = np.random.default_rng(7)


def read(path):
    rate, data = wavfile.read(path)
    if rate != RATE:
        raise SystemExit(f"{path}: {rate} Hz, expected {RATE}")
    data = data.astype(np.float64) / (np.iinfo(data.dtype).max if data.dtype.kind == "i" else 1)
    return data if data.ndim == 2 else np.repeat(data[:, None], 2, 1)


def band(x, low, high):
    return sosfilt(butter(2, [low, high], "band", fs=RATE, output="sos"), x, axis=0)


def fade(x, a, b):
    env = np.ones(len(x))
    na, nb = int(a * RATE), int(b * RATE)
    if na:
        env[:na] = np.sin(np.linspace(0, np.pi / 2, na)) ** 2
    if nb:
        env[-nb:] *= np.cos(np.linspace(0, np.pi / 2, nb)) ** 2
    return x * env[:, None]


def put(track, x, at):
    start = int(round(at * RATE))
    if start < 0:
        x, start = x[-start:], 0
    n = min(len(x), len(track) - start)
    if n > 0:
        track[start : start + n] += x[:n]


def boom(seconds=2.6):
    """A deep drum far away: a falling sine and a short crack on top."""
    t = np.arange(int(seconds * RATE)) / RATE
    pitch = 38 + 70 * np.exp(-t * 22)
    body = np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t * 2.1)
    crack = band(noise.standard_normal((len(t), 2)), 180, 2600) * np.exp(-t * 16)[:, None]
    return np.tanh(1.6 * body)[:, None] * 0.8 + crack * 0.5


def swell(seconds):
    """Air that rushes in and stops exactly on the cut."""
    n = int(seconds * RATE)
    k = np.linspace(0, 1, n)
    air = noise.standard_normal((n, 2))
    low, high = band(air, 200, 900), band(air, 1500, 9000)
    return fade((low * (1 - k)[:, None] + high * k[:, None]) * (k**3)[:, None], 0.05, 0.012)


def wind(seconds):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    air = band(band(noise.standard_normal((n, 2)), 160, 800), 100, 800)
    slow = np.stack([0.55 + 0.45 * np.sin(2 * np.pi * t * f + p) for f, p in ((0.13, 0), (0.17, 1.4))], 1)
    return fade(air * slow, 1.2, 1.5)


def level(x):
    """How loud the loudest 0.4 seconds are."""
    size = int(0.4 * RATE)
    if len(x) < size:
        return np.sqrt((x**2).mean())
    power = np.cumsum(np.concatenate([[0], (x**2).mean(1)]))
    return np.sqrt((power[size:] - power[:-size]).max() / size)


def limit(x, ceiling):
    """Turns single peaks down for a few milliseconds instead of cutting them off."""
    reach = int(0.004 * RATE)
    need = np.minimum(1, ceiling / np.maximum(np.abs(x).max(1), 1e-9))
    held = minimum_filter1d(need, 2 * reach + 1)
    return x * uniform_filter1d(held, reach)[:, None]


def main(folder, music_file, first_bar, out):
    plan = json.loads((Path(folder) / "cut.json").read_text())
    length = plan["total"]
    track = lambda: np.zeros((int(length * RATE), 2))
    music, scenes, hits = track(), track(), track()

    put(music, read(music_file)[int(float(first_bar) * RATE) :], 0)
    for scene in plan["scenes"]:
        sound = read(Path(folder) / f"{scene['name']}.wav")
        loud = level(sound)
        if not loud:
            continue
        # Every scene to the same loudness first, at most 6 dB up; then the level the cut asks for.
        lift = min(gain(-17) / loud, gain(6))
        put(scenes, fade(sound * lift * gain(scene["sound"]), 0.01, 0.05), scene["at"])

    bar = plan["bar"]
    put(hits, wind(8 * bar) * gain(-27), 0)
    for at, db in plan["hits"]:
        put(hits, boom() * gain(db), at * bar)
    for at, seconds, db in plan["swells"]:
        put(hits, swell(seconds) * gain(db), at * bar - seconds)

    # The music steps back a little while the scene speaks: fast down, slow up.
    size = 480
    heard = np.array([np.sqrt((scenes[i : i + size] ** 2).mean()) for i in range(0, len(scenes), size)])
    want = np.clip(20 * np.log10(np.maximum(heard, 1e-5)) + 30, 0, 12) / 12 * plan["duck"]
    down = np.zeros_like(want)
    for i in range(1, len(want)):
        down[i] = down[i - 1] + (want[i] - down[i - 1]) * (0.5 if want[i] > down[i - 1] else 0.04)
    music *= gain(-np.interp(np.arange(len(music)) / size, np.arange(len(down)), down))[:, None]

    mix = music * gain(plan["music"]) + scenes + hits
    mix = fade(mix, 0, 0.9)
    print(f"peak before the limiter {20 * np.log10(np.abs(mix).max()):.1f} dB")
    mix = limit(mix, gain(-1.5))
    for name, x in (("music", music * gain(plan["music"])), ("scenes", scenes), ("hits", hits)):
        rows = [20 * np.log10(np.sqrt((p**2).mean()) + 1e-6) for p in np.array_split(x, round(length / bar))]
        print(f"{name:7}", " ".join(f"{r:4.0f}" for r in rows))
    wavfile.write(out, RATE, mix.astype(np.float32))


if __name__ == "__main__":
    if len(sys.argv) != 5:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
