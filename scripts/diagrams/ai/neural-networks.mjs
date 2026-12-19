import { C, flow, hbars, note, wrap } from '../flow.mjs';
import { T, badge, box, cross, markerId, pill, text } from '../lib.mjs';

const r1 = (n) => Math.round(n * 10) / 10;
const path = (pts, o = {}) => {
  const { color = C.line, width = 2, dashed = false, fill = 'none', head = false, opacity } = o;
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)},${r1(y)}`).join(' ');
  return `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${dashed ? ' stroke-dasharray="6 5"' : ''}${opacity ? ` opacity="${opacity}"` : ''}${head ? ` marker-end="url(#${markerId(color)})"` : ''}/>`;
};
const rect = (x, y, w, h, o = {}) =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${o.rx ?? 8}" fill="${o.fill || '#fff'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw ?? 2}"${o.dashed ? ' stroke-dasharray="6 5"' : ''}/>`;
const dot = (x, y, r, fill, o = {}) =>
  `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${fill}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw ?? 1.5}"${o.dashed ? ' stroke-dasharray="4 3"' : ''}${o.opacity ? ` opacity="${o.opacity}"` : ''}/>`;
const tl = (x, y, s, o = {}) => text(x, y, s, { size: 14, weight: 600, fill: C.ink, anchor: 'start', middle: false, ...o });
const sample = (fn, a, b, n = 80) => Array.from({ length: n + 1 }, (_, i) => fn(a + ((b - a) * i) / n));

export default {
  'nn-training-loop'() {
    return flow({
      title: 'The neural network training loop',
      desc: 'Forward pass makes predictions, the loss measures how wrong they are, the backward pass computes gradients, and the optimizer nudges every weight downhill; repeat for every mini-batch over many epochs.',
      colW: 230,
      rowH: 62,
      gapX: 90,
      gapY: 70,
      nodes: {
        fwd: { c: 0, r: 0, label: '1 Forward pass', sub: 'inputs → predictions', tone: 'blue' },
        loss: { c: 1, r: 0, label: '2 Loss', sub: 'one number: how wrong?', tone: 'amber' },
        back: { c: 1, r: 1, label: '3 Backward pass', sub: 'gradient for every weight', tone: 'orange' },
        opt: { c: 0, r: 1, label: '4 Optimizer step', sub: 'nudge weights downhill\nSGD / AdamW', tone: 'indigo' },
      },
      edges: [
        ['fwd', 'loss'],
        ['loss', 'back'],
        ['back', 'opt'],
        ['opt', 'fwd'],
      ],
      extra: (p) => [
        text((p.fwd.r + p.loss.l) / 2, (p.fwd.b + p.opt.t) / 2, 'repeat for every\nmini-batch,\nmany epochs', { size: 13, weight: 650, fill: C.muted }),
      ],
    });
  },

  'nn-neuron'() {
    const W = 700;
    const ins = [
      { y: 80, l: 'x1', v: '2.0', w: '× 0.5 = 1', tone: 'blue' },
      { y: 166, l: 'x2', v: '3.0', w: '× −1.0 = −3', tone: 'blue' },
      { y: 252, l: 'bias b', v: '1.0', w: '+ 1', tone: 'amber' },
    ];
    const sx = 330;
    const sy = 166;
    const sr = 58;
    const body = [];
    [['INPUTS', 70], ['WEIGHTS', 196], ['WEIGHTED SUM', sx], ['ACTIVATION', 512], ['OUTPUT', 648]].forEach(([s, x]) =>
      body.push(text(x, 24, s, { size: 12.5, weight: 800, fill: C.muted, middle: false })),
    );
    ins.forEach((n) => {
      const ang = Math.atan2(n.y - sy, 102 - sx);
      const ex = sx + (sr + 4) * Math.cos(ang);
      const ey = sy + (sr + 4) * Math.sin(ang);
      body.push(path([[104, n.y], [ex, ey]], { color: '#64748b', width: 2, head: true }));
      const t = 0.44;
      body.push(pill(104 + (ex - 104) * t, n.y + (ey - n.y) * t, n.w, { size: 13.5, color: n.tone === 'amber' ? T.amber.text : C.ink, border: n.tone === 'amber' ? T.amber.stroke : '#cbd5e1', weight: 700 }));
      const c = T[n.tone];
      body.push(dot(70, n.y, 33, c.fill, { stroke: c.stroke, sw: 2 }));
      body.push(text(70, n.y - 8, n.l, { size: n.l.length > 3 ? 13 : 15, weight: 700, fill: c.text }));
      body.push(text(70, n.y + 12, n.v, { size: 14, weight: 600, fill: C.ink }));
    });
    body.push(dot(sx, sy, sr, T.indigo.fill, { stroke: T.indigo.stroke, sw: 2.5 }));
    body.push(text(sx, sy - 22, 'Σ', { size: 30, weight: 700, fill: T.indigo.text }));
    body.push(text(sx, sy + 8, '1 − 3 + 1', { size: 13.5, weight: 600, fill: C.ink }));
    body.push(text(sx, sy + 30, 'z = −1', { size: 15, weight: 800, fill: T.indigo.text }));
    const ax = 446;
    const aw = 132;
    body.push(path([[sx + sr + 2, sy], [ax - 4, sy]], { color: '#64748b', width: 2, head: true }));
    body.push(rect(ax, sy - 70, aw, 140, { rx: 12, fill: T.violet.fill, stroke: T.violet.stroke }));
    body.push(text(ax + aw / 2, sy - 50, 'ReLU', { size: 15, weight: 750, fill: T.violet.text }));
    const ox = ax + aw / 2;
    const oy = sy + 20;
    body.push(path([[ax + 14, oy], [ax + aw - 12, oy]], { color: '#94a3b8', width: 1.5 }));
    body.push(path([[ox, oy + 8], [ox, sy - 34]], { color: '#94a3b8', width: 1.5 }));
    body.push(path([[ax + 16, oy], [ox, oy], [ax + aw - 18, sy - 32]], { color: C.violet, width: 3 }));
    body.push(dot(ox - 20, oy, 5.5, C.red, { stroke: '#fff', sw: 1.5 }));
    body.push(text(ox - 20, oy - 13, '−1', { size: 12.5, weight: 700, fill: C.red }));
    body.push(text(ax + aw / 2, sy + 50, 'ReLU(−1) = 0', { size: 14, weight: 700, fill: C.ink }));
    body.push(path([[ax + aw, sy], [612, sy]], { color: '#64748b', width: 2, head: true }));
    body.push(dot(648, sy, 32, T.green.fill, { stroke: T.green.stroke, sw: 2 }));
    body.push(text(648, sy, 'a = 0', { size: 15, weight: 750, fill: T.green.text }));
    body.push(note(20, 318, wrap('a = f(w·x + b). Weights say how much each input matters, the bias shifts the threshold, and the activation bends the result.', 640, 13.5), { size: 13.5 }));
    return {
      w: W,
      h: 356,
      title: 'One neuron with real numbers',
      desc: 'Inputs x1 = 2.0 and x2 = 3.0 are multiplied by weights 0.5 and −1.0, the bias 1.0 is added, giving a weighted sum of −1; ReLU turns −1 into the output 0.',
      body,
    };
  },

  'nn-mlp'() {
    const W = 680;
    const cols = [
      { x: 64, t: 'Input', s: '784 pixels', nodes: ['x1', 'x2', 'x3', 'x4', null, 'x783', 'x784'], tone: 'blue' },
      { x: 214, t: 'Hidden 1', s: '128 neurons', nodes: ['h1', 'h2', 'h3', null, 'h127', 'h128'], tone: 'indigo' },
      { x: 364, t: 'Hidden 2', s: '64 neurons', nodes: ['g1', 'g2', null, 'g63', 'g64'], tone: 'indigo' },
      { x: 504, t: 'Output', s: '10 classes', nodes: ['"0"', '"1"', null, '"7"', null], tone: 'green' },
    ];
    const probs = { '"0"': 0.01, '"1"': 0.02, '"7"': 0.91 };
    const gap = 40;
    const midY = 196;
    const R = 17;
    cols.forEach((c) => {
      const n = c.nodes.length;
      c.ys = c.nodes.map((_, i) => midY + (i - (n - 1) / 2) * gap);
    });
    const body = [];
    for (let k = 0; k < cols.length - 1; k++) {
      const a = cols[k];
      const b = cols[k + 1];
      a.nodes.forEach((na, i) =>
        b.nodes.forEach((nb, j) => {
          if (!na || !nb) return;
          const hot = nb === '"7"';
          body.push(path([[a.x + R, a.ys[i]], [b.x - R, b.ys[j]]], { color: hot ? '#34d399' : '#cbd5e1', width: hot ? 1.6 : 1.1 }));
        }),
      );
    }
    cols.forEach((c, k) => {
      const t = T[c.tone];
      body.push(text(c.x, 26, c.t, { size: 15, weight: 750, fill: t.text, middle: false }));
      body.push(text(c.x, 45, c.s, { size: 13, weight: 500, fill: C.muted, middle: false }));
      c.nodes.forEach((n, i) => {
        const y = c.ys[i];
        if (!n) {
          [-9, 0, 9].forEach((d) => body.push(dot(c.x, y + d, 2.6, '#94a3b8')));
          return;
        }
        const hot = n === '"7"';
        body.push(dot(c.x, y, R, hot ? '#a7f3d0' : t.fill, { stroke: t.stroke, sw: hot ? 2.6 : 1.8 }));
        body.push(text(c.x, y, n, { size: n.length > 3 ? 11.5 : 12.5, weight: 650, fill: t.text }));
        if (k === 3 && probs[n] !== undefined) {
          const bw = Math.max(3, probs[n] * 100);
          body.push(rect(c.x + 28, y - 8, bw, 16, { rx: 4, fill: hot ? C.green : '#94a3b8' }));
          body.push(text(c.x + 34 + bw, y, probs[n].toFixed(2), { size: 13, weight: 700, fill: hot ? T.green.text : C.muted, anchor: 'start' }));
        }
      });
    });
    const ly = 336;
    [['W1, b1', '+ ReLU'], ['W2, b2', '+ ReLU'], ['W3, b3', '+ softmax']].forEach(([a, b], k) => {
      const x = (cols[k].x + cols[k + 1].x) / 2;
      body.push(text(x, ly, a, { size: 13.5, weight: 700, fill: C.ink, middle: false }));
      body.push(text(x, ly + 18, b, { size: 12.5, weight: 600, fill: C.muted, middle: false }));
    });
    body.push(note(20, 392, 'Layer 1 alone: 784 × 128 + 128 = 100,480 parameters. Every line is one weight.', { size: 13.5, fill: C.ink, weight: 600 }));
    return {
      w: W,
      h: 410,
      title: 'MLP for handwritten digits: 784 → 128 → 64 → 10',
      desc: 'Columns of circles: 784 input pixels, 128 hidden neurons, 64 hidden neurons and 10 output classes, every circle connected to every circle in the next column. The output for digit 7 has probability 0.91.',
      body,
    };
  },

  'nn-gradient-descent'() {
    const W = 660;
    const ox = 60;
    const oy = 330;
    const wmin = -0.3;
    const wmax = 6.3;
    const sxu = 560 / (wmax - wmin);
    const syu = 262 / 11.7;
    const L = (w) => (w - 3) ** 2 + 0.8;
    const X = (w) => ox + (w - wmin) * sxu;
    const Y = (l) => oy - l * syu;
    const body = [];
    body.push(path([[ox, 30], [ox, oy], [ox + 580, oy]], { color: C.ink, width: 2 }));
    body.push(path([[ox, 36], [ox, 30]], { color: C.ink, head: true }));
    body.push(path([[ox + 574, oy], [ox + 580, oy]], { color: C.ink, head: true }));
    body.push(text(ox - 12, 120, 'loss', { size: 14, weight: 700, fill: C.ink }).replace('<text ', `<text transform="rotate(-90 ${ox - 12} 120)" `));
    body.push(text(ox + 580, oy + 24, 'weight value →', { size: 13.5, weight: 700, fill: C.ink, anchor: 'end', middle: false }));
    body.push(path(sample((w) => [X(w), Y(L(w))], wmin, wmax), { color: '#94a3b8', width: 3 }));
    const ws = [0];
    for (let i = 0; i < 4; i++) ws.push(ws[i] - 0.4 * (ws[i] - 3));
    ws.push(3);
    const R = 9;
    const ball = (w) => {
      const slope = (2 * (w - 3) * syu) / sxu;
      const n = Math.hypot(1, slope);
      return [X(w) - (slope / n) * R, Y(L(w)) - (1 / n) * R];
    };
    ws.forEach((w, i) => {
      if (i >= ws.length - 2) return;
      const [ax, ay] = ball(w);
      const [bx, by] = ball(ws[i + 1]);
      const d = Math.hypot(bx - ax, by - ay);
      if (d < 44) return;
      const ux = (bx - ax) / d;
      const uy = (by - ay) / d;
      const k = R + 4;
      const mx = (ax + bx) / 2 + uy * 16;
      const my = (ay + by) / 2 - ux * 16;
      body.push(`<path d="M${r1(ax + ux * k)},${r1(ay + uy * k)} Q${r1(mx)},${r1(my)} ${r1(bx - ux * (k + 2))},${r1(by - uy * (k + 2))}" fill="none" stroke="${C.orange}" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#${markerId(C.orange)})"/>`);
    });
    const [tx, ty] = [X(0), Y(L(0))];
    const s = (2 * (0 - 3) * syu) / sxu;
    const sn = Math.hypot(1, s);
    body.push(path([[tx - 14 / sn, ty + (s * 14) / sn], [tx + 110 / sn, ty - (s * 110) / sn]], { color: C.red, width: 2.5, dashed: true }));
    ws.forEach((w, i) => {
      const [bx, by] = ball(w);
      body.push(dot(bx, by, R, i === ws.length - 1 ? C.green : '#6366f1', { stroke: '#fff', sw: 2, opacity: i === 0 || i === ws.length - 1 ? undefined : 0.85 }));
    });
    body.push(tl(X(0) + 26, Y(L(0)) - 14, 'start: random weights, high loss', { size: 13.5, weight: 700 }));
    body.push(tl(X(0) + 26, Y(L(0)) + 4, 'red dashed line = the slope (gradient)', { size: 12.5, weight: 600, fill: C.red }));
    body.push(text(X(3.55), Y(5.4), 'steps shrink as\nthe slope flattens', { size: 13.5, weight: 650, fill: C.orange }));
    body.push(text(X(3), oy + 24, 'minimum = good weights', { size: 13.5, weight: 750, fill: C.green, middle: false }));
    body.push(path([[X(3), oy - 4], [X(3), Y(L(3)) + 12]], { color: C.green, width: 1.5, dashed: true }));
    body.push(pill(X(4.6), 44, 'w = w − learning_rate × gradient', { size: 13.5, color: T.indigo.text, border: T.indigo.stroke, bg: T.indigo.fill, weight: 700 }));
    return {
      w: W,
      h: oy + 40,
      title: 'Gradient descent: a ball rolling down the loss curve',
      desc: 'A smooth bowl-shaped loss curve over weight value. A ball starts high on the left (random weights), feels the slope and takes steps downhill; the steps shrink as the slope flattens until it settles at the minimum (good weights).',
      body,
    };
  },

  'nn-learning-rates'() {
    const W = 620;
    const rowH = 118;
    const pw = 270;
    const ph = rowH - 16;
    const rows = [
      { t: 'Too small', s: 'tiny steps,\nwastes GPU hours', tone: 'amber', ws: (() => { const a = [0]; for (let i = 0; i < 13; i++) a.push(a[i] - 0.08 * (a[i] - 3)); return a; })(), color: C.amber },
      { t: 'Just right', s: 'converges smoothly', tone: 'green', ws: (() => { const a = [0]; for (let i = 0; i < 3; i++) a.push(a[i] - 0.55 * (a[i] - 3)); a.push(3); return a; })(), color: C.green },
      { t: 'Too big', s: 'overshoots, bounces,\nloss becomes NaN', tone: 'rose', ws: [1.8, 4.44, 1.27, 5.07, 0.51, 5.99], color: C.red },
    ];
    const body = [];
    rows.forEach((r, i) => {
      const y0 = 14 + i * (rowH + 12);
      const c = T[r.tone];
      body.push(rect(16, y0, W - 32, rowH, { rx: 14, fill: c.fill, stroke: c.stroke, sw: 1.6 }));
      const px = 28;
      const py = y0 + 8;
      body.push(rect(px, py, pw, ph, { rx: 8, fill: '#fff', stroke: '#e2e8f0', sw: 1 }));
      const X = (w) => px + 16 + (w / 6) * (pw - 32);
      const Y = (w) => py + 12 + (1 - (w - 3) ** 2 / 9) * (ph - 26);
      body.push(path(sample((w) => [X(w), Y(w)], 0, 6, 60), { color: '#94a3b8', width: 2.2 }));
      const big = i === 2;
      if (big || i === 1) {
        for (let k = 0; k < r.ws.length - 1; k++) {
          const a = [X(r.ws[k]), Y(r.ws[k]) - 6];
          const b = [X(r.ws[k + 1]), Y(r.ws[k + 1]) - 6];
          const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (d < 18) continue;
          const k1 = 8 / d;
          body.push(path([[a[0] + (b[0] - a[0]) * k1, a[1] + (b[1] - a[1]) * k1], [b[0] - (b[0] - a[0]) * k1 * 1.3, b[1] - (b[1] - a[1]) * k1 * 1.3]], { color: r.color, width: 1.8, head: true }));
        }
      }
      r.ws.forEach((w) => body.push(dot(X(w), Y(w) - 6, i === 0 ? 4.5 : 6, r.color, { stroke: '#fff', sw: 1.2 })));
      if (big) body.push(text(X(5.99) - 8, Y(5.99) + 4, 'NaN', { size: 12.5, weight: 800, fill: C.red, anchor: 'end' }));
      const tx = px + pw + 24;
      body.push(tl(tx, y0 + 40, r.t, { size: 16, weight: 800, fill: c.text }));
      body.push(tl(tx, y0 + 64, r.s, { size: 13.5, weight: 500, fill: C.ink, lh: 1.3 }));
    });
    return {
      w: W,
      h: 14 + 3 * (rowH + 12) + 2,
      title: 'Three learning rates on the same loss curve',
      desc: 'Too small: many tiny steps that barely move down the curve. Just right: steps that converge smoothly to the minimum. Too big: steps that overshoot to the other side, climbing higher each bounce until the loss becomes NaN.',
      body,
    };
  },

  'nn-backprop'() {
    const W = 640;
    const bx = 220;
    const bw = 200;
    const bh = 48;
    const gap = 34;
    const top = 24;
    const layers = [
      { l: 'Prediction → loss', s: '"too high by this much"', tone: 'amber' },
      { l: 'Layer 3', tone: 'indigo' },
      { l: 'Layer 2', tone: 'indigo' },
      { l: 'Layer 1', tone: 'indigo' },
      { l: 'Input', tone: 'blue' },
    ];
    const body = [];
    const ys = layers.map((_, i) => top + i * (bh + gap));
    const bottom = ys[ys.length - 1] + bh;
    body.push(path([[bx - 26, bottom], [bx - 26, top + 4]], { color: C.blue, width: 4, head: true }));
    body.push(path([[bx + bw + 26, top], [bx + bw + 26, bottom - 4]], { color: C.orange, width: 4, head: true }));
    layers.forEach((n, i) => {
      body.push(box(bx, ys[i], bw, bh, n.l, { tone: n.tone, sub: n.s, size: 15, subSize: 12.5 }));
      if (i < layers.length - 1) {
        const g0 = ys[i] + bh;
        const g1 = ys[i + 1];
        body.push(path([[bx + 50, g1 - 2], [bx + 50, g0 + 4]], { color: C.blue, width: 2, head: true }));
        body.push(path([[bx + bw - 50, g0 + 2], [bx + bw - 50, g1 - 4]], { color: C.orange, width: 2, head: true }));
      }
    });
    const mid = (top + bottom) / 2;
    body.push(text(bx - 44, mid - 44, 'FORWARD', { size: 15, weight: 800, fill: C.blue, anchor: 'end', middle: false }));
    body.push(text(bx - 44, mid - 20, 'computes the\nprediction and\nstores activations\nfor the way back', { size: 13, weight: 500, fill: C.ink, anchor: 'end', middle: false, lh: 1.35 }));
    body.push(text(bx + bw + 44, mid - 44, 'BACKWARD', { size: 15, weight: 800, fill: C.orange, anchor: 'start', middle: false }));
    body.push(text(bx + bw + 44, mid - 20, 'each layer\'s blame =\nblame from above\n× my local slope\n(the chain rule)', { size: 13, weight: 500, fill: C.ink, anchor: 'start', middle: false, lh: 1.35 }));
    return {
      w: W,
      h: bottom + 24,
      title: 'Backpropagation: forward computes, backward assigns blame',
      desc: 'A stack of layers from input to loss. Blue arrows go up (forward pass computes predictions and stores activations); orange arrows go down (backward pass passes blame, each layer multiplying the blame from above by its local slope).',
      body,
    };
  },

  'nn-gradient-product'() {
    const W = 680;
    const body = [];
    body.push(text(W / 2, 24, 'gradient at layer 1 = factor(layer N) × … × factor(layer 2) × factor(layer 1)', { size: 13.5, weight: 600, fill: C.ink, mono: true, middle: false }));
    const cx0 = 50;
    const cx1 = 410;
    const n = 10;
    const rows = [
      { t: 'Sigmoid · factor ≤ 0.25', m: '0.25^10 ≈ 0.000001', v: 'VANISHING', d: 'early layers\nstop learning', tone: 'amber', r: (k) => Math.max(1.6, 17 * 0.68 ** k) },
      { t: 'Large weights · factor 1.5', m: '1.5^50 ≈ 640,000,000', v: 'EXPLODING', d: 'updates blow up,\nloss becomes NaN', tone: 'rose', r: (k) => Math.min(19, 4 * 1.19 ** k) },
      { t: 'Residual path x + f(x) · factor ≈ 1 + small', m: '≈ 1', v: 'HEALTHY', d: 'gradient reaches\nlayer 1 intact', tone: 'green', r: () => 11 },
    ];
    const rowH = 104;
    rows.forEach((r, i) => {
      const y0 = 44 + i * (rowH + 12);
      const c = T[r.tone];
      body.push(rect(16, y0, W - 32, rowH, { rx: 14, fill: c.fill, stroke: c.stroke, sw: 1.6 }));
      body.push(tl(32, y0 + 26, r.t, { size: 14.5, weight: 750, fill: c.text }));
      body.push(text(cx1 + 22, y0 + 26, r.m, { size: 13.5, weight: 700, fill: C.ink, anchor: 'end', middle: false, mono: true }));
      const cy = y0 + 66;
      body.push(path([[cx0 - 6, cy], [cx1 + 6, cy]], { color: '#cbd5e1', width: 2 }));
      for (let k = 0; k < n; k++) {
        const x = cx1 - (k * (cx1 - cx0)) / (n - 1);
        body.push(dot(x, cy, r1(r.r(k)), c.stroke, { opacity: 0.85 }));
      }
      body.push(rect(452, y0 + 14, 196, rowH - 28, { rx: 10, fill: '#fff', stroke: c.stroke, sw: 1.4 }));
      body.push(text(550, y0 + 38, r.v, { size: 14.5, weight: 800, fill: c.text, middle: false }));
      body.push(text(550, y0 + 58, r.d, { size: 13, weight: 500, fill: C.ink, middle: false, lh: 1.3 }));
    });
    const by = 44 + 3 * (rowH + 12) + 8;
    body.push(path([[cx1, by], [cx0 + 4, by]], { color: C.muted, width: 2, head: true }));
    body.push(text(cx0, by + 22, 'layer 1', { size: 12.5, weight: 700, fill: C.muted, middle: false }));
    body.push(text(cx1, by + 22, 'layer N (output)', { size: 12.5, weight: 700, fill: C.muted, middle: false }));
    body.push(text((cx0 + cx1) / 2, by + 22, '← backprop', { size: 12.5, weight: 700, fill: C.muted, middle: false }));
    body.push(text(W - 32, by + 8, 'circle size = gradient size', { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
    return {
      w: W,
      h: by + 36,
      title: 'Vanishing and exploding gradients: the gradient is a long product',
      desc: 'Three rows of circles showing gradient size per layer as backprop moves from the output to layer 1. With sigmoid factors of at most 0.25 the circles shrink to nothing (vanishing); with factor 1.5 they grow huge (exploding); with residual paths they stay the same size (healthy).',
      body,
    };
  },

  'nn-dropout'() {
    const W = 660;
    const pw = 302;
    const body = [];
    const panels = [
      { x: 18, t: 'TRAINING', s: 'drop 20% at random', tone: 'orange', drop: true },
      { x: 18 + pw + 20, t: 'INFERENCE · model.eval()', s: 'all neurons on, no scaling', tone: 'green', drop: false },
    ];
    panels.forEach((p) => {
      const c = T[p.tone];
      body.push(rect(p.x, 14, pw, 346, { rx: 14, fill: c.fill, stroke: c.stroke, sw: 1.6 }));
      body.push(text(p.x + pw / 2, 40, p.t, { size: 15, weight: 800, fill: c.text, middle: false }));
      body.push(text(p.x + pw / 2, 60, p.s, { size: 13, weight: 550, fill: C.ink, middle: false }));
      const L = [
        { x: p.x + 60, n: 4 },
        { x: p.x + pw / 2, n: 5 },
        { x: p.x + pw - 60, n: 2 },
      ];
      const ys = (n) => Array.from({ length: n }, (_, i) => 128 + (i - (n - 1) / 2) * 26);
      const dropped = p.drop ? [2] : [];
      for (let k = 0; k < 2; k++) {
        ys(L[k].n).forEach((ya, i) =>
          ys(L[k + 1].n).forEach((yb, j) => {
            const off = (k === 0 && dropped.includes(j)) || (k === 1 && dropped.includes(i));
            if (off) return;
            body.push(path([[L[k].x + 9, ya], [L[k + 1].x - 9, yb]], { color: '#cbd5e1', width: 1.1 }));
          }),
        );
      }
      L.forEach((l, k) =>
        ys(l.n).forEach((y, i) => {
          const off = k === 1 && dropped.includes(i);
          body.push(dot(l.x, y, 9, off ? '#fff' : T.indigo.fill, { stroke: off ? '#94a3b8' : T.indigo.stroke, sw: 1.8, dashed: off }));
          if (off) body.push(cross(l.x, y, 6, C.red));
        }),
      );
      const vals = p.drop ? ['1.25', '2.5', '0', '5.0', '6.25'] : ['1.0', '2.0', '3.0', '4.0', '5.0'];
      const cw = 52;
      const x0 = p.x + (pw - cw * 5) / 2;
      const row = (y, vs, hi) =>
        vs.forEach((v, i) => {
          const zero = hi && v === '0';
          body.push(rect(x0 + i * cw + 2, y, cw - 4, 32, { rx: 6, fill: zero ? '#f1f5f9' : '#fff', stroke: zero ? '#94a3b8' : c.stroke, sw: 1.4, dashed: zero }));
          body.push(text(x0 + i * cw + cw / 2, y + 16, v, { size: 14, weight: 700, fill: zero ? C.muted : C.ink, mono: true }));
        });
      row(206, ['1.0', '2.0', '3.0', '4.0', '5.0'], false);
      body.push(path([[p.x + pw / 2, 244], [p.x + pw / 2, 280]], { color: c.stroke, width: 2, head: true }));
      body.push(pill(p.x + pw / 2, 262, p.drop ? 'drop 1 of 5 · survivors × 1.25' : 'unchanged', { size: 12.5, color: c.text, border: c.stroke }));
      row(288, vals, p.drop);
      body.push(text(p.x + pw / 2, 344, p.drop ? 'expected total stays the same' : 'same input → same output', { size: 13, weight: 600, fill: C.muted, middle: false, italic: true }));
    });
    return {
      w: W,
      h: 374,
      title: 'Dropout with p = 0.2: training vs inference',
      desc: 'In training, one of five neurons is switched off at random and the survivors are scaled by 1.25, so [1.0, 2.0, 3.0, 4.0, 5.0] becomes [1.25, 2.5, 0, 5.0, 6.25]. In inference (model.eval()) all neurons are on and values pass through unchanged.',
      body,
    };
  },

  'nn-rnn-vs-transformer'() {
    const W = 680;
    const ph = 368;
    const pw = 314;
    const body = [];
    const toks = ['The', 'cat', 'sat', 'down'];
    const L = { x: 16, tone: 'orange' };
    const R = { x: 16 + pw + 20, tone: 'violet' };
    [L, R].forEach((p, i) => {
      const c = T[p.tone];
      body.push(rect(p.x, 14, pw, ph, { rx: 14, fill: c.fill, stroke: c.stroke, sw: 1.6 }));
      body.push(text(p.x + pw / 2, 40, i ? 'Transformer' : 'RNN / LSTM', { size: 16, weight: 800, fill: c.text, middle: false }));
      body.push(text(p.x + pw / 2, 60, i ? 'all tokens at once' : 'one token at a time', { size: 13, weight: 600, fill: C.ink, middle: false }));
    });
    const ys = [96, 160, 224, 288];
    toks.forEach((t, i) => {
      body.push(pill(L.x + 56, ys[i], t, { size: 14, color: T.blue.text, bg: T.blue.fill, border: T.blue.stroke, padX: 10 }));
      body.push(path([[L.x + 90, ys[i]], [L.x + 130, ys[i]]], { color: '#64748b', width: 2, head: true }));
      body.push(box(L.x + 134, ys[i] - 21, 76, 42, `h${i + 1}`, { tone: 'orange', size: 15 }));
      if (i < 3) body.push(path([[L.x + 172, ys[i] + 21], [L.x + 172, ys[i + 1] - 23]], { color: C.orange, width: 2.2, head: true }));
      body.push(text(L.x + 222, ys[i], `step ${i + 1}`, { size: 12.5, weight: 650, fill: C.muted, anchor: 'start' }));
    });
    body.push(text(L.x + pw / 2, 336, 'step 4 cannot start before step 3', { size: 13, weight: 650, fill: C.ink, middle: false }));
    body.push(text(L.x + pw / 2, 356, 'memory squeezed into one hidden state', { size: 12.5, weight: 500, fill: C.muted, middle: false }));
    const tw = 62;
    const tg = 10;
    const tx0 = R.x + (pw - (4 * tw + 3 * tg)) / 2;
    const ty = 272;
    const cxs = toks.map((_, i) => tx0 + i * (tw + tg) + tw / 2);
    for (let a = 0; a < 4; a++)
      for (let b = a + 1; b < 4; b++) {
        const h = 34 + (b - a) * 40;
        body.push(`<path d="M${r1(cxs[a])},${ty - 4} C${r1(cxs[a])},${ty - h} ${r1(cxs[b])},${ty - h} ${r1(cxs[b])},${ty - 4}" fill="none" stroke="${C.violet}" stroke-width="2" opacity="0.75"/>`);
      }
    toks.forEach((t, i) => body.push(box(cxs[i] - tw / 2, ty - 4, tw, 38, t, { tone: 'blue', size: 14.5 })));
    body.push(pill(R.x + pw / 2, 104, 'self-attention: all pairs at once', { size: 13, color: T.violet.text, border: T.violet.stroke, bg: '#fff' }));
    body.push(text(R.x + pw / 2, 336, 'one parallel pass per layer', { size: 13, weight: 650, fill: C.ink, middle: false }));
    body.push(text(R.x + pw / 2, 356, '"The" links to "down" in one hop', { size: 12.5, weight: 500, fill: C.muted, middle: false }));
    return {
      w: W,
      h: ph + 28,
      title: 'Sequential RNN vs parallel transformer',
      desc: 'Left: an RNN reads The, cat, sat, down one at a time, passing a hidden state h1 to h4, so step 4 waits for step 3. Right: a transformer takes all four tokens at once and self-attention connects every pair in one parallel pass.',
      body,
    };
  },

  'nn-matmul'() {
    const W = 680;
    const S = 150;
    const t = 38;
    const X = { x: 30, y: 210, w: S, h: t };
    const Wm = { x: 216, y: 36, w: S, h: S };
    const Y = { x: 216, y: 210, w: S, h: t };
    const hi = '#f97316';
    const body = [];
    body.push(rect(X.x, X.y, X.w, X.h, { rx: 4, fill: T.blue.fill, stroke: T.blue.stroke }));
    body.push(rect(Wm.x, Wm.y, Wm.w, Wm.h, { rx: 4, fill: T.violet.fill, stroke: T.violet.stroke }));
    body.push(rect(Y.x, Y.y, Y.w, Y.h, { rx: 4, fill: T.green.fill, stroke: T.green.stroke }));
    const ry = X.y + 15;
    const colx = Wm.x + 100;
    body.push(rect(X.x + 2, ry, X.w - 4, 8, { rx: 2, fill: hi }));
    body.push(rect(colx, Wm.y + 2, 8, Wm.h - 4, { rx: 2, fill: hi }));
    body.push(rect(colx, ry, 8, 8, { rx: 1, fill: '#c2410c' }));
    body.push(path([[X.x + X.w + 2, ry + 4], [colx - 3, ry + 4]], { color: hi, width: 1.6, dashed: true }));
    body.push(path([[colx + 4, Wm.y + Wm.h + 2], [colx + 4, ry - 3]], { color: hi, width: 1.6, dashed: true }));
    body.push(text(X.x + X.w / 2, X.y + X.h + 22, 'X · inputs', { size: 14.5, weight: 750, fill: T.blue.text, middle: false }));
    body.push(text(X.x + X.w / 2, X.y + X.h + 40, '1024 tokens × 4096', { size: 13, weight: 500, fill: C.muted, middle: false }));
    body.push(text(Y.x + Y.w / 2, Y.y + Y.h + 22, 'Y = X · W', { size: 14.5, weight: 750, fill: T.green.text, middle: false }));
    body.push(text(Y.x + Y.w / 2, Y.y + Y.h + 40, '1024 × 4096', { size: 13, weight: 500, fill: C.muted, middle: false }));
    body.push(text(Wm.x - 14, Wm.y + 62, 'W · weights', { size: 14.5, weight: 750, fill: T.violet.text, anchor: 'end', middle: false }));
    body.push(text(Wm.x - 14, Wm.y + 80, '4096 × 4096', { size: 13, weight: 500, fill: C.muted, anchor: 'end', middle: false }));
    const fx = 404;
    const pts = [
      ['One cell = one dot product', 'a row of X times a column of W (the orange strips)'],
      ['Every cell is independent', 'so thousands of GPU cores compute them in parallel'],
      ['≈ 34 billion FLOPs', '2 × 1024 × 4096 × 4096, for ONE layer on ONE batch'],
    ];
    let y = 52;
    pts.forEach(([a, b], i) => {
      body.push(badge(fx + 10, y - 5, String(i + 1), { r: 11, tone: i === 0 ? 'orange' : 'dark' }));
      body.push(tl(fx + 30, y, wrap(a, 250, 14.5, 750), { size: 14.5, weight: 750 }));
      const al = wrap(a, 250, 14.5, 750).split('\n').length;
      const bw = wrap(b, 250, 13, 500);
      body.push(tl(fx + 30, y + al * 19 + 2, bw, { size: 13, weight: 500, fill: C.muted, lh: 1.3 }));
      y += al * 19 + bw.split('\n').length * 17 + 30;
    });
    return {
      w: W,
      h: 310,
      title: 'One linear layer is one big matrix multiply',
      desc: 'X (1024 tokens by 4096) times W (4096 by 4096) gives Y (1024 by 4096). One row of X and one column of W meet in one cell of Y: a single dot product. All cells are independent, so a GPU computes them in parallel; about 34 billion FLOPs for one layer on one batch.',
      body,
    };
  },

  'nn-memory'() {
    const W = 680;
    const x0 = 24;
    const bw = 632;
    const u = bw / 16;
    const segs = [
      { l: 'BF16\nweights', b: 2, tone: 'violet' },
      { l: 'BF16\ngrads', b: 2, tone: 'indigo' },
      { l: 'FP32 master\ncopy', b: 4, tone: 'blue' },
      { l: 'Adam m + v\n(FP32)', b: 8, tone: 'orange' },
    ];
    const body = [];
    body.push(text(x0, 24, 'TRAINING WITH ADAMW IN MIXED PRECISION · BYTES PER PARAMETER', { size: 12.5, weight: 800, fill: C.muted, anchor: 'start', middle: false }));
    let x = x0;
    const y = 38;
    const h = 84;
    segs.forEach((s) => {
      const c = T[s.tone];
      const w = s.b * u;
      body.push(rect(x + 1, y, w - 2, h, { rx: 8, fill: c.fill, stroke: c.stroke }));
      body.push(text(x + w / 2, y + 30, s.l, { size: 13.5, weight: 700, fill: c.text, lh: 1.2 }));
      body.push(text(x + w / 2, y + 66, s.b === 8 ? '4 + 4 = 8 bytes' : `${s.b} bytes`, { size: 13.5, weight: 650, fill: C.ink }));
      x += w;
    });
    const by = y + h + 12;
    body.push(path([[x0 + 2, by - 4], [x0 + 2, by + 4], [x0 + bw - 2, by + 4], [x0 + bw - 2, by - 4]], { color: C.ink, width: 1.6 }));
    body.push(text(x0 + bw / 2, by + 26, 'total ≈ 16 bytes per parameter, BEFORE activations', { size: 14.5, weight: 750, fill: C.ink, middle: false }));
    const hy = by + 74;
    body.push(text(x0, hy, '7B MODEL · MEMORY NEEDED', { size: 12.5, weight: 800, fill: C.muted, anchor: 'start', middle: false }));
    const bars = hbars(
      [
        { label: 'serve in 4-bit', value: 3.5, display: '3.5 GB', tone: 'green' },
        { label: 'serve in BF16', value: 14, display: '14 GB + KV cache', tone: 'teal' },
        { label: 'full fine-tune', value: 112, display: '112 GB', tone: 'rose' },
      ],
      { x: x0, y: hy + 30, labelW: 136, barW: 370, h: 30, gap: 14, max: 120, size: 14 },
    );
    body.push(...bars.body);
    const gx = x0 + 136 + (370 * 80) / 120;
    body.push(path([[gx, hy + 18], [gx, bars.bottom + 6]], { color: C.ink, width: 2, dashed: true }));
    body.push(text(gx, hy + 10, 'one 80 GB GPU', { size: 12.5, weight: 750, fill: C.ink, middle: false }));
    body.push(note(x0, bars.bottom + 34, 'Quick formula: memory (GB) ≈ params in billions × bytes per param. 7e9 × 16 = 112 GB.', { size: 13.5, fill: C.ink, weight: 600 }));
    return {
      w: W,
      h: bars.bottom + 52,
      title: 'Memory per parameter when training with AdamW, and what a 7B model needs',
      desc: 'A stacked bar of 16 bytes per parameter: BF16 weights 2, BF16 gradients 2, FP32 master copy 4, Adam m and v 8. Below, a 7B model needs 3.5 GB to serve in 4-bit, 14 GB in BF16 and 112 GB to fully fine-tune, more than one 80 GB GPU.',
      body,
    };
  },

  'nn-activations'() {
    const W = 640;
    const pw = 296;
    const ph = 196;
    const body = [];
    const panels = [
      { t: 'ReLU', s: 'max(0, z) · default hidden layer', fn: (z) => Math.max(0, z), yr: [-0.6, 3], tone: 'indigo' },
      { t: 'GELU', s: 'smooth ReLU · BERT, GPT, LLMs', fn: (z) => 0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z ** 3))), yr: [-0.6, 3], tone: 'violet' },
      { t: 'Sigmoid', s: 'squash to 0–1 · binary output', fn: (z) => 1 / (1 + Math.exp(-z)), yr: [-0.15, 1.15], tone: 'teal', zr: 6 },
      { t: 'Softmax', s: 'scores → probabilities that sum to 1', tone: 'amber' },
    ];
    panels.forEach((p, i) => {
      const px = 16 + (i % 2) * (pw + 16);
      const py = 14 + Math.floor(i / 2) * (ph + 16);
      const c = T[p.tone];
      body.push(rect(px, py, pw, ph, { rx: 14, fill: c.fill, stroke: c.stroke, sw: 1.6 }));
      body.push(tl(px + 16, py + 26, p.t, { size: 16, weight: 800, fill: c.text }));
      body.push(tl(px + 16, py + 46, p.s, { size: 12.5, weight: 550, fill: C.ink }));
      const ax = px + 16;
      const ay = py + 60;
      const aw = pw - 32;
      const ah = ph - 74;
      body.push(rect(ax, ay, aw, ah, { rx: 8, fill: '#fff', stroke: '#e2e8f0', sw: 1 }));
      if (p.fn) {
        const zr = p.zr || 3;
        const X = (z) => ax + 10 + ((z + zr) / (2 * zr)) * (aw - 20);
        const Y = (v) => ay + ah - 8 - ((v - p.yr[0]) / (p.yr[1] - p.yr[0])) * (ah - 16);
        body.push(path([[ax + 6, Y(0)], [ax + aw - 6, Y(0)]], { color: '#94a3b8', width: 1.3 }));
        body.push(path([[X(0), ay + 6], [X(0), ay + ah - 6]], { color: '#94a3b8', width: 1.3 }));
        body.push(path(sample((z) => [X(z), Y(p.fn(z))], -zr, zr, 80), { color: c.stroke, width: 3 }));
        if (p.t === 'Sigmoid') {
          body.push(path([[ax + 6, Y(1)], [ax + aw - 6, Y(1)]], { color: '#cbd5e1', width: 1.2, dashed: true }));
          body.push(text(ax + 14, Y(1) - 10, '1', { size: 12.5, weight: 700, fill: C.muted }));
        }
        body.push(text(ax + aw - 10, Y(0) + 14, 'z', { size: 12.5, weight: 700, fill: C.muted, anchor: 'end' }));
      } else {
        const logits = [2.0, 1.0, 0.1];
        const probs = [0.66, 0.24, 0.1];
        logits.forEach((l, k) => {
          const rowY = ay + 22 + k * 36;
          body.push(text(ax + 14, rowY, `logit ${l.toFixed(1)}`, { size: 13, weight: 650, fill: C.ink, anchor: 'start', mono: true }));
          body.push(text(ax + 118, rowY, '→', { size: 14, weight: 700, fill: C.muted }));
          const bw = probs[k] * 120;
          body.push(rect(ax + 134, rowY - 9, bw, 18, { rx: 4, fill: k === 0 ? C.amber : '#fcd34d' }));
          body.push(text(ax + 140 + bw, rowY, probs[k].toFixed(2), { size: 13, weight: 750, fill: T.amber.text, anchor: 'start' }));
        });
      }
    });
    return {
      w: W,
      h: 14 + 2 * (ph + 16) - 2,
      title: 'Activation functions at a glance',
      desc: 'Four small panels: ReLU passes positives and zeroes negatives; GELU is a smooth ReLU used in transformers; sigmoid squashes any number to between 0 and 1; softmax turns logits 2.0, 1.0, 0.1 into probabilities 0.66, 0.24, 0.10.',
      body,
    };
  },
};
