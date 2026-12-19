// Tiny SVG toolkit for the hand-placed architecture diagrams under src/images/.
// Every helper returns an SVG string; `svg()` wraps them and emits the arrow markers used.

const FONT = "Inter, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const INK = '#1e293b';
const MUTED = '#475569';
export const LINE = '#64748b';

export const T = {
  blue: { fill: '#eff6ff', stroke: '#3b82f6', text: '#1e3a8a' },
  indigo: { fill: '#eef2ff', stroke: '#6366f1', text: '#312e81' },
  green: { fill: '#ecfdf5', stroke: '#10b981', text: '#065f46' },
  amber: { fill: '#fffbeb', stroke: '#f59e0b', text: '#78350f' },
  orange: { fill: '#fff7ed', stroke: '#f97316', text: '#7c2d12' },
  violet: { fill: '#f5f3ff', stroke: '#8b5cf6', text: '#4c1d95' },
  teal: { fill: '#f0fdfa', stroke: '#14b8a6', text: '#134e4a' },
  cyan: { fill: '#ecfeff', stroke: '#06b6d4', text: '#164e63' },
  rose: { fill: '#fff1f2', stroke: '#f43f5e', text: '#881337' },
  slate: { fill: '#f8fafc', stroke: '#94a3b8', text: '#1e293b' },
  pink: { fill: '#fdf2f8', stroke: '#ec4899', text: '#831843' },
  dark: { fill: '#1e293b', stroke: '#0f172a', text: '#ffffff' },
};

// Semantic aliases keep colours consistent across every diagram.
export const ROLE = {
  client: 'blue',
  dns: 'amber',
  lb: 'teal',
  service: 'indigo',
  db: 'green',
  cache: 'orange',
  queue: 'violet',
  cdn: 'cyan',
  external: 'slate',
  bad: 'rose',
};

const tone = (t) => T[ROLE[t] || t] || T.indigo;

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const markersUsed = new Set();
export const markerId = (color) => {
  markersUsed.add(color);
  return `m${color.replace('#', '')}`;
};

/** Approximate rendered width of a string. */
export const measure = (s, size = 16, weight = 500) => String(s).length * size * (weight >= 600 ? 0.58 : 0.54);

/** Multi-line text. `y` is the centre of the block when `middle` is true, else the first baseline. */
export function text(x, y, str, o = {}) {
  const { size = 16, weight = 500, fill = INK, anchor = 'middle', middle = true, italic = false, lh = 1.28, mono = false } = o;
  const lines = String(str).split('\n');
  const step = size * lh;
  const first = middle ? y - ((lines.length - 1) * step) / 2 + size * 0.35 : y;
  const attrs = [
    `x="${x}"`,
    `font-size="${size}"`,
    `font-weight="${weight}"`,
    `fill="${fill}"`,
    `text-anchor="${anchor}"`,
    italic ? 'font-style="italic"' : '',
    mono ? `font-family="'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace"` : '',
  ].filter(Boolean);
  const spans = lines.map((l, i) => `<tspan x="${x}" y="${(first + i * step).toFixed(1)}">${esc(l)}</tspan>`).join('');
  return `<text ${attrs.join(' ')}>${spans}</text>`;
}

/** Rounded box with a label, optional sub-label and optional icon on top. */
export function box(x, y, w, h, label, o = {}) {
  const c = tone(o.tone);
  const { sub, icon, r = 12, dashed = false, size = 16, weight = 650, stack = false, subSize = 13.5, fill } = o;
  let out = '';
  if (stack) {
    out += `<rect x="${x + 10}" y="${y - 10}" width="${w}" height="${h}" rx="${r}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5" opacity="0.55"/>`;
    out += `<rect x="${x + 5}" y="${y - 5}" width="${w}" height="${h}" rx="${r}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5" opacity="0.8"/>`;
  }
  out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill || c.fill}" stroke="${c.stroke}" stroke-width="2"${dashed ? ' stroke-dasharray="6 5"' : ''}/>`;
  const cx = x + w / 2;
  const lines = label ? String(label).split('\n').length : 0;
  const subLines = sub ? String(sub).split('\n').length : 0;
  const block = lines * size * 1.28 + (sub ? subLines * subSize * 1.3 + 4 : 0) + (icon ? 34 : 0);
  let top = y + (h - block) / 2;
  if (icon) {
    out += iconAt(icon, cx, top + 14, 26, c.stroke);
    top += 34;
  }
  if (label) {
    out += text(cx, top + (lines * size * 1.28) / 2, label, { size, weight, fill: c.text });
    top += lines * size * 1.28 + 4;
  }
  if (sub) out += text(cx, top + (subLines * subSize * 1.3) / 2, sub, { size: subSize, weight: 500, fill: MUTED });
  return out;
}

/** Database cylinder. */
export function cyl(x, y, w, h, label, o = {}) {
  const c = tone(o.tone || 'db');
  const { sub, size = 15.5, ry = 9 } = o;
  const cx = x + w / 2;
  let out = `<path d="M${x},${y + ry} v${h - 2 * ry} a${w / 2},${ry} 0 0 0 ${w},0 v${-(h - 2 * ry)}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
  out += `<ellipse cx="${cx}" cy="${y + ry}" rx="${w / 2}" ry="${ry}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
  const mid = y + ry + (h - ry) / 2;
  if (sub) {
    out += text(cx, mid - 9, label, { size, weight: 650, fill: c.text });
    out += text(cx, mid + 11, sub, { size: 13, weight: 500, fill: MUTED });
  } else out += text(cx, mid, label, { size, weight: 650, fill: c.text });
  return out;
}

/** Person icon with a label underneath. */
export function actor(cx, y, label, o = {}) {
  const c = tone(o.tone || 'client');
  let out = `<circle cx="${cx}" cy="${y + 11}" r="11" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
  out += `<path d="M${cx - 19},${y + 48} q0,-22 19,-22 q19,0 19,22 z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
  if (label) out += text(cx, y + 66, label, { size: o.size || 15, weight: 600, fill: c.text, middle: false });
  return out;
}

/** Dashed container drawn behind a group of nodes. */
export function group(x, y, w, h, label, o = {}) {
  const c = tone(o.tone || 'slate');
  const { dashed = true, size = 13.5, align = 'start', fill = 'none' } = o;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${fill === 'tint' ? c.fill : fill}" stroke="${c.stroke}" stroke-width="1.6"${dashed ? ' stroke-dasharray="7 6"' : ''}/>`;
  if (label) {
    const lx = align === 'middle' ? x + w / 2 : x + 14;
    out += text(lx, y + 21, label, { size, weight: 700, fill: c.text, anchor: align, middle: false });
  }
  return out;
}

/** Numbered step badge. */
export function badge(cx, cy, n, o = {}) {
  const c = tone(o.tone || 'dark');
  const r = o.r || 12;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.stroke}"/>` + text(cx, cy, n, { size: r * 1.05, weight: 700, fill: '#fff' });
}

/** Small rounded label (used on arrows and for annotations). */
export function pill(cx, cy, label, o = {}) {
  const { size = 13, weight = 600, bg = '#ffffff', color = MUTED, border = '#e2e8f0', padX = 7 } = o;
  const lines = String(label).split('\n');
  const w = Math.max(...lines.map((l) => measure(l, size, weight))) + padX * 2;
  const h = lines.length * size * 1.28 + 8;
  return (
    `<rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(h / 2, 9)}" fill="${bg}" stroke="${border}" stroke-width="1"/>` +
    text(cx, cy, label, { size, weight, fill: color })
  );
}

/**
 * Polyline arrow through points [x1,y1,x2,y2,...].
 * o.label sits on segment `o.at` (default: middle segment), or at o.lx/o.ly.
 */
export function arrow(pts, o = {}) {
  const { color = LINE, dashed = false, both = false, width = 2, label, at, lx, ly, labelSize = 12.5, labelColor, head = true, labelBg } = o;
  const p = [];
  for (let i = 0; i < pts.length; i += 2) p.push([pts[i], pts[i + 1]]);
  const d = p.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const id = markerId(color);
  let out = `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"${dashed ? ' stroke-dasharray="6 5"' : ''}${head ? ` marker-end="url(#${id})"` : ''}${both ? ` marker-start="url(#${id})"` : ''}/>`;
  if (label) {
    const seg = at ?? Math.floor((p.length - 1) / 2);
    const x = lx ?? (p[seg][0] + p[seg + 1][0]) / 2;
    const y = ly ?? (p[seg][1] + p[seg + 1][1]) / 2;
    out += pill(x, y, label, { size: labelSize, color: labelColor || (color === LINE ? MUTED : color), bg: labelBg });
  }
  return out;
}

/** Decision diamond for flowcharts. */
export function diamond(cx, cy, w, h, label, o = {}) {
  const c = tone(o.tone || 'amber');
  return (
    `<path d="M${cx},${cy - h / 2} L${cx + w / 2},${cy} L${cx},${cy + h / 2} L${cx - w / 2},${cy} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2" stroke-linejoin="round"/>` +
    text(cx, cy, label, { size: o.size || 15.5, weight: 650, fill: c.text })
  );
}

/** Red "X" used to mark a failed node. */
export function cross(cx, cy, s = 18, color = '#e11d48') {
  return `<path d="M${cx - s},${cy - s} L${cx + s},${cy + s} M${cx + s},${cy - s} L${cx - s},${cy + s}" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
}

/** Queue drawn as a rounded tube with message slots (newest on the left). */
export function queueShape(x, y, w, h, o = {}) {
  const c = tone(o.tone || 'queue');
  const { slots = 4, labels = [], label, labelPos = 'above' } = o;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2.6}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
  const pad = 12;
  const gap = 8;
  const sw = (w - pad * 2 - gap * (slots - 1)) / slots;
  for (let i = 0; i < slots; i++) {
    const sx = x + pad + i * (sw + gap);
    out += `<rect x="${sx.toFixed(1)}" y="${y + 10}" width="${sw.toFixed(1)}" height="${h - 20}" rx="5" fill="#ffffff" stroke="${c.stroke}" stroke-width="1.5"/>`;
    if (labels[i]) out += text(sx + sw / 2, y + h / 2, labels[i], { size: 13, weight: 650, fill: c.text });
  }
  if (label) out += text(x + w / 2, labelPos === 'above' ? y - 14 : y + h + 20, label, { size: 15, weight: 700, fill: c.text });
  return out;
}

/**
 * Sequence diagram. cols: [{x, label, tone}], msgs: [{from, to, label, dashed, color} | {note, at} | {divider}].
 * Returns { body, bottom }.
 */
export function seq({ cols, msgs, top = 16, headW = 150, headH = 46, step = 46, first = 34, size = 14 }) {
  const out = [];
  const rows = msgs.length;
  const bottom = top + headH + first + (rows - 1) * step + 28;
  const left = Math.min(...cols.map((c) => c.x)) - headW / 2;
  const right = Math.max(...cols.map((c) => c.x)) + headW / 2;
  cols.forEach((c) => {
    out.push(`<path d="M${c.x},${top + headH} V${bottom}" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="5 5"/>`);
    out.push(box(c.x - (c.w || headW) / 2, top, c.w || headW, headH, c.label, { tone: c.tone, size: 15, sub: c.sub }));
  });
  msgs.forEach((m, i) => {
    const y = top + headH + first + i * step;
    if (m.divider) {
      out.push(`<path d="M${left},${y} H${right}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="3 4"/>`);
      out.push(pill((left + right) / 2, y, m.divider, { size: 12.5, color: '#334155', bg: '#f1f5f9', border: '#cbd5e1' }));
      return;
    }
    if (m.note !== undefined) {
      const c = cols[m.at];
      out.push(pill(c.x, y, m.note, { size: 12.5, color: T[m.tone || 'amber'].text, bg: T[m.tone || 'amber'].fill, border: T[m.tone || 'amber'].stroke }));
      return;
    }
    const a = cols[m.from].x;
    const b = cols[m.to].x;
    const dir = Math.sign(b - a);
    if (m.lost) {
      const end = a + (b - a) * 0.62;
      out.push(arrow([a + dir * 3, y, end, y], { color: m.color || '#e11d48', dashed: m.dashed, width: 2, head: false }));
      out.push(cross(end + dir * 8, y, 7));
    } else out.push(arrow([a + dir * 3, y, b - dir * 4, y], { color: m.color || '#334155', dashed: m.dashed, width: 2 }));
    if (m.label) out.push(text((a + b) / 2, y - 9, m.label, { size, weight: 600, fill: m.color || '#334155', middle: false }));
    if (m.badge) out.push(badge(a + dir * 16, y, m.badge, { r: 10 }));
  });
  return { body: out.join('\n'), bottom };
}

/** Simple line icons, centred at (cx, cy), roughly `s` px square. */
export function iconAt(kind, cx, cy, s = 26, color = MUTED) {
  const h = s / 2;
  const st = `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
  const x0 = cx - h;
  const y0 = cy - h;
  switch (kind) {
    case 'server':
      return `<g ${st}><rect x="${x0 + 2}" y="${y0 + 1}" width="${s - 4}" height="${h - 2}" rx="3"/><rect x="${x0 + 2}" y="${cy + 1}" width="${s - 4}" height="${h - 2}" rx="3"/><circle cx="${x0 + 8}" cy="${y0 + h / 2}" r="1.3" fill="${color}"/><circle cx="${x0 + 8}" cy="${cy + h / 2}" r="1.3" fill="${color}"/></g>`;
    case 'db':
      return `<g ${st}><ellipse cx="${cx}" cy="${y0 + 5}" rx="${h - 2}" ry="4.5"/><path d="M${x0 + 2},${y0 + 5} v${s - 10} a${h - 2},4.5 0 0 0 ${s - 4},0 v${-(s - 10)}"/><path d="M${x0 + 2},${cy} a${h - 2},4.5 0 0 0 ${s - 4},0"/></g>`;
    case 'globe':
      return `<g ${st}><circle cx="${cx}" cy="${cy}" r="${h - 1}"/><ellipse cx="${cx}" cy="${cy}" rx="${h / 2.2}" ry="${h - 1}"/><path d="M${x0 + 1},${cy} h${s - 2}"/></g>`;
    case 'user':
      return `<g ${st}><circle cx="${cx}" cy="${y0 + 8}" r="6"/><path d="M${x0 + 3},${y0 + s - 1} q0,-10 ${h - 3},-10 q${h - 3},0 ${h - 3},10"/></g>`;
    case 'phone':
      return `<g ${st}><rect x="${cx - 7}" y="${y0}" width="14" height="${s}" rx="3"/><path d="M${cx - 2},${y0 + s - 4} h4"/></g>`;
    case 'laptop':
      return `<g ${st}><rect x="${x0 + 4}" y="${y0 + 3}" width="${s - 8}" height="${s - 11}" rx="2"/><path d="M${x0},${y0 + s - 4} h${s}"/></g>`;
    case 'bolt':
      return `<g ${st}><path d="M${cx + 2},${y0} L${x0 + 5},${cy + 2} H${cx} L${cx - 2},${y0 + s} L${x0 + s - 5},${cy - 2} H${cx} Z"/></g>`;
    case 'queue':
      return `<g ${st}><rect x="${x0}" y="${cy - 7}" width="${s}" height="14" rx="3"/><path d="M${x0 + s / 4},${cy - 7} v14 M${cx},${cy - 7} v14 M${x0 + (3 * s) / 4},${cy - 7} v14"/></g>`;
    case 'lock':
      return `<g ${st}><rect x="${x0 + 4}" y="${cy - 2}" width="${s - 8}" height="${h + 1}" rx="3"/><path d="M${cx - 5},${cy - 2} v-4 a5,5 0 0 1 10,0 v4"/></g>`;
    case 'cloud':
      return `<g ${st}><path d="M${x0 + 6},${cy + 7} h${s - 10} a5,5 0 0 0 0,-10 a7,7 0 0 0 -13,-2 a5,5 0 0 0 -5,12 z"/></g>`;
    case 'mail':
      return `<g ${st}><rect x="${x0}" y="${y0 + 5}" width="${s}" height="${s - 10}" rx="2"/><path d="M${x0},${y0 + 6} L${cx},${cy + 2} L${x0 + s},${y0 + 6}"/></g>`;
    case 'clock':
      return `<g ${st}><circle cx="${cx}" cy="${cy}" r="${h - 1}"/><path d="M${cx},${cy - 7} V${cy} L${cx + 5},${cy + 4}"/></g>`;
    case 'gear':
      return `<g ${st}><circle cx="${cx}" cy="${cy}" r="4"/><circle cx="${cx}" cy="${cy}" r="${h - 3}" stroke-dasharray="4 3"/></g>`;
    case 'file':
      return `<g ${st}><path d="M${x0 + 5},${y0} h${s - 14} l7,7 v${s - 7} h${-(s - 7)} z"/><path d="M${x0 + 9},${cy} h${s - 18} M${x0 + 9},${cy + 5} h${s - 18}"/></g>`;
    case 'balance':
      return `<g ${st}><circle cx="${cx}" cy="${y0 + 4}" r="3.5"/><path d="M${cx},${y0 + 8} V${y0 + s - 3} M${cx},${y0 + 12} L${x0 + 2},${y0 + s - 3} M${cx},${y0 + 12} L${x0 + s - 2},${y0 + s - 3}"/></g>`;
    case 'search':
      return `<g ${st}><circle cx="${cx - 3}" cy="${cy - 3}" r="${h - 5}"/><path d="M${cx + 4},${cy + 4} L${x0 + s},${y0 + s}"/></g>`;
    case 'image':
      return `<g ${st}><rect x="${x0}" y="${y0 + 3}" width="${s}" height="${s - 6}" rx="3"/><path d="M${x0 + 3},${y0 + s - 6} l7,-7 l5,5 l4,-3 l5,5"/></g>`;
    case 'chart':
      return `<g ${st}><path d="M${x0},${y0} v${s} h${s}"/><path d="M${x0 + 4},${y0 + s - 6} l6,-8 l5,4 l8,-10"/></g>`;
    default:
      return '';
  }
}

/** Wrap body strings into a complete, self-contained SVG document. */
export function svg({ w, h, title, desc = '', body }) {
  const content = body.flat(Infinity).filter(Boolean).join('\n');
  const markers = [...markersUsed]
    .map(
      (c) =>
        `<marker id="m${c.replace('#', '')}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`,
    )
    .join('');
  markersUsed.clear();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc" font-family="${FONT}">
<title id="title">${esc(title)}</title>
<desc id="desc">${esc(desc)}</desc>
<defs>${markers}</defs>
<rect width="${w}" height="${h}" fill="#ffffff"/>
${content}
</svg>
`;
}
