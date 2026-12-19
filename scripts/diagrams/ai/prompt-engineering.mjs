import { C, flow, hbars } from '../flow.mjs';
import { T, arrow, measure, pill, text } from '../lib.mjs';

const rect = (x, y, w, h, o = {}) =>
  `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${o.r ?? 6}" fill="${o.fill || '#fff'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw ?? 1.5}"${o.opacity != null ? ` opacity="${o.opacity}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;

const seg = (x, y, w, h, label, tone, o = {}) => {
  const c = T[tone];
  return rect(x, y, w, h, { fill: o.fill || c.fill, stroke: c.stroke, r: 7, sw: 2, dash: o.dash }) + text(x + w / 2, y + h / 2, label, { size: o.size || 14, weight: 700, fill: o.color || c.text });
};

const tag = (cx, cy, label, tone) => pill(cx, cy, label, { size: 12.5, color: T[tone].text, bg: T[tone].fill, border: T[tone].stroke, weight: 700, padX: 9 });

const brace = (x1, x2, y, label, color) =>
  `<path d="M${x1 + 2},${y} v8 H${x2 - 2} v-8 M${(x1 + x2) / 2},${y + 8} v8" fill="none" stroke="${color}" stroke-width="2"/>` +
  text((x1 + x2) / 2, y + 30, label, { size: 13.5, weight: 700, fill: color });

const rot = (s, x, y) => s.replace('<text ', `<text transform="rotate(-90 ${x} ${y})" `);

export default {
  'prompt-roles'() {
    const W = 680;
    const body = [];
    const rows = [
      ['SYSTEM / DEVELOPER', 'role, rules, format, tool guidance', 'indigo', 'top priority · cached', 'green'],
      ['USER', 'the request + delimited data', 'blue', 'untrusted input', 'rose'],
      ['ASSISTANT', 'earlier replies, tool-call requests', 'violet', 'resent every turn', 'amber'],
      ['TOOL', 'results of tool calls', 'slate', 'untrusted · may hide instructions', 'rose'],
    ];
    const x = 76;
    const w = W - x - 24;
    const h = 62;
    const g = 10;
    const y0 = 24;
    rows.forEach(([l, d, tone, t, tt], i) => {
      const y = y0 + i * (h + g);
      const c = T[tone];
      body.push(rect(x, y, w, h, { fill: c.fill, stroke: c.stroke, r: 10, sw: 2 }));
      body.push(text(x + 18, y + 24, l, { size: 15.5, weight: 800, fill: c.text, anchor: 'start', middle: false }));
      body.push(text(x + 18, y + 45, d, { size: 13.5, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
      const tw = measure(t, 12.5, 700) + 18;
      body.push(tag(x + w - 16 - tw / 2, y + h / 2, t, tt));
    });
    const bottom = y0 + rows.length * (h + g) - g;
    body.push(arrow([40, bottom - 4, 40, y0 + 4], { color: '#334155', width: 2.6 }));
    body.push(rot(text(24, (y0 + bottom) / 2, 'higher wins on conflict', { size: 13, weight: 750, fill: C.ink }), 24, (y0 + bottom) / 2));
    return {
      w: W,
      h: bottom + 24,
      title: 'Chat roles and the instruction hierarchy',
      desc: 'Four stacked roles from highest to lowest priority: system or developer (role, rules, format; top priority and cached), user (the request and delimited data; untrusted), assistant (earlier replies; resent every turn), and tool (tool results; untrusted and may hide instructions).',
      body,
    };
  },

  'prompt-chain'() {
    return flow({
      title: 'Code-review prompt chain',
      desc: 'A code diff goes through four steps: extract facts with a small model, analyse bugs and risks with a strong model, draft a short reply with a small model, and validate with schema and rule checks; failures retry the draft once, and persistent failures go to a human.',
      colW: 300,
      rowH: 54,
      gapX: 50,
      gapY: 40,
      left: 80,
      nodes: {
        in: { c: 0, r: 0, label: 'Code diff', tone: 'client' },
        s1: { c: 0, r: 1, label: '1. Extract', sub: 'small model · facts, IDs', tone: 'violet' },
        s2: { c: 0, r: 2, label: '2. Analyse', sub: 'strong model · bugs, risks', tone: 'violet' },
        s3: { c: 0, r: 3, label: '3. Draft', sub: 'small model · short reply', tone: 'violet' },
        s4: { c: 0, r: 4, label: '4. Validate', sub: 'code: schema + rules', tone: 'amber' },
        ok: { c: 0, r: 5, label: 'Post review comment', tone: 'green' },
        hu: { c: 1, r: 4, w: 180, dx: -10, label: 'Human review', sub: 'still failing', tone: 'bad' },
      },
      edges: [
        ['in', 's1'],
        ['s1', 's2', { label: 'JSON', ldx: 30 }],
        ['s2', 's3', { label: 'JSON', ldx: 30 }],
        ['s3', 's4', { label: 'JSON', ldx: 30 }],
        ['s4', 'ok', { label: 'pass', color: C.green, ldx: 30 }],
        ['s4', 'hu', { label: 'fail ×2', color: C.red }],
        ['s4', 's3', { from: 'l', to: 'l', label: 'fail: retry', color: C.orange, dashed: true, out: 30 }],
      ],
    });
  },

  'prompt-context-budget'() {
    const W = 700;
    const body = [];
    const rows = [
      ['System prompt + policies', 1500, 'orange'],
      ['Tool definitions (12 tools)', 3000, 'orange'],
      ['Few-shot examples', 1000, 'orange'],
      ['Retrieved docs (5 × 600)', 3000, 'blue'],
      ['Memory (user facts)', 300, 'blue'],
      ['History: summary + 6 turns', 3500, 'blue'],
      ['Tool results (trimmed)', 4000, 'blue'],
      ['Current question', 200, 'blue'],
      ['Reserved for output', 2000, 'violet'],
    ];
    const x0 = 24;
    const labelW = 216;
    const barW = 240;
    const y0 = 44;
    const h = 24;
    const gap = 8;
    body.push(text(x0 + labelW + barW + 10, 22, 'tokens', { size: 12.5, weight: 700, fill: C.muted, anchor: 'start', middle: false }));
    const bars = hbars(
      rows.map(([label, value, tone]) => ({ label, value, tone, display: value.toLocaleString('en-US') })),
      { x: x0, y: y0, labelW, barW, h, gap, max: 4000, size: 13.5 },
    );
    body.push(bars.body);
    const bx = x0 + labelW + barW + 66;
    const group = (a, b, label, tone) => {
      const ya = y0 + a * (h + gap) + 2;
      const yb = y0 + b * (h + gap) + h - 2;
      body.push(`<path d="M${bx},${ya} h8 V${yb} h-8" fill="none" stroke="${T[tone].stroke}" stroke-width="2"/>`);
      body.push(text(bx + 16, (ya + yb) / 2, label, { size: 13, weight: 700, fill: T[tone].text, anchor: 'start' }));
    };
    group(0, 2, 'stable prefix:\ncached', 'orange');
    group(3, 7, 'changes per\nrequest', 'blue');
    group(8, 8, 'output budget', 'violet');
    const ty = bars.bottom + 34;
    body.push(`<path d="M${x0},${ty - 20} H${W - 24}" stroke="#e2e8f0" stroke-width="1.2"/>`);
    body.push(text(x0, ty + 4, 'Total 18,500 of a 32,000 target', { size: 15, weight: 750, fill: C.ink, anchor: 'start', middle: false }));
    const sy = ty + 18;
    const tw = W - 48;
    const parts = [
      [5500, 'orange', '5.5k'],
      [11000, 'blue', '11k'],
      [2000, 'violet', ''],
      [13500, 'slate', 'headroom for spikes · 13.5k'],
    ];
    let x = x0;
    parts.forEach(([v, tone, lab]) => {
      const w = (v / 32000) * tw;
      const c = T[tone];
      const free = tone === 'slate';
      body.push(rect(x, sy, w, 34, { fill: free ? '#ffffff' : c.stroke, stroke: free ? '#94a3b8' : c.stroke, dash: free ? '6 4' : '', r: 5, opacity: free ? 1 : 0.85, sw: free ? 1.6 : 1 }));
      if (lab) body.push(text(x + w / 2, sy + 17, lab, { size: 13, weight: 700, fill: free ? C.muted : '#fff' }));
      x += w;
    });
    return {
      w: W,
      h: sy + 34 + 24,
      title: 'Context budget for a support agent',
      desc: 'Token budget per component: system prompt 1,500, tools 3,000 and few-shot 1,000 form a cached stable prefix; retrieved docs 3,000, memory 300, history 3,500, tool results 4,000 and the question 200 change per request; 2,000 are reserved for output. Total 18,500 of a 32,000 target leaves headroom.',
      body,
    };
  },

  'prompt-cache-order'() {
    const W = 680;
    const body = [];
    const x0 = 24;
    const sh = 44;
    const row = (y, parts) => {
      let x = x0;
      const xs = [];
      parts.forEach(([l, w, tone, o = {}]) => {
        if (o.gapBefore) {
          body.push(`<path d="M${x + 7},${y - 8} V${y + sh + 8}" stroke="#334155" stroke-width="2" stroke-dasharray="4 3"/>`);
          x += 14;
        }
        xs.push([x, x + w]);
        body.push(seg(x, y, w - 4, sh, l, tone, o));
        x += w;
      });
      return xs;
    };
    body.push(tag(x0 + 30, 26, '✓ GOOD', 'green'));
    body.push(text(x0 + 70, 26, 'identical bytes first, changing bytes last', { size: 13.5, weight: 600, fill: C.muted, anchor: 'start' }));
    const g = row(46, [
      ['system', 96, 'green'],
      ['tools', 84, 'green'],
      ['few-shot', 100, 'green'],
      ['shared docs', 120, 'green'],
      ['user data', 112, 'slate', { gapBefore: true }],
      ['question', 108, 'slate'],
    ]);
    body.push(brace(g[0][0], g[3][1] - 4, 46 + sh + 8, 'same bytes every call → cached', T.green.text));
    body.push(brace(g[4][0], g[5][1] - 4, 46 + sh + 8, 'changes every call', C.muted));
    const by = 180;
    body.push(tag(x0 + 26, by, '✗ BAD', 'rose'));
    body.push(text(x0 + 62, by, 'a changing value at the very top', { size: 13.5, weight: 600, fill: C.muted, anchor: 'start' }));
    const b = row(by + 20, [
      ['"Now 10:42:13, user Priya"', 236, 'rose', { size: 13.5 }],
      ['system', 96, 'slate', { dash: '5 4', color: '#94a3b8' }],
      ['tools', 84, 'slate', { dash: '5 4', color: '#94a3b8' }],
      ['few-shot', 100, 'slate', { dash: '5 4', color: '#94a3b8' }],
      ['…', 60, 'slate', { dash: '5 4', color: '#94a3b8' }],
    ]);
    const ay = by + 20 + sh;
    body.push(arrow([b[0][0] + 116, ay + 34, b[0][0] + 116, ay + 4], { color: C.red }));
    body.push(text(b[0][0] + 130, ay + 34, 'first bytes change on every call → 0% cache hits', { size: 13.5, weight: 700, fill: T.rose.text, anchor: 'start' }));
    body.push(text((b[1][0] + b[4][1]) / 2, by, 'everything after it misses', { size: 12.5, weight: 600, fill: '#94a3b8' }));
    return {
      w: W,
      h: ay + 56,
      title: 'Prompt order for cache hits',
      desc: 'Good order: system, tools, few-shot and shared docs first, identical on every call and cached, followed by the changing user data and question. Bad order: a timestamp and user name at the very start change the first bytes on every call, so nothing after them is cached.',
      body,
    };
  },

  'prompt-lost-middle'() {
    const W = 600;
    const body = [];
    const ox = 64;
    const oy = 250;
    const x1 = W - 30;
    const top = 36;
    body.push(rect(ox + 150, top, 190, oy - top, { fill: T.rose.fill, r: 0 }));
    body.push(text(ox + 245, top + 20, 'danger zone', { size: 13, weight: 750, fill: T.rose.text }));
    body.push(arrow([ox, oy, ox, top - 8], { color: '#94a3b8', width: 1.8 }));
    body.push(arrow([ox, oy, x1, oy], { color: '#94a3b8', width: 1.8 }));
    body.push(rot(text(ox - 18, (oy + top) / 2, 'answer accuracy', { size: 13, weight: 650, fill: C.muted }), ox - 18, (oy + top) / 2));
    const A = [ox + 30, 72];
    const M = [ox + 245, 196];
    const B = [x1 - 30, 88];
    body.push(`<path d="M${A[0]},${A[1]} C${A[0] + 70},${A[1] + 120} ${M[0] - 90},${M[1]} ${M[0]},${M[1]} S${B[0] - 70},${B[1] + 110} ${B[0]},${B[1]}" fill="none" stroke="${T.violet.stroke}" stroke-width="3.5" stroke-linecap="round"/>`);
    const pt = ([x, y], label, color, dy) => {
      body.push(`<circle cx="${x}" cy="${y}" r="7" fill="${color}" stroke="#fff" stroke-width="2"/>`);
      body.push(text(x, y + dy, label, { size: 13.5, weight: 750, fill: color }));
    };
    pt(A, 'high', T.green.text, -16);
    pt(M, 'lowest', T.rose.text, 24);
    pt(B, 'high', T.green.text, -16);
    [['first', A[0]], ['middle', M[0]], ['last', B[0]]].forEach(([l, x]) => {
      body.push(`<path d="M${x},${oy} v6" stroke="#94a3b8" stroke-width="1.8"/>`);
      body.push(text(x, oy + 22, l, { size: 13.5, weight: 650, fill: C.ink }));
    });
    body.push(text((ox + x1) / 2, oy + 46, 'where the relevant document sits in a long prompt', { size: 13, weight: 600, fill: C.muted }));
    return {
      w: W,
      h: oy + 64,
      title: 'Lost in the middle',
      desc: 'An illustrative U-shaped curve: answer accuracy is high when the relevant document is first or last in a long context and lowest when it sits in the middle.',
      body,
    };
  },
};
