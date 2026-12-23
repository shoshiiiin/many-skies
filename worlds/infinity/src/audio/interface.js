// Sound of the menus: one listener for the whole page, so a new button needs no extra work.
const MENUS = ['pause', 'map', 'rolle', 'forge', 'look'];
const isKeyboardFocus = (e) => e.target.matches?.('button:focus-visible');

/** key: the key that switches the sound; it must not also count as "the player is here, start the sound". */
export function hearInterface(sound, { key }) {
  const wake = (e) => {
    if (e.code !== key && !e.target.closest?.('#sound')) sound.wake();
  };
  // A finger only counts as "the player is here" once it is lifted, so pointerdown alone is not enough.
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(type, wake, { capture: true });
  addEventListener('click', (e) => {
    const button = e.target.closest?.('button');
    if (button) sound.play(button.getAttribute('aria-disabled') === 'true' ? 'refuse' : 'press');
  });
  addEventListener('pointerover', (e) => {
    const button = e.target.closest?.('button');
    if (button && e.pointerType === 'mouse' && !button.contains(e.relatedTarget)) sound.play('hover');
  });
  addEventListener('focusin', (e) => {
    if (isKeyboardFocus(e)) sound.play('hover');
  });
  let before = document.body.dataset.mode;
  new MutationObserver(() => {
    const now = document.body.dataset.mode;
    if (now === before) return;
    if (MENUS.includes(now)) sound.play('open');
    else if (MENUS.includes(before)) sound.play('close');
    before = now;
  }).observe(document.body, { attributes: true, attributeFilter: ['data-mode'] });
}

/** Three sliders for the pause menu. labels: { music, effects, ambience } */
export function createMixer(host, sound, labels) {
  host.replaceChildren(
    ...Object.keys(labels).map((group) => {
      const row = document.createElement('label'),
        name = document.createElement('span'),
        slider = document.createElement('input');
      name.textContent = labels[group];
      Object.assign(slider, { type: 'range', min: 0, max: 1, step: 0.05, value: sound.settings[group] });
      const show = () => slider.style.setProperty('--level', slider.value);
      show();
      slider.oninput = () => {
        show();
        sound.volume(group, Number(slider.value));
      };
      slider.onchange = () => {
        if (group === 'effects') sound.play('hitBody');
      };
      row.append(name, slider);
      return row;
    }),
  );
}
