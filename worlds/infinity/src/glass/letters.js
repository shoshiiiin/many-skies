// Draws the text of an element into a canvas, word by word where the page has put it, so it can become glass.
const SCALE = 2;
const STRETCH = [
  [112, 'expanded'],
  [106, 'semi-expanded'],
];
const stretchOf = (percent) => STRETCH.find(([from]) => parseFloat(percent) > from)?.[1] ?? 'normal';

export function rasterize(element, margin) {
  const canvas = document.createElement('canvas'),
    pen = canvas.getContext('2d'),
    box = element.getBoundingClientRect(),
    style = getComputedStyle(element);
  canvas.width = Math.ceil((box.width + margin * 2) * SCALE);
  canvas.height = Math.ceil((box.height + margin * 2) * SCALE);
  pen.fillStyle = 'black';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.scale(SCALE, SCALE);
  pen.font = `${style.fontWeight} ${stretchOf(style.fontStretch)} ${style.fontSize} ${style.fontFamily}`;
  pen.fillStyle = 'white';
  const canSpace = 'letterSpacing' in pen,
    ascent = pen.measureText('x').fontBoundingBoxAscent;
  if (canSpace) pen.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT),
    range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    // Without letter spacing on canvas every letter is placed on its own.
    for (const word of node.data.matchAll(canSpace ? /\S+/g : /\S/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const r = range.getBoundingClientRect();
      pen.fillText(word[0], r.left - box.left + margin, r.top - box.top + margin + ascent);
    }
  return canvas;
}
