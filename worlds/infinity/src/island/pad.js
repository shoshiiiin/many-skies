// Controllers: Xbox, PlayStation, Amazon Luna and anything the browser reports in the standard layout. In game it steers; in menus it moves the focus frame.
const DEAD = 0.17,
  TURN = 2.9,
  TILT = 1.9,
  REPEAT = [0.36, 0.13],
  B = {
    a: 0,
    b: 1,
    x: 2,
    y: 3,
    lb: 4,
    rb: 5,
    lt: 6,
    rt: 7,
    back: 8,
    start: 9,
    l3: 10,
    r3: 11,
    up: 12,
    down: 13,
    left: 14,
    right: 15,
  };
export const GLYPHS = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', back: '⧉', start: '≡' },
  luna: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', back: '○', start: '≡' },
  ps: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', back: 'Create', start: 'Options' },
};
/** Xbox controllers are also named “Wireless Controller”, so they are detected first. */
export const kindOf = (id = '') =>
  /xbox|xinput|045e/i.test(id)
    ? 'xbox'
    : /playstation|dualsense|dualshock|054c|sony|wireless controller/i.test(id)
      ? 'ps'
      : /luna|1949|amazon/i.test(id)
        ? 'luna'
        : 'xbox';
/** Soft dead zone: full effect at the outer edge, nothing near the center. */
export function stick(x, y, dead = DEAD) {
  const l = Math.hypot(x, y);
  if (!Number.isFinite(l) || l < dead) return [0, 0];
  const k = Math.min(1, (l - dead) / (1 - dead)) / l;
  return [x * k, y * k];
}
/** Some controllers report no standard layout; their triggers and D-pad then sit on axes. */
export function read(pad) {
  const raw = pad.buttons.map((b) => (typeof b === 'object' ? b.value : b)),
    down = (i) => (raw[i] ?? 0) > 0.4,
    axes = pad.axes;
  if (pad.mapping === 'standard')
    return {
      left: stick(axes[0] ?? 0, axes[1] ?? 0),
      right: stick(axes[2] ?? 0, axes[3] ?? 0),
      down: Object.fromEntries(Object.entries(B).map(([k, i]) => [k, down(i)])),
    };
  // HID order of Luna and many Bluetooth controllers: A B – X Y – LB RB LT RT Back Start; right stick on 2/5 or 3/4, D-pad on the last axes
  const wide = raw.length >= 15,
    m = wide
      ? { a: 0, b: 1, x: 3, y: 4, lb: 6, rb: 7, lt: 8, rt: 9, back: 10, start: 11, l3: 13, r3: 14 }
      : { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, back: 6, start: 7, l3: 8, r3: 9 },
    hat = axes.length >= 10 ? axes[9] : null,
    dir = hat !== null && Math.abs(hat) <= 1.01 ? Math.round((hat + 1) * 3.5) : -1,
    [rx, ry] = axes.length >= 6 ? [axes[2], axes[5]] : [axes[2] ?? 0, axes[3] ?? 0],
    out = Object.fromEntries(Object.keys(B).map((k) => [k, k in m ? down(m[k]) : false]));
  const cross = axes.length >= 8 && hat === null ? [axes[6], axes[7]] : [0, 0];
  Object.assign(out, {
    up: [7, 0, 1].includes(dir) || cross[1] < -0.5,
    right: [1, 2, 3].includes(dir) || cross[0] > 0.5,
    down: [3, 4, 5].includes(dir) || cross[1] > 0.5,
    left: [5, 6, 7].includes(dir) || cross[0] < -0.5,
  });
  if (axes.length >= 5 && !wide) {
    out.lt = (axes[2] ?? -1) > 0.2 && axes.length === 6;
  }
  return { left: stick(axes[0] ?? 0, axes[1] ?? 0), right: stick(rx, ry), down: out };
}
/** Next field in a direction: close and as straight ahead as possible. */
export function nearest(from, list, dx, dy) {
  let best = null,
    low = 1e9;
  for (const c of list) {
    const x = c.x - from.x,
      y = c.y - from.y,
      along = x * dx + y * dy,
      side = Math.abs(x * dy) + Math.abs(y * dx);
    if (along < 6) continue;
    const s = along + side * (dy ? 0.5 : 2.4);
    if (s < low) {
      low = s;
      best = c;
    }
  }
  return best;
}
export function createPad({ act, playing, talking, advance, back, tab, onKind }) {
  let was = {},
    kind = null,
    repeat = 0,
    focus = null;
  const P = { on: false, kind: null, move: null, look: [0, 0], held: {}, wheel: null };
  const active = () =>
    document.querySelector('#ask.on') ??
    {
      title: document.querySelector('#title'),
      pause: document.querySelector('#pause'),
      end: document.querySelector('#end'),
      map: document.querySelector('#map'),
      forge: document.querySelector('#forge'),
      look: document.querySelector('#look'),
      rolle: document.querySelector('#rolle'),
    }[document.body.dataset.mode];
  const fields = () =>
    [...(active()?.querySelectorAll('button:not([disabled]),input') ?? [])]
      .filter((e) => e.offsetParent !== null || e.getClientRects().length)
      .map((e) => {
        const r = e.getBoundingClientRect();
        return { e, x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })
      .filter((f) => f.x || f.y);
  const rest = () => {
      if (focus) focus.classList.remove('pad-focus');
      focus = null;
    },
    aim = (e) => {
      rest();
      focus = e;
      e.classList.add('pad-focus');
      e.focus({ preventScroll: true });
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
  function menu(now, edge, dt) {
    const list = fields();
    if (!focus?.isConnected || !list.some((f) => f.e === focus)) {
      rest();
      if (list.length)
        aim(
          (
            list.find((f) => f.e === document.activeElement) ??
            list.find((f) => f.e.dataset.first !== undefined) ??
            list.find((f) => f.e.tagName !== 'INPUT') ??
            list[0]
          ).e,
        );
    }
    const [sx, sy] = now.left,
      dx = now.down.left || sx < -0.55 ? -1 : now.down.right || sx > 0.55 ? 1 : 0,
      dy = dx ? 0 : now.down.up || sy < -0.55 ? -1 : now.down.down || sy > 0.55 ? 1 : 0;
    repeat -= dt;
    if (!dx && !dy) {
      repeat = 0;
      P.first = true;
    } else if (repeat <= 0) {
      repeat = P.first ? REPEAT[0] : REPEAT[1];
      P.first = false;
      const at = list.find((f) => f.e === focus) ?? { x: 0, y: 0 },
        n = nearest(at, list, dx, dy);
      if (n) aim(n.e);
    }
    if (Math.abs(now.right[1]) > 0.2) {
      const box = focus?.closest('.scroll') ?? active()?.querySelector('.scroll');
      box?.scrollBy(0, now.right[1] * 900 * dt);
    }
    if (edge('a')) focus?.click();
    if (edge('b') || (edge('back') && document.body.dataset.mode === 'map')) back();
    if (edge('lb')) tab(-1);
    if (edge('rb')) tab(1);
    if (edge('start') && document.body.dataset.mode !== 'title') back();
  }
  function game(now, edge) {
    P.move = now.left;
    P.look = now.right;
    P.held = {
      jump: now.down.a,
      fire: now.down.x || (now.down.rt && !now.down.lt),
      give: now.down.lb,
      take: now.down.rb,
    };
    if (P.wheel) {
      if (!now.down.lb) P.wheel = null;
      return;
    }
    if (now.down.lt) {
      for (const [k, i] of [
        ['a', 0],
        ['x', 1],
        ['y', 2],
        ['b', 3],
      ])
        if (edge(k)) act(`skill${i}`);
      P.held.jump = P.held.fire = false;
    } else {
      if (edge('a')) act('jump');
      if (edge('b')) act('dash');
      if (edge('x') || edge('rt')) act('hit');
      if (edge('y')) act('turn');
    }
    if (edge('rb') && !P.prompt) act('tech');
    if (edge('lb') && !P.prompt) act('wheel');
    if (edge('back')) act('map');
    if (edge('start')) act('pause');
    if (edge('up')) act('koennen');
    if (edge('down')) act('beute');
    if (edge('left')) act('formPrev');
    if (edge('right')) act('formNext');
  }
  return Object.assign(P, {
    /** Once per frame. Returns whether a controller is currently in use. */
    poll(dt) {
      let pads = [];
      try {
        pads = [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected);
      } catch {
        pads = [];
      }
      if (!pads.length) {
        if (P.on) {
          P.on = false;
          P.wheel = null;
          P.move = null;
          P.look = [0, 0];
          P.held = {};
          rest();
          onKind(null);
        }
        return false;
      }
      const raw = pads.map((p) => [p, read(p)]),
        busy = ([, s]) => Object.values(s.down).some(Boolean) || s.left.some(Boolean) || s.right.some(Boolean),
        [pad, now] = raw.find(busy) ?? raw.find(([p]) => p.index === P.index) ?? raw[0];
      if (!P.on && !busy([pad, now])) return false;
      P.index = pad.index;
      const k = kindOf(pad.id);
      if (!P.on || k !== kind) {
        P.on = true;
        P.kind = kind = k;
        onKind(k);
      }
      const edge = (b) => now.down[b] && !was[b];
      if (playing() && !document.querySelector('#ask.on')) {
        if (focus) rest();
        if (talking()) {
          P.move = [0, 0];
          P.look = [0, 0];
          P.held = {};
          if (edge('a') || edge('x')) advance();
        } else game(now, edge);
      } else {
        P.move = null;
        P.look = [0, 0];
        P.held = {};
        menu(now, edge, dt);
      }
      was = { ...now.down };
      return true;
    },
    /** Mixes movement and looking around into the input. */
    mix(i, dt) {
      if (!P.on || !P.move) return i;
      const [x, y] = P.move,
        [u, w] = P.look,
        some = x || y;
      return {
        ...i,
        x: some ? x : i.x,
        y: some ? -y : i.y,
        dx: i.dx + u * Math.abs(u) ** 0.6 * TURN * dt,
        dy: i.dy + w * Math.abs(w) ** 0.6 * TILT * dt,
      };
    },
    rumble(strong, weak, ms) {
      try {
        navigator
          .getGamepads?.()
          [P.index]?.vibrationActuator?.playEffect?.('dual-rumble', {
            duration: ms,
            strongMagnitude: strong,
            weakMagnitude: weak,
          })
          ?.catch?.(() => {});
      } catch {
        /* it works without rumble too */
      }
    },
  });
}
