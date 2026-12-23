// Keyboard, mouse (pointer lock) and two thumbs. move: x right, y forward; look: rotation since the last frame.
/** map: keys to actions; left/right: mouse buttons while the pointer is locked. */
export function createInput(
  canvas,
  act,
  { map: MAP = { Space: 'jump', KeyE: 'gust', KeyM: 'sound' }, left = null, right = 'gust' } = {},
) {
  const keys = new Set(),
    s = { override: null, dx: 0, dy: 0, idle: 9, stick: null, look: null, touch: false, fire: false, loose: false };
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Text fields keep every key; a slider only needs the arrows.
    if (e.target.closest?.('input') && !(e.target.type === 'range' && !e.code.startsWith('Arrow'))) return;
    if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (MAP[e.code]) act(MAP[e.code]);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const turn = (x, y) => {
    s.dx += x;
    s.dy += y;
    s.idle = 0;
  };
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) turn(e.movementX * 0.0024, e.movementY * 0.0021);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement === canvas) {
        if (e.button === 2) act(right);
        else if (e.button === 0 && left) {
          s.fire = true;
          act(left);
        }
        return;
      }
      if (s.loose && left && e.button === 0) {
        s.fire = true;
        act(left);
      }
      act('grab');
      s.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      return;
    }
    s.touch = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* pointer is already gone */
    }
    if (e.clientX < innerWidth * 0.5 && !s.stick)
      s.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, mx: 0, my: 0 };
    else if (!s.look) s.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', (e) => {
    if (s.stick?.id === e.pointerId) {
      const x = (e.clientX - s.stick.x) / 52,
        y = (e.clientY - s.stick.y) / 52,
        l = Math.max(1, Math.hypot(x, y));
      s.stick.mx = x / l;
      s.stick.my = -y / l;
    } else if (s.look?.id === e.pointerId && document.pointerLockElement !== canvas) {
      turn((e.clientX - s.look.x) * 0.0055, (e.clientY - s.look.y) * 0.004);
      s.look.x = e.clientX;
      s.look.y = e.clientY;
    }
  });
  const up = (e) => {
    if (e.pointerType === 'mouse') s.fire = false;
    if (s.stick?.id === e.pointerId) s.stick = null;
    if (s.look?.id === e.pointerId) s.look = null;
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const on = (...c) => c.some((k) => keys.has(k));
  return {
    s,
    on,
    clear: () => {
      keys.clear();
      s.fire = false;
    },
    read(dt) {
      s.idle += dt;
      const dx = s.dx,
        dy = s.dy;
      s.dx = s.dy = 0;
      if (s.override) return { x: 0, y: 0, walk: false, dx: 0, dy: 0, ...s.override };
      let x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
        y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown');
      if (s.stick) {
        x = s.stick.mx;
        y = s.stick.my;
      }
      const l = Math.hypot(x, y);
      if (l > 1) {
        x /= l;
        y /= l;
      }
      return { x, y, walk: on('ShiftLeft', 'ShiftRight'), dx, dy };
    },
  };
}
