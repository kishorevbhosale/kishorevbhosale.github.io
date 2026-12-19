import { C, flow, hbars, note, heading } from '../flow.mjs';
import { T, arrow, badge, box, cyl, group, pill, text } from '../lib.mjs';

const rect = (x, y, w, h, o = {}) => {
  const { fill = '#ffffff', stroke = '#94a3b8', sw = 1.5, rx = 6, dash, op } = o;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op != null ? ` opacity="${op}"` : ''}/>`;
};
const circle = (cx, cy, r, fill, stroke, sw = 2, op) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${op != null ? ` opacity="${op}"` : ''}/>`;
const line = (x1, y1, x2, y2, o = {}) => {
  const { color = '#cbd5e1', w = 2, dash, op } = o;
  return `<path d="M${x1},${y1} L${x2},${y2}" stroke="${color}" stroke-width="${w}" fill="none"${dash ? ` stroke-dasharray="${dash}"` : ''}${op != null ? ` opacity="${op}"` : ''}/>`;
};
const star = (cx, cy, R, fill, stroke) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? R * 0.45 : R;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`;
};
const label = (x, y, s, o = {}) => text(x, y, s, { size: 14.5, weight: 500, fill: C.ink, anchor: 'start', ...o });

/** A vector drawn as a strip of cells: blue = positive value, rose = negative, darker = larger. */
function strip(cx, cy, vals, cw = 14, ch = 22) {
  const w = vals.length * (cw + 2) - 2;
  return vals
    .map((v, i) => {
      const fill = v >= 0 ? '#3b82f6' : '#f43f5e';
      const op = Math.min(0.95, 0.18 + Math.abs(v) * 1.7).toFixed(2);
      return `<rect x="${(cx - w / 2 + i * (cw + 2)).toFixed(1)}" y="${cy - ch / 2}" width="${cw}" height="${ch}" rx="3" fill="${fill}" fill-opacity="${op}" stroke="${fill}" stroke-width="1"/>`;
    })
    .join('');
}

/** Ranked list of document chips. */
function chips(cx, cy, docs, hi = []) {
  const cw = 38;
  const gap = 6;
  const w = docs.length * (cw + gap) - gap;
  const out = [];
  docs.forEach((d, i) => {
    const x = cx - w / 2 + i * (cw + gap);
    const on = hi.includes(d);
    out.push(rect(x, cy - 11, cw, 22, { fill: on ? T.amber.fill : '#ffffff', stroke: on ? '#d97706' : '#94a3b8', sw: on ? 2.2 : 1.3, rx: 5 }));
    out.push(text(x + cw / 2, cy, d, { size: 12.5, weight: 700, fill: on ? T.amber.text : C.ink }));
  });
  out.push(text(cx + w / 2 + 8, cy, '…', { size: 14, weight: 700, fill: C.muted, anchor: 'start' }));
  return out.join('');
}

export default {
  'emb-space'() {
    const body = [];
    const ox = 60;
    const oy = 362;
    body.push(arrow([ox, oy, ox, 30], { color: '#94a3b8' }));
    body.push(arrow([ox, oy, 622, oy], { color: '#94a3b8' }));
    body.push(text(ox + 10, 36, 'dim 2', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    body.push(text(620, oy + 20, 'dim 1', { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
    const cluster = (cx, cy, rx, ry, tone, name, pts) => {
      const c = T[tone];
      body.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.6" stroke-dasharray="6 5"/>`);
      body.push(heading(cx, cy - ry - 9, name, { color: c.text, anchor: 'middle' }));
      for (const [x, y, s] of pts) {
        body.push(circle(x, y, 6.5, c.stroke, '#ffffff', 2));
        body.push(label(x + 13, y, s));
      }
    };
    cluster(210, 122, 128, 55, 'green', 'REFUNDS', [
      [118, 96, '"refund policy"'],
      [142, 123, '"money back rules"'],
      [124, 150, '"return a broken item"'],
    ]);
    cluster(458, 238, 112, 44, 'blue', 'LOGIN HELP', [
      [372, 224, '"reset my password"'],
      [392, 252, '"forgot login"'],
    ]);
    cluster(168, 306, 82, 27, 'orange', 'COOKING', [[112, 306, '"pizza recipe"']]);
    body.push(pill(476, 102, 'close together = similar meaning', { size: 13, color: T.green.text, bg: '#ffffff', border: T.green.stroke }));
    body.push(pill(430, 322, 'far away = unrelated', { size: 13, color: T.orange.text, bg: '#ffffff', border: T.orange.stroke }));
    return {
      w: 640,
      h: 394,
      title: 'Meaning becomes position: a 2-D picture of a 1024-D embedding space',
      desc: 'Refund-related phrases cluster together, password phrases form a second cluster, and "pizza recipe" sits far away from both. Distance between points stands for difference in meaning.',
      body,
    };
  },

  'emb-pipeline'() {
    const body = [];
    const r1 = 78;
    const r2 = 182;
    body.push(heading(24, 40, 'INDEX TIME', { color: C.green }));
    body.push(heading(24, 144, 'QUERY TIME', { color: C.blue }));
    body.push(box(24, r1 - 25, 120, 50, 'Doc chunk', { tone: 'client', size: 15 }));
    body.push(box(24, r2 - 25, 120, 50, 'Question', { tone: 'client', size: 15 }));
    body.push(box(190, r1 - 25, 140, r2 - r1 + 50, 'Embedding\nmodel', { tone: 'violet', sub: 'same model,\nversion and\nprefix for both', size: 16 }));
    body.push(arrow([144, r1, 188, r1]));
    body.push(arrow([144, r2, 188, r2]));
    const v1 = [0.12, -0.03, 0.41, -0.22, 0.3, 0.05, -0.35, 0.41];
    const v2 = [0.1, -0.01, 0.38, -0.2, 0.27, 0.08, -0.31, 0.38];
    for (const [y, v, s] of [
      [r1, v1, '[0.12, -0.03 … 0.41]'],
      [r2, v2, '[0.10, -0.01 … 0.38]'],
    ]) {
      body.push(arrow([330, y, 362, y]));
      body.push(strip(430, y, v));
      body.push(text(430, y - 24, s, { size: 12.5, weight: 600, fill: C.muted, mono: true }));
      body.push(arrow([496, y, 538, y]));
    }
    body.push(cyl(540, r1 - 30, 120, 60, 'Vector index', { tone: 'db', size: 14.5 }));
    body.push(box(540, r2 - 25, 120, 50, 'Top-k nearest', { tone: 'green', size: 14.5 }));
    body.push(arrow([600, r1 + 30, 600, r2 - 27], { color: C.green, label: 'search', labelColor: C.green }));
    body.push(note(24, 244, 'Each vector is a point in space. Similar text gives nearby points, so search = "find the nearest points".', { size: 13 }));
    return {
      w: 684,
      h: 262,
      title: 'Where embeddings sit in a search system',
      desc: 'At index time each document chunk goes through the embedding model and its vector is stored in a vector index. At query time the question goes through the same model, and the index returns the top-k nearest vectors.',
      body,
    };
  },

  'emb-bi-cross'() {
    const body = [];
    body.push(group(16, 16, 318, 362, 'BI-ENCODER · retrieval', { tone: 'indigo', fill: 'tint' }));
    body.push(group(346, 16, 318, 362, 'CROSS-ENCODER · reranking', { tone: 'violet', fill: 'tint' }));
    // Bi-encoder: two independent towers.
    for (const [x, name, tone, vec, vl] of [
      [36, 'Query', 'client', [0.2, -0.1, 0.35, 0.05, -0.3, 0.25, 0.1, -0.15], 'q-vec'],
      [194, 'Document', 'slate', [0.22, -0.05, 0.3, 0.1, -0.25, 0.2, 0.15, -0.1], 'd-vec (stored)'],
    ]) {
      const cx = x + 60;
      body.push(box(x, 58, 120, 42, name, { tone, size: 15 }));
      body.push(arrow([cx, 100, cx, 128]));
      body.push(box(x, 130, 120, 42, 'Encoder', { tone: 'violet', size: 15 }));
      body.push(arrow([cx, 172, cx, 186]));
      body.push(strip(cx, 198, vec, 12, 20));
      body.push(text(cx, 224, vl, { size: 12.5, weight: 600, fill: C.muted }));
      const toX = x < 100 ? 113 : 237;
      body.push(arrow([cx, 234, cx, 302, toX, 302]));
    }
    body.push(box(115, 282, 120, 40, 'Cosine', { tone: 'amber', size: 15 }));
    body.push(text(175, 344, 'fast: ms over millions', { size: 13.5, weight: 700, fill: C.green }));
    body.push(text(175, 363, 'doc vectors precomputed offline', { size: 12.5, weight: 500, fill: C.muted }));
    // Cross-encoder: one joint pass.
    body.push(rect(372, 56, 266, 46, { fill: '#ffffff', stroke: '#94a3b8', dash: '5 4', rx: 10 }));
    body.push(box(380, 62, 108, 34, 'Query', { tone: 'client', size: 14.5, r: 8 }));
    body.push(text(505, 79, '+', { size: 18, weight: 700, fill: C.muted }));
    body.push(box(522, 62, 108, 34, 'Document', { tone: 'slate', size: 14.5, r: 8 }));
    body.push(arrow([505, 102, 505, 120]));
    body.push(rect(386, 122, 238, 140, { fill: T.violet.fill, stroke: T.violet.stroke, sw: 2, rx: 12 }));
    body.push(text(505, 142, 'Encoder', { size: 15, weight: 650, fill: T.violet.text }));
    const qx = [420, 454, 488];
    const dx = [522, 556, 590];
    const top = [...qx, ...dx];
    const ty = 168;
    const by = 222;
    for (const a of top) for (const b of top) body.push(line(a, ty, b, by, { color: '#8b5cf6', w: 1, op: 0.35 }));
    top.forEach((x, i) => {
      const col = i < 3 ? '#3b82f6' : '#64748b';
      body.push(circle(x, ty, 6, col, '#ffffff', 1.5));
      body.push(circle(x, by, 6, col, '#ffffff', 1.5));
    });
    body.push(text(505, 246, 'every word sees every word', { size: 12.5, weight: 500, fill: C.muted }));
    body.push(arrow([505, 262, 505, 280]));
    body.push(box(440, 282, 130, 40, 'Score 0.93', { tone: 'amber', size: 15 }));
    body.push(text(505, 344, 'slow: ~50–300 ms for 50 pairs', { size: 13.5, weight: 700, fill: C.orange }));
    body.push(text(505, 363, 'more accurate · top 50 only', { size: 12.5, weight: 500, fill: C.muted }));
    return {
      w: 680,
      h: 394,
      title: 'Bi-encoder vs cross-encoder',
      desc: 'Bi-encoder: query and document are encoded separately into vectors (document vectors precomputed offline) and compared with cosine, fast over millions. Cross-encoder: query and document are fed together into one encoder where every word attends to every word, producing a more accurate score, but slowly, so it only reranks about 50 candidates.',
      body,
    };
  },

  'emb-hnsw'() {
    const body = [];
    const xs = [165, 228, 291, 354, 417, 480, 543, 606];
    const names = 'ABCDEFGH';
    const ys = [80, 180, 280];
    const layers = [
      { nodes: [0, 4], title: 'Layer 2', sub: 'few nodes\nlong hops' },
      { nodes: [0, 2, 4, 6], title: 'Layer 1', sub: 'more nodes' },
      { nodes: [0, 1, 2, 3, 4, 5, 6, 7], title: 'Layer 0', sub: 'every vector' },
    ];
    const orange = C.orange;
    layers.forEach((L, i) => {
      const y = ys[i];
      body.push(rect(132, y - 30, 506, 60, { fill: '#f8fafc', stroke: '#cbd5e1', rx: 12 }));
      body.push(text(24, y - 9, L.title, { size: 15, weight: 700, fill: C.ink, anchor: 'start' }));
      body.push(text(24, y + 12, L.sub, { size: 12.5, weight: 500, fill: C.muted, anchor: 'start', middle: false, lh: 1.25 }));
      for (let k = 0; k + 1 < L.nodes.length; k++) body.push(line(xs[L.nodes[k]], y, xs[L.nodes[k + 1]], y, { color: '#94a3b8', w: 2 }));
      if (i < 2) for (const n of L.nodes) body.push(line(xs[n], y + 14, xs[n], ys[i + 1] - 14, { color: '#cbd5e1', w: 1.5, dash: '3 4' }));
    });
    // Search path.
    body.push(arrow([182, ys[0], 401, ys[0]], { color: orange, width: 3 }));
    body.push(arrow([417, ys[0] + 15, 417, ys[1] - 16], { color: orange, width: 3 }));
    body.push(arrow([417, ys[1] + 15, 417, ys[2] - 16], { color: orange, width: 3 }));
    body.push(arrow([433, ys[2], 463, ys[2]], { color: orange, width: 3 }));
    const visited = { '0-0': 1, '0-4': 1, '1-4': 1, '2-4': 1 };
    layers.forEach((L, i) => {
      for (const n of L.nodes) {
        const isF = i === 2 && n === 5;
        const v = visited[`${i}-${n}`];
        const fill = isF ? T.green.stroke : v ? T.orange.fill : '#ffffff';
        const stroke = isF ? '#047857' : v ? orange : '#64748b';
        body.push(circle(xs[n], ys[i], 14, fill, stroke, v || isF ? 2.5 : 2));
        body.push(text(xs[n], ys[i], names[n], { size: 13, weight: 700, fill: isF ? '#ffffff' : v ? T.orange.text : C.ink }));
      }
    });
    body.push(pill(165, 34, 'start (entry point)', { size: 12.5, color: T.orange.text, border: T.orange.stroke }));
    body.push(pill(291, 61, 'long hop', { size: 12.5, color: T.orange.text, border: T.orange.stroke }));
    body.push(pill(470, 130, 'go down', { size: 12.5, color: T.orange.text, border: T.orange.stroke }));
    body.push(pill(470, 230, 'go down', { size: 12.5, color: T.orange.text, border: T.orange.stroke }));
    body.push(line(480, 296, 480, 334, { color: '#3b82f6', w: 1.5, dash: '4 4' }));
    body.push(star(480, 346, 11, '#3b82f6', '#1d4ed8'));
    body.push(text(498, 347, 'query q: nearest is F', { size: 13.5, weight: 700, fill: T.blue.text, anchor: 'start' }));
    return {
      w: 660,
      h: 372,
      title: 'HNSW search: highways on top, local streets at the bottom',
      desc: 'Three stacked graph layers. The search enters at node A on the sparse top layer, makes a long hop to E, drops down through layer 1 to layer 0 at E, then takes a short hop to F, the nearest neighbour of query q.',
      body,
    };
  },

  'emb-ivf'() {
    const body = [];
    const offs = [
      [-34, -22],
      [-8, -40],
      [26, -26],
      [40, 6],
      [16, 34],
      [-22, 32],
      [-44, 8],
      [4, 14],
    ];
    const q = [275, 212];
    const cl = [
      { n: 1, name: 'billing', c: [150, 125], probe: true },
      { n: 2, name: 'login', c: [490, 120], probe: false },
      { n: 3, name: 'shipping', c: [480, 302], probe: false },
      { n: 4, name: 'refunds', c: [160, 302], probe: true },
    ];
    for (const k of cl) {
      const [cx, cy] = k.c;
      if (k.probe) body.push(line(q[0], q[1], cx, cy, { color: C.green, w: 2.5 }));
    }
    cl.forEach((k, idx) => {
      const [cx, cy] = k.c;
      const tone = k.probe ? T.green : T.slate;
      body.push(circle(cx, cy, 70, k.probe ? tone.fill : '#f8fafc', k.probe ? tone.stroke : '#cbd5e1', k.probe ? 2.5 : 1.6));
      if (!k.probe) body.push(circle(cx, cy, 70, 'none', '#94a3b8', 1.6).replace('/>', ' stroke-dasharray="6 5"/>'));
      offs.forEach(([dx, dy], i) => {
        const a = (idx * 40 * Math.PI) / 180;
        const x = cx + dx * Math.cos(a) - dy * Math.sin(a);
        const y = cy + dx * Math.sin(a) + dy * Math.cos(a);
        if (i === 7) return;
        body.push(circle(x.toFixed(1), y.toFixed(1), 4.5, k.probe ? '#10b981' : '#cbd5e1', 'none', 0));
      });
      const col = k.probe ? '#047857' : '#94a3b8';
      body.push(`<path d="M${cx - 9},${cy} h18 M${cx},${cy - 9} v18" stroke="${col}" stroke-width="3.5" stroke-linecap="round"/>`);
      body.push(text(cx, cy - 82, `Cluster ${k.n} · "${k.name}"`, { size: 14, weight: 700, fill: k.probe ? T.green.text : C.muted }));
      if (!k.probe) body.push(text(cx, cy + 52, 'skipped', { size: 12.5, weight: 700, fill: '#94a3b8' }));
      else body.push(text(cx, cy + 52, 'scanned', { size: 12.5, weight: 700, fill: T.green.text }));
    });
    body.push(star(q[0], q[1], 13, '#3b82f6', '#1d4ed8'));
    body.push(text(294, 204, 'query q', { size: 14, weight: 700, fill: T.blue.text, anchor: 'start' }));
    body.push(text(294, 224, 'nprobe = 2', { size: 13.5, weight: 700, fill: T.green.text, anchor: 'start' }));
    body.push(note(30, 400, 'Only the 2 closest centroids are probed. In real life that is ~1% of the data.', { size: 13.5 }));
    const ly = 424;
    body.push(`<path d="M${36},${ly} h14 M${43},${ly - 7} v14" stroke="#047857" stroke-width="3" stroke-linecap="round"/>`);
    body.push(text(58, ly, 'centroid', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    body.push(circle(136, ly, 4.5, '#10b981', 'none', 0));
    body.push(text(146, ly, 'vector', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    body.push(star(206, ly, 8, '#3b82f6', '#1d4ed8'));
    body.push(text(220, ly, 'query', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    return {
      w: 640,
      h: 444,
      title: 'IVF: search only the nearest buckets',
      desc: 'Vectors are grouped by k-means into four clusters, each with a centroid. The query is closest to the centroids of cluster 1 (billing) and cluster 4 (refunds), so with nprobe = 2 only those two clusters are scanned; login and shipping are skipped.',
      body,
    };
  },

  'emb-quant'() {
    const rows = [
      { label: 'float32', value: 4096, display: '4,096 B  ·  410 GB', tone: 'slate' },
      { label: 'int8', value: 1024, display: '1,024 B  ·  102 GB', tone: 'blue' },
      { label: 'binary', value: 128, display: '128 B  ·  12.8 GB', tone: 'teal' },
      { label: 'PQ (m = 64)', value: 64, display: '64 B  ·  6.4 GB', tone: 'green' },
    ];
    const bars = hbars(rows, { x: 20, y: 62, labelW: 120, barW: 330, h: 30, gap: 14, size: 14.5 });
    return {
      w: 640,
      h: 280,
      title: 'Quantization: the same 1024-dim vector at four sizes',
      desc: 'One 1024-dimension vector takes 4,096 bytes as float32, 1,024 as int8, 128 as binary and 64 with product quantization. For 100M vectors that is 410 GB, 102 GB, 12.8 GB and 6.4 GB.',
      body: [
        heading(20, 30, 'ONE 1024-DIM VECTOR  ·  AND 100M OF THEM', { color: C.muted }),
        bars.body,
        note(20, 256, 'Search on the small version, then rescore the shortlist with full vectors.', { size: 13.5 }),
      ],
    };
  },

  'emb-filter'() {
    const body = [];
    const trap = (cx, y, wt, wb, h, tone) => {
      const c = T[tone];
      return `<path d="M${cx - wt / 2},${y} L${cx + wt / 2},${y} L${cx + wb / 2},${y + h} L${cx - wb / 2},${y + h} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2" stroke-linejoin="round"/>`;
    };
    const panels = [
      {
        cx: 175,
        head: 'POST-FILTER',
        color: C.red,
        stages: [
          ['10M vectors', 'all tenants', 'slate'],
          ['ANN top-100', 'search first', 'indigo'],
          ['Keep tenant = acme', 'filter after', 'amber'],
        ],
        got: 1,
        res: 'acme owns 1% → ~1 row',
        resColor: C.red,
      },
      {
        cx: 505,
        head: 'PRE-FILTER / FILTERED ANN',
        color: C.green,
        stages: [
          ['10M vectors', 'all tenants', 'slate'],
          ['Filter tenant = acme', '20k rows left', 'amber'],
          ['ANN or exact', 'top-10 inside acme', 'indigo'],
        ],
        got: 10,
        res: '10 correct rows',
        resColor: C.green,
      },
    ];
    const widths = [300, 256, 212, 168];
    for (const P of panels) {
      body.push(heading(P.cx, 30, P.head, { color: P.color, anchor: 'middle' }));
      P.stages.forEach(([l, s, tone], i) => {
        const y = 46 + i * 64;
        body.push(trap(P.cx, y, widths[i], widths[i + 1], 56, tone));
        body.push(text(P.cx, y + 20, l, { size: 15, weight: 650, fill: T[tone].text }));
        body.push(text(P.cx, y + 40, s, { size: 13, weight: 500, fill: C.muted }));
      });
      body.push(arrow([P.cx, 238, P.cx, 262], { color: P.color }));
      const cw = 20;
      const gap = 6;
      const x0 = P.cx - (10 * (cw + gap) - gap) / 2;
      for (let i = 0; i < 10; i++) {
        const filled = i < P.got;
        body.push(
          rect(x0 + i * (cw + gap), 268, cw, 20, filled ? { fill: '#10b981', stroke: '#047857', rx: 4 } : { fill: '#ffffff', stroke: '#fda4af', dash: '3 3', rx: 4 }),
        );
      }
      body.push(text(P.cx, 310, P.res, { size: 14.5, weight: 700, fill: P.resColor }));
    }
    body.push(line(340, 20, 340, 320, { color: '#e2e8f0', w: 1.5, dash: '4 5' }));
    body.push(text(340, 342, 'User asked for k = 10 results. Green = rows returned.', { size: 13, weight: 500, fill: C.muted }));
    return {
      w: 680,
      h: 360,
      title: 'Why post-filtering returns too few rows',
      desc: 'Post-filter: 10M vectors, ANN returns the top 100 across all tenants, then the tenant filter keeps only acme rows, and since acme owns 1% only about 1 row survives. Pre-filter: first narrow to acme (20k rows), then run ANN or exact search, returning 10 correct rows.',
      body,
    };
  },

  'emb-hybrid'() {
    return flow({
      title: 'Hybrid retrieval with Reciprocal Rank Fusion',
      desc: 'The query runs BM25 keyword search and vector search in parallel. Each returns its own ranked top 50. RRF merges the two lists by rank; D3, ranked 3rd and 2nd, comes out on top. The fused top 50 then goes to the reranker.',
      colW: 240,
      rowH: 48,
      gapX: 40,
      gapY: 30,
      nodes: {
        q: { c: 0.5, r: 0, w: 320, label: 'Query', sub: '"ERR-4031 when uploading big files"', tone: 'client' },
        bm: { c: 0, r: 1, label: 'BM25 (keywords)', sub: 'exact terms, codes, IDs', tone: 'orange' },
        vec: { c: 1, r: 1, label: 'Vector (meaning)', sub: 'paraphrases', tone: 'violet' },
        la: { c: 0, r: 2, shape: 'text', label: '' },
        lb: { c: 1, r: 2, shape: 'text', label: '' },
        rrf: { c: 0.5, r: 3, w: 400, label: 'RRF fuse', sub: 'score = Σ 1 / (60 + rank)', tone: 'blue' },
        fu: { c: 0.5, r: 4, shape: 'text', label: '' },
        rr: { c: 0.5, r: 5, w: 260, label: 'Reranker', sub: 'picks the best few', tone: 'indigo' },
      },
      edges: [
        ['q', 'bm', { from: 'b', to: 't' }],
        ['q', 'vec', { from: 'b', to: 't' }],
        ['bm', 'la'],
        ['vec', 'lb'],
        ['la', 'rrf', { from: 'b', to: 't', to_off: -100 }],
        ['lb', 'rrf', { from: 'b', to: 't', to_off: 100 }],
        ['rrf', 'fu'],
        ['fu', 'rr'],
      ],
      extra: (p) => [
        text(p.la.cx, p.la.cy - 13, 'list A · top 50', { size: 12.5, weight: 700, fill: T.orange.text }),
        chips(p.la.cx, p.la.cy + 8, ['D1', 'D8', 'D3', 'D5', 'D9'], ['D3']),
        text(p.lb.cx, p.lb.cy - 13, 'list B · top 50', { size: 12.5, weight: 700, fill: T.violet.text }),
        chips(p.lb.cx, p.lb.cy + 8, ['D2', 'D3', 'D6', 'D4', 'D1'], ['D3']),
        text(p.fu.cx, p.fu.cy - 13, 'fused · top 50', { size: 12.5, weight: 700, fill: T.blue.text }),
        chips(p.fu.cx, p.fu.cy + 8, ['D3', 'D1', 'D2', 'D8', 'D6'], ['D3']),
        note(p.bm.l, p.rr.b + 30, 'D3 is 3rd in A and 2nd in B: 1/63 + 1/62 = 0.0320, so it wins.', { size: 13 }),
      ],
      bottom: 22,
    });
  },

  'emb-reembed'() {
    const steps = [
      ['Expand:', 'backfill index_v2 from source text; dual-write new docs.'],
      ['Validate:', 'golden set on v1 vs v2 (recall@10, nDCG, p95) + shadow traffic.'],
      ['Switch:', 'flip the alias to v2; the query embedder switches too.'],
      ['Contract:', 'keep v1 ~2 weeks for rollback, then drop it.'],
    ];
    return flow({
      title: 'Blue/green re-embedding',
      desc: 'Queries read through the alias "chunks". A backfill job fills index_v2 from source text while new writes go to both indexes. Both are validated on a golden set, the alias is switched from v1 to v2, and v1 is kept about two weeks for rollback before it is dropped.',
      colW: 170,
      rowH: 56,
      gapX: 50,
      gapY: 46,
      nodes: {
        q: { c: 1, r: 0, label: 'Queries', tone: 'client' },
        al: { c: 1, r: 1, label: 'Read alias "chunks"', tone: 'teal', size: 15 },
        v1: { c: 0, r: 2, shape: 'cyl', h: 68, label: 'index_v1', sub: 'old model', tone: 'blue' },
        val: { c: 1, r: 2, label: 'Validate', sub: 'golden set: v1 vs v2', tone: 'amber' },
        v2: { c: 2, r: 2, shape: 'cyl', h: 68, label: 'index_v2', sub: 'new model, new dims', tone: 'green' },
        wr: { c: 0, r: 3, label: 'New writes', sub: 'dual-write v1 + v2', tone: 'client' },
        bf: { c: 2, r: 3, label: 'Backfill job', sub: 're-embeds source text', tone: 'indigo' },
      },
      edges: [
        ['q', 'al'],
        ['al', 'v1', { from: 'l', to: 't', dashed: true, label: 'before' }],
        ['al', 'v2', { from: 'r', to: 't', color: C.green, width: 3, label: 'after switch' }],
        ['val', 'v1', { color: C.amber, dashed: true }],
        ['val', 'v2', { color: C.amber, dashed: true }],
        ['wr', 'v1', { from: 't', to: 'b', color: C.blue }],
        ['wr', 'v2', { from: 'r', to: 'b', to_off: -44, color: C.blue, via: [329, 358, 329, 310, 505, 310] }],
        ['bf', 'v2', { from: 't', to: 'b', to_off: 20, fo: 20, color: C.green }],
      ],
      extra: (p) => {
        const out = [badge(p.wr.l, p.wr.t, 1, { r: 11 }), badge(p.bf.l, p.bf.t, 1, { r: 11 }), badge(p.val.l, p.val.t, 2, { r: 11 }), badge(p.al.r, p.al.t, 3, { r: 11 }), badge(p.v1.l, p.v1.t + 4, 4, { r: 11 })];
        let y = p.wr.b + 40;
        steps.forEach(([k, s], i) => {
          out.push(badge(36, y, i + 1, { r: 11 }));
          out.push(text(56, y, k, { size: 13.5, weight: 700, fill: C.ink, anchor: 'start' }));
          out.push(text(134, y, s, { size: 13.5, weight: 500, fill: C.muted, anchor: 'start' }));
          y += 26;
        });
        return out;
      },
      bottom: 26 * 4 + 22,
    });
  },
};
