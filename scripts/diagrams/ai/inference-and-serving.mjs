import { C, heading, note } from '../flow.mjs';
import { T, arrow, box, markerId, pill, text } from '../lib.mjs';

const rect = (x, y, w, h, o = {}) => {
  const { fill = '#ffffff', stroke = '#94a3b8', sw = 1.5, rx = 6, dash, op } = o;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op != null ? ` opacity="${op}"` : ''}/>`;
};
const line = (x1, y1, x2, y2, o = {}) => {
  const { color = '#cbd5e1', w = 2, dash } = o;
  return `<path d="M${x1},${y1} L${x2},${y2}" stroke="${color}" stroke-width="${w}" fill="none"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
};
/** Coloured token / request chip. */
const chip = (x, y, w, h, s, tone, o = {}) => {
  const c = T[tone];
  return rect(x, y, w, h, { fill: o.fill || c.fill, stroke: c.stroke, sw: o.sw || 2, rx: o.rx ?? 7, dash: o.dash }) + text(x + w / 2, y + h / 2, s, { size: o.size || 14, weight: 700, fill: o.color || c.text });
};
/** Bracket under a time span with a label below it. */
const bracket = (x1, x2, y, color) => `<path d="M${x1},${y - 6} V${y} H${x2} V${y - 6}" stroke="${color}" stroke-width="2" fill="none"/>`;

export default {
  'infer-prefill'() {
    const body = [];
    body.push(text(134, 38, 'Prompt: 3,000 tokens', { size: 14, weight: 700, fill: T.indigo.text }));
    body.push(text(478, 38, 'Answer: 300 tokens', { size: 14, weight: 700, fill: T.green.text }));
    body.push(rect(24, 56, 220, 104, { fill: T.indigo.fill, stroke: T.indigo.stroke, sw: 2, rx: 12 }));
    body.push(text(134, 80, 'PREFILL', { size: 16, weight: 800, fill: T.indigo.text }));
    body.push(text(134, 111, 'all 3,000 tokens in\nONE parallel pass', { size: 13.5, weight: 500, fill: C.ink }));
    for (let i = 0; i < 30; i++) body.push(rect(36 + i * 6.6, 136, 5, 14, { fill: '#6366f1', stroke: 'none', sw: 0, rx: 1.5, op: 0.55 }));
    const xs = [300, 362, 424, 486, 548, 610];
    const labels = ['t1', 't2', 't3', 't4', '…', 'EOS'];
    body.push(arrow([244, 108, 298, 108], { color: C.green }));
    body.push(text(271, 82, 'first\ntoken', { size: 12, weight: 700, fill: C.green }));
    xs.forEach((x, i) => {
      if (labels[i] === '…') body.push(text(x + 23, 108, '…', { size: 18, weight: 700, fill: C.muted }));
      else body.push(chip(x, 90, 46, 36, labels[i], i === 0 ? 'green' : labels[i] === 'EOS' ? 'slate' : 'teal', { size: 14 }));
      if (i < xs.length - 1) body.push(arrow([x + 46, 108, xs[i + 1] - 2, 108], { color: '#94a3b8', width: 1.8 }));
    });
    body.push(text(478, 148, 'DECODE: 1 forward pass per token', { size: 13.5, weight: 800, fill: T.teal.text }));
    body.push(text(134, 180, 'compute-bound · fills KV cache', { size: 13, weight: 500, fill: C.muted }));
    body.push(text(478, 180, 'memory-bandwidth-bound', { size: 13, weight: 500, fill: C.muted }));
    body.push(bracket(24, 300, 210, C.blue));
    body.push(text(162, 230, 'TTFT · time to first token', { size: 13.5, weight: 700, fill: T.blue.text }));
    body.push(bracket(323, 385, 210, C.teal));
    body.push(text(330, 230, 'TPOT · time per token (streaming speed)', { size: 13.5, weight: 700, fill: T.teal.text, anchor: 'start' }));
    return {
      w: 684,
      h: 250,
      title: 'The two phases of one LLM request',
      desc: 'Prefill reads all 3,000 prompt tokens in one parallel pass, is compute-bound, fills the KV cache and sets the time to first token. Decode then produces the 300 answer tokens one forward pass at a time, is memory-bandwidth-bound and sets the time per output token.',
      body,
    };
  },

  'infer-gpu-memory'() {
    const body = [];
    const x0 = 40;
    const scale = 7.5;
    const segs = [
      ['Weights', '16 GB', 16, 'indigo', 'fixed'],
      ['act.', '~6 GB', 6, 'amber', 'temp'],
      ['KV cache pool ~50 GB', '≈ 380K tokens in flight', 50, 'green', 'shared by all users × their context'],
      ['free', '10%', 8, 'slate', 'headroom'],
    ];
    body.push(heading(x0, 30, '80 GB GPU · 8B MODEL, FP16', { color: C.muted }));
    let x = x0;
    const kv = {};
    segs.forEach(([l, s, gb, tone, role], i) => {
      const w = gb * scale;
      const c = T[tone];
      body.push(rect(x, 44, w, 62, { fill: c.fill, stroke: c.stroke, sw: 2, rx: 4, dash: i === 3 ? '5 4' : undefined }));
      const small = w < 70;
      body.push(text(x + w / 2, 66, l, { size: small ? 12.5 : 15, weight: 700, fill: c.text }));
      body.push(text(x + w / 2, 87, s, { size: small ? 12.5 : 13.5, weight: 500, fill: C.muted }));
      body.push(text(x + w / 2, 126, role, { size: 12.5, weight: 600, fill: C.muted }));
      if (i === 2) Object.assign(kv, { l: x, r: x + w });
      x += w;
    });
    body.push(line(kv.l, 138, kv.l, 160, { color: '#10b981', w: 1.5, dash: '4 4' }));
    body.push(line(kv.r, 138, kv.r, 160, { color: '#10b981', w: 1.5, dash: '4 4' }));
    const W = kv.r - kv.l;
    const rows = [
      ['2K context', 380 / 2, '≈ 186 users'],
      ['32K context', 380 / 32, '≈ 11 users'],
      ['128K context', 380 / 128, '≈ 2–3 users'],
    ];
    rows.forEach(([l, users, disp], i) => {
      const y = 166 + i * 42;
      body.push(text(kv.l - 12, y + 14, l, { size: 14, weight: 600, fill: C.ink, anchor: 'end' }));
      body.push(rect(kv.l, y, W, 28, { fill: '#f1f5f9', stroke: '#cbd5e1', sw: 1, rx: 4 }));
      const sw = W / users;
      const full = Math.floor(users);
      for (let k = 0; k < full; k++) {
        const g = sw > 6 ? 1.5 : 0.4;
        body.push(`<rect x="${(kv.l + k * sw + g / 2).toFixed(2)}" y="${y + 2}" width="${Math.max(0.6, sw - g).toFixed(2)}" height="24" rx="${sw > 6 ? 3 : 0}" fill="${k % 2 ? '#34d399' : '#10b981'}"/>`);
      }
      body.push(text(kv.r + 10, y + 14, disp, { size: 13.5, weight: 700, fill: T.green.text, anchor: 'start' }));
    });
    body.push(note(x0, 312, 'Each green slot = one user’s KV cache. Same GPU, ~60× less concurrency at 128K than at 2K.', { size: 13 }));
    return {
      w: 680,
      h: 330,
      title: 'Where 80 GB of GPU memory goes (8B model, FP16)',
      desc: 'A stacked bar: 16 GB of weights, about 6 GB of activations, a KV cache pool of about 50 GB (about 380K tokens in flight) and 10% free headroom. The KV pool fits about 186 users at 2K context, about 11 at 32K and only 2–3 at 128K.',
      body,
    };
  },

  'infer-batching'() {
    const body = [];
    const tone = { A: 'blue', B: 'violet', C: 'teal', D: 'orange', E: 'pink', F: 'green' };
    const x0 = 96;
    const cw = 40;
    const gap = 4;
    const gridAt = (top, rows, headText, headColor) => {
      body.push(heading(24, top, headText, { color: headColor }));
      body.push(text(86, top + 22, 'step', { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
      for (let i = 0; i < 9; i++) body.push(text(x0 + i * (cw + gap) + cw / 2, top + 22, String(i + 1), { size: 12.5, weight: 600, fill: C.muted }));
      rows.forEach((row, r) => {
        const y = top + 34 + r * 34;
        body.push(text(86, y + 15, `slot ${r + 1}`, { size: 13, weight: 600, fill: C.ink, anchor: 'end' }));
        [...row].forEach((ch, i) => {
          const x = x0 + i * (cw + gap);
          if (ch === '.') body.push(rect(x, y, cw, 30, { fill: '#fff1f2', stroke: '#fda4af', sw: 1.5, dash: '3 3', rx: 6 }));
          else body.push(chip(x, y, cw, 30, ch, tone[ch], { size: 13.5, sw: 1.8, rx: 6 }));
        });
      });
    };
    gridAt(28, ['AAA......', 'BBBBBBBBB', 'CCCCC....'], 'STATIC: THE BATCH ENDS WHEN ITS LONGEST REQUEST ENDS', C.red);
    body.push(rect(510, 66, 150, 92, { fill: '#f8fafc', stroke: '#94a3b8', sw: 1.5, dash: '6 5', rx: 10 }));
    body.push(text(585, 84, 'waiting queue', { size: 12.5, weight: 700, fill: C.muted }));
    body.push(chip(545, 98, 32, 28, 'D', 'orange', { size: 13.5, sw: 1.8, rx: 6 }));
    body.push(chip(593, 98, 32, 28, 'E', 'pink', { size: 13.5, sw: 1.8, rx: 6 }));
    body.push(text(585, 144, 'wait until step 10', { size: 12.5, weight: 600, fill: C.red }));
    gridAt(204, ['AAADDDDFF', 'BBBBBBBBB', 'CCCCCEEEE'], 'CONTINUOUS: FREE SLOTS REFILLED AT EVERY STEP', C.green);
    body.push(text(512, 262, '✓ GPU stays full', { size: 14.5, weight: 700, fill: C.green, anchor: 'start' }));
    body.push(text(512, 286, 'higher throughput', { size: 13, weight: 500, fill: C.muted, anchor: 'start' }));
    body.push(text(512, 306, 'shorter queue wait', { size: 13, weight: 500, fill: C.muted, anchor: 'start' }));
    body.push(rect(96, 356, 40, 24, { fill: '#fff1f2', stroke: '#fda4af', sw: 1.5, dash: '3 3', rx: 6 }));
    body.push(text(146, 368, 'idle slot: the GPU does no useful work here', { size: 13, weight: 500, fill: C.muted, anchor: 'start' }));
    return {
      w: 680,
      h: 396,
      title: 'Static vs continuous (in-flight) batching',
      desc: 'Two slot-by-step grids. Static batching: A finishes at step 3 and C at step 5 but their slots sit idle until B finishes at step 9, while D and E wait in the queue. Continuous batching: D starts in slot 1 at step 4, E in slot 3 at step 6 and F in slot 1 at step 8, so no slot is idle.',
      body,
    };
  },

  'infer-paged'() {
    const body = [];
    const blue = T.blue;
    body.push(heading(135, 30, 'REQUEST A · LOGICAL VIEW (CONTIGUOUS)', { color: blue.text }));
    const logical = [
      ['logical 0', 'tokens 0–15', 16],
      ['logical 1', 'tokens 16–31', 16],
      ['logical 2', 'tokens 32–40', 9],
    ];
    logical.forEach(([l, s, used], i) => {
      const x = 135 + i * 140;
      body.push(rect(x, 44, 130, 60, { fill: '#ffffff', stroke: blue.stroke, sw: 2, rx: 8 }));
      body.push(rect(x + 1, 45, (128 * used) / 16, 58, { fill: blue.fill, stroke: 'none', sw: 0, rx: 7 }));
      body.push(text(x + 65, 64, l, { size: 14.5, weight: 700, fill: blue.text }));
      body.push(text(x + 65, 85, s, { size: 13, weight: 500, fill: C.muted }));
    });
    const bx = (i) => 32 + i * 78;
    const map = [7, 1, 5];
    const id = markerId('#3b82f6');
    map.forEach((p, i) => {
      const x1 = 200 + i * 140;
      const x2 = bx(p) + 35;
      body.push(`<path d="M${x1},106 C${x1},180 ${x2},170 ${x2},246" fill="none" stroke="#3b82f6" stroke-width="2.2" marker-end="url(#${id})"/>`);
    });
    // Mini block table.
    body.push(rect(24, 130, 96, 96, { fill: '#ffffff', stroke: '#94a3b8', sw: 1.5, rx: 8 }));
    body.push(text(72, 148, 'block table', { size: 12.5, weight: 700, fill: C.ink }));
    body.push(line(32, 158, 112, 158, { color: '#e2e8f0', w: 1 }));
    ['0 → 7', '1 → 1', '2 → 5'].forEach((s, i) => body.push(text(72, 174 + i * 18, s, { size: 13, weight: 600, fill: blue.text, mono: true })));
    // Physical pool.
    const owner = ['B', 'A', '', 'B', 'C', 'A', '', 'A'];
    const tone = { A: 'blue', B: 'violet', C: 'teal' };
    owner.forEach((o, i) => {
      const x = bx(i);
      const y = 250;
      body.push(rect(x, y, 70, 70, { fill: '#ffffff', stroke: o ? T[tone[o]].stroke : '#cbd5e1', sw: 2, rx: 8, dash: o ? undefined : '5 4' }));
      for (let k = 0; k < 16; k++) {
        const sx = x + 5 + (k % 4) * 15.5;
        const sy = y + 5 + Math.floor(k / 4) * 15.5;
        const used = o && !(i === 5 && k >= 9);
        if (used) body.push(rect(sx, sy, 13, 13, { fill: T[tone[o]].fill, stroke: T[tone[o]].stroke, sw: 1, rx: 2.5 }));
        else if (o) body.push(rect(sx, sy, 13, 13, { fill: '#ffffff', stroke: '#f59e0b', sw: 1.2, rx: 2.5, dash: '2 2' }));
        else body.push(rect(sx, sy, 13, 13, { fill: '#ffffff', stroke: '#e2e8f0', sw: 1, rx: 2.5 }));
      }
      if (o) body.push(`<circle cx="${x + 35}" cy="${y + 35}" r="13" fill="#ffffff" stroke="${T[tone[o]].stroke}" stroke-width="2"/>` + text(x + 35, y + 35, o, { size: 15, weight: 800, fill: T[tone[o]].text }));
      else body.push(text(x + 35, y + 35, 'free', { size: 13, weight: 700, fill: '#94a3b8' }));
      body.push(text(x + 35, 338, `block ${i}`, { size: 12.5, weight: 600, fill: C.muted }));
    });
    body.push(heading(32, 368, 'PHYSICAL KV MEMORY · ONE SHARED POOL OF 16-TOKEN BLOCKS', { color: C.muted }));
    const ly = 392;
    [
      ['A', 'blue'],
      ['B', 'violet'],
      ['C', 'teal'],
    ].forEach(([n, t], i) => {
      body.push(rect(32 + i * 70, ly - 7, 14, 14, { fill: T[t].fill, stroke: T[t].stroke, sw: 1.2, rx: 3 }));
      body.push(text(52 + i * 70, ly, `req ${n}`, { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    });
    body.push(rect(250, ly - 7, 14, 14, { fill: '#ffffff', stroke: '#f59e0b', sw: 1.2, rx: 3, dash: '2 2' }));
    body.push(text(270, ly, 'unused slot in a partly full block: the only waste', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    return {
      w: 680,
      h: 410,
      title: 'PagedAttention: a block table maps logical tokens to physical KV blocks',
      desc: "Request A's three logical blocks (tokens 0–15, 16–31 and 32–40) map through a block table to physical blocks 7, 1 and 5 in a shared pool of 16-token blocks also used by requests B and C. Only the partly full block 5 has unused slots.",
      body,
    };
  },

  'infer-spec'() {
    const body = [];
    const xs = [240, 324, 408, 492];
    const words = ['the', 'cat', 'sat', 'on'];
    body.push(box(24, 44, 160, 52, 'Draft model', { tone: 'violet', sub: 'small, 1B · fast', size: 15, subSize: 12.5, fill: '#ffffff' }));
    body.push(box(24, 108, 160, 66, 'Target model', { tone: 'violet', sub: 'big, 70B', size: 16, subSize: 13 }));
    body.push(heading(240, 34, 'DRAFT PROPOSES 4 TOKENS', { color: C.violet }));
    body.push(arrow([184, 70, 236, 70], { color: C.violet }));
    xs.forEach((x, i) => {
      body.push(chip(x, 53, 70, 34, words[i], 'slate', { fill: '#ffffff', dash: '5 4', size: 14.5 }));
      body.push(arrow([x + 35, 87, x + 35, 119], { color: '#94a3b8', width: 1.8 }));
    });
    body.push(rect(240, 122, 322, 36, { fill: T.violet.fill, stroke: T.violet.stroke, sw: 2, rx: 10 }));
    body.push(text(401, 140, 'target checks all 4 in ONE forward pass', { size: 13.5, weight: 700, fill: T.violet.text }));
    body.push(arrow([184, 140, 238, 140], { color: C.violet }));
    body.push(text(224, 210, 'Result', { size: 13.5, weight: 700, fill: C.muted, anchor: 'end' }));
    xs.forEach((x, i) => {
      body.push(arrow([x + 35, 158, x + 35, 191], { color: '#94a3b8', width: 1.8 }));
      if (i < 3) body.push(chip(x, 193, 70, 34, `${words[i]} ✓`, 'green', { fill: '#d1fae5', size: 14.5 }));
      else {
        body.push(chip(x, 193, 70, 34, `${words[i]} ✗`, 'rose', { fill: '#ffe4e6', size: 14.5 }));
        body.push(line(x + 14, 210, x + 56, 210, { color: '#e11d48', w: 2 }));
      }
    });
    body.push(arrow([562, 140, 611, 140, 611, 191], { color: C.blue, width: 1.8 }));
    body.push(chip(576, 193, 70, 34, 'down', 'blue', { size: 14.5 }));
    body.push(text(359, 246, 'accepted (3 match)', { size: 13, weight: 700, fill: C.green }));
    body.push(text(527, 246, 'rejected', { size: 13, weight: 700, fill: C.red }));
    body.push(text(611, 252, "target's own\ntoken", { size: 12.5, weight: 700, fill: T.blue.text }));
    body.push(pill(380, 290, '4 tokens for 1 big pass', { size: 14, weight: 700, color: T.green.text, bg: T.green.fill, border: T.green.stroke, padX: 12 }));
    return {
      w: 680,
      h: 314,
      title: 'Speculative decoding: draft and verify',
      desc: 'A small 1B draft model proposes the tokens "the cat sat on". The 70B target model checks all four in one forward pass: it accepts "the cat sat", rejects "on" and emits its own token "down", giving 4 tokens for one big pass.',
      body,
    };
  },

  'infer-knee'() {
    const body = [];
    const L = 80;
    const R = 600;
    const B = 250;
    const Tp = 60;
    const xs = (c) => L + (Math.log2(c) / 8) * (R - L);
    const yThr = (v) => B - (v / 3500) * (B - Tp);
    const yTtft = (t) => B - (t / 6) * (B - Tp);
    const pts = [
      [1, 80, '80', 0.15, '0.15 s'],
      [16, 1000, '1,000', 0.3, '0.30 s'],
      [64, 2800, '2,800', 0.9, '0.90 s'],
      [256, 3300, '3,300', 6, '6.0 s'],
    ];
    body.push(line(L, B, R + 20, B, { color: '#94a3b8', w: 1.5 }));
    body.push(line(L, B, L, Tp - 14, { color: '#94a3b8', w: 1.5 }));
    for (const [c] of pts) {
      body.push(line(xs(c), B, xs(c), B + 5, { color: '#94a3b8', w: 1.5 }));
      body.push(text(xs(c), B + 18, String(c), { size: 12.5, weight: 600, fill: C.muted }));
    }
    body.push(text((L + R) / 2, B + 38, 'concurrency (users at once, log scale)', { size: 12.5, weight: 600, fill: C.muted }));
    const kx = xs(64);
    body.push(rect(kx - 34, Tp - 14, 68, B - Tp + 14, { fill: '#fffbeb', stroke: 'none', sw: 0, rx: 6 }));
    body.push(text(kx, Tp - 24, 'knee', { size: 13, weight: 800, fill: C.amber }));
    const path = (f, color) => `<path d="${pts.map(([c, v, , t], i) => `${i ? 'L' : 'M'}${xs(c).toFixed(1)},${f(v, t).toFixed(1)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
    body.push(path((v) => yThr(v), '#10b981'));
    body.push(path((v, t) => yTtft(t), '#f43f5e'));
    pts.forEach(([c, v, vs, t, ts], i) => {
      const x = xs(c);
      body.push(`<circle cx="${x}" cy="${yThr(v)}" r="5" fill="#10b981" stroke="#ffffff" stroke-width="1.5"/>`);
      body.push(`<circle cx="${x}" cy="${yTtft(t)}" r="5" fill="#f43f5e" stroke="#ffffff" stroke-width="1.5"/>`);
      if (i === 0) {
        body.push(text(L - 8, yThr(v) - 12, vs, { size: 12.5, weight: 700, fill: T.green.text, anchor: 'end' }));
        body.push(text(L - 8, yTtft(t) + 6, ts, { size: 12.5, weight: 700, fill: T.rose.text, anchor: 'end' }));
      } else if (i === 3) {
        body.push(text(x + 12, yThr(v) + 6, vs, { size: 12.5, weight: 700, fill: T.green.text, anchor: 'start' }));
        body.push(text(x + 12, yTtft(t) - 4, ts, { size: 12.5, weight: 700, fill: T.rose.text, anchor: 'start' }));
      } else {
        body.push(text(x - 8, yThr(v) - 12, vs, { size: 12.5, weight: 700, fill: T.green.text, anchor: 'end' }));
        body.push(text(x + 8, yTtft(t) + (i === 1 ? -12 : 16), ts, { size: 12.5, weight: 700, fill: T.rose.text, anchor: 'start' }));
      }
    });
    body.push(line(24, 22, 44, 22, { color: '#10b981', w: 3 }));
    body.push(text(50, 22, 'total output tokens/s', { size: 13, weight: 600, fill: C.ink, anchor: 'start' }));
    body.push(line(220, 22, 240, 22, { color: '#f43f5e', w: 3 }));
    body.push(text(246, 22, 'p95 TTFT (waiting for the first token)', { size: 13, weight: 600, fill: C.ink, anchor: 'start' }));
    body.push(note(24, 316, '64 → 256 users: +18% throughput, but 7× worse TTFT. Run chat at the knee.', { size: 13.5 }));
    return {
      w: 680,
      h: 334,
      title: 'The latency–throughput trade-off',
      desc: 'As concurrency rises from 1 to 16, 64 and 256 users, total throughput climbs from 80 to 1,000, 2,800 and 3,300 tokens per second and flattens, while p95 time to first token stays low (0.15, 0.30, 0.90 s) and then jumps to 6 s. The knee at 64 users is the operating point for chat.',
      body,
    };
  },
};
