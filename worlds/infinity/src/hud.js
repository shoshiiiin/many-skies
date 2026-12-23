import { T, language } from './texts.js';
import { SIZE, HALF, terrain, riverZ, paved, trail } from './land.js';
import { RUNNER } from './palette/runner.js';
const $ = (q) => document.querySelector(q);
export function createHud(trees) {
  document.documentElement.lang = language;
  document.title = T.title;
  $('#view').ariaLabel = T.view;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = T[e.dataset.t];
  $('#keys').replaceChildren(
    ...T.keys.map(([k, v]) => {
      const s = document.createElement('span'),
        b = document.createElement('b');
      b.textContent = k;
      s.append(b, ` ${v}`);
      return s;
    }),
  );
  const base = document.createElement('canvas');
  base.width = base.height = SIZE * 2;
  const map = $('#map'),
    m = map.getContext('2d');
  let tipTime = 0;
  const api = {
    mode(v) {
      document.body.dataset.mode = v;
    },
    load(v) {
      $('#bar').style.transform = `scaleX(${v})`;
    },
    fail() {
      $('#load-text').textContent = T.failed;
      api.mode('failed');
    },
    /** Paint the map once; roofs come from the same height data you walk on. */
    drawMap(solids) {
      const g = base.getContext('2d'),
        im = g.createImageData(SIZE, SIZE);
      for (let j = 0; j < SIZE; j++)
        for (let i = 0; i < SIZE; i++) {
          const x = i - HALF,
            z = j - HALF,
            h = terrain(x, z),
            t = solids.top(x, z),
            s = Math.abs(terrain(x + 1, z) - terrain(x - 1, z)) + Math.abs(terrain(x, z + 1) - terrain(x, z - 1));
          let c =
            h < -0.9
              ? [70, 150, 156]
              : paved(x, z)
                ? [232, 206, 170]
                : trail(x, z) > 0.5
                  ? [214, 170, 120]
                  : [112, 168, 82];
          if (h > 24 || s > 4.5) c = [176, 150, 116];
          if (t > h + 2.5 && paved(x, z)) c = [201, 92, 58];
          else if (t > h + 0.3 && h < 0) c = [200, 82, 60];
          im.data.set([...c, 255], (j * SIZE + i) * 4);
        }
      const tmp = document.createElement('canvas');
      tmp.width = tmp.height = SIZE;
      tmp.getContext('2d').putImageData(im, 0, 0);
      g.imageSmoothingEnabled = false;
      g.drawImage(tmp, 0, 0, SIZE * 2, SIZE * 2);
      for (const t of trees) {
        g.fillStyle = t.kind ? RUNNER.minimap.pine : RUNNER.minimap.maple;
        g.beginPath();
        g.arc((t.x + HALF) * 2, (t.z + HALF) * 2, 4.4 * t.s, 0, 7);
        g.fill();
      }
      void riverZ;
    },
    map(x, z, yaw, cam, thief) {
      const s = map.width,
        c = s / 2,
        k = 1.15;
      m.clearRect(0, 0, s, s);
      m.save();
      m.beginPath();
      m.arc(c, c, c, 0, 7);
      m.clip();
      m.fillStyle = RUNNER.minimap.background;
      m.fillRect(0, 0, s, s);
      m.translate(c, c);
      m.rotate(cam + Math.PI);
      m.scale(k, k);
      m.drawImage(base, -(x + HALF) * 2, -(z + HALF) * 2);
      m.restore();
      const dot = (dx, dz, a, col, r) => {
        const q = cam + Math.PI,
          X = (dx * Math.cos(q) - dz * Math.sin(q)) * 2 * k,
          Y = (dx * Math.sin(q) + dz * Math.cos(q)) * 2 * k,
          l = Math.hypot(X, Y),
          f = Math.min(1, (c - 14) / (l || 1));
        m.save();
        m.translate(c + X * f, c + Y * f);
        m.fillStyle = col;
        m.strokeStyle = RUNNER.minimap.dotOutline;
        m.lineWidth = 4;
        m.beginPath();
        if (a === null) m.arc(0, 0, r, 0, 7);
        else {
          m.rotate(-a + q + Math.PI);
          m.moveTo(0, -r * 1.5);
          m.lineTo(r, r);
          m.lineTo(0, r * 0.45);
          m.lineTo(-r, r);
          m.closePath();
        }
        m.stroke();
        m.fill();
        m.restore();
      };
      if (thief) dot(thief.x - x, thief.z - z, null, RUNNER.minimap.thiefDot, 9);
      dot(0, 0, yaw, RUNNER.minimap.heroDot, 11);
    },
    tip(text, s = 4) {
      $('#tip').textContent = text;
      $('#tip').classList.add('on');
      tipTime = s;
    },
    bells(n) {
      document.querySelectorAll('#bells i').forEach((e, i) => e.classList.toggle('on', i < n));
    },
    chase(d) {
      $('#chase').textContent = d === null ? '' : T.chase(Math.round(d));
    },
    breath(v, low) {
      $('#breath div').style.setProperty('--fill', v.toFixed(3));
      $('#breath').classList.toggle('low', low);
    },
    arrow(p) {
      const e = $('#arrow');
      e.hidden = !p;
      if (p) {
        e.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.a}rad)`;
        e.classList.toggle('edge', p.edge);
      }
    },
    grab(v) {
      $('#grab').classList.toggle('on', v);
    },
    clock(s) {
      return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    },
    won(time, best) {
      $('#won-time').textContent = api.clock(time);
      $('#won-best').textContent = api.clock(best);
      api.mode('won');
    },
    tick(dt) {
      if (tipTime > 0 && (tipTime -= dt) <= 0) $('#tip').classList.remove('on');
    },
    bind(on) {
      $('#start').onclick = on.start;
      $('#again').onclick = on.start;
      $('#free').onclick = on.free;
      $('#b-jump').onpointerdown = (e) => {
        e.preventDefault();
        on.act('jump');
      };
      $('#b-gust').onpointerdown = (e) => {
        e.preventDefault();
        on.act('gust');
      };
      const s = $('#sound'),
        label = (v) => {
          s.setAttribute('aria-pressed', v);
          s.setAttribute('aria-label', v ? T.soundOn : T.soundOff);
        };
      label(false);
      on.sound(label);
      s.onclick = () => {
        on.act('sound');
        s.blur();
      };
    },
  };
  return api;
}
