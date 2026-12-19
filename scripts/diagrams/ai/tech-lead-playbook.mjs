import { C, flow, hbars, note } from '../flow.mjs';
import { T, arrow, box, markerId, text } from '../lib.mjs';

const vtext = (x, y, s, o) => text(x, y, s, o).replace('<text ', `<text transform="rotate(-90 ${x} ${y})" `);

export default {
  'lead-matrix'() {
    const x0 = 92;
    const y0 = 24;
    const qw = 270;
    const qh = 178;
    const quads = [
      { col: 0, row: 0, tone: 'amber', title: 'INVEST AND DE-RISK', items: ['autonomous refunds', 'text-to-SQL for executives'], tip: 'spike first, max one bet' },
      { col: 1, row: 0, tone: 'green', title: 'DO NOW', items: ['support reply drafts', 'invoice extraction'], tip: 'start here: pick 1–2' },
      { col: 0, row: 1, tone: 'rose', title: 'AVOID', items: ['CV screening without\ncompliance work'], tip: '' },
      { col: 1, row: 1, tone: 'blue', title: 'QUICK WINS', items: ['meeting summaries'], tip: 'often cheaper to buy' },
    ];
    const body = [];
    for (const q of quads) {
      const c = T[q.tone];
      const x = x0 + q.col * qw;
      const y = y0 + q.row * qh;
      body.push(`<rect x="${x}" y="${y}" width="${qw}" height="${qh}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
      body.push(text(x + 18, y + 30, q.title, { size: 15.5, weight: 800, fill: c.text, anchor: 'start', middle: false }));
      let iy = y + 64;
      for (const it of q.items) {
        const lines = it.split('\n').length;
        body.push(`<circle cx="${x + 26}" cy="${iy}" r="5.5" fill="${c.stroke}"/>`);
        body.push(text(x + 40, iy + 5, it, { size: 14.5, weight: 600, fill: C.ink, anchor: 'start', middle: false }));
        iy += 30 + (lines - 1) * 19;
      }
      if (q.tip) body.push(text(x + 18, y + qh - 20, q.tip, { size: 13.5, weight: 600, fill: C.muted, anchor: 'start', middle: false, italic: true }));
    }
    const right = x0 + 2 * qw;
    const bottom = y0 + 2 * qh;
    body.push(arrow([x0 - 26, bottom, x0 - 26, y0 - 2], { color: '#334155', width: 2.5 }));
    body.push(vtext(x0 - 44, y0 + qh, 'VALUE', { size: 14, weight: 800, fill: '#334155' }));
    body.push(text(x0 - 34, y0 + qh / 2, 'high', { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
    body.push(text(x0 - 34, y0 + qh * 1.5, 'low', { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
    body.push(arrow([x0, bottom + 24, right + 2, bottom + 24], { color: '#334155', width: 2.5 }));
    body.push(text(x0 + qw / 2, bottom + 44, 'low', { size: 12.5, weight: 600, fill: C.muted }));
    body.push(text(x0 + qw * 1.5, bottom + 44, 'high', { size: 12.5, weight: 600, fill: C.muted }));
    body.push(text(x0 + qw, bottom + 66, 'FEASIBILITY', { size: 14, weight: 800, fill: '#334155' }));
    body.push(text(x0 + qw, bottom + 86, 'data ready, error tolerance, easy integration, low risk', { size: 13, weight: 500, fill: C.muted }));
    return {
      w: right + 24,
      h: bottom + 104,
      title: 'Prioritising AI use cases: value x feasibility',
      desc: 'A 2x2 chart with feasibility on the x-axis and value on the y-axis. High value and high feasibility: do now (support reply drafts, invoice extraction). High value, low feasibility: invest and de-risk (autonomous refunds, text-to-SQL for executives). Low value, high feasibility: quick wins (meeting summaries). Low value, low feasibility: avoid (CV screening without compliance work).',
      body,
    };
  },

  'lead-ladder'() {
    return flow({
      title: 'Build vs buy vs fine-tune: a decision ladder',
      desc: 'If the capability is a commodity, buy a product. Otherwise build on a hosted model API. Fine-tune or distil only when evals plateau on format or style or cost is too high at volume. Self-host open weights only when data cannot leave your VPC or volume is very high and steady.',
      colW: 290,
      rowH: 62,
      gapX: 56,
      gapY: 70,
      right: 10,
      nodes: {
        q: { c: 0, r: 0, label: 'Commodity, not your edge?', tone: 'amber' },
        buy: { c: 1, r: 0, w: 230, label: 'BUY a product', sub: 'pilot on your data, check exit terms', tone: 'green' },
        build: { c: 0, r: 1, label: 'BUILD on a hosted model API', sub: 'prompt first, then RAG, then tools', tone: 'service' },
        ft: { c: 0, r: 2, label: 'FINE-TUNE or distil small', sub: 'needs 1k+ labelled examples and evals', tone: 'violet' },
        self: { c: 0, r: 3, label: 'SELF-HOST open weights', sub: 'you now own GPUs, upgrades, on-call', tone: 'orange' },
      },
      edges: [
        ['q', 'buy', { label: 'yes', color: C.green }],
        ['q', 'build', { label: 'no' }],
        ['build', 'ft', { label: 'evals plateau on format/style,\nor cost too high at volume', color: C.amber }],
        ['ft', 'self', { label: 'data cannot leave your VPC,\nor very high steady volume', color: C.amber }],
      ],
      extra: (p) => {
        const x = p.buy.cx;
        return [
          arrow([x, p.build.t, x, p.self.b], { color: C.red, width: 3 }),
          vtext(x + 18, (p.build.t + p.self.b) / 2, 'more cost, effort and ownership', { size: 13.5, weight: 700, fill: C.red }),
          note(p.self.l, p.self.b + 34, 'Climb one rung only when evals or numbers force you to.', { size: 13.5, weight: 600 }),
        ];
      },
      bottom: 26,
    });
  },

  'lead-phases'() {
    const gate = (label) => ({ label, color: C.amber });
    return flow({
      title: 'Phases with exit gates and a kill option',
      desc: 'Discovery (1 to 2 weeks), POC (2 to 6 weeks, 100 to 300 examples), pilot (6 to 12 weeks, 100 to 500 real users), GA (staged 10, 50, 100 percent) and operate. Exit gates sit between POC, pilot, GA and operate; POC and pilot can end in kill or pivot, which counts as a win for the process.',
      colW: 300,
      rowH: 56,
      gapX: 70,
      gapY: 40,
      nodes: {
        d: { c: 0, r: 0, label: 'Discovery · 1–2 weeks', sub: 'use case, metric', tone: 'client' },
        poc: { c: 0, r: 1, label: 'POC · 2–6 weeks', sub: '100–300 examples', tone: 'service' },
        pilot: { c: 0, r: 2, label: 'Pilot · 6–12 weeks', sub: '100–500 real users', tone: 'service' },
        ga: { c: 0, r: 3, label: 'GA', sub: 'staged rollout 10% → 50% → 100%', tone: 'green' },
        op: { c: 0, r: 4, label: 'Operate', sub: 'evals, model upgrades, cost', tone: 'green' },
        kill: { c: 1, r: 1.5, w: 210, label: 'Kill or pivot', sub: 'counts as a win for the process', tone: 'bad', dashed: true },
      },
      edges: [
        ['d', 'poc'],
        ['poc', 'pilot', gate('POC exit gate')],
        ['pilot', 'ga', gate('pilot exit gate')],
        ['ga', 'op', gate('GA exit gate')],
        ['poc', 'kill', { color: C.red, dashed: true }],
        ['pilot', 'kill', { color: C.red, dashed: true }],
      ],
      extra: (p) => [note(p.kill.l, p.kill.b + 40, 'Write the exit criteria\nbefore the phase starts.\nTime-box every phase.', { size: 13.5 })],
    });
  },

  'lead-eval-loop'() {
    const cx = 320;
    const cy = 248;
    const rx = 215;
    const ry = 168;
    const bw = 178;
    const bh = 70;
    const nodes = [
      ['Golden set', '50–200 real examples', 'db', -90],
      ['Change', 'prompt, model, RAG', 'service', -20],
      ['CI eval run', 'scores + cost on the PR', 'amber', 50],
      ['Canary', '+ online metrics', 'teal', 130],
      ['Error analysis', 'weekly: read 50 failures,\ncluster, add to the set', 'orange', 200],
    ];
    const rad = (d) => (d * Math.PI) / 180;
    const pt = (d) => [cx + rx * Math.cos(rad(d)), cy + ry * Math.sin(rad(d))];
    const body = [];
    const id = markerId('#475569');
    nodes.forEach((n, i) => {
      const a = n[3] + 23;
      const b = nodes[(i + 1) % nodes.length][3] - 23 + (i === nodes.length - 1 ? 360 : 0);
      const [x1, y1] = pt(a);
      const [x2, y2] = pt(b);
      body.push(
        `<path d="M${x1.toFixed(1)},${y1.toFixed(1)} A${rx},${ry} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="#475569" stroke-width="2.5" marker-end="url(#${id})"/>`,
      );
    });
    nodes.forEach(([label, sub, tone, d]) => {
      const [x, y] = pt(d);
      body.push(box(x - bw / 2, y - bh / 2, bw, bh, label, { tone, sub, size: 15.5, subSize: 13 }));
    });
    body.push(text(cx, cy - 12, 'Eval-driven', { size: 17, weight: 800, fill: '#334155' }));
    body.push(text(cx, cy + 12, 'development', { size: 17, weight: 800, fill: '#334155' }));
    body.push(text(cx, cy + 38, 'like TDD for prompts', { size: 13.5, weight: 500, fill: C.muted, italic: true }));
    return {
      w: 640,
      h: cy + ry + bh / 2 + 22,
      title: 'The core loop of AI engineering',
      desc: 'A cycle: golden set of 50 to 200 real examples, change the prompt, model or RAG, CI eval run with scores and cost on the PR, canary with online metrics, weekly error analysis that reads 50 failures, clusters them and adds them to the golden set, and round again.',
      body,
    };
  },

  'lead-roi'() {
    const rows = [
      { label: '20% containment', value: 37, display: '~37 months', tone: 'rose' },
      { label: '35% containment', value: 4.4, display: '~4.4 months', tone: 'amber' },
      { label: '50% containment', value: 2.3, display: '~2.3 months', tone: 'green' },
    ];
    const bars = hbars(rows, { x: 20, y: 54, labelW: 170, barW: 330, h: 34, gap: 16, size: 14.5 });
    return {
      w: 640,
      h: bars.bottom + 62,
      title: 'ROI payback depends on the real resolution rate',
      desc: 'Payback on a $450k build for the support assistant example: about 37 months at 20 percent containment, 4.4 months at 35 percent and 2.3 months at 50 percent.',
      body: [
        text(20, 28, 'Payback on a $450k build (support assistant example)', { size: 15, weight: 700, fill: C.ink, anchor: 'start', middle: false }),
        bars.body,
        note(20, bars.bottom + 34, 'One assumption moves payback from 3 years to 2 months: measure resolution\nhonestly (no re-contact in 7 days), not "chat ended".', { size: 13 }),
      ],
    };
  },
};

