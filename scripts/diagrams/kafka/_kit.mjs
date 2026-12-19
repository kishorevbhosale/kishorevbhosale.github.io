// Shared drawing helpers for the Kafka diagram set (not a diagram module itself).
import { T, text } from '../lib.mjs';
import { cell } from '../databricks/_kit.mjs';

export { cell, line, bar, vtext } from '../databricks/_kit.mjs';

/** A partition log drawn as a row of offset cells, oldest on the left. `tones` maps offset → tone. */
export function log(x, y, n, o = {}) {
  const { w = 34, h = 30, gap = 4, start = 0, tone = 'violet', label, tones = {}, labels = {}, size = 12, dim = [] } = o;
  let out = '';
  if (label) out += text(x - 12, y + h / 2, label, { size: 13.5, weight: 750, anchor: 'end', fill: T[tone].text });
  for (let i = 0; i < n; i++) {
    const off = start + i;
    out += cell(x + i * (w + gap), y, w, h, labels[off] ?? String(off), { tone: tones[off] || tone, size, opacity: dim.includes(off) ? 0.4 : undefined });
  }
  return out;
}

/** Left x of offset cell `i` in a log drawn with the same w/gap. */
export const cellX = (x, i, w = 34, gap = 4) => x + i * (w + gap);

export default {};
