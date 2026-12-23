// Computes the island off the main thread so the page does not freeze while loading.
import { bake } from './terrain.js';
onmessage = async () => {
  try {
    const { height, detail, tint, trees } = await bake(async (done) => postMessage({ done }));
    postMessage({ height, detail, tint, trees }, [height.buffer, detail.buffer, tint.buffer]);
  } catch (e) {
    postMessage({ error: String(e?.message ?? e) });
  }
};
