// Shared drawing helpers for the Databricks diagram set (not a diagram module itself).
import { T, text } from '../lib.mjs';

/** A small filled rectangle with a centred label (partitions, files, tasks). */
export function cell(x, y, w, h, label, o = {}) {
  const c = T[o.tone || 'indigo'];
  const r = o.r ?? 6;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${o.fill || c.fill}" stroke="${c.stroke}" stroke-width="${o.sw || 1.6}"${o.dashed ? ' stroke-dasharray="5 4"' : ''}${o.opacity ? ` opacity="${o.opacity}"` : ''}/>`;
  if (label) out += text(x + w / 2, y + h / 2, label, { size: o.size || 12.5, weight: o.weight || 650, fill: o.color || c.text });
  return out;
}

/** Solid bar used for "size" visuals (partition sizes, task durations). */
export function bar(x, y, w, h, tone = 'indigo', o = {}) {
  const c = T[tone];
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 4}" fill="${c.stroke}" opacity="${o.opacity ?? 0.85}"/>`;
}

/** Plain line without arrow head. */
export const line = (x1, y1, x2, y2, o = {}) =>
  `<path d="M${x1},${y1} L${x2},${y2}" stroke="${o.color || '#94a3b8'}" stroke-width="${o.width || 1.5}"${o.dashed ? ' stroke-dasharray="5 4"' : ''} fill="none"/>`;

/** Rotated label, handy for vertical side captions. */
export const vtext = (x, y, s, o = {}) =>
  text(x, y, s, { size: 11.5, weight: 800, ...o }).replace('<text ', `<text transform="rotate(-90 ${x} ${y})" `);

export default {};
