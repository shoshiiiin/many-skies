// Plays animations on a figure and cross-fades smoothly between them.
export function createActor(hero) {
  let tracks = [];
  return {
    get clip() {
      return tracks[0]?.clip;
    },
    play(clip, { rate = 1, loop = true, fade = 0.14, from = 0, again = false } = {}) {
      if (tracks[0]?.clip === clip && !again) {
        tracks = [{ ...tracks[0], rate }, ...tracks.slice(1)];
        return;
      }
      tracks = [{ clip, rate, loop, fade, t: from, age: 0 }, ...tracks].slice(0, 4);
    },
    pose(dt, options) {
      let left = 1;
      const layers = [];
      tracks = tracks.map((q) => ({ ...q, t: q.t + dt * q.rate, age: q.age + dt }));
      for (const [i, q] of tracks.entries()) {
        const k = i === tracks.length - 1 ? 1 : Math.min(1, q.age / q.fade);
        layers.push({ clip: q.clip, t: q.t, loop: q.loop, w: left * k });
        left *= 1 - k;
        if (left < 0.002) {
          tracks = tracks.slice(0, i + 1);
          break;
        }
      }
      hero.pose(dt, layers, options);
    },
  };
}
