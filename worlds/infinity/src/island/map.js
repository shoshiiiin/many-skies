// Map: small disc at the top right and a large map for travelling. Both show the same image, drawn once.
import { SIZE, HALF, ROW, CELL, TINT, TINT_CELL, WATER } from './terrain.js';
import { T } from './texts.js';
import { MAP_COLORS } from '../palette/map.js';
const MINI = 168,
  SPAN = 330,
  $ = (s) => document.querySelector(s);
function drawIsland({ height, detail, tint }) {
  const c = document.createElement('canvas');
  c.width = c.height = TINT;
  const g = c.getContext('2d'),
    img = g.createImageData(TINT, TINT);
  for (let j = 0; j < TINT; j++)
    for (let i = 0; i < TINT; i++) {
      const q = Math.round((j * TINT_CELL) / CELL) * ROW + Math.round((i * TINT_CELL) / CELL),
        t = (j * TINT + i) * 4,
        h = height[q],
        light = 0.86 - detail[q * 4] * 0.5 - detail[q * 4 + 1] * 0.35,
        way = detail[q * 4 + 3],
        steep = Math.hypot(detail[q * 4], detail[q * 4 + 1]) > 0.68;
      let col;
      if (h < WATER) {
        const d = Math.min(1, (WATER - h) / 6);
        col = [88 - d * 52, 176 - d * 70, 190 - d * 42];
      } else {
        col =
          way > 0.4
            ? [232, 205, 158]
            : steep
              ? [168, 152, 138]
              : h > 140
                ? [236, 238, 246]
                : [tint[t] * 0.9 + 28, tint[t + 1] * 0.9 + 22, tint[t + 2] * 0.9 + 30];
        if (h < 1.4 && way < 0.4) col = [240, 222, 176];
        col = col.map((v) => v * light);
      }
      img.data.set([...col, 255], t);
    }
  g.putImageData(img, 0, 0);
  return c;
}
export function createMap(land, { travel, mark }) {
  const island = drawIsland(land),
    mini = $('#mini'),
    big = $('#map-image'),
    pins = $('#map-pins'),
    g = mini.getContext('2d'),
    ratio = Math.min(2, devicePixelRatio);
  mini.width = mini.height = MINI * ratio;
  big.width = big.height = TINT;
  big.getContext('2d').drawImage(island, 0, 0);
  const place = (e, x, z) => {
      e.style.left = `${((x + HALF) / SIZE) * 100}%`;
      e.style.top = `${((z + HALF) / SIZE) * 100}%`;
    },
    pin = (cls, label, x, z, click) => {
      const b = document.createElement(click ? 'button' : 'span');
      b.className = `pin ${cls}`;
      if (click) {
        b.type = 'button';
        b.onclick = (e) => {
          e.stopPropagation();
          click();
        };
      }
      const t = document.createElement('b');
      t.textContent = label;
      b.append(document.createElement('i'), t);
      if (click) b.setAttribute('aria-label', `${T.travel} ${label}`);
      place(b, x, z);
      pins.append(b);
      return b;
    };
  $('#map-sheet').addEventListener('click', (e) => {
    const r = big.getBoundingClientRect(),
      x = ((e.clientX - r.left) / r.width) * SIZE - HALF,
      z = ((e.clientY - r.top) / r.height) * SIZE - HALF;
    if (Math.abs(x) < HALF && Math.abs(z) < HALF) mark(x, z);
  });
  let wait = 0;
  return {
    show({ shrines, rifts, hero, goal, stats }) {
      pins.replaceChildren();
      for (const s of shrines)
        pin(`shrine${s.lit ? ' lit' : ''}`, T.places[s.id], s.x, s.z, s.lit ? () => travel(s) : null);
      for (const r of rifts)
        pin(
          `rift${r.open ? '' : ' shut'}${r.sealed ? ' sealed' : ''}`,
          T.places[r.last ? 'grund' : r.id],
          r.x,
          r.z,
          null,
        );
      if (goal) pin('goal', '', goal.x, goal.z, null);
      const h = pin('hero', '', hero.x, hero.z, null);
      h.style.setProperty('--a', `${Math.PI - hero.yaw}rad`);
      $('#map-stats').textContent = stats;
    },
    update(dt, { pos, yaw, look, shrines, rifts, cranes, goal, foes, night }) {
      wait -= dt;
      if (wait > 0) return;
      wait = 0.05;
      const R = MINI / 2,
        k = MINI / SPAN,
        at = (x, z) => [(x - pos.x) * k, (z - pos.z) * k];
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, MINI, MINI);
      g.save();
      g.beginPath();
      g.arc(R, R, R - 3, 0, 6.3);
      g.clip();
      g.fillStyle = MAP_COLORS.water;
      g.fillRect(0, 0, MINI, MINI);
      g.translate(R, R);
      g.rotate(look + Math.PI);
      const s = SIZE * k;
      g.imageSmoothingEnabled = true;
      g.drawImage(island, (-HALF - pos.x) * k, (-HALF - pos.z) * k, s, s);
      if (night > 0.02) {
        g.fillStyle = `rgba(16,22,74,${0.5 * night})`;
        g.fillRect(-MINI, -MINI, MINI * 2, MINI * 2);
      }
      const dot = (x, z, r, c, edge) => {
        let [a, b] = at(x, z);
        const l = Math.hypot(a, b),
          m = R - 11;
        if (l > m) {
          if (!edge) return;
          a *= m / l;
          b *= m / l;
        }
        g.beginPath();
        g.arc(a, b, r, 0, 6.3);
        g.fillStyle = c;
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = MAP_COLORS.outline;
        g.stroke();
      };
      for (const c of cranes) dot(c[0], c[2], 2.6, MAP_COLORS.crane);
      for (const q of shrines) dot(q.x, q.z, 5, q.lit ? MAP_COLORS.shrine.lit : MAP_COLORS.shrine.unlit);
      for (const q of rifts) if (q.open) dot(q.x, q.z, 5.5, MAP_COLORS.rift);
      for (const f of foes) dot(f.pos.x, f.pos.z, 3.6, MAP_COLORS.foe);
      if (goal) dot(goal.x, goal.z, 6.5, MAP_COLORS.goal, true);
      g.restore();
      g.save();
      g.translate(R, R);
      g.rotate(look - yaw);
      g.beginPath();
      g.moveTo(0, -9);
      g.lineTo(6.5, 7);
      g.lineTo(0, 3.5);
      g.lineTo(-6.5, 7);
      g.closePath();
      g.fillStyle = MAP_COLORS.goal;
      g.strokeStyle = MAP_COLORS.outline;
      g.lineWidth = 2.5;
      g.stroke();
      g.fill();
      g.restore();
    },
  };
}
