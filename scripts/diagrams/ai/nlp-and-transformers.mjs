import { C, flow, hbars, note, wrap } from '../flow.mjs';
import { T, arrow, badge, box, group, markerId, measure, pill, text } from '../lib.mjs';

const rect = (x, y, w, h, o = {}) =>
  `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${o.r ?? 6}" fill="${o.fill || '#fff'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw ?? 1.5}"${o.opacity != null ? ` opacity="${o.opacity}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;

const chip = (x, y, w, h, label, tone = 'slate', o = {}) => {
  const c = T[tone];
  return rect(x, y, w, h, { fill: o.fill || c.fill, stroke: c.stroke, r: o.r ?? 7, sw: o.sw ?? 1.6 }) + text(x + w / 2, y + h / 2, label, { size: o.size || 14, weight: o.weight || 650, fill: c.text, mono: o.mono });
};

const dot = (x, y, color, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;

const rot = (s, x, y, deg = -90) => s.replace('<text ', `<text transform="rotate(${deg} ${x} ${y})" `);

export default {
  'nlp-big-picture'() {
    const toks = ['K', 'afka', 'lag', 'is', 'rising'];
    const ids = ['42', '17183', '22171', '374', '16448'];
    return flow({
      title: 'What happens to your prompt inside a transformer',
      desc: 'The prompt "Kafka lag is rising" is split by a BPE tokenizer into token IDs, each ID is looked up as a vector plus position, the vectors pass through N transformer blocks, and the result is one contextual vector per token, used either by an encoder (classify, embed, rerank) or a decoder (next-token probabilities).',
      colW: 260,
      rowH: 56,
      gapX: 60,
      gapY: 30,
      nodes: {
        in: { c: 0, r: 0, label: 'Prompt text', sub: '"Kafka lag is rising"', tone: 'client' },
        tok: { c: 0, r: 1, label: 'Tokenizer (BPE)', sub: 'text → integer IDs', tone: 'indigo' },
        emb: { c: 0, r: 2, label: 'Embedding lookup', sub: 'each ID → a vector + position', tone: 'indigo' },
        tf: { c: 0, r: 3, label: 'Transformer block × N', sub: 'attention + feed-forward', tone: 'violet', stack: true },
        out: { c: 0, r: 4, label: 'One contextual vector per token', tone: 'teal' },
        enc: { c: 0, r: 5, label: 'Encoder use', sub: 'classify · embed · rerank', tone: 'green' },
        dec: { c: 1, r: 5, label: 'Decoder use', sub: 'last vector → next-token probabilities', tone: 'violet' },
      },
      edges: [
        ['in', 'tok'],
        ['tok', 'emb'],
        ['emb', 'tf'],
        ['tf', 'out'],
        ['out', 'enc'],
        ['out', 'dec', { from: 'r', to: 't' }],
      ],
      extra: (p) => {
        const out = [];
        const x0 = p.tok.r + 60;
        // token chips + IDs
        const widths = toks.map((t, i) => Math.max(measure(t, 14, 650), measure(ids[i], 12.5, 500) + 4) + 12);
        let x = x0;
        toks.forEach((t, i) => {
          out.push(chip(x, p.tok.cy - 26, widths[i], 26, t, 'indigo', { size: 14 }));
          out.push(text(x + widths[i] / 2, p.tok.cy + 15, ids[i], { size: 12.5, weight: 600, fill: C.muted, mono: true }));
          x += widths[i] + 5;
        });
        out.push(arrow([p.tok.r + 4, p.tok.cy, x0 - 8, p.tok.cy], { dashed: true, color: '#94a3b8', head: false }));
        out.push(note(x0, p.tok.b + 6, 'tokens and IDs (illustrative)', { size: 12.5, italic: true }));
        // embedding vector strip
        const shades = [0.9, 0.35, 0.6, 0.2, 0.75, 0.45, 0.15, 0.85, 0.3, 0.55, 0.7];
        shades.forEach((s, i) => out.push(rect(x0 + i * 19, p.emb.cy - 18, 17, 22, { fill: '#6366f1', opacity: s, r: 3 })));
        out.push(text(x0 + shades.length * 19 + 12, p.emb.cy - 7, '…', { size: 16, weight: 700, fill: C.muted }));
        out.push(note(x0, p.emb.cy + 22, 'one row of 4,096 numbers per token', { size: 12.5 }));
        out.push(arrow([p.emb.r + 4, p.emb.cy, x0 - 8, p.emb.cy], { dashed: true, color: '#94a3b8', head: false }));
        // transformer note
        out.push(note(x0, p.tf.cy - 4, 'e.g. 32 blocks stacked; tokens\nexchange information in each', { size: 13 }));
        return out;
      },
    });
  },

  'nlp-bpe'() {
    const CW = 26;
    const G = 4;
    const rows = [
      { label: 'start', rule: 'single letters', words: [['l', 'o', 'w'], ['l', 'o', 'w', 'e', 'r'], ['l', 'o', 'w', 'e', 's', 't']] },
      { label: 'merge 1', rule: 'l + o → lo', words: [['lo', 'w'], ['lo', 'w', 'e', 'r'], ['lo', 'w', 'e', 's', 't']], fresh: 'lo' },
      { label: 'merge 2', rule: 'lo + w → low', words: [['low'], ['low', 'e', 'r'], ['low', 'e', 's', 't']], fresh: 'low' },
      { label: 'merge 3', rule: 'e + r → er', words: [['low'], ['low', 'er'], ['low', 'e', 's', 't']], fresh: 'er' },
    ];
    const wordW = (n) => n * CW + (n - 1) * G;
    const starts = [];
    let sx = 176;
    for (const n of [3, 5, 6]) {
      starts.push(sx);
      sx += wordW(n) + 30;
    }
    const W = sx - 30 + 24;
    const body = [];
    const top = 70;
    const step = 56;
    ['low', 'lower', 'lowest'].forEach((wd, i) => body.push(text(starts[i] + wordW([3, 5, 6][i]) / 2, 50, `"${wd}"`, { size: 14, weight: 700, fill: C.muted })));
    body.push(text(24, 24, 'Corpus: "low lower lowest"', { size: 14.5, weight: 700, fill: C.ink, anchor: 'start', middle: false }));
    rows.forEach((row, ri) => {
      const y = top + ri * step;
      if (ri) body.push(`<path d="M24,${y - 11} H${W - 24}" stroke="#e2e8f0" stroke-width="1"/>`);
      body.push(text(24, y + 12, row.label, { size: 15, weight: 750, fill: ri ? T.amber.text : C.ink, anchor: 'start', middle: false }));
      body.push(text(24, y + 31, row.rule, { size: 13, weight: 600, fill: C.muted, anchor: 'start', middle: false, mono: true }));
      row.words.forEach((pieces, wi) => {
        let x = starts[wi];
        for (const pc of pieces) {
          const w = wordW(pc.length);
          const tone = pc === row.fresh ? 'amber' : pc.length > 1 ? 'indigo' : 'slate';
          body.push(chip(x, y, w, 34, pc, tone, { mono: true, size: 15, sw: pc === row.fresh ? 2.4 : 1.6 }));
          x += w + G;
        }
      });
    });
    const fy = top + rows.length * step + 4;
    body.push(note(24, fy, '…keep merging until the vocabulary hits its target size (e.g. 100K–200K tokens)', { size: 13.5 }));
    const ly = fy + 30;
    [['amber', 'merged in this step'], ['indigo', 'learned token'], ['slate', 'single letter']].reduce((x, [tone, lab]) => {
      body.push(rect(x, ly - 11, 16, 16, { fill: T[tone].fill, stroke: T[tone].stroke, r: 4 }));
      body.push(text(x + 24, ly - 3, lab, { size: 13, weight: 600, fill: C.muted, anchor: 'start' }));
      return x + 24 + measure(lab, 13, 600) + 26;
    }, 24);
    return {
      w: W,
      h: ly + 22,
      title: 'BPE training: repeatedly merge the most frequent neighbouring pair',
      desc: 'On the corpus "low lower lowest", BPE starts from single letters, then merges l+o into lo, lo+w into low, and e+r into er, so frequent strings become single tokens.',
      body,
    };
  },

  'nlp-embedding-space'() {
    const W = 640;
    const H = 410;
    const body = [];
    const ox = 50;
    const oy = 360;
    body.push(arrow([ox, oy, ox, 24], { color: '#94a3b8', width: 1.8 }));
    body.push(arrow([ox, oy, W - 24, oy], { color: '#94a3b8', width: 1.8 }));
    body.push(rot(text(ox - 16, 190, 'dimension 2', { size: 12.5, weight: 600, fill: C.muted }), ox - 16, 190));
    body.push(text((ox + W - 24) / 2, oy + 22, 'dimension 1  (real models: 384–4,096 dimensions)', { size: 12.5, weight: 600, fill: C.muted }));
    const cluster = (cx, cy, rx, ry, tone, label, lx, ly) => {
      body.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${T[tone].fill}" stroke="${T[tone].stroke}" stroke-width="1.6" stroke-dasharray="6 5"/>`);
      body.push(text(lx, ly, label, { size: 13.5, weight: 750, fill: T[tone].text }));
    };
    const pt = (x, y, label, tone, side = 'r') => {
      body.push(dot(x, y, T[tone].stroke));
      const anchor = side === 'r' ? 'start' : side === 'l' ? 'end' : 'middle';
      const tx = side === 'r' ? x + 12 : side === 'l' ? x - 12 : x;
      const ty = side === 'b' ? y + 20 : side === 't' ? y - 13 : y;
      body.push(text(tx, ty, label, { size: 14, weight: 600, fill: C.ink, anchor }));
    };
    cluster(185, 112, 105, 58, 'teal', 'animals', 185, 40);
    pt(175, 82, 'kitten', 'teal');
    pt(120, 112, 'cat', 'teal');
    pt(225, 110, 'dog', 'teal');
    pt(160, 142, 'puppy', 'teal');
    cluster(480, 118, 110, 52, 'orange', 'vehicles', 480, 52);
    pt(445, 92, 'car', 'orange');
    pt(410, 135, 'truck', 'orange');
    pt(520, 128, 'bus', 'orange');
    cluster(190, 268, 125, 48, 'blue', 'account access', 190, 206);
    pt(100, 255, '"reset my password"', 'blue');
    pt(130, 285, '"forgot my login"', 'blue');
    pt(455, 290, '"reset my router"', 'slate');
    body.push(arrow([322, 276, 440, 289], { color: C.red, dashed: true, both: true, width: 1.6 }));
    body.push(pill(505, 262, 'far: shares words, not meaning', { size: 12.5, color: T.rose.text, bg: T.rose.fill, border: T.rose.stroke }));
    body.push(note(330, 330, 'Same meaning = close, even with different words.', { size: 13, anchor: 'middle' }));
    return {
      w: W,
      h: H,
      title: 'A 2-D cartoon of embedding space',
      desc: 'Animals (kitten, cat, dog, puppy) cluster together, vehicles (car, truck, bus) cluster together, and "reset my password" sits next to "forgot my login" but far from "reset my router", even though it shares words with it.',
      body,
    };
  },

  'nlp-contextual'() {
    const PW = 300;
    const PH = 292;
    const body = [];
    const panel = (px, py, title, sub, contextual) => {
      body.push(group(px, py, PW, PH, '', { tone: 'slate', dashed: false, fill: '#fcfdff' }));
      body.push(text(px + PW / 2, py + 24, title, { size: 15, weight: 750, fill: contextual ? T.violet.text : C.ink }));
      body.push(text(px + PW / 2, py + 44, sub, { size: 12.5, weight: 500, fill: C.muted }));
      const e = (cx, cy, rx, ry, tone) => body.push(`<ellipse cx="${px + cx}" cy="${py + cy}" rx="${rx}" ry="${ry}" fill="${T[tone].fill}" stroke="${T[tone].stroke}" stroke-width="1.4" stroke-dasharray="5 4"/>`);
      e(88, 112, 72, 44, 'teal');
      e(200, 212, 92, 50, 'green');
      const w = (x, y, lab, tone) => {
        body.push(dot(px + x, py + y, T[tone].stroke, 5.5));
        body.push(text(px + x + 9, py + y, lab, { size: 13, weight: 600, fill: C.muted, anchor: 'start' }));
      };
      w(40, 96, 'shore', 'teal');
      w(96, 86, 'water', 'teal');
      w(62, 134, 'mud', 'teal');
      w(140, 188, 'money', 'green');
      w(226, 180, 'loan', 'green');
      w(196, 250, 'deposit', 'green');
      const bank = (x, y, lab, anchor = 'start') => {
        body.push(`<circle cx="${px + x}" cy="${py + y}" r="9" fill="${T.violet.stroke}" stroke="#fff" stroke-width="2"/>`);
        body.push(text(px + x + (anchor === 'start' ? 14 : -14), py + y, lab, { size: 14, weight: 750, fill: T.violet.text, anchor }));
      };
      if (!contextual) {
        bank(166, 148, '"bank"', 'start');
        body.push(text(px + PW / 2, py + PH - 14, 'one vector for every meaning', { size: 13, weight: 650, fill: T.rose.text }));
      } else {
        bank(112, 120, '"river bank"');
        bank(128, 222, '"bank account"');
        body.push(text(px + PW / 2, py + PH - 14, 'a different vector per sentence', { size: 13, weight: 650, fill: T.green.text }));
      }
    };
    panel(20, 20, 'Static (word2vec)', '"bank" always gets the same vector', false);
    panel(20 + PW + 20, 20, 'Contextual (BERT, GPT)', 'the vector depends on the sentence', true);
    return {
      w: 2 * PW + 60,
      h: PH + 40,
      title: 'Static vs contextual embeddings',
      desc: 'A static embedding puts "bank" at one point between the river words (shore, water, mud) and the money words (money, loan, deposit). A contextual embedding places "river bank" near the river words and "bank account" near the money words.',
      body,
    };
  },

  'nlp-attention-weights'() {
    const W = 640;
    const body = [];
    const words = ['The', 'animal', "didn't", 'cross', 'the', 'street', 'because', 'it', 'was', 'too', 'tired'];
    const ws = words.map((w) => measure(w, 14, 650) + 14);
    const total = ws.reduce((a, b) => a + b, 0) + (words.length - 1) * 6;
    let x = (W - total) / 2;
    const cy = 78;
    const pos = {};
    words.forEach((w, i) => {
      const tone = w === 'it' ? 'blue' : w === 'animal' ? 'violet' : 'slate';
      body.push(chip(x, cy - 15, ws[i], 30, w, tone, { size: 14, sw: tone === 'slate' ? 1.2 : 2.2 }));
      pos[w] = x + ws[i] / 2;
      x += ws[i] + 6;
    });
    body.push(`<path d="M${pos.it},${cy - 18} C${pos.it},${cy - 58} ${pos.animal},${cy - 58} ${pos.animal},${cy - 20}" fill="none" stroke="${T.violet.stroke}" stroke-width="2.2" marker-end="url(#${markerId(T.violet.stroke)})"/>`);
    body.push(pill((pos.it + pos.animal) / 2, cy - 48, 'what does "it" refer to?', { size: 12.5, color: T.violet.text, border: T.violet.stroke }));

    const rows = [
      ['The', 0.02],
      ['animal', 0.62],
      ["didn't", 0.02],
      ['cross', 0.03],
      ['street', 0.08],
      ['because', 0.03],
      ['tired', 0.12],
      ['(others)', 0.08],
    ];
    const lx = 150;
    const bw = 380;
    const top = 130;
    const h = 26;
    const gap = 8;
    rows.forEach(([w, v], i) => {
      const y = top + i * (h + gap);
      body.push(text(lx - 12, y + h / 2, w, { size: 14, weight: w === 'animal' ? 750 : 600, fill: w === 'animal' ? T.violet.text : C.ink, anchor: 'end' }));
      body.push(rect(lx, y, bw, h, { fill: '#f1f5f9' }));
      body.push(rect(lx, y, Math.max(4, (v / 0.62) * bw), h, { fill: T.violet.stroke, opacity: (0.25 + 0.75 * (v / 0.62)).toFixed(2) }));
      body.push(text(lx + bw + 12, y + h / 2, v.toFixed(2), { size: 14, weight: 700, fill: C.muted, anchor: 'start', mono: true }));
    });
    body.push(text(lx + 14, top + h + gap + h / 2, '"it" pulls mostly from "animal"', { size: 13.5, weight: 700, fill: '#fff', anchor: 'start' }));
    const sy = top + rows.length * (h + gap) + 4;
    body.push(`<path d="M${lx + bw + 6},${sy} H${lx + bw + 56}" stroke="#94a3b8" stroke-width="1.5"/>`);
    body.push(text(lx + bw + 12, sy + 18, '1.00', { size: 14, weight: 750, fill: C.ink, anchor: 'start', mono: true }));
    body.push(text(lx + bw - 6, sy + 18, 'weights always sum to 1 (softmax)', { size: 13, weight: 600, fill: C.muted, anchor: 'end' }));
    body.push(pill(W / 2, sy + 56, 'Change "tired" to "wide" → weight shifts from "animal" to "street"', { size: 13, color: T.amber.text, bg: T.amber.fill, border: T.amber.stroke, padX: 12 }));
    return {
      w: W,
      h: sy + 84,
      title: 'Attention weights for the token "it"',
      desc: 'In "The animal didn\'t cross the street because it was too tired", the token "it" puts 0.62 of its attention on "animal", 0.12 on "tired", 0.08 on "street" and small amounts elsewhere; the weights sum to 1.',
      body,
    };
  },

  'nlp-qkv'() {
    const W = 690;
    const body = [];
    const rows = [
      ['animal', 'living noun', "animal's info", 0.62],
      ['street', 'place noun', "street's info", 0.08],
      ['tired', 'a state', "tired's info", 0.12],
    ];
    const qx = 24;
    const qw = 150;
    const kx = 214;
    const kw = 160;
    const wx = 398;
    const ww = 96;
    const vx = 540;
    const vw = 126;
    const top = 92;
    const rh = 48;
    const rg = 16;
    const heads = [
      [qx + qw / 2, 'QUERY', 'what "it" needs', 'blue'],
      [kx + kw / 2, 'KEYS', 'what each has', 'amber'],
      [wx + ww / 2, 'WEIGHT', 'softmax', 'violet'],
      [vx + vw / 2, 'VALUES', 'what each shares', 'green'],
    ];
    heads.forEach(([cx, a, b, tone]) => {
      body.push(text(cx, 32, a, { size: 14, weight: 800, fill: T[tone].text }));
      body.push(text(cx, 52, b, { size: 12.5, weight: 600, fill: C.muted }));
    });
    const qy = top;
    const qh = rows.length * rh + (rows.length - 1) * rg;
    body.push(box(qx, qy, qw, qh, 'token "it"', { tone: 'blue', sub: '"who am I\nreferring to?"', size: 15.5 }));
    rows.forEach(([name, key, val, wgt], i) => {
      const y = top + i * (rh + rg);
      const cy = y + rh / 2;
      const hot = i === 0;
      body.push(arrow([qx + qw + 2, qy + qh / 2, kx - 4, cy], { color: hot ? T.blue.stroke : '#94a3b8', width: hot ? 2.4 : 1.6 }));
      body.push(box(kx, y, kw, rh, name, { tone: 'amber', sub: `"${key}"`, size: 15, subSize: 12.5 }));
      body.push(rect(wx, cy - 9, ww, 18, { fill: '#f1f5f9' }));
      body.push(rect(wx, cy - 9, Math.max(4, (wgt / 0.62) * ww), 18, { fill: T.violet.stroke, opacity: (0.3 + 0.7 * (wgt / 0.62)).toFixed(2) }));
      body.push(text(wx + ww / 2, cy + 24, wgt.toFixed(2), { size: 13, weight: 700, fill: C.muted, mono: true }));
      body.push(arrow([wx + ww + 6, cy, vx - 4, cy], { color: hot ? T.green.stroke : '#94a3b8', width: hot ? 2.4 : 1.6 }));
      body.push(box(vx, y, vw, rh, val, { tone: 'green', size: 14 }));
    });
    const ry = top + qh + 44;
    const rw = 452;
    const rx = vx + vw - rw;
    rows.forEach((_, i) => {
      const y = top + i * (rh + rg);
      if (i === rows.length - 1) {
        body.push(arrow([vx + vw / 2, y + rh, vx + vw / 2, ry - 3], { color: T.green.stroke }));
        body.push(text(vx + vw / 2 - 12, (y + rh + ry) / 2, 'blend of all values', { size: 12.5, weight: 650, fill: T.green.text, anchor: 'end' }));
      }
    });
    body.push(box(rx, ry, rw, 50, 'new "it" = 0.62 × animal + 0.08 × street + 0.12 × tired + …', { tone: 'indigo', size: 14.5 }));
    const by = ry + 84;
    const steps = [
      ['1', 'score = query · each key', 'how well does each key match?'],
      ['2', 'weights = softmax(scores / √d_k)', 'turn scores into percentages'],
      ['3', 'output = weighted sum of values', 'a blend, not one exact hit'],
    ];
    steps.forEach(([n, a, b], i) => {
      const y = by + i * 30;
      body.push(badge(36, y, n, { r: 11 }));
      body.push(text(56, y, a, { size: 14, weight: 650, fill: C.ink, anchor: 'start', mono: true }));
      body.push(text(W - 24, y, b, { size: 13, weight: 500, fill: C.muted, anchor: 'end' }));
    });
    return {
      w: W,
      h: by + 2 * 30 + 26,
      title: 'Self-attention as a soft search',
      desc: 'The token "it" sends a query; the keys of animal, street and tired are scored against it; softmax turns the scores into weights 0.62, 0.08 and 0.12; the new vector for "it" is the weighted mix of their values.',
      body,
    };
  },

  'nlp-causal-mask'() {
    const W = 620;
    const body = [];
    const toks = ['The', 'cat', 'sat'];
    const cs = 74;
    const gx = 150;
    const gy = 96;
    body.push(text(gx + (cs * 3) / 2, 40, 'can look at →', { size: 13, weight: 700, fill: C.muted }));
    body.push(text(gx - 14, 40, 'token ↓', { size: 13, weight: 700, fill: C.muted, anchor: 'end' }));
    toks.forEach((t, i) => {
      body.push(text(gx + i * cs + cs / 2, gy - 18, t, { size: 15, weight: 700, fill: C.ink }));
      body.push(text(gx - 14, gy + i * cs + cs / 2, t, { size: 15, weight: 700, fill: C.ink, anchor: 'end' }));
      toks.forEach((_, j) => {
        const ok = j <= i;
        const c = ok ? T.green : T.rose;
        body.push(rect(gx + j * cs + 3, gy + i * cs + 3, cs - 6, cs - 6, { fill: ok ? '#a7f3d0' : c.fill, stroke: c.stroke, r: 8, sw: 1.6, dash: ok ? '' : '5 4' }));
        body.push(text(gx + j * cs + cs / 2, gy + i * cs + cs / 2 - 6, ok ? '1' : '0', { size: 20, weight: 800, fill: c.text }));
        body.push(text(gx + j * cs + cs / 2, gy + i * cs + cs / 2 + 16, ok ? 'see' : 'hidden', { size: 12.5, weight: 600, fill: c.text }));
      });
    });
    body.push(rect(gx - 2, gy + cs - 2, cs * 3 + 4, cs + 4, { fill: 'none', stroke: T.blue.stroke, sw: 2.6, r: 10 }));
    const nx = gx + cs * 3 + 40;
    body.push(arrow([gx + cs * 3 + 6, gy + cs * 1.5, nx - 6, gy + cs * 1.5], { color: T.blue.stroke }));
    body.push(text(nx, gy + cs * 1.5, wrap('"cat" can see "The" and itself, not the future', W - nx - 20, 14, 600), { size: 14, weight: 600, fill: T.blue.text, anchor: 'start' }));
    const ly = gy + cs * 3 + 34;
    [['#a7f3d0', T.green.stroke, 'allowed: the past and itself'], [T.rose.fill, T.rose.stroke, 'masked: future, score set to −∞']].reduce((x, [f, s, lab]) => {
      body.push(rect(x, ly - 9, 16, 16, { fill: f, stroke: s, r: 4 }));
      body.push(text(x + 24, ly - 1, lab, { size: 13, weight: 600, fill: C.muted, anchor: 'start' }));
      return x + 24 + measure(lab, 13, 600) + 30;
    }, gx - 90);
    return {
      w: W,
      h: ly + 24,
      title: 'Causal mask: a token may only look left',
      desc: 'A 3 by 3 grid for "The cat sat": the lower triangle (past and self) is allowed, the upper triangle (future tokens) is masked. "cat" can see "The" and itself, not "sat".',
      body,
    };
  },

  'nlp-multi-head'() {
    const heads = [
      ['Head 1', 'who does "it" refer to?'],
      ['Head 2', 'which word is next to me?'],
      ['Head 3', 'subject–verb agreement'],
      ['Head h', '… each head learns its own'],
    ];
    const nodes = {
      in: { c: 0, r: 0, rs: 4, w: 150, h: 70, label: 'Token vectors', sub: 'one per token', tone: 'client' },
      cat: { c: 2, r: 0, rs: 4, w: 150, h: 84, label: 'Concat + project', sub: 'one output vector per token', tone: 'indigo' },
    };
    const edges = [];
    heads.forEach(([l, s], i) => {
      nodes[`h${i}`] = { c: 1, r: i, w: 250, label: l, sub: s, tone: 'violet', dashed: i === 3, size: 15, subSize: 13 };
      edges.push(['in', `h${i}`, { from: 'r', to: 'l' }]);
      edges.push([`h${i}`, 'cat', { from: 'r', to: 'l' }]);
    });
    return flow({
      title: 'Multi-head attention: several searches in parallel',
      desc: 'Token vectors go to several attention heads in parallel, each with its own query, key and value projections and free to track a different relationship; the head outputs are concatenated and projected into one output vector per token.',
      colW: 180,
      rowH: 52,
      gapX: 54,
      gapY: 14,
      nodes,
      edges,
      extra: (p) => [note(p.in.l, p.h3.b + 32, 'BERT-base: 768 dims = 12 heads × 64. Same total compute as one big head.', { size: 13 })],
      bottom: 20,
    });
  },

  'nlp-transformer-block'() {
    const W = 650;
    const body = [];
    const cx = 320;
    const bw = 230;
    const bx = cx - bw / 2;
    const rx = 490;
    const Y = { out: 30, an2: 70, ff: 150, br2: 238, an1: 272, at: 352, br1: 442, in: 478 };
    body.push(group(bx - 34, Y.an2 - 26, rx - bx + 34 + 90, Y.br1 - Y.an2 + 42, '', { tone: 'violet', fill: '#fdfcff' }));
    body.push(text(rx + 66, (Y.an2 + Y.br1) / 2, '× N', { size: 22, weight: 800, fill: T.violet.text }));
    body.push(text(rx + 66, (Y.an2 + Y.br1) / 2 + 24, 'blocks', { size: 12.5, weight: 650, fill: T.violet.text }));
    body.push(text(cx, Y.out, 'output vectors → next block', { size: 14, weight: 650, fill: C.ink }));
    body.push(text(cx, Y.in + 4, 'token embeddings + positions', { size: 14, weight: 650, fill: C.ink }));
    body.push(box(bx, Y.an2, bw, 44, 'Add & Norm', { tone: 'amber', size: 15.5 }));
    body.push(box(bx, Y.ff, bw, 56, 'Feed-forward', { tone: 'indigo', sub: 'small MLP, per token', size: 15.5 }));
    body.push(box(bx, Y.an1, bw, 44, 'Add & Norm', { tone: 'amber', size: 15.5 }));
    body.push(box(bx, Y.at, bw, 56, 'Multi-head self-attention', { tone: 'violet', sub: 'all tokens at once', size: 15.5 }));
    const up = (y1, y2) => arrow([cx, y1, cx, y2 + 2], { color: '#334155' });
    body.push(up(Y.in - 12, Y.at + 56));
    body.push(up(Y.at, Y.an1 + 44));
    body.push(up(Y.an1, Y.ff + 56));
    body.push(up(Y.ff, Y.an2 + 44));
    body.push(up(Y.an2, Y.out + 12));
    const res = (yb, yt) => {
      body.push(`<circle cx="${cx}" cy="${yb}" r="4.5" fill="${T.orange.stroke}"/>`);
      body.push(arrow([cx, yb, rx, yb, rx, yt, bx + bw + 3, yt], { color: T.orange.stroke, width: 2.2 }));
      body.push(pill(rx, (yb + yt) / 2, 'residual\n+ x (skip)', { size: 12.5, color: T.orange.text, bg: T.orange.fill, border: T.orange.stroke }));
    };
    res(Y.br1, Y.an1 + 22);
    res(Y.br2, Y.an2 + 22);
    const side = (y, a, b, tone) => {
      body.push(text(bx - 52, y - 9, a, { size: 14.5, weight: 750, fill: T[tone].text, anchor: 'end' }));
      body.push(text(bx - 52, y + 11, b, { size: 12.5, weight: 500, fill: C.muted, anchor: 'end' }));
    };
    side(Y.at + 28, '"talking"', 'tokens exchange info', 'violet');
    side(Y.ff + 28, '"thinking"', 'each token alone', 'indigo');
    return {
      w: W,
      h: Y.in + 26,
      title: 'One transformer block',
      desc: 'Bottom to top: token embeddings plus positions go into multi-head self-attention, then Add and Norm, then a per-token feed-forward network, then Add and Norm. Residual skip connections add each sub-layer\'s input back to its output. The block is repeated N times.',
      body,
    };
  },

  'nlp-quadratic'() {
    const body = [];
    const sp = 30;
    const grid = (ox, oy, n) => {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const old = i < 3 && j < 3;
          body.push(`<circle cx="${ox + j * sp}" cy="${oy + i * sp}" r="9" fill="${old ? T.blue.stroke : T.orange.stroke}" opacity="${old ? 0.9 : 0.85}"/>`);
        }
    };
    const top = 104;
    const lx = 70;
    const rx = 320;
    grid(lx, top, 3);
    grid(rx, top, 6);
    const head = (cx, a, b) => {
      body.push(text(cx, 36, a, { size: 15.5, weight: 750, fill: C.ink }));
      body.push(text(cx, 60, b, { size: 14, weight: 650, fill: C.muted }));
    };
    head(lx + sp, 'n = 3 tokens', '3 × 3 = 9 scores');
    head(rx + 2.5 * sp, 'n = 6 tokens', '6 × 6 = 36 scores');
    body.push(arrow([lx + 2 * sp + 28, top + sp, rx - 26, top + sp], { color: '#334155', width: 2.4 }));
    body.push(pill((lx + 2 * sp + rx) / 2, top + sp - 26, '2× tokens', { size: 13, color: C.ink, weight: 700 }));
    const by = top + 5 * sp + 34;
    body.push(pill(rx + 2.5 * sp, by, '= 4× the attention work', { size: 14, color: T.orange.text, bg: T.orange.fill, border: T.orange.stroke, weight: 750, padX: 12 }));
    const ly = by + 42;
    [[T.blue.stroke, 'scores you already had'], [T.orange.stroke, 'new scores after doubling n']].reduce((x, [f, lab]) => {
      body.push(`<circle cx="${x + 7}" cy="${ly - 4}" r="7" fill="${f}"/>`);
      body.push(text(x + 22, ly - 4, lab, { size: 13, weight: 600, fill: C.muted, anchor: 'start' }));
      return x + 22 + measure(lab, 13, 600) + 28;
    }, 40);
    return {
      w: 540,
      h: ly + 22,
      title: 'Twice the tokens, four times the scores',
      desc: 'With 3 tokens attention computes a 3 by 3 grid of 9 scores; with 6 tokens it computes a 6 by 6 grid of 36 scores. Doubling the tokens quadruples the work.',
      body,
    };
  },

  'nlp-kv-cache'() {
    const W = 640;
    const body = [];
    const cells = ['1', '2', '3', '…', '99', '100', '101'];
    const cw = 52;
    const cg = 6;
    const cx0 = 184;
    const row = (y, title, sub, past) => {
      body.push(text(24, y + 10, title, { size: 15, weight: 750, fill: C.ink, anchor: 'start' }));
      body.push(text(24, y + 30, sub, { size: 12.5, weight: 500, fill: C.muted, anchor: 'start' }));
      cells.forEach((c, i) => {
        const x = cx0 + i * (cw + cg);
        const isNew = i === cells.length - 1;
        const tone = isNew ? 'blue' : past;
        if (c === '…') body.push(text(x + cw / 2, y + 20, '…', { size: 18, weight: 700, fill: C.muted }));
        else body.push(chip(x, y, cw, 40, c, tone, { size: 14, sw: isNew ? 2.4 : 1.6 }));
      });
    };
    row(30, 'Without cache', 'every step', 'rose');
    body.push(pill(cx0 + 200, 98, 'recompute K, V for tokens 1–100 again → wasteful, gets slower', { size: 12.5, color: T.rose.text, bg: T.rose.fill, border: T.rose.stroke }));
    row(136, 'With KV cache', 'every step', 'green');
    body.push(pill(cx0 + 200, 204, 'K, V for 1–100 kept in GPU memory; compute only token 101 → fast', { size: 12.5, color: T.green.text, bg: T.green.fill, border: T.green.stroke }));
    body.push(`<path d="M24,240 H${W - 24}" stroke="#e2e8f0" stroke-width="1.2"/>`);
    body.push(text(24, 268, 'The price is GPU memory', { size: 15, weight: 750, fill: C.ink, anchor: 'start', middle: false }));
    body.push(text(24, 292, '2 (K and V) × 32 layers × 32 KV heads × 128 dims × 2 bytes ≈ 0.5 MB per token', { size: 13, weight: 600, fill: C.muted, anchor: 'start', middle: false }));
    const bars = hbars(
      [
        { label: '32 KV heads', value: 16, display: '≈ 16 GB', tone: 'orange' },
        { label: 'GQA, 8 KV heads', value: 4, display: '≈ 4 GB', tone: 'green' },
      ],
      { x: 24, y: 312, labelW: 150, barW: 360, h: 28, gap: 10 },
    );
    body.push(bars.body);
    body.push(note(24, bars.bottom + 26, 'per sequence, for a 32K-token context (Llama-2-7B-style model, BF16)', { size: 13 }));
    return {
      w: W,
      h: bars.bottom + 44,
      title: 'Generating token 101 with and without a KV cache',
      desc: 'Without a cache the model recomputes keys and values for tokens 1 to 100 at every step; with a KV cache they are kept in GPU memory and only token 101 is computed. The cost is memory: about 0.5 MB per token, 16 GB for a 32K context, or about 4 GB with grouped-query attention using 8 KV heads.',
      body,
    };
  },
};
