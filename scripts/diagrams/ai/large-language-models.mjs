import { C, flow } from '../flow.mjs';
import { T, arrow, badge, measure, pill, text } from '../lib.mjs';

const rect = (x, y, w, h, o = {}) =>
  `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${o.r ?? 6}" fill="${o.fill || '#fff'}" stroke="${o.stroke || 'none'}" stroke-width="${o.sw ?? 1.5}"${o.opacity != null ? ` opacity="${o.opacity}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;

const seg = (x, y, w, h, label, tone, o = {}) => {
  const c = T[tone];
  return rect(x, y, w, h, { fill: o.fill || c.fill, stroke: c.stroke, r: o.r ?? 8, sw: 2, dash: o.dash }) + text(x + w / 2, y + h / 2, label, { size: o.size || 14, weight: 700, fill: c.text });
};

/** Square bracket under (or over) a span with a label. */
const brace = (x1, x2, y, label, sub, color, up = false) => {
  const d = up ? -8 : 8;
  let out = `<path d="M${x1 + 2},${y} v${d} H${x2 - 2} v${-d} M${(x1 + x2) / 2},${y + d} v${d}" fill="none" stroke="${color}" stroke-width="2"/>`;
  const ty = up ? y - 26 : y + 30;
  out += text((x1 + x2) / 2, ty, label, { size: 14, weight: 750, fill: color });
  if (sub) out += text((x1 + x2) / 2, ty + (up ? -18 : 19), sub, { size: 12.5, weight: 500, fill: C.muted });
  return out;
};

const STRIPES = `<pattern id="llm-stripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="${T.violet.fill}"/><rect width="4" height="10" fill="#ddd6fe"/></pattern>`;

export default {
  'llm-generation-loop'() {
    return flow({
      title: 'The LLM generation loop',
      desc: 'The prompt is tokenized and run through the transformer, which outputs a logit per vocabulary token; the sampler picks one token, it is appended to the input, and the loop repeats until an end token, stop sequence or max_tokens, then the text is detokenized and returned.',
      colW: 250,
      rowH: 58,
      gapX: 70,
      gapY: 34,
      nodes: {
        p: { c: 0, r: 0, label: 'Prompt text', sub: '"The capital of France is"', tone: 'client' },
        tok: { c: 0, r: 1, label: 'Tokenizer', sub: 'text → IDs [791, 6864]', tone: 'indigo' },
        tf: { c: 0, r: 2, label: 'Transformer', sub: 'N layers of attention', tone: 'violet' },
        lg: { c: 1, r: 2, label: 'Logits', sub: 'one score per vocab token', tone: 'violet' },
        sm: { c: 1, r: 3, label: 'Sampler picks " Paris"', sub: 'temperature / top-p', tone: 'amber' },
        ap: { c: 1, r: 4, label: 'Append the token', sub: 'the input grows by one', tone: 'indigo' },
        dn: { c: 0, r: 4, shape: 'diamond', w: 150, h: 76, label: 'Done?', tone: 'amber' },
        ret: { c: 0, r: 5, dy: 10, label: 'Detokenize, return text', tone: 'green' },
      },
      edges: [
        ['p', 'tok'],
        ['tok', 'tf'],
        ['tf', 'lg'],
        ['lg', 'sm'],
        ['sm', 'ap'],
        ['ap', 'dn', { from: 'l', to: 'r' }],
        ['dn', 'tf', { from: 't', to: 'b', label: 'no: run again', color: C.violet }],
        ['dn', 'ret', { from: 'b', to: 't', label: 'yes', color: C.green, ldx: 24 }],
      ],
      extra: (p) => [
        text(p.ret.r + 20, p.ret.cy, 'done = end token (EOS),\nstop sequence or max_tokens', { size: 13, weight: 500, fill: C.muted, anchor: 'start' }),
        text(p.lg.cx, p.lg.t - 16, 'one forward pass per output token', { size: 12.5, weight: 650, fill: C.violet }),
      ],
    });
  },

  'llm-training-pipeline'() {
    const stages = [
      ['Pretraining', 'next-token prediction on 10T+ tokens of web, code, books · weeks, $10M+', 'slate', 'Base model', 'autocomplete'],
      ['SFT / instruction tuning', '10k–1M curated chat examples (loss only on answer tokens)', 'blue', 'Instruct model', 'follows requests'],
      ['Alignment', 'RLHF: reward model + PPO, or DPO on chosen / rejected pairs', 'green', 'Aligned chat model', 'helpful, safer'],
      ['Reasoning RL', 'RL on checkable answers: maths, unit tests (GRPO etc.)', 'violet', 'Reasoning model', 'thinks first'],
    ];
    const nodes = {};
    const edges = [];
    stages.forEach(([l, s, tone, m, ms], i) => {
      nodes[`s${i}`] = { c: 0, r: i, label: l, sub: s, tone, size: 15.5 };
      nodes[`m${i}`] = { c: 1, r: i, w: 190, dx: -70, label: m, sub: ms, tone, dashed: true, size: 14.5 };
      edges.push([`s${i}`, `m${i}`, { color: T[tone].stroke }]);
      if (i) edges.push([`s${i - 1}`, `s${i}`]);
    });
    return flow({
      title: 'From random weights to a chat or reasoning model',
      desc: 'Pretraining on trillions of tokens gives a base model; supervised fine-tuning on curated chat examples gives an instruct model; RLHF or DPO alignment gives an aligned chat model; reinforcement learning on checkable answers gives a reasoning model.',
      colW: 330,
      rowH: 62,
      gapX: 54,
      gapY: 38,
      left: 16,
      nodes,
      edges,
      extra: (p) => stages.map((_, i) => badge(p[`s${i}`].l, p[`s${i}`].t, i + 1, { r: 12 })),
    });
  },

  'llm-context-window'() {
    const W = 688;
    const body = [];
    const parts = [
      ['system', 76, 'indigo'],
      ['tools', 70, 'teal'],
      ['history', 112, 'blue'],
      ['retrieved\ndocs', 150, 'green'],
      ['question', 92, 'cyan'],
      ['reserved\noutput', 140, 'violet'],
    ];
    const x0 = 24;
    const y = 92;
    const h = 64;
    const total = parts.reduce((a, p) => a + p[1], 0);
    body.push(arrow([x0 + 2, 48, x0 + total - 2, 48], { color: '#334155', both: true }));
    body.push(pill(x0 + total / 2, 48, 'context window: max tokens per request (input + output)', { size: 13, color: C.ink, weight: 700, padX: 10 }));
    let x = x0;
    let split = 0;
    parts.forEach(([l, w, tone], i) => {
      const out = i === parts.length - 1;
      if (out) split = x;
      body.push(seg(x + 2, y, w - 4, h, l, tone, { dash: out ? '6 4' : '', size: 14 }));
      x += w;
    });
    body.push(brace(x0, split, y + h + 10, 'input tokens', 'parallel prefill · cheaper · cacheable', T.blue.text));
    body.push(brace(split, x0 + total, y + h + 10, 'output tokens', 'one by one · 3–5× price', T.violet.text));
    return {
      w: W,
      h: y + h + 82,
      title: 'One request must fit inside the context window',
      desc: 'A single bar split into system prompt, tools, chat history, retrieved documents, question and reserved output. Everything except the reserved output is input tokens, processed in parallel and cacheable; the output tokens are generated one by one at 3 to 5 times the price.',
      body,
    };
  },

  'llm-reasoning-tokens'() {
    const W = 680;
    const body = [`<defs>${STRIPES}</defs>`];
    const bx = 196;
    const bh = 44;
    const row = (y, title, time, parts) => {
      body.push(text(24, y + bh / 2 - 9, title, { size: 15, weight: 750, fill: C.ink, anchor: 'start' }));
      body.push(text(24, y + bh / 2 + 12, time, { size: 13, weight: 650, fill: C.muted, anchor: 'start' }));
      let x = bx;
      parts.forEach(([l, w, tone, fill], i) => {
        if (i) {
          body.push(arrow([x - 14, y + bh / 2, x - 3, y + bh / 2], { color: '#334155', width: 1.8 }));
        }
        body.push(seg(x, y, w, bh, l, tone, { fill, size: 13.5 }));
        x += w + 18;
      });
      return x;
    };
    row(36, 'Standard model', '~1–2 s', [
      ['prompt', 76, 'blue'],
      ['answer · 50 tokens', 150, 'green'],
    ]);
    const thinkW = 252;
    row(120, 'Reasoning model', '~10 s – minutes', [
      ['prompt', 76, 'blue'],
      ['thinking · 500–20,000 tokens', thinkW, 'violet', 'url(#llm-stripes)'],
      ['answer', 76, 'green'],
    ]);
    const tx = bx + 76 + 18;
    body.push(brace(tx, tx + thinkW, 120 + bh + 8, 'billed, usually as output tokens', 'often hidden or summarised', T.violet.text));
    return {
      w: W,
      h: 120 + bh + 80,
      title: 'Where the tokens go: standard vs reasoning model',
      desc: 'A standard model goes from prompt straight to a 50-token answer in about 1 to 2 seconds. A reasoning model first writes 500 to 20,000 thinking tokens, billed usually as output and often hidden, then the answer, taking 10 seconds to minutes.',
      body,
    };
  },

  'llm-multimodal'() {
    return flow({
      title: 'Each modality gets an encoder into one token stream',
      desc: 'An image goes through a vision encoder that cuts it into patches, audio goes through an audio encoder, and text goes through the tokenizer; all three become one shared token stream that the LLM reads to produce text or speech.',
      colW: 190,
      rowH: 52,
      gapX: 24,
      gapY: 38,
      nodes: {
        img: { c: 0, r: 0, label: 'Image', tone: 'client' },
        aud: { c: 1, r: 0, label: 'Audio', tone: 'client' },
        txt: { c: 2, r: 0, label: 'Text', tone: 'client' },
        ve: { c: 0, r: 1, label: 'Vision encoder', sub: 'cuts it into patches', tone: 'cyan' },
        ae: { c: 1, r: 1, label: 'Audio encoder', sub: 'speech → tokens', tone: 'pink' },
        tk: { c: 2, r: 1, label: 'Tokenizer', sub: 'text → tokens', tone: 'indigo' },
        st: { c: 0, r: 2, cs: 3, h: 78, label: '', tone: 'slate' },
        llm: { c: 1, r: 3, label: 'LLM', sub: 'one transformer', tone: 'violet' },
        out: { c: 1, r: 4, label: 'Text or speech', tone: 'green' },
      },
      edges: [
        ['img', 've'],
        ['aud', 'ae'],
        ['txt', 'tk'],
        ['ve', 'st'],
        ['ae', 'st'],
        ['tk', 'st'],
        ['st', 'llm'],
        ['llm', 'out'],
      ],
      extra: (p) => {
        const out = [];
        const seq = ['cyan', 'cyan', 'cyan', 'cyan', 'cyan', 'pink', 'pink', 'pink', 'indigo', 'indigo', 'indigo', 'indigo', 'indigo', 'indigo'];
        const cw = 26;
        const g = 5;
        const total = seq.length * cw + (seq.length - 1) * g;
        let x = p.st.cx - total / 2;
        seq.forEach((tone) => {
          out.push(rect(x, p.st.cy + 2, cw, 22, { fill: T[tone].fill, stroke: T[tone].stroke, r: 4, sw: 1.6 }));
          x += cw + g;
        });
        out.push(text(p.st.cx, p.st.cy - 18, 'Shared token stream', { size: 15.5, weight: 650, fill: T.slate.text }));
        return out;
      },
    });
  },

  'llm-sampling'() {
    const W = 680;
    const body = [];
    const L = ['A', 'B', 'C', 'D', 'E'];
    const P = [0.5, 0.25, 0.15, 0.06, 0.04];
    const PW = 306;
    const PH = 196;
    const panel = (px, py, title, sub, bars, o = {}) => {
      body.push(rect(px, py, PW, PH, { fill: '#fcfdff', stroke: '#cbd5e1', r: 12 }));
      body.push(text(px + 16, py + 24, title, { size: 15, weight: 750, fill: C.ink, anchor: 'start' }));
      body.push(text(px + 16, py + 44, sub, { size: 12.5, weight: 500, fill: C.muted, anchor: 'start' }));
      const base = py + PH - 30;
      const maxH = 96;
      const bw = 34;
      const gap = (PW - 40 - 5 * bw) / 4;
      bars.forEach((b, i) => {
        const x = px + 20 + i * (bw + gap);
        body.push(text(x + bw / 2, base + 16, L[i], { size: 13.5, weight: 700, fill: C.ink }));
        if (b.pair) {
          b.pair.forEach((v, k) => {
            const hh = Math.max(3, v * maxH * 1.1);
            const c = k ? T.orange.stroke : T.violet.stroke;
            body.push(rect(x + k * (bw / 2 + 1), base - hh, bw / 2 - 1, hh, { fill: c, opacity: 0.85, r: 3 }));
          });
          return;
        }
        const hh = Math.max(3, b.v * maxH * (o.scale || 1.2));
        const kept = b.kept !== false;
        body.push(rect(x, base - hh, bw, hh, kept ? { fill: T.violet.stroke, opacity: b.hi ? 1 : 0.7, r: 4 } : { fill: '#f1f5f9', stroke: '#94a3b8', dash: '4 3', r: 4, sw: 1.3 }));
        body.push(text(x + bw / 2, base - hh - 10, b.label ?? b.v.toFixed(2), { size: 12.5, weight: 700, fill: kept ? T.violet.text : '#94a3b8' }));
      });
      body.push(`<path d="M${px + 14},${base} H${px + PW - 14}" stroke="#94a3b8" stroke-width="1.4"/>`);
    };
    panel(20, 20, 'Model output', 'greedy (temperature 0) always picks A', P.map((v, i) => ({ v, hi: i === 0 })));
    panel(20 + PW + 28, 20, 'top-k = 2', 'keep A, B → renormalise, then sample', [{ v: 0.67 }, { v: 0.33 }, { v: 0.15, kept: false }, { v: 0.06, kept: false }, { v: 0.04, kept: false }]);
    panel(20, 20 + PH + 20, 'top-p = 0.9', 'keep A + B + C = 0.90, then sample', P.map((v, i) => ({ v, kept: i < 3 })));
    const tp = [0.5, 1.5].map((t) => {
      const q = P.map((p) => p ** (1 / t));
      const s = q.reduce((a, b) => a + b, 0);
      return q.map((v) => v / s);
    });
    panel(20 + PW + 28, 20 + PH + 20, 'Temperature', '', P.map((_, i) => ({ pair: [tp[0][i], tp[1][i]] })));
    const lx = 20 + PW + 28 + 16;
    const ly = 20 + PH + 20 + 44;
    body.push(rect(lx, ly - 7, 12, 12, { fill: T.violet.stroke, r: 3 }));
    body.push(text(lx + 18, ly, '0.5: sharper, A dominates', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    body.push(rect(lx, ly + 13, 12, 12, { fill: T.orange.stroke, r: 3 }));
    body.push(text(lx + 18, ly + 20, '1.5: flatter, D and E picked more', { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' }));
    return {
      w: W,
      h: 20 + 2 * PH + 20 + 20,
      title: 'How sampling settings reshape next-token probabilities',
      desc: 'Next-token probabilities A 0.50, B 0.25, C 0.15, D 0.06, E 0.04. Greedy always picks A. Top-k 2 keeps A and B and renormalises them to 0.67 and 0.33. Top-p 0.9 keeps A, B and C. Temperature 0.5 makes A dominate; temperature 1.5 flattens the distribution.',
      body,
    };
  },
};
