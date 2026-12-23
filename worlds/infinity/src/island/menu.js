// The role menu (skills, shadow change, loot, figure), skill bar, selection wheel, find notices and questions with multiple answers.
import { T } from './texts.js';
import { HOUSES, NODES, SLOTS, pointsLeft, canLearn, learn, assign, reset } from './skills.js';
import { LEGENDS, SELF, unlocked } from './legends.js';
import { WEAR, RARE, STATS, total, BAG_MAX } from './loot.js';
import { STYLES, GEARS, CALLS, DYES, SIZE, randomFigure } from './look.js';
import { cleanName } from '../rpg/save.js';
import { icon } from './icons.js';
const $ = (s) => document.querySelector(s),
  TABS = ['koennen', 'wandel', 'beute', 'figur'],
  el = (tag, cls = '', ...kids) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids.filter((k) => k !== null && k !== undefined));
    return e;
  },
  btn = (cls, fn, ...kids) => {
    const b = el('button', cls, ...kids);
    b.type = 'button';
    b.onclick = fn;
    return b;
  },
  STEPS = [SIZE[0], 0.94, 1, 1.08, SIZE[1]],
  KEYS = ['1', '2', '3', '4'];
/** get/keep: save state; who(): point tally; on: callbacks into the game. */
export function createMenu({ get, keep, who, name, on }) {
  const box = $('#rolle'),
    body = $('#rolle .inhalt'),
    tabs = $('#rolle nav'),
    M = { tab: 'koennen', node: 'doppel', item: null, creating: false, form: SELF };
  const say = (k) => T.menu[k],
    again = (keepFocus = true) => {
      const key = keepFocus ? document.activeElement?.dataset?.key : null,
        top = body.querySelector('.scroll')?.scrollTop ?? 0;
      draw();
      if (key) body.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
      const s = body.querySelector('.scroll');
      if (s) s.scrollTop = top;
    },
    keyed = (e, key) => {
      e.dataset.key = key;
      return e;
    };
  // ---- Skills
  function tree() {
    const w = who(),
      wrap = el('div', 'baum scroll');
    for (const [house, h] of Object.entries(HOUSES)) {
      const col = el('div', 'haus');
      col.style.setProperty('--ton', h.tone);
      const plan = el('div', 'aeste');
      plan.innerHTML =
        '<svg viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true"><path d="M50 22 L24 74 M50 22 L76 74 M24 74 L50 126 M76 74 L50 126 M50 126 L50 178"/></svg>';
      h.nodes.forEach((n, i) => {
        const has = w.learned.includes(n.id),
          can = canLearn(n.id, w),
          b = keyed(
            btn(
              `knoten k${i}${has ? ' hat' : can ? ' kann' : ''}${n.aktiv ? '' : ' still'}`,
              () => {
                M.node = n.id;
                again();
              },
              icon(n.id),
            ),
            n.id,
          );
        b.setAttribute('aria-label', T.skills[n.id][0]);
        b.setAttribute('aria-pressed', M.node === n.id);
        b.onfocus = () => {
          if (M.node !== n.id) {
            M.node = n.id;
            for (const q of wrap.querySelectorAll('.knoten')) q.setAttribute('aria-pressed', q === b);
            info.replaceChildren(...detail().childNodes);
          }
        };
        b.ondblclick = () => buy(n.id);
        plan.append(b);
      });
      col.append(el('h3', '', T.houses[house][0]), plan);
      wrap.append(col);
    }
    const info = detail();
    return [
      el(
        'div',
        'punkte',
        el('b', '', String(pointsLeft(w))),
        ` ${say('points')}`,
        keyed(
          btn(
            'klein',
            () => {
              keep({ skills: reset(get().skills.home) });
              on.skills();
              again();
            },
            say('reset'),
          ),
          'reset',
        ),
      ),
      wrap,
      info,
    ];
  }
  function buy(id) {
    const w = who(),
      n = learn(id, w);
    if (n === w) return;
    keep({ skills: { home: n.home, learned: n.learned, bar: n.bar } });
    on.skills(id);
    again();
  }
  function detail() {
    const id = M.node,
      n = NODES[id],
      w = who(),
      has = w.learned.includes(id),
      open = !n.need.length || n.need.some((k) => w.learned.includes(k)),
      e = el('div', 'detail');
    e.style.setProperty('--ton', n.tone);
    e.append(
      el(
        'div',
        'kopf',
        icon(id),
        el(
          'div',
          '',
          el('h3', '', T.skills[id][0]),
          el(
            'small',
            '',
            n.aktiv
              ? `${say('active')}   ${Math.round(n.aktiv.e * 100)} % ${say('power')}   ${n.aktiv.c} s ${say('pause')}`
              : say('passive'),
          ),
        ),
      ),
      el('p', '', T.skills[id][1]),
    );
    if (!has) {
      const b = keyed(
        btn('', () => buy(id), `${say('learn')} (${n.cost})`),
        'lernen',
      );
      b.disabled = !canLearn(id, w);
      e.append(b);
      if (b.disabled) e.append(el('small', 'warum', open ? say('poor') : say('locked')));
    } else if (n.aktiv)
      e.append(
        el(
          'div',
          'plaetze',
          el('small', '', say('slot')),
          ...Array.from({ length: SLOTS }, (_, i) => {
            const b = keyed(
              btn(
                'platz',
                () => {
                  keep({ skills: { ...get().skills, bar: assign(get().skills.bar, i, id) } });
                  on.skills();
                  again();
                },
                String(i + 1),
              ),
              `platz${i}`,
            );
            b.setAttribute('aria-pressed', get().skills.bar[i] === id);
            return b;
          }),
        ),
      );
    else e.append(el('small', '', say('learned')));
    return e;
  }
  // ---- Shadow change
  function forms() {
    const has = unlocked(get()),
      list = el('div', 'legenden scroll');
    for (const id of [SELF, ...Object.keys(LEGENDS)]) {
      const F = LEGENDS[id],
        open = has.includes(id),
        [n, t] = T.forms[id],
        skills = id === SELF ? get().skills.bar : F.bar,
        b = keyed(
          btn(
            `legende${open ? '' : ' zu'}`,
            () => {
              if (!open) return;
              keep({ form: id });
              on.form(id);
              again();
            },
            icon(id),
            el(
              'div',
              '',
              el('b', '', open ? n : '???'),
              el('span', '', open ? t : T.formLock[id]),
              open
                ? el(
                    'div',
                    'reihe',
                    ...skills.filter(Boolean).map((k) => {
                      const s = el('i', '', icon(k));
                      s.style.color = NODES[k].tone;
                      s.title = T.skills[k][0];
                      return s;
                    }),
                  )
                : null,
              open && F ? el('small', '', `${say('gifts')}: ${F.gifts.map((k) => T.skills[k][0]).join(', ')}`) : null,
            ),
          ),
          id,
        );
      b.setAttribute('aria-pressed', get().form === id);
      if (!open) b.setAttribute('aria-disabled', 'true');
      list.append(b);
    }
    return [list];
  }
  // ---- Loot
  const itemName = (i) => T.base[i.slot][i.base],
    statLine = (i) => Object.entries(i.stats).map(([k, v]) => el('span', '', `+${v} % ${T.stat[k]}`));
  function loot() {
    const { bag, worn } = get(),
      sum = total(worn),
      left = el('div', 'getragen'),
      grid = el('div', 'beutel scroll'),
      cell = (i, key, slot) => {
        const b = keyed(
          btn(
            `stueck${i ? '' : ' leer'}`,
            () => {
              M.item = i;
              again();
            },
            icon(slot ?? i.slot),
          ),
          key,
        );
        if (i) {
          b.style.setProperty('--guete', RARE[i.rare]);
          b.setAttribute('aria-label', `${itemName(i)}, ${T.rare[i.rare]}`);
          b.onfocus = () => {
            if (M.item !== i) {
              M.item = i;
              info.replaceChildren(...about().childNodes);
            }
          };
          b.ondblclick = () => swap(i);
        } else b.setAttribute('aria-label', T.wear[slot]);
        b.setAttribute('aria-pressed', !!i && M.item === i);
        return b;
      };
    for (const s of WEAR) left.append(el('div', '', cell(worn[s], `an-${s}`, s), el('small', '', T.wear[s])));
    left.append(
      el(
        'div',
        'summe',
        el('b', '', say('sum')),
        ...Object.keys(STATS)
          .filter((k) => sum[k])
          .map((k) => el('span', '', `+${sum[k]} % ${T.stat[k]}`)),
      ),
    );
    bag.forEach((i) => grid.append(cell(i, `st-${i.id}`)));
    if (!bag.length) grid.append(el('p', 'hinweis', say('empty')));
    const info = about();
    return [el('div', 'punkte', el('b', '', `${bag.length}`), ` / ${BAG_MAX}`), left, grid, info];
  }
  function swap(i) {
    const { bag, worn } = get(),
      on1 = worn[i.slot] === i;
    if (on1 && bag.length >= BAG_MAX) return;
    keep(
      on1
        ? { worn: { ...worn, [i.slot]: null }, bag: [...bag, i] }
        : {
            worn: { ...worn, [i.slot]: i },
            bag: [...bag.filter((q) => q !== i), ...(worn[i.slot] ? [worn[i.slot]] : [])],
          },
    );
    on.gear();
    again();
  }
  function about() {
    const i = M.item,
      e = el('div', 'detail');
    if (!i) return e;
    const { bag, worn } = get(),
      is = worn[i.slot] === i;
    if (!is && !bag.includes(i)) {
      M.item = null;
      return e;
    }
    e.style.setProperty('--ton', RARE[i.rare]);
    const now = worn[i.slot];
    e.append(
      el(
        'div',
        'kopf',
        icon(i.slot),
        el('div', '', el('h3', '', itemName(i)), el('small', '', `${T.rare[i.rare]}   ${T.wear[i.slot]}`)),
      ),
      el('div', 'werte', ...statLine(i), i.gift ? el('span', 'gabe', `${say('gift')}: ${T.skills[i.gift][0]}`) : null),
      keyed(
        btn('', () => swap(i), is ? say('off') : say('wear')),
        'anlegen',
      ),
    );
    if (!is) {
      e.append(
        keyed(
          btn(
            'klein',
            () => {
              keep({ bag: get().bag.filter((q) => q !== i) });
              M.item = null;
              on.scrap(i);
              again();
            },
            say('scrap'),
          ),
          'weg',
        ),
      );
      if (now)
        e.append(el('div', 'werte jetzt', el('small', '', `${say('worn')}: ${itemName(now)}`), ...statLine(now)));
    }
    return e;
  }
  // ---- Figure
  function figure() {
    const f = get().figure,
      L = T.figure,
      list = el('div', 'gestalt scroll'),
      set = (patch) => {
        keep({ figure: { ...get().figure, ...patch } });
        on.figure();
        again();
      },
      row = (label, ...kids) => el('div', 'zeile', el('h3', '', label), el('div', 'wahl', ...kids)),
      words = (key, all, texts) =>
        row(
          L[key],
          ...all.map((k) => {
            const b = keyed(
              btn('wort', () => set({ [key]: k }), texts[k]),
              `${key}-${k}`,
            );
            b.setAttribute('aria-pressed', f[key] === k);
            return b;
          }),
        ),
      dyes = (key) =>
        row(
          L[key],
          ...DYES[key].map((hex, i) => {
            const b = keyed(
              btn('farbe', () => set({ [key]: hex })),
              `${key}-${i}`,
            );
            b.style.background = hex;
            b.setAttribute('aria-label', `${L[key]} ${i + 1}`);
            b.setAttribute('aria-pressed', f[key] === hex);
            return b;
          }),
        );
    const field = el('input');
    field.id = 'figur-name';
    field.maxLength = 14;
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.value = name();
    field.setAttribute('aria-label', say('name'));
    field.onchange = () => {
      on.name(cleanName(field.value));
      field.value = name();
    };
    list.append(
      row(
        say('name'),
        field,
        keyed(
          btn('wort', () => set(randomFigure()), L.random),
          'zufall',
        ),
      ),
      words('call', CALLS, T.calls),
    );
    if (M.creating)
      list.append(
        el(
          'div',
          'zeile',
          el('h3', '', L.house),
          el(
            'div',
            'haeuser',
            ...Object.entries(HOUSES).map(([k, h]) => {
              const b = keyed(
                btn(
                  'herkunft',
                  () => {
                    keep({ skills: reset(k) });
                    M.node = h.nodes[0].id;
                    on.skills();
                    again();
                  },
                  icon(h.nodes[0].id),
                  el('b', '', T.houses[k][0]),
                  el('span', '', T.houses[k][1]),
                ),
                `haus-${k}`,
              );
              b.style.setProperty('--ton', h.tone);
              b.setAttribute('aria-pressed', get().skills.home === k);
              return b;
            }),
          ),
        ),
      );
    list.append(
      words('style', STYLES, T.styles),
      words('gear', GEARS, T.gears),
      dyes('hair'),
      dyes('iris'),
      dyes('cloth'),
      dyes('red'),
      dyes('sash'),
      dyes('pants'),
      row(
        L.size,
        ...STEPS.map((s, i) => {
          const b = keyed(
              btn('wort hoch', () => set({ size: s })),
              `size-${i}`,
            ),
            bar = el('i');
          bar.style.height = `${12 + i * 5}px`;
          b.append(bar);
          b.setAttribute('aria-label', `${L.size} ${i + 1}`);
          b.setAttribute('aria-pressed', f.size === s);
          return b;
        }),
      ),
    );
    return [list];
  }
  const VIEW = { koennen: tree, wandel: forms, beute: loot, figur: figure };
  function draw() {
    box.dataset.tab = M.tab;
    box.dataset.neu = M.creating;
    tabs.replaceChildren(
      ...(M.creating
        ? [el('h2', '', say('create'))]
        : TABS.map((t) => {
            const b = keyed(
              btn('reiter', () => show(t), T.menu.tabs[t]),
              `tab-${t}`,
            );
            b.setAttribute('aria-selected', M.tab === t);
            return b;
          })),
    );
    body.replaceChildren(...VIEW[M.tab]());
    $('#rolle-zu').textContent = M.creating ? say('ready') : say('close');
  }
  function show(tab, creating = false) {
    M.tab = tab;
    M.creating = creating;
    if (tab === 'koennen' && !NODES[M.node]) M.node = 'doppel';
    draw();
    on.tab(tab);
  }
  // ---- Bar, wheel, notices, questions
  const bar = $('#leiste');
  let barKey = '';
  function setBar(list, glyphs) {
    const key = JSON.stringify([list, glyphs]);
    if (key === barKey) return;
    barKey = key;
    bar.replaceChildren(
      ...list.map((id, i) => {
        const e = el('div', `faehig${id ? '' : ' leer'}`, id ? icon(id) : null, el('kbd', '', glyphs?.[i] ?? KEYS[i])),
          n = NODES[id];
        if (n) {
          e.style.setProperty('--ton', n.tone);
          e.title = T.skills[id][0];
        }
        e.onpointerdown = (ev) => {
          ev.preventDefault();
          on.skill(i);
        };
        return e;
      }),
    );
  }
  const wheel = $('#rad');
  let picks = [];
  const W = { on: false, x: 0, y: 0, at: 0 };
  function wheelOpen() {
    picks = unlocked(get());
    if (picks.length < 2) return false;
    W.on = true;
    W.x = W.y = 0;
    W.at = Math.max(0, picks.indexOf(get().form));
    wheel.replaceChildren(
      ...picks.map((id, i) => {
        const a = (i / picks.length) * Math.PI * 2,
          e = el('div', 'speiche', icon(id), el('span', '', T.forms[id][0].split(',')[0]));
        e.style.setProperty('--x', `${Math.sin(a) * 31}vmin`);
        e.style.setProperty('--y', `${-Math.cos(a) * 29}vmin`);
        return e;
      }),
      el('b', 'mitte', say('wheel')),
    );
    wheel.classList.add('on');
    wheelMove(0, 0);
    return true;
  }
  function wheelMove(x, y) {
    W.x = W.x * 0.9 + x;
    W.y = W.y * 0.9 + y;
    if (Math.hypot(W.x, W.y) > 0.5) {
      const a = (Math.atan2(W.x, W.y) + Math.PI * 2) % (Math.PI * 2);
      W.at = Math.round((a / (Math.PI * 2)) * picks.length) % picks.length;
    }
    [...wheel.querySelectorAll('.speiche')].forEach((e, i) => e.classList.toggle('an', i === W.at));
  }
  return {
    M,
    show,
    tabs: TABS,
    step(d) {
      if (!M.creating) show(TABS[(TABS.indexOf(M.tab) + d + TABS.length) % TABS.length]);
    },
    refresh: () => again(),
    setBar,
    barTick(cool, energy, bars) {
      [...bar.children].forEach((e, i) => {
        const n = NODES[bars[i]];
        if (!n) return;
        const c = cool[bars[i]] ?? 0;
        e.style.setProperty('--fill', (1 - c / n.aktiv.c).toFixed(3));
        e.classList.toggle('bereit', c <= 0 && energy >= n.aktiv.e);
      });
    },
    wheel: W,
    wheelOpen,
    wheelMove,
    wheelClose() {
      if (!W.on) return null;
      W.on = false;
      wheel.classList.remove('on');
      return picks[W.at];
    },
    toast(title, text, tone, id) {
      const t = $('#funde'),
        e = el('div', 'fund', icon(id), el('div', '', el('small', '', title), el('b', '', text)));
      e.style.setProperty('--guete', tone);
      t.append(e);
      while (t.children.length > 4) t.firstChild.remove();
      setTimeout(() => e.remove(), 4600);
    },
    itemName,
    /** Question with multiple answers. options: [[value, title, explanation]] */
    ask(question, options) {
      return new Promise((done) => {
        const q = $('#ask');
        q.replaceChildren(
          el('h2', '', question),
          el(
            'div',
            'antworten',
            ...options.map(([v, t, s], i) => {
              const b = btn(
                'antwort',
                () => {
                  q.classList.remove('on');
                  done(v);
                },
                el('b', '', t),
                el('span', '', s),
              );
              if (!i) b.dataset.first = '';
              b.dataset.wert = v;
              return b;
            }),
          ),
        );
        q.classList.add('on');
        q.querySelector('button').focus({ preventScroll: true });
      });
    },
  };
}
