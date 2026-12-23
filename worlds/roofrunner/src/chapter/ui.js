// HUD and menus. All texts come from texts.js, all colors from chapter.css.
import { L as CHAPTER, lang, techName } from './texts.js';
import { BODIES, SPIRITS, FIRST, NAME_MAX } from '../rpg/tech.js';
import { OUTFITS, HAIRS, cleanName } from '../rpg/save.js';
import { OUTFIT, HAIR } from './colors.js';
import { LOOK } from '../scene/dress.js';
const $ = (s) => document.querySelector(s),
  el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
export function createUi({ touch, text: L = CHAPTER }) {
  document.documentElement.lang = lang;
  document.title = `${L.chapter}: ${L.title}`;
  for (const e of document.querySelectorAll('[data-t]'))
    e.textContent = e.dataset.t.split('.').reduce((o, k) => o[k], L);
  for (const e of document.querySelectorAll('[data-label]'))
    e.setAttribute(
      'aria-label',
      e.dataset.label.split('.').reduce((o, k) => o[k], L),
    );
  $('#help').replaceChildren(
    ...(touch
      ? [el('span', '', L.helpTouch)]
      : L.help.map((t) => {
          const s = el('span'),
            i = t.lastIndexOf(' ') > 0 ? t.search(/ (?=[^ ]+$)/) : -1,
            [a, b] =
              lang === 'de' || i < 0
                ? [t.slice(0, i), t.slice(i + 1)]
                : [t.split(' ')[0], t.split(' ').slice(1).join(' ')];
          s.append(el('b', '', a), ` ${b}`);
          return s;
        })),
  );
  const body = document.body,
    bars = new Map(),
    last = {},
    put = (key, value, fn) => {
      if (last[key] !== value) {
        last[key] = value;
        fn(value);
      }
    };
  let tipTime = 0,
    tipKey = '',
    talkDone = null,
    choice = {},
    nudge = 0;
  const mode = (m) => {
      body.dataset.mode = m;
    },
    fill = (s, name) => s.replaceAll('{name}', name);
  function options(box, keys, current, label, swatch, pick) {
    box.replaceChildren(
      ...keys.map((k) => {
        const b = el('button', 'pick');
        b.type = 'button';
        b.setAttribute('aria-pressed', k === current);
        if (swatch) {
          const s = el('i');
          s.style.background = swatch(k);
          b.append(s);
        }
        const [t, sub] = [label(k)].flat();
        b.append(el('b', '', t));
        if (sub) b.append(el('small', '', sub));
        b.onclick = () => {
          for (const q of box.children) q.setAttribute('aria-pressed', q === b);
          pick(k);
        };
        return b;
      }),
    );
  }
  addEventListener('keydown', (e) => {
    if (talkDone && ['Space', 'Enter', 'KeyE'].includes(e.code) && !e.repeat) {
      e.preventDefault();
      talkDone();
    }
  });
  $('#talk').addEventListener('pointerdown', () => talkDone?.());
  return {
    mode,
    get tipKey() {
      return tipTime > 0 ? tipKey : '';
    },
    load(v) {
      $('#loader i').style.transform = `scaleX(${v})`;
    },
    fail() {
      mode('failed');
      $('#load-text').textContent = L.failed;
    },
    bind(actions) {
      for (const [id, fn] of Object.entries(actions)) {
        const b = $(`#${id}`);
        if (b)
          b.onclick = () => {
            b.blur();
            fn(b);
          };
      }
    },
    title(hasSave) {
      $('#start').textContent = hasSave ? L.resume : L.start;
      $('#fresh').hidden = !hasSave;
      $('#fresh').textContent = L.restart;
    },
    side(s) {
      put('side', s, () => {
        body.dataset.side = s;
        $('#side').textContent = L.sides[s];
      });
    },
    goal(key) {
      put('goal', key, () => {
        $('#goal').textContent = key ? L.goals[key] : '';
        $('#goal').classList.toggle('on', !!key);
      });
    },
    tip(key, time = 5) {
      tipKey = key;
      tipTime = time;
      $('#tip').textContent = L.tips[key];
      $('#tip').classList.add('on');
    },
    untip(key) {
      if (!key || tipKey === key) tipTime = 0;
    },
    nudge() {
      nudge = 0.7;
      $('#dial').classList.add('nudge');
    },
    say(who, text, name) {
      body.dataset.talk = who;
      $('#who').textContent = L.who[who] ?? name;
      $('#line').textContent = fill(text, name);
      $('#next').textContent = touch ? L.nextTouch : L.next;
      return new Promise((r) => {
        talkDone = () => {
          talkDone = null;
          r();
        };
      });
    },
    hush() {
      delete body.dataset.talk;
    },
    advance() {
      talkDone?.();
    },
    get talking() {
      return !!talkDone;
    },
    choice(o) {
      const box = $('#choice');
      box.classList.toggle('on', !!o);
      if (!o) return;
      for (const k of ['give', 'take']) {
        const b = $(`#b-${k}`);
        b.hidden = !o[k];
        if (o[k]) {
          put(`c-${k}`, o[k], (t) => {
            b.querySelector('b').textContent = t;
          });
          b.style.setProperty('--p', o.which === k ? o.hold.toFixed(3) : 0);
        }
      }
    },
    holds: choice,
    forge(tech, done) {
      let t = { ...(tech ?? FIRST) };
      const show = () => {
        $('#tech-name').placeholder = techName({ ...t, name: '' });
        $('#tech-name').maxLength = NAME_MAX;
      };
      options(
        $('#bodies'),
        Object.keys(BODIES),
        t.body,
        (k) => L.forge.bodies[k],
        null,
        (body) => {
          t = { ...t, body };
          show();
        },
      );
      options(
        $('#spirits'),
        Object.keys(SPIRITS),
        t.spirit,
        (k) => L.forge.spirits[k],
        null,
        (spirit) => {
          t = { ...t, spirit };
          show();
        },
      );
      $('#tech-name').value = t.name;
      show();
      $('#forge-ok').onclick = () => done({ ...t, name: $('#tech-name').value.trim().slice(0, NAME_MAX) });
      mode('forge');
    },
    look(look, change, done) {
      let l = { ...look };
      $('#hero-name').value = l.name;
      $('#hero-name').oninput = (e) => {
        l = { ...l, name: cleanName(e.target.value) };
        change(l);
      };
      options(
        $('#outfits'),
        OUTFITS,
        l.outfit,
        (k) => L.outfits[k],
        (k) => {
          const c = { ...LOOK, ...OUTFIT[k] };
          return `linear-gradient(135deg,${c.cloth} 0 52%,${c.sash} 52% 68%,${c.pants} 68%)`;
        },
        (outfit) => {
          l = { ...l, outfit };
          change(l);
        },
      );
      options(
        $('#hairs'),
        HAIRS,
        l.hair,
        (k) => L.hairs[k],
        (k) => HAIR[k],
        (hair) => {
          l = { ...l, hair };
          change(l);
        },
      );
      $('#look-ok').onclick = () => done(l);
      mode('look');
    },
    end(r) {
      $('#end h2').textContent = r.good ? L.end.give : L.end.take;
      $('#end-text').textContent = r.good ? L.end.giveText : L.end.takeText;
      $('#end dl').replaceChildren(
        ...[
          [L.end.given, r.given],
          [L.end.taken, r.taken],
          [L.end.way, L.end.ways[r.side ?? 'none']],
          [L.end.time, `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`],
        ].map(([k, v]) => {
          const d = el('div');
          d.append(el('dt', '', k), el('dd', '', v));
          return d;
        }),
      );
      mode('end');
    },
    foes(list) {
      const seen = new Set();
      for (const q of list) {
        seen.add(q.id);
        let b = bars.get(q.id);
        if (!b) {
          b = el('div', 'foe');
          b.append(el('i', 'sun'), el('i', 'moon'));
          bars.set(q.id, b);
          $('#foes').append(b);
        }
        b.classList.toggle('boss', !!q.boss);
        b.style.transform = q.boss ? '' : `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`;
        b.style.setProperty('--b', q.body.toFixed(3));
        b.style.setProperty('--m', q.mind.toFixed(3));
      }
      for (const [id, b] of bars) b.hidden = !seen.has(id);
    },
    marker(m) {
      const e = $('#marker');
      e.hidden = !m;
      if (!m) return;
      e.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`;
      put('dist', m.d, (d) => {
        e.querySelector('b').textContent = `${d} m`;
      });
      e.classList.toggle('edge', m.edge);
      e.style.setProperty('--a', `${m.a.toFixed(2)}rad`);
    },
    tick(dt, s) {
      tipTime -= dt;
      if (tipTime <= 0) $('#tip').classList.remove('on');
      if (nudge > 0 && (nudge -= dt) <= 0) $('#dial').classList.remove('nudge');
      put('life', Math.round(s.life), (v) => {
        $('#life i').style.transform = `scaleX(${v / 100})`;
        $('#life').classList.toggle('low', v < 30);
        $('#life').setAttribute('aria-valuenow', v);
      });
      put('energy', Math.round(s.energy * 60), (v) => {
        $('#dial').style.setProperty('--e', v / 60);
        $('#dial').classList.toggle('full', v >= 60);
      });
      put('tech', s.tech ? techName(s.tech) : '', (t) => {
        $('#tech').hidden = !t;
        $('#tech b').textContent = t;
        body.dataset.tech = !!t;
      });
      put('grab', !!s.grab, (v) => $('#grab').classList.toggle('on', v));
      put('way', s.way, (w) => {
        body.dataset.way = w ?? 'none';
      });
    },
  };
}
