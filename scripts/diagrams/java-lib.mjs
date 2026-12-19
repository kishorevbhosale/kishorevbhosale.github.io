// Extra building blocks for the Java diagrams (code panels, type trees, memory cells, cards).
import { T, box, text, esc } from './lib.mjs';

export const INK = '#1e293b';
export const MUTED = '#475569';
export const BLUE = '#2563eb';
export const GREEN = '#059669';
export const RED = '#e11d48';
export const ORANGE = '#ea580c';
export const VIOLET = '#7c3aed';
export const AMBER = '#d97706';
export const TEAL = '#0d9488';

const MONO = "'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace";

/** Code panel. Lines may be strings or [text, colour]. */
export function code(x, y, w, lines, o = {}) {
  const { size = 14, lh = 22, pad = 14, title, h } = o;
  const top = title ? 30 : 0;
  const height = h ?? top + pad * 2 + lines.length * lh - (lh - size);
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${height}" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>`;
  if (title) {
    out += `<path d="M${x},${y + 28} H${x + w}" stroke="#e2e8f0" stroke-width="1.5"/>`;
    out += text(x + pad, y + 19, title, { size: 12.5, weight: 700, fill: MUTED, anchor: 'start', middle: false });
  }
  lines.forEach((l, i) => {
    const [str, color] = Array.isArray(l) ? l : [l, '#0f172a'];
    out += `<text x="${x + pad}" y="${y + top + pad + size * 0.85 + i * lh}" font-size="${size}" font-weight="500" fill="${color}" font-family="${MONO}" xml:space="preserve">${esc(str)}</text>`;
  });
  return out;
}

/** Monospace single-line label. */
export function mono(x, y, str, o = {}) {
  const { size = 14, fill = '#0f172a', anchor = 'start', weight = 500 } = o;
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" font-family="${MONO}" xml:space="preserve">${esc(str)}</text>`;
}

const KIND = {
  i: { tone: 'violet', dashed: true, tag: 'interface' },
  a: { tone: 'teal', dashed: false, tag: 'abstract' },
  c: { tone: 'blue', dashed: false },
  l: { tone: 'slate', dashed: false, tag: 'legacy' },
  x: { tone: 'rose', dashed: false },
  g: { tone: 'green', dashed: false },
  o: { tone: 'orange', dashed: false },
  d: { tone: 'dark', dashed: false },
};

/**
 * Indented tree (file-explorer style) that stays readable on narrow screens.
 * items: [{ label, depth, kind, note }]. Returns { body, h }.
 */
export function tree(x, y, w, items, o = {}) {
  const { row = 40, bh = 32, indent = 26, size = 15, noteSize = 12.5, tags = true } = o;
  const out = [];
  const pos = [];
  items.forEach((it, i) => {
    const d = it.depth || 0;
    const bx = x + d * indent;
    const by = y + i * row;
    pos.push({ x: bx, y: by, d });
    const k = KIND[it.kind || 'c'];
    const c = T[it.tone || k.tone];
    out.push(
      `<rect x="${bx}" y="${by}" width="${w - d * indent}" height="${bh}" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"${k.dashed ? ' stroke-dasharray="5 4"' : ''}/>`,
    );
    out.push(text(bx + 12, by + bh / 2 + size * 0.35, it.label, { size, weight: 650, fill: c.text, anchor: 'start', middle: false }));
    const note = it.note ?? (tags ? k.tag : '');
    if (note) out.push(text(x + w - 10, by + bh / 2 + noteSize * 0.35, note, { size: noteSize, weight: 600, fill: MUTED, anchor: 'end', middle: false }));
    if (d > 0) {
      for (let j = i - 1; j >= 0; j--) {
        if (pos[j].d === d - 1) {
          const px = pos[j].x + 12;
          out.push(`<path d="M${px},${pos[j].y + bh} V${by + bh / 2} H${bx}" fill="none" stroke="#94a3b8" stroke-width="1.6"/>`);
          break;
        }
      }
    }
  });
  return { body: out.join(''), h: items.length * row - (row - bh) };
}

/** Row of equal cells (arrays, memory strips). cells: [{ label, tone, sub }] or strings. */
export function cells(x, y, cw, h, list, o = {}) {
  const { index = false, start = 0, size = 15, tone = 'slate', gap = 0, mono: m = false, r = 0 } = o;
  let out = '';
  list.forEach((cell, i) => {
    const it = typeof cell === 'string' ? { label: cell } : cell || {};
    const c = T[it.tone || tone];
    const cx = x + i * (cw + gap);
    out += `<rect x="${cx}" y="${y}" width="${cw}" height="${h}" rx="${r}" fill="${it.fill || c.fill}" stroke="${c.stroke}" stroke-width="1.6"${it.dashed ? ' stroke-dasharray="5 4"' : ''}/>`;
    if (it.label) {
      out += m
        ? mono(cx + cw / 2, y + h / 2 + size * 0.35, it.label, { size, anchor: 'middle', fill: c.text, weight: 600 })
        : text(cx + cw / 2, y + h / 2, it.label, { size, weight: 650, fill: c.text });
    }
    if (index) out += text(cx + cw / 2, y + h + 17, String(start + i), { size: 12.5, weight: 600, fill: MUTED, middle: false });
  });
  return out;
}

/** Card with a coloured title bar and left-aligned lines. lines: strings or [bold, rest]. */
export function card(x, y, w, h, title, tone, lines = [], o = {}) {
  const c = T[tone];
  const { size = 14.5, lh = 24, titleSize = 16.5, sub } = o;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#ffffff" stroke="${c.stroke}" stroke-width="2"/>`;
  out += `<path d="M${x},${y + 12} a12,12 0 0 1 12,-12 h${w - 24} a12,12 0 0 1 12,12 v${30} h${-w} z" fill="${c.fill}"/>`;
  out += `<path d="M${x},${y + 42} H${x + w}" stroke="${c.stroke}" stroke-width="1.2" opacity="0.6"/>`;
  out += text(x + 14, y + 27, title, { size: titleSize, weight: 750, fill: c.text, anchor: 'start', middle: false });
  if (sub) out += text(x + w - 12, y + 27, sub, { size: 12.5, weight: 650, fill: c.stroke, anchor: 'end', middle: false });
  lines.forEach((l, i) => {
    const ly = y + 66 + i * lh;
    if (Array.isArray(l)) {
      const [b, rest, color] = l;
      out += `<text x="${x + 14}" y="${ly}" font-size="${size}" fill="${INK}"><tspan font-weight="700" fill="${color || c.text}">${esc(b)}</tspan>${rest ? `<tspan font-weight="500" dx="5">${esc(rest)}</tspan>` : ''}</text>`;
    } else out += text(x + 14, ly, l, { size, weight: 500, fill: INK, anchor: 'start', middle: false });
  });
  return out;
}

/** Colour legend: items [[tone, label, dashed?]]. */
export function legend(x, y, items, o = {}) {
  const { size = 13, gap = 22 } = o;
  let out = '';
  let cx = x;
  items.forEach(([tone, label, dashed]) => {
    const c = T[tone];
    out += `<rect x="${cx}" y="${y - 11}" width="22" height="15" rx="4" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.6"${dashed ? ' stroke-dasharray="4 3"' : ''}/>`;
    out += text(cx + 30, y, label, { size, weight: 600, fill: MUTED, anchor: 'start', middle: false });
    cx += 30 + label.length * size * 0.55 + gap;
  });
  return out;
}

/** Labelled object box: header + field rows. Returns svg; row centre y = y + hh + (i + 0.5) * rh. */
export function obj(x, y, w, header, rows, o = {}) {
  const { tone = 'blue', hh = 30, rh = 28, size = 14 } = o;
  const c = T[tone];
  const h = hh + rows.length * rh;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#ffffff" stroke="${c.stroke}" stroke-width="2"/>`;
  out += `<path d="M${x},${y + 9} a9,9 0 0 1 9,-9 h${w - 18} a9,9 0 0 1 9,9 v${hh - 9} h${-w} z" fill="${c.fill}"/>`;
  out += `<path d="M${x},${y + hh} H${x + w}" stroke="${c.stroke}" stroke-width="1.4"/>`;
  out += text(x + w / 2, y + hh / 2, header, { size: size + 0.5, weight: 700, fill: c.text });
  rows.forEach((r, i) => {
    const ry = y + hh + i * rh;
    if (i) out += `<path d="M${x},${ry} H${x + w}" stroke="#e2e8f0" stroke-width="1"/>`;
    out += mono(x + 10, ry + rh / 2 + size * 0.35, r, { size: size - 0.5 });
  });
  return out;
}

/** Filled dot used as the start of a reference arrow. */
export const dot = (cx, cy, color = INK) => `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}"/>`;

/** Check / cross marks. */
export const tick = (cx, cy, color = GREEN) =>
  `<path d="M${cx - 7},${cy} l5,5 l9,-10" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
export const nope = (cx, cy, color = RED) =>
  `<path d="M${cx - 6},${cy - 6} l12,12 M${cx + 6},${cy - 6} l-12,12" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;

/** Numbered vertical step list (each step: [title, hint, tone, badge?]). Returns { body, h }. */
export function steps(x, y, w, list, o = {}) {
  const { row = 74, bh = 62, titleSize = 16, hintSize = 13.5, from = 1, spine = true } = o;
  const out = spine ? [`<path d="M${x + 30},${y + 20} V${y + (list.length - 1) * row + bh - 20}" stroke="#cbd5e1" stroke-width="3"/>`] : [];
  list.forEach(([t, hint, tn, b], i) => {
    const by = y + i * row;
    out.push(box(x, by, w, bh, '', { tone: tn }));
    out.push(`<circle cx="${x + 30}" cy="${by + bh / 2}" r="${bh >= 50 ? 15 : 12}" fill="${T[tn].stroke}"/>`);
    out.push(text(x + 30, by + bh / 2, b ?? String(from + i), { size: bh >= 50 ? 15 : 13, weight: 750, fill: '#fff' }));
    out.push(text(x + 58, by + (hint ? bh / 2 - 6 : bh / 2 + titleSize * 0.35), t, { size: titleSize, weight: 700, fill: T[tn].text, anchor: 'start', middle: false }));
    if (hint) out.push(text(x + 58, by + bh / 2 + 15, hint, { size: hintSize, weight: 500, fill: MUTED, anchor: 'start', middle: false }));
  });
  return { body: out.join(''), h: (list.length - 1) * row + bh };
}
