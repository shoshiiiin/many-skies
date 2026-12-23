// Decides which piece of music fits the moment. Pure logic, so it can be tested without sound.
const LINGER = 3.5;

/** s: { title, ended, race, boss, fighting, gloomy, village } -> name of a cue in score.js */
export function pickCue(s) {
  if (s.title) return 'title';
  if (s.ended) return 'ending';
  if (s.boss) return 'boss';
  if (s.fighting) return 'fight';
  if (s.race) return 'race';
  if (s.gloomy) return 'story';
  if (s.village) return 'village';
  return 'wander';
}

/** A fight does not end the second nobody is standing: its music stays for a moment, in case more are coming. */
export function createMood() {
  let hold = 0,
    last = null;
  return (dt, s) => {
    const next = pickCue(s),
      isFight = next === 'fight' || next === 'boss',
      wasFight = last === 'fight' || last === 'boss';
    hold = isFight ? LINGER : Math.max(0, hold - dt);
    if (wasFight && !isFight && hold > 0 && !s.title && !s.ended) return last;
    last = next;
    return last;
  };
}
