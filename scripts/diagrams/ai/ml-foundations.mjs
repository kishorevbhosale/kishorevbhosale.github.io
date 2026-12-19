import { C, flow, note } from '../flow.mjs';
import { T, arrow, box, esc, markerId, measure, pill, text } from '../lib.mjs';

const r1 = (n) => Math.round(n * 10) / 10;
const path = (pts, o = {}) => {
  const { color = C.line, width = 2, dashed = false, fill = 'none', head = false, close = false, opacity } = o;
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)},${r1(y)}`).join(' ') + (close ? ' Z' : '');
  return `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${dashed ? ' stroke-dasharray="6 5"' : ''}${opacity ? ` opacity="${opacity}"` : ''}${head ? ` marker-end="url(#${markerId(color)})"` : ''}/>`;
};
const rect = (x, y, w, h, o = {}) =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${o.rx ?? 8}" fill="${o.fill || '#fff'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw ?? 2}"${o.dashed ? ' stroke-dasharray="6 5"' : ''}${o.opacity ? ` opacity="${o.opacity}"` : ''}/>`;
const dot = (x, y, r, fill, o = {}) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${fill}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw ?? 1.5}"${o.opacity ? ` opacity="${o.opacity}"` : ''}/>`;
const lbl = (x, y, s, o = {}) => text(x, y, s, { size: 14, weight: 600, fill: C.ink, ...o });

export default {
  'ml-nested'() {
    const levels = [
      { label: 'AI', desc: 'tasks that need human-like smarts', ex: 'e.g. rules engines, search, planning, chess bots', tone: 'slate', bank: 'sanctions rule' },
      { label: 'Machine learning', desc: 'learns rules from examples', ex: 'e.g. fraud scores, churn, recommendations', tone: 'blue', bank: 'fraud score model' },
      { label: 'Deep learning', desc: 'many-layer neural nets', ex: 'e.g. image, speech and text models', tone: 'indigo', bank: 'cheque-image reader' },
      { label: 'GenAI', desc: 'creates new content', ex: 'e.g. LLMs (text, code), diffusion (images)', tone: 'violet', bank: 'LLM writes the email' },
    ];
    const W = 680;
    const inset = 22;
    const head = 64;
    const foot = 14;
    const hs = [];
    hs[3] = 62;
    for (let i = 2; i >= 0; i--) hs[i] = head + hs[i + 1] + foot;
    const body = [];
    levels.forEach((l, i) => {
      const c = T[l.tone];
      const x = 20 + i * inset;
      const y = 44 + i * head;
      const w = W - 40 - 2 * i * inset;
      body.push(rect(x, y, w, hs[i], { rx: 18, fill: c.fill, stroke: c.stroke }));
      body.push(
        `<text x="${x + 16}" y="${y + 26}" font-size="16.5" font-weight="750" fill="${c.text}"><tspan>${esc(l.label)}</tspan><tspan dx="8" font-size="14" font-weight="550" fill="${C.ink}">· ${esc(l.desc)}</tspan></text>`,
      );
      body.push(text(x + 16, y + 47, l.ex, { size: 13, weight: 500, fill: C.muted, anchor: 'start', middle: false, italic: true }));
      const pw = measure(l.bank, 12.5, 600) + 14;
      body.push(pill(x + w - 14 - pw / 2, y + 42, l.bank, { size: 12.5, color: c.text, border: c.stroke }));
    });
    body.push(text(W - 20, 24, 'BANK EXAMPLE →', { size: 12.5, weight: 800, fill: C.muted, anchor: 'end', middle: false }));
    body.push(text(20, 24, 'Each term sits inside the one around it', { size: 13, weight: 700, fill: C.muted, anchor: 'start', middle: false }));
    return {
      w: W,
      h: 44 + hs[0] + 20,
      title: 'AI contains ML, ML contains deep learning, deep learning contains GenAI',
      desc: 'Four nested rounded rectangles: AI (any smart software), machine learning (learns from examples), deep learning (many-layer neural nets) and GenAI (creates new content), each with a bank example.',
      body,
    };
  },

  'ml-rules-vs-learning'() {
    return flow({
      title: 'Traditional code vs machine learning',
      desc: 'Traditional code: you write the rules, the program turns data into answers. Machine learning: you give data and answers, and training produces a model that contains the learned rules.',
      colW: 140,
      rowH: 52,
      gapX: 18,
      gapY: 40,
      top: 22,
      nodes: {
        rules: { c: 0, r: 0, label: 'Rules', sub: 'you write if/else', tone: 'amber' },
        data1: { c: 1, r: 0, label: 'Data', tone: 'blue' },
        prog: { c: 0, r: 1, cs: 2, label: 'Program', tone: 'indigo' },
        ans1: { c: 0, r: 2, cs: 2, label: 'Answers', tone: 'green' },
        data2: { c: 2.25, r: 0, label: 'Data', tone: 'blue' },
        ans2: { c: 3.25, r: 0, label: 'Answers', sub: 'labels', tone: 'green' },
        train: { c: 2.25, r: 1, cs: 2, label: 'Training', tone: 'indigo' },
        model: { c: 2.25, r: 2, cs: 2, label: 'Model', sub: 'the learned rules', tone: 'violet' },
      },
      groups: [
        { ids: ['rules', 'data1', 'prog', 'ans1'], label: 'TRADITIONAL CODE', tone: 'slate', pad: 14 },
        { ids: ['data2', 'ans2', 'train', 'model'], label: 'MACHINE LEARNING', tone: 'violet', pad: 14 },
      ],
      edges: [
        ['rules', 'prog', { from: 'b', to: 't', to_off: -79 }],
        ['data1', 'prog', { from: 'b', to: 't', to_off: 79 }],
        ['prog', 'ans1'],
        ['data2', 'train', { from: 'b', to: 't', to_off: -79 }],
        ['ans2', 'train', { from: 'b', to: 't', to_off: 79 }],
        ['train', 'model'],
      ],
    });
  },

  'ml-train-infer'() {
    return flow({
      title: 'Training builds the model; inference serves it',
      desc: 'Training loop: labelled data goes into the model, the loss measures how wrong it is, and the optimizer nudges the weights; repeat until loss is low, then save model v12. Inference: a new request goes into the frozen model v12 and returns a prediction such as p(fraud) = 0.87.',
      colW: 180,
      rowH: 58,
      gapX: 40,
      gapY: 44,
      top: 22,
      nodes: {
        data: { c: 0, r: 0, label: 'Labelled data', sub: '(x, y) rows', tone: 'blue' },
        model: { c: 1, r: 0, label: 'Model', sub: 'predicts y_hat', tone: 'violet' },
        loss: { c: 2, r: 0, label: 'Loss', sub: 'how wrong?', tone: 'amber' },
        opt: { c: 1, r: 1, label: 'Optimizer', sub: 'nudge the weights', tone: 'indigo' },
        req: { c: 0, r: 2.45, label: 'New request', sub: 'features only', tone: 'blue' },
        v12: { c: 1, r: 2.45, label: 'Model v12', sub: 'frozen weights', tone: 'violet' },
        pred: { c: 2, r: 2.45, label: 'Prediction', sub: 'p(fraud) = 0.87', tone: 'green' },
      },
      groups: [
        { ids: ['data', 'model', 'loss', 'opt'], label: 'TRAINING · offline, minutes to days, e.g. weekly', tone: 'indigo', pad: 16 },
        { ids: ['req', 'v12', 'pred'], label: 'INFERENCE · online · ms per request', tone: 'green', pad: 16 },
      ],
      edges: [
        ['data', 'model'],
        ['model', 'loss'],
        ['loss', 'opt', { from: 'b', to: 'r', color: C.amber }],
        ['opt', 'model', { from: 't', to: 'b', color: C.violet, label: 'repeat until loss is low', ldx: -108 }],
        ['opt', 'v12', { from: 'b', to: 't', color: C.green, label: 'save artifact', dashed: true, ldx: 62 }],
        ['req', 'v12'],
        ['v12', 'pred'],
      ],
    });
  },

  'ml-time-split'() {
    const x0 = 24;
    const W = 640;
    const tw = 350;
    const vw = 121;
    const sw = 121;
    const y = 64;
    const h = 92;
    const parts = [
      { x: x0, w: tw, t: 'TRAIN · ~70–80%', m: 'Jan to Sep', d: 'learn the weights', tone: 'blue', env: 'like a dev environment' },
      { x: x0 + tw, w: vw, t: 'VALIDATION', m: 'Oct', d: 'tune, pick a model', tone: 'amber', env: 'staging' },
      { x: x0 + tw + vw, w: sw, t: 'TEST', m: 'Nov', d: 'final score, once', tone: 'green', env: 'release canary' },
    ];
    const body = [arrow([x0, 30, x0 + tw + vw + sw, 30], { color: C.ink, width: 2 })];
    body.push(text(x0, 20, 'older data', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start', middle: false }));
    body.push(text(x0 + tw + vw + sw - 4, 20, 'time → newer data', { size: 12.5, weight: 600, fill: C.muted, anchor: 'end', middle: false }));
    parts.forEach((p, i) => {
      const c = T[p.tone];
      body.push(rect(p.x + (i ? 3 : 0), y, p.w - (i ? 3 : 0), h, { rx: 10, fill: c.fill, stroke: c.stroke }));
      const cx = p.x + p.w / 2 + (i ? 1.5 : 0);
      body.push(text(cx, y + 26, p.t, { size: 14.5, weight: 750, fill: c.text, middle: false }));
      body.push(text(cx, y + 50, p.m, { size: 14, weight: 650, fill: C.ink, middle: false }));
      body.push(text(cx, y + 72, p.d, { size: 13, weight: 500, fill: C.muted, middle: false }));
      body.push(text(cx, y + h + 22, p.env, { size: 12.5, weight: 500, fill: C.muted, middle: false, italic: true }));
    });
    body.push(note(x0, y + h + 58, 'Every validation and test row is newer than every training row: never train on the future.', { size: 13.5, fill: C.ink, weight: 600 }));
    return {
      w: W,
      h: y + h + 76,
      title: 'Time-based train, validation and test split',
      desc: 'A timeline split into train (Jan to Sep, about 70 to 80 percent, learn the weights), validation (Oct, tune and pick a model) and test (Nov, final score used once).',
      body,
    };
  },

  'ml-bias-variance'() {
    const W = 680;
    const ox = 74;
    const oy = 290;
    const pw = 570;
    const ph = 250;
    const X = (t) => ox + t * pw;
    const Y = (e) => oy - (e / 1.1) * ph;
    const tr = (t) => 0.85 * Math.exp(-3 * t) + 0.05;
    const va = (t) => 0.9 * Math.exp(-3.2 * t) + 0.12 + 0.75 * t ** 3;
    const pts = (fn) => Array.from({ length: 81 }, (_, i) => [X(i / 80), Y(fn(i / 80))]);
    const zones = [
      { a: 0, b: 0.3, tone: 'amber', t: 'UNDERFIT', s: 'high bias\nboth errors high' },
      { a: 0.36, b: 0.64, tone: 'green', t: 'SWEET SPOT', s: 'both errors low\nsmall gap' },
      { a: 0.7, b: 1, tone: 'rose', t: 'OVERFIT', s: 'high variance\ntrain ≈ 0, validation high' },
    ];
    const body = [];
    zones.forEach((z) => {
      const c = T[z.tone];
      body.push(rect(X(z.a), oy - ph - 10, X(z.b) - X(z.a), ph + 10, { rx: 0, fill: c.fill }));
      body.push(text((X(z.a) + X(z.b)) / 2, oy + 26, z.t, { size: 14, weight: 800, fill: c.text, middle: false }));
      body.push(text((X(z.a) + X(z.b)) / 2, oy + 46, z.s, { size: 12.5, weight: 500, fill: C.muted, middle: false, lh: 1.3 }));
    });
    body.push(path([[ox, oy - ph - 18], [ox, oy], [ox + pw + 12, oy]], { color: C.ink, width: 2 }));
    body.push(path([[ox, oy - ph - 14], [ox, oy - ph - 18]], { color: C.ink, head: true }));
    body.push(path([[ox + pw + 8, oy], [ox + pw + 12, oy]], { color: C.ink, head: true }));
    body.push(text(ox - 14, oy - ph / 2, 'error', { size: 14, weight: 700, fill: C.ink }).replace('<text ', `<text transform="rotate(-90 ${ox - 14} ${oy - ph / 2})" `));
    body.push(text(ox + pw, oy + 96, 'model complexity →', { size: 14, weight: 700, fill: C.ink, anchor: 'end', middle: false }));
    body.push(text(ox, oy + 96, 'simple (linear)', { size: 12.5, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
    body.push(path(pts(va), { color: C.orange, width: 3.5 }));
    body.push(path(pts(tr), { color: C.blue, width: 3.5 }));
    const best = 0.5;
    body.push(path([[X(best), Y(va(best)) + 8], [X(best), oy]], { color: C.green, width: 1.6, dashed: true }));
    body.push(dot(X(best), Y(va(best)), 7, C.green, { stroke: '#fff', sw: 2 }));
    body.push(pill(X(best), Y(va(best)) - 26, 'best model', { size: 12.5, color: T.green.text, border: T.green.stroke }));
    body.push(text(X(0.86), Y(va(0.86)) - 14, 'validation error', { size: 14, weight: 750, fill: C.orange, anchor: 'end', middle: false }));
    body.push(text(X(0.6), Y(tr(0.6)) + 40, 'training error', { size: 14, weight: 750, fill: C.blue, anchor: 'start', middle: false }));
    const gx = X(0.93);
    body.push(path([[gx, Y(va(0.93)) + 6], [gx, Y(tr(0.93)) - 6]], { color: T.rose.stroke, width: 2, head: true }));
    body.push(path([[gx, Y(tr(0.93)) - 6], [gx, Y(va(0.93)) + 6]], { color: T.rose.stroke, width: 2, head: true }));
    body.push(text(gx - 10, (Y(va(0.93)) + Y(tr(0.93))) / 2, 'the gap =\nwarning sign', { size: 12.5, weight: 700, fill: T.rose.text, anchor: 'end' }));
    return {
      w: W,
      h: oy + 112,
      title: 'Bias-variance: training vs validation error as model complexity grows',
      desc: 'Training error keeps falling as the model gets more complex, while validation error is U-shaped. Left zone is underfitting (both high), the middle is the sweet spot (both low, small gap), the right zone is overfitting (training near zero, validation high).',
      body,
    };
  },

  'ml-confusion'() {
    const W = 700;
    const gx = 128;
    const gy = 74;
    const cw = 140;
    const ch = 96;
    const cells = [
      [{ k: 'TP = 80', s: 'caught', tone: 'green' }, { k: 'FN = 20', s: 'missed (costly!)', tone: 'rose' }],
      [{ k: 'FP = 70', s: 'false alarm', tone: 'orange' }, { k: 'TN = 9,830', s: 'correctly ignored', tone: 'slate' }],
    ];
    const body = [];
    body.push(text(gx + cw, 22, 'PREDICTED', { size: 13, weight: 800, fill: C.muted, middle: false }));
    ['Fraud', 'Legit'].forEach((s, i) => body.push(text(gx + cw * i + cw / 2, gy - 20, s, { size: 14.5, weight: 700, fill: C.ink, middle: false })));
    ['Fraud', 'Legit'].forEach((s, i) => {
      body.push(text(gx - 14, gy + ch * i + ch / 2, `ACTUAL\n${s}`, { size: 13.5, weight: 700, fill: C.ink, anchor: 'end', lh: 1.35 }));
    });
    cells.forEach((row, ri) =>
      row.forEach((cell, ci) => {
        const c = T[cell.tone];
        const x = gx + ci * cw;
        const y = gy + ri * ch;
        body.push(rect(x + 3, y + 3, cw - 6, ch - 6, { rx: 10, fill: c.fill, stroke: c.stroke }));
        body.push(text(x + cw / 2, y + ch / 2 - 10, cell.k, { size: 17, weight: 800, fill: c.text }));
        body.push(text(x + cw / 2, y + ch / 2 + 14, cell.s, { size: 13, weight: 550, fill: C.muted }));
      }),
    );
    const P = '#6366f1';
    const R = '#0d9488';
    body.push(rect(gx - 4, gy - 4, cw + 8, ch * 2 + 8, { rx: 14, fill: 'none', stroke: P, sw: 2.5, dashed: true }));
    body.push(rect(gx - 9, gy - 9 + 0, cw * 2 + 18, ch + 18, { rx: 16, fill: 'none', stroke: R, sw: 2.5, dashed: true }));
    body.push(text(gx + cw / 2, gy + ch * 2 + 24, 'precision column', { size: 12.5, weight: 700, fill: P, middle: false }));
    body.push(text(gx + cw * 2 + 14, gy + ch / 2, 'recall\nrow', { size: 12.5, weight: 700, fill: R, anchor: 'start' }));
    const fx = 470;
    const rows = [
      { t: 'Accuracy = 99.1%', s: '(TP+TN) / all = 9,910 / 10,000\nlooks great, says little', color: C.muted },
      { t: 'Precision = 80 / 150 = 53%', s: 'TP / (TP+FP)\n"of my alerts, how many were real?"', color: P },
      { t: 'Recall = 80 / 100 = 80%', s: 'TP / (TP+FN)\n"of real fraud, how much did I catch?"', color: R },
      { t: 'F1 = 0.64', s: '2PR / (P+R): one number for both', color: C.ink },
    ];
    let y = 46;
    rows.forEach((r) => {
      body.push(`<rect x="${fx - 14}" y="${y - 13}" width="5" height="${r.s.includes('\n') ? 52 : 34}" rx="2" fill="${r.color}"/>`);
      body.push(text(fx, y, r.t, { size: 15, weight: 750, fill: r.color === C.muted ? C.ink : r.color, anchor: 'start', middle: false }));
      body.push(text(fx, y + 19, r.s, { size: 12.5, weight: 500, fill: C.muted, anchor: 'start', middle: false, lh: 1.3 }));
      y += r.s.includes('\n') ? 70 : 52;
    });
    body.push(note(16, gy + ch * 2 + 58, '10,000 card transactions · 100 are fraud · the model flags 150 (TP + FP)', { size: 13.5, weight: 600, fill: C.ink }));
    return {
      w: W,
      h: gy + ch * 2 + 76,
      title: 'Confusion matrix for a fraud model, with the metrics it produces',
      desc: '2 by 2 grid: TP 80 caught, FN 20 missed, FP 70 false alarms, TN 9,830 correctly ignored. Precision uses the predicted-fraud column (80/150 = 53%), recall uses the actual-fraud row (80/100 = 80%), accuracy is 99.1% and F1 is 0.64.',
      body,
    };
  },

  'ml-threshold'() {
    const W = 660;
    const x0 = 96;
    const x1 = 630;
    const S = (s) => x0 + s * (x1 - x0);
    const legit = [0.03, 0.07, 0.11, 0.15, 0.19, 0.23, 0.27, 0.31, 0.35, 0.39, 0.44, 0.54, 0.6, 0.67];
    const fraud = [0.34, 0.44, 0.55, 0.62, 0.69, 0.74, 0.79, 0.84, 0.88, 0.92, 0.96];
    const th = 0.5;
    const body = [];
    body.push(rect(S(th), 30, x1 + 12 - S(th), 96, { rx: 8, fill: T.rose.fill }));
    body.push(text(x1 + 4, 46, 'FLAGGED', { size: 12.5, weight: 800, fill: T.rose.text, anchor: 'end', middle: false }));
    body.push(text(x0 - 14, 66, 'fraud', { size: 14, weight: 700, fill: C.red, anchor: 'end' }));
    body.push(text(x0 - 14, 104, 'legit', { size: 14, weight: 700, fill: C.muted, anchor: 'end' }));
    fraud.forEach((s) => body.push(dot(S(s), 66, 8, C.red, { stroke: '#fff', sw: 1.5 })));
    legit.forEach((s) => body.push(dot(S(s), 104, 8, '#94a3b8', { stroke: '#fff', sw: 1.5 })));
    body.push(path([[S(th), 24], [S(th), 158]], { color: C.ink, width: 2.5, dashed: true }));
    const ty = 158;
    body.push(rect(x0, ty - 5, x1 - x0, 10, { rx: 5, fill: '#e2e8f0' }));
    body.push(rect(x0, ty - 5, S(th) - x0, 10, { rx: 5, fill: '#cbd5e1' }));
    [0, 0.1, 0.5, 0.9, 1].forEach((s) => body.push(text(S(s), ty + 30, String(s), { size: 13, weight: 650, fill: C.muted, middle: false })));
    body.push(dot(S(th), ty, 13, '#fff', { stroke: C.ink, sw: 3 }));
    body.push(text(x0 - 14, ty, 'score', { size: 13.5, weight: 700, fill: C.ink, anchor: 'end' }));
    body.push(text(S(th), 16, 'threshold', { size: 13, weight: 700, fill: C.ink, middle: false }));
    const py = 212;
    const bw = (x1 - x0 - 20) / 2;
    const panels = [
      { x: x0, tone: 'teal', t: '← lower it (toward 0.1)', l: 'flag almost everything', m: 'recall UP · precision DOWN', u: 'cancer screening, security' },
      { x: x0 + bw + 20, tone: 'indigo', t: 'raise it (toward 0.9) →', l: 'flag only sure cases', m: 'precision UP · recall DOWN', u: 'auto-blocking a card' },
    ];
    panels.forEach((p) => {
      const c = T[p.tone];
      body.push(rect(p.x, py, bw, 104, { rx: 12, fill: c.fill, stroke: c.stroke }));
      body.push(text(p.x + bw / 2, py + 24, p.t, { size: 15, weight: 750, fill: c.text, middle: false }));
      body.push(text(p.x + bw / 2, py + 46, p.l, { size: 13.5, weight: 500, fill: C.ink, middle: false }));
      body.push(text(p.x + bw / 2, py + 68, p.m, { size: 13.5, weight: 750, fill: c.text, middle: false }));
      body.push(text(p.x + bw / 2, py + 90, p.u, { size: 12.5, weight: 500, fill: C.muted, middle: false, italic: true }));
    });
    return {
      w: W,
      h: py + 104 + 20,
      title: 'Moving the threshold trades precision for recall',
      desc: 'Fraud and legit transactions are dots along a 0 to 1 score axis; everything right of the threshold slider is flagged. Lowering the threshold flags more (recall up, precision down); raising it flags only sure cases (precision up, recall down).',
      body,
    };
  },

  'ml-mlops-loop'() {
    const W = 700;
    const cx = W / 2;
    const cy = 250;
    const rx = 250;
    const ry = 200;
    const bw = 140;
    const bh = 56;
    const steps = [
      ['1 Data', '+ labels', 'green'],
      ['2 Features', 'pipelines', 'indigo'],
      ['3 Train', 'fit weights', 'violet'],
      ['4 Evaluate', 'vs champion', 'amber'],
      ['5 Register', 'model v42', 'green'],
      ['6 Deploy', 'shadow, canary', 'indigo'],
      ['7 Monitor', 'drift, KPIs', 'orange'],
      ['8 Retrain', 'trigger', 'amber'],
    ];
    const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / steps.length;
    const at = (a) => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
    const boxes = steps.map((_, i) => {
      const [x, y] = at(ang(i));
      return { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh };
    });
    const inside = ([x, y], b, m = 7) => x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.h + m;
    const body = [];
    steps.forEach((_, i) => {
      const a0 = ang(i);
      const a1 = ang(i + 1);
      const pts = [];
      for (let k = 0; k <= 80; k++) {
        const p = at(a0 + ((a1 - a0) * k) / 80);
        if (!inside(p, boxes[i]) && !inside(p, boxes[(i + 1) % steps.length])) pts.push(p);
      }
      body.push(path(pts, { color: '#64748b', width: 2.2, head: true }));
    });
    steps.forEach(([l, s, tone], i) => {
      const b = boxes[i];
      body.push(box(b.x, b.y, b.w, b.h, l, { tone, sub: s, size: 15.5, subSize: 13 }));
    });
    body.push(text(cx, cy - 14, 'CI/CD where the', { size: 15, weight: 700, fill: C.ink }));
    body.push(text(cx, cy + 6, '"source code" includes data', { size: 15, weight: 700, fill: C.ink }));
    body.push(text(cx, cy + 32, 'it goes stale even when\nnobody changes the code', { size: 13, weight: 500, fill: C.muted }));
    return {
      w: W,
      h: cy + ry + bh / 2 + 22,
      title: 'The MLOps loop',
      desc: 'Eight steps in a circle: data and labels, feature pipelines, train, evaluate against the champion, register the model version, deploy with shadow and canary, monitor drift and KPIs, retrain trigger, and back to data.',
      body,
    };
  },

  'ml-drift'() {
    const W = 660;
    const rowH = 140;
    const cw = 230;
    const chH = 112;
    const body = [];
    const rows = [
      { t: 'DATA DRIFT', s: 'the inputs change', ex: 'A campaign brings younger users:\naverage age 41 → 29', det: 'Detect: PSI / KS on each feature', tone: 'blue' },
      { t: 'CONCEPT DRIFT', s: 'input → answer mapping changes', ex: 'Fraudsters change tactics: old\n"safe" patterns now mean fraud', det: 'Detect: real accuracy once labels\narrive, analyst override rate', tone: 'violet' },
      { t: 'LABEL (PRIOR) DRIFT', s: 'how often the answer is "yes"', ex: 'Fraud rate jumps from\n0.2% to 0.6%', det: 'Detect: positive rate and\nscore distribution', tone: 'orange' },
    ];
    rows.forEach((r, i) => {
      const y = 16 + i * (rowH + 14);
      const c = T[r.tone];
      body.push(rect(16, y, W - 32, rowH, { rx: 14, fill: c.fill, stroke: c.stroke, sw: 1.6 }));
      const px = 32;
      const py = y + 14;
      body.push(rect(px, py, cw, chH, { rx: 8, fill: '#fff', stroke: '#e2e8f0', sw: 1 }));
      const base = py + chH - 18;
      if (i === 0) {
        const bell = (mu, col, dash) => {
          const pts = [];
          for (let k = 0; k <= 60; k++) {
            const a = 18 + (k / 60) * 62;
            const yy = base - 58 * Math.exp(-(((a - mu) / 7.5) ** 2) / 2);
            pts.push([px + 12 + ((a - 18) / 62) * (cw - 24), yy]);
          }
          return path(pts, { color: col, width: 2.6, dashed: dash });
        };
        body.push(path([[px + 10, base], [px + cw - 10, base]], { color: '#94a3b8', width: 1.5 }));
        body.push(bell(41, '#94a3b8', true));
        body.push(bell(29, C.blue, false));
        const ax = (a) => px + 12 + ((a - 18) / 62) * (cw - 24);
        body.push(text(ax(29), base + 13, 'now 29', { size: 12.5, weight: 700, fill: C.blue }));
        body.push(text(ax(45), base + 13, 'was 41', { size: 12.5, weight: 700, fill: C.muted }));
        body.push(text(px + cw - 10, py + 14, 'user age', { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
      } else if (i === 1) {
        const pts = [
          [0.12, 0.3, 0], [0.2, 0.7, 0], [0.3, 0.45, 0], [0.38, 0.8, 1], [0.48, 0.25, 0], [0.55, 0.6, 1],
          [0.62, 0.35, 1], [0.7, 0.8, 1], [0.8, 0.5, 1], [0.88, 0.2, 1], [0.44, 0.55, 1], [0.25, 0.15, 0],
        ];
        const X = (u) => px + 12 + u * (cw - 24);
        const Yc = (v) => py + 12 + v * (chH - 24);
        body.push(path([[X(0.72), Yc(-0.05)], [X(0.72), Yc(1.05)]], { color: '#94a3b8', width: 2, dashed: true }));
        body.push(path([[X(0.33), Yc(-0.05)], [X(0.33), Yc(1.05)]], { color: C.violet, width: 2.6 }));
        pts.forEach(([u, v, f]) => body.push(dot(X(u), Yc(v), 5.5, f ? C.red : '#94a3b8')));
        body.push(pill(X(0.72) + 4, py + chH - 8, 'old line', { size: 12.5 }));
        body.push(pill(X(0.33) - 4, py + chH - 8, 'new line', { size: 12.5, color: C.violet }));
      } else {
        const bars = [['before', 0.2, '#94a3b8'], ['now', 0.6, C.orange]];
        bars.forEach(([l, v, col], k) => {
          const bx = px + 40 + k * 100;
          const bh = (v / 0.7) * 58;
          body.push(rect(bx, base - bh, 54, bh, { rx: 4, fill: col }));
          body.push(text(bx + 27, base - bh - 10, `${v}%`, { size: 13, weight: 750, fill: k ? C.orange : C.muted }));
          body.push(text(bx + 27, base + 12, l, { size: 12.5, weight: 600, fill: C.muted }));
        });
        body.push(path([[px + 20, base], [px + cw - 20, base]], { color: '#94a3b8', width: 1.5 }));
      }
      const tx = px + cw + 22;
      body.push(text(tx, y + 28, r.t, { size: 15, weight: 800, fill: c.text, anchor: 'start', middle: false }));
      body.push(text(tx, y + 47, r.s, { size: 13, weight: 600, fill: c.text, anchor: 'start', middle: false, italic: true }));
      body.push(text(tx, y + 72, r.ex, { size: 13.5, weight: 500, fill: C.ink, anchor: 'start', middle: false, lh: 1.3 }));
      const ny = r.det.includes('\n') ? y + rowH - 30 : y + rowH - 16;
      body.push(text(tx, ny, r.det, { size: 13, weight: 650, fill: C.muted, anchor: 'start', middle: false, lh: 1.3 }));
    });
    return {
      w: W,
      h: 16 + 3 * (rowH + 14) + 2,
      title: 'Three kinds of drift',
      desc: 'Data drift: the input distribution shifts, e.g. average age 41 to 29, detected with PSI or KS. Concept drift: the boundary between fraud and legit moves, detected with real accuracy once labels arrive. Label drift: the fraud rate rises from 0.2% to 0.6%, detected with the positive rate and score distribution.',
      body,
    };
  },
};
