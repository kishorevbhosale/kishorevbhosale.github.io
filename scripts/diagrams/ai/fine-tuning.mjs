import { C, flow, hbars, heading, note } from '../flow.mjs';
import { T, arrow, box, group, iconAt, pill, text } from '../lib.mjs';

const rect = (x, y, w, h, o = {}) => {
  const { fill = '#ffffff', stroke = '#94a3b8', sw = 1.5, rx = 6, dash, op } = o;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op != null ? ` opacity="${op}"` : ''}/>`;
};
const line = (x1, y1, x2, y2, o = {}) => {
  const { color = '#cbd5e1', w = 2, dash } = o;
  return `<path d="M${x1},${y1} L${x2},${y2}" stroke="${color}" stroke-width="${w}" fill="none"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
};

export default {
  'ft-ladder'() {
    const body = [];
    const steps = [
      ['1. Prompt', 'instructions', 'minutes', 'no data', 'behaviour', 'green'],
      ['2. Few-shot', '+ examples', 'minutes', '3–20 examples', 'format, tone', 'teal'],
      ['3. RAG', '+ your docs', 'hours–days', 'your documents', 'facts, freshness', 'blue'],
      ['4. Fine-tune', 'new weights', 'weeks', '500–5k examples', 'style, skill', 'violet'],
      ['5. Pretrain', 'new model', 'months', '~1B+ tokens', 'new domain', 'orange'],
    ];
    const bottom = 392;
    body.push(text(24, 28, 'cheap, fast, easy to undo', { size: 13, weight: 700, fill: C.green, anchor: 'start' }));
    body.push(text(656, 28, 'costly, slow, sticky', { size: 13, weight: 700, fill: C.orange, anchor: 'end' }));
    body.push(arrow([24, 48, 654, 48], { color: '#94a3b8', width: 2.5 }));
    steps.forEach(([name, sub, time, data, fixes, tone], i) => {
      const c = T[tone];
      const x = 24 + i * 128;
      const h = 134 + i * 36;
      const top = bottom - h;
      body.push(rect(x, top, 120, h, { fill: c.fill, stroke: c.stroke, sw: 2, rx: 10 }));
      body.push(text(x + 60, top + 22, name, { size: 15.5, weight: 700, fill: c.text }));
      body.push(text(x + 60, top + 42, sub, { size: 13, weight: 500, fill: C.muted }));
      body.push(line(x + 14, top + 56, x + 106, top + 56, { color: c.stroke, w: 1 }));
      body.push(text(x + 60, top + 76, time, { size: 13.5, weight: 700, fill: C.ink }));
      body.push(text(x + 60, top + 97, data, { size: 13, weight: 500, fill: C.muted }));
      body.push(text(x + 60, top + 118, fixes, { size: 13, weight: 650, fill: c.text }));
    });
    body.push(note(24, 420, 'Inside each step, top to bottom: time to change · data you need · what it fixes best.', { size: 13 }));
    return {
      w: 680,
      h: 436,
      title: 'The adaptation ladder',
      desc: 'Five rising steps: prompt (minutes, no data, behaviour), few-shot (minutes, 3–20 examples, format and tone), RAG (hours to days, your documents, facts and freshness), fine-tune (weeks, 500–5k examples, style and skill), pretrain (months, about 1B+ tokens, new domain). Each step costs more and is harder to undo.',
      body,
    };
  },

  'ft-lora'() {
    const body = [];
    const green = T.green;
    body.push(heading(60, 84, 'FROZEN', { color: C.muted }));
    body.push(heading(400, 84, 'TRAINABLE', { color: C.green }));
    body.push(`<path d="M330,44 V58 M160,58 H500" stroke="${C.line}" stroke-width="2" fill="none"/>`);
    body.push(arrow([160, 58, 160, 90]));
    body.push(arrow([500, 58, 500, 90]));
    body.push(pill(330, 30, 'input x  (one token, 4096 numbers)', { size: 13.5, color: T.blue.text, bg: T.blue.fill, border: T.blue.stroke }));
    // W: big frozen matrix.
    body.push(rect(60, 92, 200, 200, { fill: '#f1f5f9', stroke: '#64748b', sw: 2, rx: 8 }));
    for (let k = 1; k < 8; k++) {
      body.push(line(60 + k * 25, 94, 60 + k * 25, 290, { color: '#dbe2ea', w: 1 }));
      body.push(line(62, 92 + k * 25, 258, 92 + k * 25, { color: '#dbe2ea', w: 1 }));
    }
    body.push(rect(78, 126, 164, 132, { fill: '#ffffff', stroke: '#cbd5e1', sw: 1, rx: 10, op: 0.95 }));
    body.push(iconAt('lock', 160, 146, 22, '#64748b'));
    body.push(text(160, 174, 'W (frozen)', { size: 16, weight: 700, fill: C.ink }));
    body.push(text(160, 196, '4096 × 4096', { size: 14, weight: 600, fill: C.ink }));
    body.push(text(160, 216, '= 16.8M params', { size: 13.5, weight: 500, fill: C.muted }));
    body.push(text(160, 238, 'not trained', { size: 13, weight: 500, fill: C.muted, italic: true }));
    // A (wide, short) and B (tall, thin): their shapes match the matrix shapes.
    body.push(rect(400, 92, 200, 36, { fill: green.fill, stroke: green.stroke, sw: 2, rx: 6 }));
    body.push(text(500, 110, 'A:  r × 4096', { size: 14.5, weight: 700, fill: green.text }));
    body.push(arrow([500, 128, 500, 158], { color: C.green }));
    body.push(text(512, 144, 'down: 4096 → r', { size: 12.5, weight: 500, fill: C.muted, anchor: 'start' }));
    body.push(rect(484, 160, 32, 132, { fill: green.fill, stroke: green.stroke, sw: 2, rx: 6 }));
    body.push(text(474, 206, 'B:  4096 × r', { size: 14.5, weight: 700, fill: green.text, anchor: 'end' }));
    body.push(text(474, 227, 'starts at 0', { size: 13, weight: 500, fill: C.muted, anchor: 'end' }));
    body.push(text(526, 227, 'up: r → 4096', { size: 12.5, weight: 500, fill: C.muted, anchor: 'start' }));
    // Merge.
    body.push(arrow([160, 292, 160, 345, 322, 345]));
    body.push(arrow([500, 292, 500, 345, 358, 345], { color: C.green, label: '× α / r', at: 0, labelColor: C.green }));
    body.push(`<circle cx="340" cy="345" r="16" fill="#ffffff" stroke="#334155" stroke-width="2"/>`);
    body.push(text(340, 345, '+', { size: 20, weight: 700, fill: '#334155' }));
    body.push(arrow([340, 361, 340, 388]));
    body.push(text(340, 408, 'h = W·x + (α / r) · B·(A·x)', { size: 15, weight: 700, fill: C.ink, mono: true }));
    body.push(text(340, 442, 'r = 16:  A + B = 2 × 4096 × 16 = 131k params (0.8% of W)', { size: 13.5, weight: 700, fill: C.green }));
    return {
      w: 680,
      h: 462,
      title: 'LoRA: a small trainable side path next to each frozen weight matrix',
      desc: 'The input x goes through the frozen 4096 × 4096 matrix W (16.8M parameters) and, in parallel, through a thin trainable path: A (r × 4096) shrinks it to r numbers and B (4096 × r, starting at zero) expands it back. The side path is scaled by alpha / r and added to W x. With r = 16 the side path has 131k parameters, 0.8% of W.',
      body,
    };
  },

  'ft-data'() {
    const steps = [
      ['Clean', 'drop junk and empty rows'],
      ['Dedupe', 'exact + near-duplicates'],
      ['PII scrub', 'emails, IDs, IBANs → placeholders'],
      ['Expert review', 'consistent labels'],
    ];
    const nodes = { src: { c: 0, r: 0, w: 360, label: 'Raw logs, tickets, teacher outputs', tone: 'client' } };
    const edges = [];
    steps.forEach(([l, s], i) => {
      nodes[`s${i}`] = { c: 0, r: i + 1, w: 360, label: l, sub: s, tone: 'indigo' };
      edges.push([i ? `s${i - 1}` : 'src', `s${i}`]);
    });
    nodes.split = { c: 0, r: 5, w: 480, h: 112, dy: 20, shape: 'text', label: '' };
    edges.push(['s3', 'split']);
    return flow({
      title: 'Data pipeline for supervised fine-tuning',
      desc: 'Raw logs, tickets and teacher outputs are cleaned, deduplicated, scrubbed of PII and expert-reviewed, then split by customer or time into train 80%, validation 10% and a frozen test set of 10%.',
      colW: 552,
      rowH: 60,
      gapY: 24,
      nodes,
      edges,
      extra: (p) => {
        const s = p.split;
        const y = s.t + 40;
        const out = [text(s.cx, s.t + 20, 'Split by customer / time', { size: 14.5, weight: 700, fill: C.ink })];
        const x0 = s.l;
        const segs = [
          ['train', '80%', 384, 'green'],
          ['val', '10%', 48, 'amber'],
          ['test', '10%', 48, 'slate'],
        ];
        let x = x0;
        for (const [l, pc, w, tone] of segs) {
          const c = T[tone];
          out.push(rect(x, y, w, 44, { fill: c.fill, stroke: c.stroke, sw: 2, rx: 4 }));
          if (w > 100) out.push(text(x + w / 2, y + 22, `${l}  ${pc}`, { size: 15, weight: 700, fill: c.text }));
          else out.push(text(x + w / 2, y + 22, `${l}\n${pc}`, { size: 12.5, weight: 700, fill: c.text, lh: 1.15 }));
          x += w;
        }
        out.push(text(x, y + 64, 'test set is frozen: never used for tuning decisions', { size: 13, weight: 600, fill: C.muted, anchor: 'end' }));
        return out;
      },
      bottom: -18,
    });
  },

  'ft-distill'() {
    return flow({
      title: 'Sequence-level distillation',
      desc: 'Real inputs go to a big, slow, costly teacher model. Its outputs are filtered with rules and spot checks, and the small student model is fine-tuned on the resulting pairs. In production the student handles traffic and low-confidence cases fall back to the teacher.',
      colW: 250,
      rowH: 90,
      gapX: 80,
      gapY: 60,
      nodes: {
        inp: { c: 0, r: 0, h: 66, label: 'Real inputs', sub: 'thousands of task examples', tone: 'client' },
        t: { c: 1, r: 0, h: 100, label: 'Teacher', sub: 'big · slow · costly\n94% at ~2.5 s per call', tone: 'violet', size: 18 },
        f: { c: 1, r: 1, w: 200, h: 62, label: 'Filter', sub: 'rules + spot checks', tone: 'amber' },
        s: { c: 0, r: 1, w: 160, h: 72, label: 'Student', sub: 'small, 3B\n92% at ~200 ms', tone: 'violet', size: 15 },
      },
      edges: [
        ['inp', 't'],
        ['t', 'f', { label: 'outputs', from: 'b', to: 't' }],
        ['f', 's', { label: 'SFT on 20k pairs', color: C.green }],
        ['s', 't', { from: 't', to: 'b', fo: 40, to_off: -70, color: C.orange, dashed: true, label: 'low confidence → teacher', via: [189, 151, 409, 151] }],
      ],
      extra: (p) => [note(p.inp.l, p.s.b + 34, 'Big model teaches once; small model serves every request.', { size: 13.5 })],
      bottom: 20,
    });
  },

  'ft-multilora'() {
    const body = [];
    const reqs = [
      ['triage', 'teal', 70, 115],
      ['extract', 'orange', 130, 130],
      ['acme', 'pink', 190, 145],
    ];
    body.push(heading(24, 36, 'REQUESTS', { color: C.blue }));
    for (const [n, tone, y, ty] of reqs) {
      body.push(rect(24, y - 20, 170, 40, { fill: '#ffffff', stroke: T[tone].stroke, sw: 2, rx: 10 }));
      body.push(text(109, y, `model="${n}"`, { size: 13.5, weight: 600, fill: T[tone].text, mono: true }));
      body.push(arrow([194, y, 214, y, 214, ty, 234, ty]));
    }
    body.push(box(236, 95, 90, 70, 'vLLM', { tone: 'indigo', sub: 'routes by\nname', size: 15.5, subSize: 12.5 }));
    body.push(arrow([326, 130, 348, 130]));
    body.push(group(350, 20, 326, 272, 'ONE GPU', { tone: 'slate', fill: 'tint', dashed: false }));
    body.push(box(370, 54, 286, 74, 'Base model', { tone: 'violet', sub: '14 GB · loaded once', size: 17 }));
    [
      ['triage-v3', 'teal'],
      ['extract-v5', 'orange'],
      ['acme-v1', 'pink'],
    ].forEach(([n, tone], i) => {
      const x = 370 + i * 99;
      body.push(line(x + 44, 128, x + 44, 170, { color: T[tone].stroke, w: 2, dash: '4 4' }));
      body.push(box(x, 172, 88, 60, n, { tone, sub: '~30 MB', size: 13.5, subSize: 12.5 }));
    });
    body.push(text(513, 264, 'each adapter ~30 MB vs 14 GB per full copy', { size: 12.5, weight: 600, fill: C.muted }));
    return {
      w: 700,
      h: 310,
      title: 'Multi-LoRA: many fine-tunes, one set of base weights',
      desc: 'Requests for model triage, extract and acme go to vLLM, which runs one GPU holding a single 14 GB base model loaded once plus three small adapters of about 30 MB each; each request uses its matching adapter.',
      body,
    };
  },

  'ft-memory'() {
    const rows = [
      { label: 'Full fine-tune', value: 112, display: '~112 GB → multi-GPU', tone: 'rose' },
      { label: 'LoRA (bf16 base)', value: 14.3, display: '~14.3 GB → one 24–40 GB GPU', tone: 'violet' },
      { label: 'QLoRA (4-bit base)', value: 4, display: '~4 GB → one 16–24 GB GPU', tone: 'green' },
    ];
    const x = 20;
    const labelW = 150;
    const barW = 280;
    const y = 74;
    const bars = hbars(rows, { x, y, labelW, barW, h: 32, gap: 18, max: 112, size: 14 });
    const gx = x + labelW + (80 / 112) * barW;
    return {
      w: 690,
      h: 262,
      title: 'GPU memory to fine-tune a 7B model',
      desc: 'Full fine-tuning a 7B model needs about 112 GB (16 bytes per parameter) and several GPUs. LoRA on a bf16 base needs about 14.3 GB, one 24–40 GB GPU. QLoRA on a 4-bit base needs about 4 GB, one 16–24 GB GPU. Activations come on top.',
      body: [
        heading(x, 30, '7B MODEL · TRAINING MEMORY BEFORE ACTIVATIONS', { color: C.muted }),
        line(gx, 56, gx, 208, { color: '#94a3b8', w: 1.5, dash: '5 4' }),
        text(gx, 50, 'one 80 GB GPU', { size: 12.5, weight: 600, fill: C.muted, middle: false }),
        bars.body,
        note(x, 234, 'Full fine-tune ≈ 16 bytes per parameter: weights 2 + gradients 2 + fp32 master copy 4 + Adam states 8.', { size: 13 }),
      ],
    };
  },
};
