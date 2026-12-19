import { C, note, wrap } from '../flow.mjs';
import { T, arrow, badge, box, pill, text } from '../lib.mjs';

/** Boxes placed on an ellipse, joined clockwise by curved arrows that follow the ring. */
function cycle({ items, cx, cy, rx, ry, bw, bh, start = -90, color = C.line }) {
  const n = items.length;
  const nodes = items.map((it, i) => {
    const ang = start + (360 / n) * i;
    const a = (ang * Math.PI) / 180;
    const x = cx + rx * Math.cos(a);
    const y = cy + ry * Math.sin(a);
    return { ...it, ang, x: x - bw / 2, y: y - bh / 2, cx: x, cy: y };
  });
  const inside = (p, b, m) => p[0] > b.x - m && p[0] < b.x + bw + m && p[1] > b.y - m && p[1] < b.y + bh + m;
  const out = [];
  nodes.forEach((b, i) => {
    const nb = nodes[(i + 1) % n];
    let a1 = nb.ang;
    if (a1 <= b.ang) a1 += 360;
    const pts = [];
    for (let d = b.ang; d <= a1; d += 0.5) {
      const r = (d * Math.PI) / 180;
      const p = [cx + rx * Math.cos(r), cy + ry * Math.sin(r)];
      if (!inside(p, b, 9) && !inside(p, nb, 7)) pts.push(+p[0].toFixed(1), +p[1].toFixed(1));
    }
    out.push(arrow(pts, { color: b.arrowColor || color, width: 2.2 }));
  });
  nodes.forEach((b, i) => {
    out.push(box(b.x, b.y, bw, bh, wrap(b.label, bw - 20, 15, 650), { tone: b.tone, sub: b.sub ? wrap(b.sub, bw - 18, 13) : undefined, size: 15, subSize: 13 }));
    out.push(badge(b.x + 2, b.y + 2, i + 1, { r: 12, tone: b.tone }));
  });
  return out;
}

const trap = (xl1, xr1, y1, xl2, xr2, y2, tone) => {
  const c = T[tone];
  return `<path d="M${xl1},${y1} L${xr1},${y1} L${xr2},${y2} L${xl2},${y2} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2" stroke-linejoin="round"/>`;
};

export default {
  'eval-driven-loop'() {
    const w = 700;
    const h = 470;
    const items = [
      { label: 'Define success', sub: 'metrics + rubric', tone: 'blue' },
      { label: 'Build golden dataset', sub: 'real, tagged examples', tone: 'green' },
      { label: 'Run baseline eval', sub: 'score today\'s version', tone: 'indigo' },
      { label: 'Change one thing', sub: 're-run and compare', tone: 'violet' },
      { label: 'Ship behind a gate', sub: 'then monitor', tone: 'amber' },
      { label: 'Mine prod failures', sub: '→ new eval rows', tone: 'rose' },
    ];
    const cx = w / 2;
    const cy = 236;
    return {
      w,
      h,
      title: 'The eval-driven development loop',
      desc: 'A six-step cycle: define success, build a golden dataset, run a baseline eval, change one thing and compare, ship behind a gate and monitor, mine production failures into new eval rows, then start again.',
      body: [
        cycle({ items, cx, cy, rx: 245, ry: 178, bw: 172, bh: 66, start: -120 }),
        text(cx, cy - 14, 'EVAL-DRIVEN', { size: 15, weight: 800, fill: C.ink }),
        text(cx, cy + 6, 'LOOP', { size: 15, weight: 800, fill: C.ink }),
        text(cx, cy + 30, 'never ends', { size: 13, weight: 500, fill: C.muted }),
      ],
    };
  },

  'eval-pyramid'() {
    const w = 720;
    const h = 386;
    const top = 40;
    const lh = 92;
    const cx = 262;
    const topW = 124;
    const baseW = 380;
    const widthAt = (y) => topW + ((baseW - topW) * (y - top)) / (3 * lh);
    const layers = [
      { label: 'Human review', sub: 'SMEs, sampled', tone: 'amber', what: 'Ground truth · slow · expensive', use: '→ labels datasets, calibrates judges' },
      { label: 'LLM-as-judge', sub: 'rubric, pairwise', tone: 'violet', what: 'Scalable · open-ended quality', use: '→ must be calibrated vs humans' },
      { label: 'Code-based checks', sub: 'match · schema · run · regex', tone: 'green', what: 'Cheap · deterministic · fast', use: '→ use wherever possible' },
    ];
    const body = [];
    layers.forEach((L, i) => {
      const y1 = top + i * lh;
      const y2 = y1 + lh - 6;
      const w1 = widthAt(y1);
      const w2 = widthAt(y2);
      body.push(trap(cx - w1 / 2, cx + w1 / 2, y1, cx - w2 / 2, cx + w2 / 2, y2, L.tone));
      const my = (y1 + y2) / 2;
      body.push(text(cx, my - 9, L.label, { size: 15.5, weight: 700, fill: T[L.tone].text }));
      body.push(text(cx, my + 12, L.sub, { size: 13, weight: 500, fill: C.muted }));
      body.push(`<path d="M${(cx + (w1 + w2) / 4 + 10).toFixed(1)},${my} H${458}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="3 4"/>`);
      body.push(text(466, my - 9, L.what, { size: 13.5, weight: 700, fill: T[L.tone].text, anchor: 'start' }));
      body.push(text(466, my + 12, L.use, { size: 13, weight: 500, fill: C.muted, anchor: 'start' }));
    });
    const axX = 30;
    body.push(arrow([axX, top + 3 * lh - 8, axX, top + 4], { color: C.amber, width: 2.2 }));
    body.push(text(axX + 12, top + 10, 'cost + trust', { size: 12.5, weight: 700, fill: C.amber, anchor: 'start', middle: false }));
    body.push(text(axX + 12, top + 26, 'per check', { size: 12.5, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
    body.push(text(axX - 6, top + 3 * lh + 14, 'more volume + speed at the base', { size: 12.5, weight: 700, fill: C.green, anchor: 'start', middle: false }));
    body.push(text(w / 2, h - 22, 'Lots of code checks at the base, fewer judge calls, a little human review on top.', { size: 13, weight: 500, fill: C.muted }));
    return {
      w,
      h,
      title: 'The eval pyramid: cost and trust',
      desc: 'A three-layer pyramid. The wide base is cheap, fast, deterministic code-based checks; the middle is scalable LLM-as-judge grading that must be calibrated against humans; the narrow top is slow, expensive human review that provides ground truth.',
      body,
    };
  },

  'eval-trace-waterfall'() {
    const w = 700;
    const x0 = 150;
    const x1 = 600;
    const px = (t) => x0 + ((x1 - x0) * t) / 3;
    const axisY = 44;
    const rows = [
      { name: 'POST /ask', kind: 'root', s: 0, e: 3.0, dur: '3.0 s', tone: 'blue' },
      { name: 'retrieve', kind: 'retrieval', s: 0, e: 0.1, dur: '0.1 s', tone: 'green' },
      { name: 'LLM (plan)', kind: 'llm', s: 0.1, e: 0.7, dur: '0.6 s', tone: 'violet' },
      { name: 'get_order', kind: 'tool', s: 0.7, e: 0.9, dur: '0.2 s', tone: 'indigo' },
      { name: 'LLM (answer)', kind: 'llm', s: 0.9, e: 3.0, dur: '2.1 s', tone: 'violet' },
    ];
    const rh = 30;
    const gap = 16;
    const y0 = axisY + 26;
    const body = [];
    const bottom = y0 + rows.length * (rh + gap) - gap;
    for (let i = 0; i <= 6; i++) {
      const t = i * 0.5;
      const x = px(t);
      body.push(`<path d="M${x},${axisY + 6} V${bottom + 8}" stroke="#e2e8f0" stroke-width="1.2"${i ? ' stroke-dasharray="4 4"' : ''}/>`);
      body.push(`<path d="M${x},${axisY} V${axisY + 6}" stroke="${C.line}" stroke-width="1.5"/>`);
      body.push(text(x, axisY - 10, `${t.toFixed(1)}s`, { size: 12.5, weight: 600, fill: C.muted }));
    }
    body.push(`<path d="M${x0},${axisY} H${x1}" stroke="${C.line}" stroke-width="1.5"/>`);
    body.push(text(x0 - 30, axisY - 10, 'time', { size: 12.5, weight: 700, fill: C.muted, anchor: 'end' }));
    body.push(text(x1 + 22, axisY - 10, 'duration', { size: 12.5, weight: 700, fill: C.muted, anchor: 'start' }));
    rows.forEach((r, i) => {
      const y = y0 + i * (rh + gap);
      const c = T[r.tone];
      body.push(text(x0 - 14, y + rh / 2, r.name, { size: 14.5, weight: i ? 600 : 700, fill: c.text, anchor: 'end' }));
      const bx = px(r.s);
      const bw = Math.max(6, px(r.e) - bx);
      body.push(`<rect x="${bx.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${rh}" rx="6" fill="${c.stroke}" opacity="${i ? 0.9 : 0.28}"/>`);
      if (!i) body.push(`<rect x="${bx.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${rh}" rx="6" fill="none" stroke="${c.stroke}" stroke-width="2"/>`);
      body.push(text(x1 + 22, y + rh / 2, r.dur, { size: 14, weight: 700, fill: C.ink, anchor: 'start' }));
    });
    const ttft = px(0.9 + 0.78);
    const yl = y0 + 4 * (rh + gap);
    body.push(`<path d="M${ttft},${yl - 6} V${yl + rh + 6}" stroke="#ffffff" stroke-width="3"/>`);
    body.push(`<path d="M${ttft},${yl - 6} V${yl + rh + 6}" stroke="${C.amber}" stroke-width="2"/>`);
    body.push(pill(ttft, yl + rh + 22, 'first token at 1.68 s (TTFT 780 ms)', { size: 12.5, color: T.amber.text, bg: T.amber.fill, border: T.amber.stroke }));
    const h = yl + rh + 86;
    body.push(note(24, h - 22, 'Read it left to right: the final LLM call is 2.1 of the 3.0 seconds, so optimise there first.', { size: 13 }));
    return {
      w,
      h,
      title: 'One trace as a waterfall',
      desc: 'A Gantt-style timeline from 0 to 3 seconds. The root POST /ask span lasts 3.0 s; inside it retrieve takes 0.1 s, the planning LLM call 0.6 s, the get_order tool 0.2 s and the answering LLM call 2.1 s, with its first token at about 1.68 s.',
      body,
    };
  },

  'eval-span-tree'() {
    const w = 700;
    const body = [];
    const rootY = 18;
    const rootH = 58;
    body.push(box(20, rootY, w - 40, rootH, '', { tone: 'blue' }));
    body.push(text(40, rootY + 22, 'trace 7f3a · POST /ask', { size: 15.5, weight: 700, fill: T.blue.text, anchor: 'start', middle: false, mono: true }));
    body.push(text(40, rootY + 44, 'user=u_9f2e · tenant=acme · 3.0 s · $0.0063', { size: 13, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
    const spans = [
      { name: 'retrieve', meta: 'hybrid · 100 ms', attrs: '50 docs\ntop kb-1042:3 (0.92)', tone: 'green' },
      { name: 'llm.chat', meta: 'main-model · 600 ms', attrs: 'in=1,850 out=40 tok\ndecides: call get_order', tone: 'violet' },
      { name: 'tool.get_order', meta: 'orders-api · 200 ms', attrs: 'args={"id":"A123"}\nstatus=ok', tone: 'indigo' },
      { name: 'llm.chat', meta: 'main-model · 2.1 s', attrs: 'in=4,610 out=287 tok\nTTFT 780 ms · finish=stop', tone: 'violet' },
      { name: 'guardrail.out', meta: 'rules · 2 ms', attrs: 'pii=pass\ncitations=valid', tone: 'amber' },
    ];
    const trunkX = 44;
    const bx = 72;
    const bw = 236;
    const bh = 50;
    const gap = 14;
    const y0 = rootY + rootH + 22;
    spans.forEach((s, i) => {
      const y = y0 + i * (bh + gap);
      const c = T[s.tone];
      body.push(`<path d="M${trunkX},${y + bh / 2} H${bx - 2}" stroke="#94a3b8" stroke-width="2"/>`);
      body.push(box(bx, y, bw, bh, '', { tone: s.tone, r: 10 }));
      body.push(text(bx + 14, y + 21, s.name, { size: 14.5, weight: 700, fill: c.text, anchor: 'start', middle: false, mono: true }));
      body.push(text(bx + 14, y + 40, s.meta, { size: 13, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
      body.push(text(bx + bw + 22, y + bh / 2, s.attrs, { size: 13, weight: 500, fill: C.ink, anchor: 'start', lh: 1.35 }));
    });
    const lastY = y0 + 4 * (bh + gap) + bh / 2;
    body.push(`<path d="M${trunkX},${rootY + rootH} V${lastY}" stroke="#94a3b8" stroke-width="2"/>`);
    const fy = y0 + spans.length * (bh + gap) + 10;
    body.push(box(20, fy, w - 40, 58, '', { tone: 'rose', dashed: true }));
    body.push(text(40, fy + 22, 'Attached to the same trace ID', { size: 14, weight: 700, fill: T.rose.text, anchor: 'start', middle: false }));
    body.push(text(40, fy + 44, 'prompt=support-v14 · feedback: thumbs_down "wrong product" · faithfulness=FAIL', { size: 13, weight: 500, fill: C.ink, anchor: 'start', middle: false }));
    return {
      w,
      h: fy + 58 + 20,
      title: 'The same trace as a span tree with attributes',
      desc: 'Root span trace 7f3a POST /ask (user u_9f2e, tenant acme, 3.0 s, $0.0063) with five child spans: retrieve, llm.chat that decides to call get_order, tool.get_order, the answering llm.chat with token counts and TTFT, and an output guardrail. Prompt version, a thumbs-down and a failed faithfulness score are attached to the same trace ID.',
      body,
    };
  },

  'eval-feedback-loop'() {
    const w = 700;
    const h = 470;
    const items = [
      { label: 'Production traffic', sub: 'real users', tone: 'blue' },
      { label: 'Traces + feedback', sub: 'spans, thumbs, scores', tone: 'indigo' },
      { label: 'Triage', sub: 'low scores, bad votes, new clusters', tone: 'amber' },
      { label: 'Label + add to golden set', sub: 'new eval rows', tone: 'green' },
      { label: 'Fix', sub: 'prompt, docs or model', tone: 'violet' },
      { label: 'Ship if gates pass', sub: 'eval suite in CI', tone: 'teal' },
    ];
    const cx = w / 2;
    const cy = 236;
    return {
      w,
      h,
      title: 'Closing the loop from production back to evals',
      desc: 'A cycle: production traffic produces traces and feedback, triage finds low scores, bad votes and new topic clusters, those cases are labelled and added to the golden dataset, the team fixes the prompt, docs or model, and ships only if the eval gates pass, which returns to production.',
      body: [
        cycle({ items, cx, cy, rx: 245, ry: 178, bw: 172, bh: 66, start: -120 }),
        text(cx, cy - 10, 'PRODUCTION', { size: 15, weight: 800, fill: C.ink }),
        text(cx, cy + 10, 'FEEDBACK LOOP', { size: 15, weight: 800, fill: C.ink }),
        text(cx, cy + 34, 'bad traces → new evals', { size: 13, weight: 500, fill: C.muted }),
      ],
    };
  },

  'eval-rag-triad'() {
    const tag = (cx, cy, s, tone) => pill(cx, cy, s, { size: 13, weight: 650, color: T[tone].text, bg: T[tone].fill, border: T[tone].stroke });
    const line = (pts, color, dashed) => arrow(pts, { color, head: false, width: 2.5, dashed });
    return {
      w: 680,
      h: 430,
      title: 'What each RAG metric measures',
      desc: 'Question, retrieved context and answer form a triangle. Context recall and precision check the question-to-context edge (retriever). Faithfulness checks the context-to-answer edge and answer relevance the question-to-answer edge (generator). Correctness compares the answer with a reference answer.',
      body: [
        line([270, 90, 150, 230], C.green),
        line([410, 90, 530, 230], C.violet),
        line([230, 260, 450, 260], C.violet),
        line([550, 290, 550, 350], C.muted, true),
        box(240, 30, 200, 60, 'Question', { tone: 'client', sub: 'what the user asked', size: 15.5, subSize: 13 }),
        box(30, 230, 200, 60, 'Retrieved context', { tone: 'green', sub: 'top-k chunks', size: 15.5, subSize: 13 }),
        box(450, 230, 200, 60, 'Answer', { tone: 'violet', sub: 'LLM output', size: 15.5, subSize: 13 }),
        box(450, 350, 200, 60, 'Reference answer', { tone: 'slate', sub: 'from the golden set', size: 15.5, subSize: 13, dashed: true }),
        tag(122, 150, 'context recall\n+ precision', 'green'),
        tag(568, 150, 'answer\nrelevance', 'violet'),
        tag(340, 238, 'faithfulness', 'violet'),
        tag(608, 320, 'correctness', 'slate'),
        text(122, 188, 'retriever', { size: 12.5, weight: 800, fill: C.green }),
        text(568, 188, 'generator', { size: 12.5, weight: 800, fill: C.violet }),
        note(30, 336, 'Low context recall → fix retrieval.\nGood recall but low faithfulness\n→ fix generation.', { size: 13.5 }),
      ],
    };
  },
};
