// Grid-based auto layout on top of lib.mjs: place nodes on a (col, row) grid, connect them by id,
// and the helper works out coordinates, orthogonal arrow routes and the canvas size.
import { T, arrow, box, cyl, diamond, group, measure, pill, text, LINE } from './lib.mjs';

export const C = {
  ink: '#1e293b',
  muted: '#475569',
  line: LINE,
  blue: '#2563eb',
  green: '#059669',
  red: '#e11d48',
  orange: '#ea580c',
  violet: '#7c3aed',
  amber: '#d97706',
  teal: '#0d9488',
};

/** Greedy word wrap so a string fits `maxW` pixels at the given font size. Keeps explicit '\n'. */
export function wrap(str, maxW, size = 16, weight = 500) {
  if (str == null || str === '') return '';
  return String(str)
    .split('\n')
    .map((para) => {
      const words = para.split(' ');
      const lines = [];
      let cur = '';
      for (const w of words) {
        const next = cur ? `${cur} ${w}` : w;
        if (cur && measure(next, size, weight) > maxW) {
          lines.push(cur);
          cur = w;
        } else cur = next;
      }
      if (cur) lines.push(cur);
      return lines.join('\n');
    })
    .join('\n');
}

/** Small explanatory text (left-aligned by default). */
export const note = (x, y, s, o = {}) =>
  text(x, y, s, { size: 13.5, weight: 500, fill: C.muted, anchor: 'start', middle: false, lh: 1.4, ...o });

/** Coloured section heading such as "OFFLINE" or "ONLINE". */
export const heading = (x, y, s, o = {}) =>
  text(x, y, s, { size: 13, weight: 800, fill: o.color || C.muted, anchor: o.anchor || 'start', middle: false });

/**
 * flow({ nodes, edges, groups, extra, ... }) → { w, h, title, desc, body }
 *
 * nodes: { id: { c, r, label, sub, tone, shape, w, h, cs, rs, dx, dy, size, subSize, icon, dashed, stack } }
 *   c, r     grid column/row (fractions allowed). cs/rs = column/row span.
 *   shape    'box' (default) | 'cyl' | 'diamond' | 'pill' | 'text' | 'circle'
 * edges: [from, to, { label, from: 'r'|'l'|'t'|'b', to: ..., dashed, color, via: [x,y,...], both, at, lx, ly }]
 *   Sides are picked automatically when omitted. `via` adds explicit corner points.
 * groups: [{ ids, label, tone, pad, padTop, fill, align }] dashed container around nodes.
 * extra: (pos) => body strings, called with node geometry for custom annotations.
 */
export function flow(o) {
  const {
    nodes,
    edges = [],
    groups = [],
    extra,
    colW = 170,
    rowH = 76,
    gapX = 48,
    gapY = 46,
    pad = 24,
    top = 0,
    bottom = 0,
    left = 0,
    right = 0,
    size = 15.5,
    subSize = 13,
    title,
    desc = '',
    w: fixedW,
    h: fixedH,
  } = o;

  const pos = {};
  let maxX = 0;
  let maxY = 0;
  for (const [id, n] of Object.entries(nodes)) {
    const cs = n.cs || 1;
    const rs = n.rs || 1;
    const cellX = pad + left + n.c * (colW + gapX);
    const cellY = pad + top + n.r * (rowH + gapY);
    const spanW = cs * colW + (cs - 1) * gapX;
    const spanH = rs * rowH + (rs - 1) * gapY;
    const w = n.w ?? spanW;
    let h = n.h ?? spanH;
    if ((n.shape || 'box') === 'box') {
      const sz = n.size || size;
      const ssz = n.subSize || subSize;
      n._label = n.label == null ? '' : n.nowrap ? n.label : wrap(n.label, w - 20, sz, 650);
      n._sub = n.sub ? (n.nowrap ? n.sub : wrap(n.sub, w - 20, ssz, 500)) : undefined;
      const lines = n._label ? n._label.split('\n').length : 0;
      const subLines = n._sub ? n._sub.split('\n').length : 0;
      const need = lines * sz * 1.28 + (subLines ? subLines * ssz * 1.3 + 4 : 0) + (n.icon ? 34 : 0) + 18;
      if (need > h) h = Math.ceil(need);
    }
    const cx = cellX + spanW / 2 + (n.dx || 0);
    const cy = cellY + spanH / 2 + (n.dy || 0);
    pos[id] = { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy, l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 };
    maxX = Math.max(maxX, cx + w / 2);
    maxY = Math.max(maxY, cy + h / 2);
  }

  const body = [];
  let minX = Infinity;
  let minY = Infinity;

  for (const g of groups) {
    const ps = g.ids.map((id) => pos[id]);
    const p = g.pad ?? 16;
    const pt = g.padTop ?? (g.label ? 34 : p);
    const x = Math.min(...ps.map((q) => q.l)) - p;
    const y = Math.min(...ps.map((q) => q.t)) - pt;
    const x2 = Math.max(...ps.map((q) => q.r)) + p;
    const y2 = Math.max(...ps.map((q) => q.b)) + (g.padBottom ?? p);
    body.push(group(x, y, x2 - x, y2 - y, g.label, { tone: g.tone || 'slate', fill: g.fill || 'tint', align: g.align, dashed: g.dashed ?? true }));
    maxX = Math.max(maxX, x2);
    maxY = Math.max(maxY, y2);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
  }

  const port = (p, side, off = 0) =>
    ({
      r: [p.r, p.cy + off],
      l: [p.l, p.cy + off],
      t: [p.cx + off, p.t],
      b: [p.cx + off, p.b],
    })[side];

  for (const [a, b, e = {}] of edges) {
    const A = pos[a];
    const B = pos[b];
    if (!A || !B) throw new Error(`flow: unknown node in edge ${a} -> ${b}`);
    let fs = e.from;
    let ts = e.to;
    if (!fs || !ts) {
      const dx = B.cx - A.cx;
      const dy = B.cy - A.cy;
      const overlapX = B.l < A.r && B.r > A.l;
      const overlapY = B.t < A.b && B.b > A.t;
      let auto;
      if (overlapY && !overlapX) auto = dx > 0 ? ['r', 'l'] : ['l', 'r'];
      else if (overlapX && !overlapY) auto = dy > 0 ? ['b', 't'] : ['t', 'b'];
      else if (Math.abs(dy) >= Math.abs(dx) * 0.6) auto = dy > 0 ? ['b', 't'] : ['t', 'b'];
      else auto = dx > 0 ? ['r', 'l'] : ['l', 'r'];
      fs = fs || auto[0];
      ts = ts || auto[1];
    }
    const gapEnd = e.head === false ? 0 : 2;
    const [x1, y1] = port(A, fs, e.fo || 0);
    let [x2, y2] = port(B, ts, e.to_off || 0);
    if (ts === 'l') x2 -= gapEnd;
    if (ts === 'r') x2 += gapEnd;
    if (ts === 't') y2 -= gapEnd;
    if (ts === 'b') y2 += gapEnd;

    let pts;
    if (e.via) pts = [x1, y1, ...e.via, x2, y2];
    else {
      const hor = (s) => s === 'l' || s === 'r';
      if (hor(fs) && hor(ts)) {
        if (Math.abs(y1 - y2) < 1) pts = [x1, y1, x2, y1];
        else if (fs === ts) {
          const xo = fs === 'r' ? Math.max(x1, x2) + (e.out ?? 26) : Math.min(x1, x2) - (e.out ?? 26);
          pts = [x1, y1, xo, y1, xo, y2, x2, y2];
        } else {
          const xm = e.mid ?? (x1 + x2) / 2;
          pts = [x1, y1, xm, y1, xm, y2, x2, y2];
        }
      } else if (!hor(fs) && !hor(ts)) {
        if (Math.abs(x1 - x2) < 1) pts = [x1, y1, x1, y2];
        else if (fs === ts) {
          const yo = fs === 'b' ? Math.max(y1, y2) + (e.out ?? 26) : Math.min(y1, y2) - (e.out ?? 26);
          pts = [x1, y1, x1, yo, x2, yo, x2, y2];
        } else {
          const ym = e.mid ?? (y1 + y2) / 2;
          pts = [x1, y1, x1, ym, x2, ym, x2, y2];
        }
      } else if (hor(fs)) pts = [x1, y1, x2, y1, x2, y2];
      else pts = [x1, y1, x1, y2, x2, y2];
    }
    let at = e.at;
    if (e.label && at === undefined && e.lx === undefined) {
      let best = 0;
      let bestLen = -1;
      for (let i = 0; i < pts.length / 2 - 1; i++) {
        const len = Math.hypot(pts[2 * i + 2] - pts[2 * i], pts[2 * i + 3] - pts[2 * i + 1]);
        if (len > bestLen + 0.5) {
          bestLen = len;
          best = i;
        }
      }
      at = best;
    }
    let { lx, ly } = e;
    if (e.label && (e.ldx || e.ldy) && lx === undefined) {
      const s = at ?? 0;
      lx = (pts[2 * s] + pts[2 * s + 2]) / 2 + (e.ldx || 0);
      ly = (pts[2 * s + 1] + pts[2 * s + 3]) / 2 + (e.ldy || 0);
    }
    body.push(
      arrow(pts, {
        color: e.color || C.line,
        dashed: e.dashed,
        both: e.both,
        head: e.head,
        width: e.width || 2,
        label: e.label,
        at,
        lx,
        ly,
        labelSize: e.labelSize || 12.5,
      }),
    );
    for (let i = 0; i < pts.length; i += 2) {
      maxX = Math.max(maxX, pts[i]);
      maxY = Math.max(maxY, pts[i + 1]);
    }
  }

  for (const [id, n] of Object.entries(nodes)) {
    const p = pos[id];
    const sz = n.size || size;
    const ssz = n.subSize || subSize;
    const inner = p.w - 20;
    const label = n._label ?? (n.label == null ? '' : n.nowrap ? n.label : wrap(n.label, inner, sz, 650));
    const sub = n._sub ?? (n.sub ? (n.nowrap ? n.sub : wrap(n.sub, inner, ssz, 500)) : undefined);
    const shape = n.shape || 'box';
    if (shape === 'box') body.push(box(p.x, p.y, p.w, p.h, label, { tone: n.tone, sub, size: sz, subSize: ssz, icon: n.icon, dashed: n.dashed, stack: n.stack, r: n.radius, fill: n.fill }));
    else if (shape === 'cyl') body.push(cyl(p.x, p.y, p.w, p.h, label, { tone: n.tone, sub, size: sz }));
    else if (shape === 'diamond') body.push(diamond(p.cx, p.cy, p.w, p.h, n.nowrap ? n.label : wrap(n.label, p.w * 0.62, sz, 650), { tone: n.tone, size: sz }));
    else if (shape === 'pill') body.push(pill(p.cx, p.cy, n.label, { size: sz, color: (T[n.tone] || T.slate).text, bg: (T[n.tone] || T.slate).fill, border: (T[n.tone] || T.slate).stroke, weight: 650, padX: 12 }));
    else if (shape === 'circle') {
      const c = T[n.tone] || T.indigo;
      body.push(`<circle cx="${p.cx}" cy="${p.cy}" r="${Math.min(p.w, p.h) / 2}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
      body.push(text(p.cx, p.cy, label, { size: sz, weight: 650, fill: c.text }));
    } else if (shape === 'text') {
      body.push(text(p.cx, sub ? p.cy - 9 : p.cy, label, { size: sz, weight: n.weight || 650, fill: n.color || C.ink }));
      if (sub) body.push(text(p.cx, p.cy + 12, sub, { size: ssz, weight: 500, fill: C.muted }));
    }
  }

  if (extra) {
    const more = extra(pos);
    body.push(more);
  }

  // Groups can extend above/left of the node grid; keep at least a 12px margin around them.
  const shiftX = fixedW ? 0 : Math.max(0, Math.ceil(12 - minX));
  const shiftY = fixedH ? 0 : Math.max(0, Math.ceil(12 - minY));
  const w = fixedW ?? Math.ceil(maxX + Math.max(pad, 12) + right + shiftX);
  const h = fixedH ?? Math.ceil(maxY + Math.max(pad, 12) + bottom + shiftY);
  const out = shiftX || shiftY ? [`<g transform="translate(${shiftX} ${shiftY})">`, ...body, '</g>'] : body;
  return { w, h, title, desc, body: out, pos };
}

/** Vertical stack of full-width bands (roadmap layers, pyramids, defence layers). */
export function bands(rows, o = {}) {
  const { x = 20, y = 20, w = 640, h = 56, gap = 10, labelW = 200, size = 15.5, subSize = 13.5 } = o;
  const out = [];
  rows.forEach((row, i) => {
    const by = y + i * (h + gap);
    const bx = x + (row.inset || 0);
    const bw = w - 2 * (row.inset || 0);
    const c = T[row.tone] || T.indigo;
    out.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${h}" rx="10" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
    if (row.sub !== undefined && !row.center) {
      out.push(text(bx + 16, by + h / 2, wrap(row.label, labelW - 20, size, 700), { size, weight: 700, fill: c.text, anchor: 'start' }));
      out.push(text(bx + labelW, by + h / 2, wrap(row.sub, bw - labelW - 16, subSize), { size: subSize, weight: 500, fill: C.muted, anchor: 'start' }));
    } else {
      out.push(text(bx + bw / 2, by + h / 2 - (row.sub ? 9 : 0), row.label, { size, weight: 700, fill: c.text }));
      if (row.sub) out.push(text(bx + bw / 2, by + h / 2 + 12, row.sub, { size: subSize, weight: 500, fill: C.muted }));
    }
  });
  return { body: out, bottom: y + rows.length * (h + gap) - gap };
}

/** Horizontal bar chart. rows: [{ label, value, display, tone }]. */
export function hbars(rows, o = {}) {
  const { x = 20, y = 20, labelW = 160, barW = 360, h = 26, gap = 10, max = Math.max(...rows.map((r) => r.value)), size = 14 } = o;
  const out = [];
  rows.forEach((r, i) => {
    const by = y + i * (h + gap);
    const c = T[r.tone || 'indigo'];
    out.push(text(x + labelW - 12, by + h / 2, r.label, { size, weight: 600, fill: C.ink, anchor: 'end' }));
    out.push(`<rect x="${x + labelW}" y="${by}" width="${barW}" height="${h}" rx="6" fill="#f1f5f9"/>`);
    const bw = Math.max(3, (r.value / max) * barW);
    out.push(`<rect x="${x + labelW}" y="${by}" width="${bw.toFixed(1)}" height="${h}" rx="6" fill="${c.stroke}" opacity="${r.dim ? 0.45 : 0.9}"/>`);
    out.push(text(x + labelW + barW + 10, by + h / 2, r.display ?? String(r.value), { size: size - 0.5, weight: 650, fill: C.muted, anchor: 'start' }));
  });
  return { body: out, bottom: y + rows.length * (h + gap) - gap };
}

/** Simple table/grid of cells. cells[r][c] = string | { text, tone, bold }. */
export function grid(cells, o = {}) {
  const { x = 20, y = 20, colW = [160], rowH = [48], size = 14, header = true, headerTone = 'slate' } = o;
  const out = [];
  let cy = y;
  cells.forEach((row, ri) => {
    const rh = rowH[ri] ?? rowH[rowH.length - 1];
    let cx = x;
    row.forEach((cell, ci) => {
      const cw = colW[ci] ?? colW[colW.length - 1];
      const spec = typeof cell === 'string' ? { text: cell } : cell || { text: '' };
      const isHead = header && ri === 0;
      const c = T[spec.tone || (isHead ? headerTone : 'slate')];
      const fill = spec.tone || isHead ? c.fill : '#ffffff';
      out.push(`<rect x="${cx}" y="${cy}" width="${cw}" height="${rh}" fill="${fill}" stroke="#cbd5e1" stroke-width="1.2"/>`);
      const sz = spec.size || size;
      const wt = spec.bold || isHead ? 700 : 500;
      const s = spec.nowrap ? spec.text : wrap(spec.text, cw - 16, sz, wt);
      out.push(text(spec.align === 'start' ? cx + 10 : cx + cw / 2, cy + rh / 2, s, { size: sz, weight: wt, fill: spec.color || (spec.tone || isHead ? c.text : C.ink), anchor: spec.align || 'middle' }));
      cx += cw;
    });
    cy += rh;
  });
  return { body: out, bottom: cy, right: x + colW.reduce((a, b) => a + b, 0) };
}
