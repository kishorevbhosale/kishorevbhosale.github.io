import { C, flow, heading, note, wrap } from '../flow.mjs';
import { T, arrow, box, pill, text } from '../lib.mjs';

/** Run flow once to learn node geometry, then again with edges computed from it. */
const twoPass = (o, mkEdges) => {
  const first = flow({ ...o, edges: [] });
  return flow({ ...o, edges: mkEdges(first.pos) });
};

export default {
  'agentic-spectrum'() {
    const steps = [
      ['Single call', '+ RAG', 'green'],
      ['Workflow', 'chain / router', 'teal'],
      ['Workflow', '+ one agent', 'blue'],
      ['Single agent', 'ReAct loop', 'violet'],
      ['Multi-agent', 'system', 'violet'],
    ];
    const bw = 124;
    const bh = 74;
    const pitch = 136;
    const x0 = 24;
    const yOf = (i) => 214 - i * 36;
    const body = [];
    const cx = (i) => x0 + i * pitch + bw / 2;
    const slope = 36 / pitch;
    const lineY = (x) => yOf(0) - 40 - (x - cx(0)) * slope;
    body.push(note(x0, 40, 'Move up a step only when evals prove\nthe simpler design fails.', { size: 13.5 }));
    body.push(arrow([cx(0), lineY(cx(0)), cx(4) - 50, lineY(cx(4) - 50)], { color: '#94a3b8', dashed: true }));
    const px = cx(1) + 68;
    body.push(pill(px, lineY(px), 'more autonomy · cost · risk', { size: 12.5 }));
    steps.forEach(([label, sub, tone], i) => {
      body.push(box(x0 + i * pitch, yOf(i), bw, bh, label, { tone, sub, size: 15, stack: i === 4 }));
    });
    const barY = yOf(0) + bh + 26;
    const right = x0 + 4 * pitch + bw;
    body.push(
      `<defs><linearGradient id="agSpec" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#10b981"/><stop offset="0.5" stop-color="#6366f1"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>`,
      `<rect x="${x0}" y="${barY}" width="${right - x0}" height="10" rx="5" fill="url(#agSpec)"/>`,
    );
    body.push(heading(x0, barY + 32, 'CODE DECIDES', { color: C.green }));
    body.push(heading(right, barY + 32, 'MODEL DECIDES', { color: C.violet, anchor: 'end' }));
    body.push(note(x0, barY + 52, 'cheap · testable · predictable', { size: 13 }));
    body.push(note(right, barY + 52, 'flexible · costly · hard to verify', { size: 13, anchor: 'end' }));
    return {
      w: right + 24,
      h: barY + 70,
      title: 'The autonomy spectrum: where does control flow live?',
      desc: 'Five steps from left to right: single LLM call plus RAG, workflow chain or router, workflow with one agent, single ReAct agent, multi-agent system. Moving right gives the model more control: more flexible but costlier and harder to verify.',
      body,
    };
  },

  'agentic-compound'() {
    const W = 700;
    const px0 = 70;
    const px1 = 590;
    const py0 = 290;
    const py1 = 40;
    const X = (n) => px0 + ((n - 1) / 19) * (px1 - px0);
    const Y = (v) => py0 - v * (py0 - py1);
    const body = [];
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => {
      body.push(`<path d="M${px0},${Y(v)} H${px1}" stroke="#e2e8f0" stroke-width="1"/>`);
      body.push(text(px0 - 10, Y(v), `${v * 100}%`, { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
    });
    [1, 5, 10, 15, 20].forEach((n) => body.push(text(X(n), py0 + 20, String(n), { size: 12.5, weight: 600, fill: C.muted })));
    body.push(`<path d="M${px0},${py1 - 8} V${py0} H${px1 + 6}" stroke="#94a3b8" stroke-width="1.5" fill="none"/>`);
    body.push(text((px0 + px1) / 2, py0 + 44, 'number of LLM steps in a row', { size: 13.5, weight: 650, fill: C.ink }));
    body.push(
      text(22, (py0 + py1) / 2, 'end-to-end success', { size: 13.5, weight: 650, fill: C.ink }).replace('<text ', `<text transform="rotate(-90 22 ${(py0 + py1) / 2})" `),
    );
    const curves = [
      [0.99, T.green.stroke, '99% per step'],
      [0.95, T.amber.stroke, '95% per step'],
      [0.9, T.rose.stroke, '90% per step'],
    ];
    for (const [p, color, label] of curves) {
      const pts = [];
      for (let n = 1; n <= 20; n += 0.5) pts.push(`${X(n).toFixed(1)},${Y(p ** n).toFixed(1)}`);
      body.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`);
      body.push(text(px1 + 10, Y(p ** 20), `${label}\n→ ${Math.round(p ** 20 * 100)}% at 20`, { size: 12.5, weight: 650, fill: color, anchor: 'start' }));
    }
    const mx = X(10);
    const my = Y(0.95 ** 10);
    body.push(`<path d="M${mx},${my} V${py0}" stroke="${T.amber.stroke}" stroke-width="1.5" stroke-dasharray="4 4"/>`);
    body.push(`<circle cx="${mx}" cy="${my}" r="6" fill="#ffffff" stroke="${T.amber.stroke}" stroke-width="3"/>`);
    body.push(pill(mx + 104, my - 30, '10 steps at 95% ≈ 60%', { size: 13, color: T.amber.text, bg: T.amber.fill, border: T.amber.stroke }));
    return {
      w: W,
      h: py0 + 62,
      title: 'Reliability compounds: success = p to the power n',
      desc: 'End-to-end success falls as steps are chained. At 99% per step, 20 steps still succeed 82% of the time; at 95% per step, 10 steps succeed about 60%; at 90% per step, 20 steps succeed only 12%.',
      body,
    };
  },

  'agentic-chain'() {
    return flow({
      title: 'Prompt chain with a gate',
      desc: 'Input goes to LLM 1 which writes an outline. A code gate checks it: if valid, LLM 2 drafts and LLM 3 translates to produce the output; if not, it retries LLM 1 with feedback or stops early.',
      colW: 180,
      rowH: 60,
      gapX: 56,
      gapY: 50,
      top: 54,
      nodes: {
        in: { c: 0, r: 0, w: 130, label: 'Input', tone: 'client' },
        l1: { c: 1, r: 0, label: 'LLM 1', sub: 'write outline', tone: 'violet' },
        gate: { c: 2, r: 0, shape: 'diamond', w: 160, h: 86, label: 'Gate:\nvalid?', nowrap: true, tone: 'amber' },
        l2: { c: 2, r: 1, label: 'LLM 2', sub: 'write draft', tone: 'violet' },
        l3: { c: 1, r: 1, label: 'LLM 3', sub: 'translate', tone: 'violet' },
        out: { c: 0, r: 1, w: 130, label: 'Output', tone: 'green' },
      },
      edges: [
        ['in', 'l1'],
        ['l1', 'gate'],
        ['gate', 'l2', { label: 'yes', color: C.green }],
        ['l2', 'l3'],
        ['l3', 'out'],
        ['gate', 'l1', { from: 't', to: 't', label: 'no: retry with feedback,\nor stop early', color: C.red, dashed: true, out: 30 }],
      ],
      extra: (p) => [note(p.out.l, p.out.b + 34, 'A gate is cheap code: schema check, regex, rule or a tiny classifier.', { size: 13 })],
      bottom: 20,
    });
  },

  'agentic-routing'() {
    const dests = [
      ['billing', 'Billing chain', 'small model + tools', 'indigo'],
      ['technical', 'Tech agent', 'large model + logs, KB', 'violet'],
      ['refund', 'Refund workflow', 'approval above limit', 'indigo'],
      ['unclear', 'Human queue', 'low confidence', 'slate'],
    ];
    const nodes = {
      t: { c: 1.5, r: 0, w: 200, dy: 26, label: 'Support ticket', tone: 'client' },
      rt: { c: 1.5, r: 1, w: 300, label: 'Router', sub: 'LLM or classifier → route + confidence', tone: 'amber' },
    };
    dests.forEach(([, label, sub, tone], i) => (nodes[`d${i}`] = { c: i, r: 2, label, sub, tone, size: 14.5, h: 74 }));
    return twoPass(
      {
        title: 'Router dispatching support tickets',
        desc: 'A support ticket goes to a router (LLM or classifier) that picks a route: billing to a billing chain, technical to a tech agent, refund to a refund workflow with approval above a limit, and unclear or low-confidence tickets to a human queue.',
        nodes,
        colW: 156,
        rowH: 56,
        gapX: 14,
        gapY: 80,
        top: -26,
        extra: (p) => [note(p.d0.l, p.d0.b + 32, 'Always keep a fallback route for unknown or low-confidence input.', { size: 13 })],
        bottom: 18,
      },
      (p) => [
        ['t', 'rt'],
        ...dests.map(([route], i) => ['rt', `d${i}`, { from: 'b', to: 't', mid: p.rt.b + 20, label: route, lx: p[`d${i}`].cx, ly: p[`d${i}`].t - 28, color: i === 3 ? C.muted : C.line }]),
      ],
    );
  },

  'agentic-parallel'() {
    const nodes = {
      sin: { c: 0, r: 1, w: 110, label: 'Input', tone: 'client' },
      s1: { c: 1, r: 0, label: 'LLM: answer the user', tone: 'violet', size: 14.5 },
      s2: { c: 1, r: 1, label: 'LLM: policy check', tone: 'violet', size: 14.5 },
      s3: { c: 1, r: 2, label: 'LLM: PII scan', tone: 'violet', size: 14.5 },
      sag: { c: 2, r: 1, label: 'Aggregator (code)', sub: 'merge → output', tone: 'indigo', size: 15 },
      vin: { c: 0, r: 4.8, w: 110, label: 'Code diff', tone: 'client' },
      v1: { c: 1, r: 3.8, label: 'Reviewer prompt A', tone: 'violet', size: 14.5 },
      v2: { c: 1, r: 4.8, label: 'Reviewer prompt B', tone: 'violet', size: 14.5 },
      v3: { c: 1, r: 5.8, label: 'Reviewer prompt C', tone: 'violet', size: 14.5 },
      vag: { c: 2, r: 4.8, label: 'Flag if 2 of 3 agree', sub: 'vote → output', tone: 'amber', size: 15 },
    };
    const edges = [];
    for (const [a, bs, z] of [
      ['sin', ['s1', 's2', 's3'], 'sag'],
      ['vin', ['v1', 'v2', 'v3'], 'vag'],
    ]) {
      bs.forEach((b) => {
        edges.push([a, b, { from: 'r', to: 'l' }]);
        edges.push([b, z, { from: 'r', to: 'l' }]);
      });
    }
    return flow({
      title: 'Fan-out and fan-in: sectioning and voting',
      desc: 'Sectioning: one input fans out to three different LLM calls (answer, policy check, PII scan) whose results a code aggregator merges. Voting: a code diff goes to three reviewer prompts and is flagged if 2 of 3 agree.',
      nodes,
      edges,
      colW: 180,
      rowH: 44,
      gapX: 46,
      gapY: 14,
      top: 22,
      groups: [
        { ids: ['sin', 's1', 's2', 's3', 'sag'], label: 'SECTIONING · different, independent subtasks', tone: 'indigo' },
        { ids: ['vin', 'v1', 'v2', 'v3', 'vag'], label: 'VOTING · same task N times, then aggregate', tone: 'amber' },
      ],
      extra: (p) => [note(p.vin.l - 16, p.v3.b + 46, 'Latency = slowest branch. Cost = sum of all branches.', { size: 13.5, weight: 650 })],
      bottom: 30,
    });
  },

  'agentic-orchestrator'() {
    return flow({
      title: 'Orchestrator-workers',
      desc: 'A task goes to an orchestrator LLM that plans subtasks for this specific input and hands them to workers 1 to N, each with its own brief, tools and context. A synthesizer merges the results into the final result or triggers another round.',
      colW: 180,
      rowH: 56,
      gapX: 30,
      gapY: 40,
      right: 20,
      nodes: {
        task: { c: 1, r: 0, w: 160, label: 'Task', tone: 'client' },
        orc: { c: 1, r: 1, w: 260, label: 'Orchestrator LLM', sub: 'plans subtasks for this input', tone: 'violet' },
        w1: { c: 0, r: 2, label: 'Worker 1', sub: 'own brief, tools, context', tone: 'indigo' },
        w2: { c: 1, r: 2, label: 'Worker 2', sub: 'own brief, tools, context', tone: 'indigo' },
        wn: { c: 2, r: 2, label: 'Worker N', sub: 'own brief, tools, context', tone: 'indigo', dashed: true },
        syn: { c: 1, r: 3, w: 260, label: 'Synthesizer', sub: 'merges worker results', tone: 'violet' },
        res: { c: 1, r: 4, w: 160, label: 'Result', tone: 'green' },
      },
      edges: [
        ['task', 'orc'],
        ['orc', 'w1', { from: 'b', to: 't' }],
        ['orc', 'w2', { from: 'b', to: 't' }],
        ['orc', 'wn', { from: 'b', to: 't' }],
        ['w1', 'syn', { from: 'b', to: 't', to_off: -70 }],
        ['w2', 'syn', { from: 'b', to: 't' }],
        ['wn', 'syn', { from: 'b', to: 't', to_off: 70 }],
        ['syn', 'res'],
        ['syn', 'orc', { from: 'r', to: 'r', out: 212, color: C.orange, dashed: true, label: 'another\nround' }],
      ],
      extra: (p) => [note(p.w1.l, p.res.b + 34, 'A brief = objective, scope, tools, output format, budget, what not to do.', { size: 13 })],
      bottom: 20,
    });
  },

  'agentic-evaluator'() {
    return flow({
      title: 'Evaluator-optimizer: generate, evaluate, revise',
      desc: 'A task goes to a generator LLM that writes a draft. An evaluator (tests or rubric) checks it: on pass the output is returned, on fail specific feedback goes back to the generator. Stop after 2 to 4 rounds and return the best-scoring draft.',
      colW: 170,
      rowH: 60,
      gapX: 64,
      gapY: 50,
      top: 46,
      nodes: {
        task: { c: 0, r: 0, w: 120, label: 'Task', tone: 'client' },
        gen: { c: 1, r: 0, label: 'Generator LLM', sub: 'writes a draft', tone: 'violet' },
        ev: { c: 2, r: 0, label: 'Evaluator', sub: 'tests / rubric', tone: 'amber' },
        out: { c: 2, r: 1, label: 'Output', sub: 'best-scoring draft', tone: 'green' },
      },
      edges: [
        ['task', 'gen'],
        ['gen', 'ev'],
        ['ev', 'out', { label: 'pass', color: C.green }],
        ['ev', 'gen', { from: 't', to: 't', out: 30, label: 'fail + specific feedback', color: C.red, dashed: true }],
      ],
      extra: (p) => [note(p.task.l, p.out.cy - 10, 'Stop after 2–4 rounds.\nReturn the best-scoring draft, not the last.', { size: 13.5 })],
    });
  },

  'agentic-supervisor'() {
    return flow({
      title: 'Supervisor: control always returns to the centre',
      desc: 'The user talks only to the supervisor agent. The supervisor calls billing, shipping and returns agents like tools, and every result comes back up to it.',
      colW: 180,
      rowH: 60,
      gapX: 30,
      gapY: 64,
      nodes: {
        user: { c: 0, r: 0, w: 130, label: 'User', tone: 'client' },
        sup: { c: 1, r: 0, w: 220, label: 'Supervisor agent', sub: 'one voice, one control point', tone: 'indigo' },
        a1: { c: 0, r: 1, label: 'Billing agent', tone: 'teal' },
        a2: { c: 1, r: 1, label: 'Shipping agent', tone: 'teal' },
        a3: { c: 2, r: 1, label: 'Returns agent', tone: 'teal' },
      },
      edges: [
        ['user', 'sup', { both: true }],
        ['sup', 'a1', { from: 'b', to: 't', both: true }],
        ['sup', 'a2', { from: 'b', to: 't', both: true }],
        ['sup', 'a3', { from: 'b', to: 't', both: true }],
      ],
      extra: (p) => [note(p.sup.r + 18, p.sup.cy - 8, 'calls them like tools:\nask_billing(q) → result', { size: 13 })],
    });
  },

  'agentic-hierarchy'() {
    const leaf = (c, label) => ({ c, r: 2, label, sub: 'specialist agent', tone: 'teal', size: 15 });
    return flow({
      title: 'Two-level hierarchy of supervisors',
      desc: 'A top supervisor delegates to a finance supervisor and an ops supervisor. Finance manages AP and tax agents; ops manages infra and on-call agents. Leaves are specialist agents.',
      colW: 150,
      rowH: 54,
      gapX: 16,
      gapY: 46,
      nodes: {
        top: { c: 1.5, r: 0, w: 220, label: 'Top supervisor', tone: 'dark' },
        fin: { c: 0.5, r: 1, w: 220, label: 'Finance supervisor', tone: 'indigo' },
        ops: { c: 2.5, r: 1, w: 220, label: 'Ops supervisor', tone: 'indigo' },
        ap: leaf(0, 'AP'),
        tax: leaf(1, 'Tax'),
        infra: leaf(2, 'Infra'),
        oncall: leaf(3, 'On-call'),
      },
      edges: [
        ['top', 'fin', { from: 'b', to: 't' }],
        ['top', 'ops', { from: 'b', to: 't' }],
        ['fin', 'ap', { from: 'b', to: 't' }],
        ['fin', 'tax', { from: 'b', to: 't' }],
        ['ops', 'infra', { from: 'b', to: 't' }],
        ['ops', 'oncall', { from: 'b', to: 't' }],
      ],
      extra: (p) => [note(p.ap.l, p.ap.b + 32, 'Each level adds latency and summary loss. Two levels is the practical maximum.', { size: 13 })],
      bottom: 16,
    });
  },

  'agentic-handoff'() {
    return flow({
      title: 'Handoff: like a call-centre transfer',
      desc: 'Turn 1: the user talks to the triage agent, which calls transfer_to_billing(). The conversation history (full, summarised or filtered) moves to the billing agent, which talks to the user directly from turn 2 on; triage is no longer in the loop.',
      colW: 170,
      rowH: 56,
      gapX: 50,
      gapY: 70,
      left: 60,
      right: 190,
      nodes: {
        u1: { c: 0, r: 0, w: 120, label: 'User', tone: 'client' },
        tri: { c: 1, r: 0, w: 190, label: 'Triage agent', tone: 'indigo' },
        u2: { c: 0, r: 1, w: 120, label: 'User', tone: 'client' },
        bil: { c: 1, r: 1, w: 190, label: 'Billing agent', tone: 'teal' },
      },
      edges: [
        ['u1', 'tri', { both: true }],
        ['u2', 'bil', { both: true }],
        ['tri', 'bil', { label: 'transfer_to_billing()', color: C.orange }],
      ],
      extra: (p) => [
        heading(24, p.u1.cy + 4, 'TURN 1'),
        heading(24, p.u2.cy + 4, 'TURN 2+'),
        note(p.tri.r + 18, p.tri.cy - 8, 'works out what the\nuser needs', { size: 13 }),
        note(p.tri.r + 18, (p.tri.b + p.bil.t) / 2 - 8, 'history passed: full,\nsummarised or filtered', { size: 13, fill: C.orange }),
        note(p.bil.r + 18, p.bil.cy - 8, 'owns the dialogue now;\ntriage is out of the loop', { size: 13 }),
      ],
    });
  },

  'agentic-swarm'() {
    return flow({
      title: 'Swarm: choreography, not orchestration',
      desc: 'Flight, hotel and visa agents are peers. Any agent can hand off to any other; there is no central supervisor.',
      colW: 170,
      rowH: 56,
      gapX: 60,
      gapY: 56,
      nodes: {
        fl: { c: 0, r: 0, label: 'Flight agent', tone: 'teal' },
        ho: { c: 2, r: 0, label: 'Hotel agent', tone: 'teal' },
        vi: { c: 1, r: 1, label: 'Visa agent', tone: 'teal' },
      },
      edges: [
        ['fl', 'ho', { both: true, label: 'handoff' }],
        ['fl', 'vi', { from: 'b', to: 'l', both: true, label: 'handoff' }],
        ['ho', 'vi', { from: 'b', to: 'r', both: true, label: 'handoff' }],
      ],
      extra: (p) => [note(p.fl.l, p.vi.b + 32, 'No central boss: the last active agent takes the next turn.\nTrace every handoff with one run_id.', { size: 13 })],
      bottom: 34,
    });
  },

  'agentic-blackboard'() {
    return flow({
      title: 'Research system using a shared blackboard',
      desc: 'The lead agent writes the plan to a shared state (plan, findings, sources, decisions, run budget). Sub-agents A, B and C append findings. The citation agent reads everything to verify sources.',
      colW: 190,
      rowH: 56,
      gapX: 40,
      gapY: 56,
      nodes: {
        lead: { c: 0, r: 0, label: 'Lead agent', sub: 'plans, then synthesises', tone: 'indigo' },
        cit: { c: 2, r: 0, label: 'Citation agent', sub: 'checks every quote', tone: 'indigo' },
        bb: { c: 1, r: 1, w: 250, label: 'Shared state (blackboard)', sub: 'plan · findings · sources ·\ndecisions · run budget', nowrap: true, tone: 'green' },
        a: { c: 0, r: 2, label: 'Sub-agent A', tone: 'violet' },
        b: { c: 1, r: 2, label: 'Sub-agent B', tone: 'violet' },
        cc: { c: 2, r: 2, label: 'Sub-agent C', tone: 'violet' },
      },
      edges: [
        ['lead', 'bb', { from: 'b', to: 'l', label: 'write plan', color: C.blue }],
        ['bb', 'cit', { from: 'r', to: 'b', label: 'read all', color: C.green }],
        ['a', 'bb', { from: 't', to: 'b', to_off: -80, color: C.violet }],
        ['b', 'bb', { from: 't', to: 'b', color: C.violet, label: 'append findings' }],
        ['cc', 'bb', { from: 't', to: 'b', to_off: 80, color: C.violet }],
      ],
    });
  },

  'agentic-safety'() {
    return flow({
      title: 'Safety layers around an agent run',
      desc: 'A request passes an input guardrail, then the agent loop (with step, token, cost and time budgets; every tool call has a timeout, retry and idempotency key), then an output guardrail before the response. Risky tools pause at an approval gate, and state is checkpointed after each step.',
      colW: 260,
      rowH: 56,
      gapX: 70,
      gapY: 40,
      nodes: {
        req: { c: 0, r: 0, w: 200, label: 'Request', tone: 'client' },
        ig: { c: 0, r: 1, label: 'Input guardrail', sub: 'off-topic, injection, PII', tone: 'amber' },
        loop: { c: 0, r: 2, label: 'Agent loop', sub: 'budget: steps, tokens, cost, time\ntools: timeout, retry, idempotency', nowrap: true, tone: 'violet' },
        og: { c: 0, r: 3, label: 'Output guardrail', sub: 'policy, grounding, schema', tone: 'amber' },
        res: { c: 0, r: 4, w: 200, label: 'Response', tone: 'green' },
        ap: { c: 1, r: 1.45, label: 'Approval gate', sub: 'risky or irreversible tools only', tone: 'orange' },
        ck: { c: 1, r: 2.6, label: 'Checkpoint store', sub: 'saved after every step; resume after\na crash, deploy or human wait', nowrap: true, tone: 'db' },
      },
      edges: [
        ['req', 'ig'],
        ['ig', 'loop'],
        ['loop', 'og'],
        ['og', 'res'],
        ['loop', 'ap', { from: 'r', to: 'l', fo: -22, color: C.orange }],
        ['loop', 'ck', { from: 'r', to: 'l', fo: 22, color: C.green, both: true, dashed: true }],
      ],
    });
  },
};
