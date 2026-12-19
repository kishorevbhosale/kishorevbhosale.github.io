import { C, flow, note } from '../flow.mjs';
import { T, pill, seq, text } from '../lib.mjs';

export default {
  'agents-loop'() {
    return flow({
      title: 'The agent loop: perceive, think, act, observe',
      desc: 'The user goal is assembled with history and memory (perceive), the LLM decides the next step (think), your code runs the requested tool (act), and the result is appended to history (observe) before thinking again. When the LLM makes no tool call, it returns the final answer.',
      colW: 180,
      rowH: 58,
      gapX: 46,
      gapY: 46,
      left: 14,
      nodes: {
        goal: { c: 0, r: 0, w: 130, label: 'User goal', tone: 'client' },
        p: { c: 1, r: 0, w: 230, label: '1. Perceive', sub: 'goal + history + memory', tone: 'indigo' },
        t: { c: 1, r: 1, w: 230, label: '2. Think (LLM call)', sub: 'decide the next step', tone: 'violet' },
        a: { c: 1, r: 2, w: 230, label: '3. Act', sub: 'your code runs the tool', tone: 'indigo' },
        o: { c: 1, r: 3, w: 230, label: '4. Observe', sub: 'append result to history', tone: 'teal' },
        fin: { c: 2, r: 1, label: 'Final answer', sub: 'no tool call left', tone: 'green' },
      },
      edges: [
        ['goal', 'p'],
        ['p', 't'],
        ['t', 'a', { label: 'tool call(s)', ldx: 56 }],
        ['a', 'o'],
        ['o', 't', { from: 'l', to: 'l', out: 34, color: C.violet, label: 'repeat' }],
        ['t', 'fin', { color: C.green }],
      ],
      extra: (p) => [
        pill((p.goal.l + p.fin.r) / 2, p.o.b + 34, 'Guards on every turn: max steps · token/cost budget · loop detection · approvals', {
          size: 13,
          color: T.amber.text,
          bg: T.amber.fill,
          border: T.amber.stroke,
        }),
      ],
      bottom: 34,
    });
  },

  'agents-context'() {
    const turns = [1, 2, 3, 4, 5, 6];
    const sys = 3;
    const hist = (i) => 0.5 + i * 2;
    const max = 14;
    const x0 = 90;
    const bw = 52;
    const gap = 26;
    const yb = 290;
    const ph = 230;
    const Y = (v) => yb - (v / max) * ph;
    const body = [];
    [0, 5, 10].forEach((v) => {
      body.push(`<path d="M${x0 - 10},${Y(v)} H${x0 + 6 * (bw + gap)}" stroke="#e2e8f0" stroke-width="1"/>`);
      body.push(text(x0 - 18, Y(v), `${v}k`, { size: 12.5, weight: 600, fill: C.muted, anchor: 'end' }));
    });
    turns.forEach((n, i) => {
      const x = x0 + i * (bw + gap);
      const h = hist(i);
      body.push(`<rect x="${x}" y="${Y(sys)}" width="${bw}" height="${(yb - Y(sys)).toFixed(1)}" fill="${T.slate.stroke}" rx="3"/>`);
      body.push(`<rect x="${x}" y="${Y(sys + h).toFixed(1)}" width="${bw}" height="${(Y(sys) - Y(sys + h)).toFixed(1)}" fill="${T.violet.stroke}" opacity="0.85" rx="3"/>`);
      body.push(text(x + bw / 2, Y(sys + h) - 12, `${sys + h}k`, { size: 13, weight: 700, fill: C.ink }));
      body.push(text(x + bw / 2, yb + 18, `call ${n}`, { size: 13, weight: 600, fill: C.muted }));
    });
    const lx = x0 + 6 * (bw + gap) + 4;
    body.push(`<rect x="${lx}" y="${Y(12.5) - 8}" width="16" height="16" rx="3" fill="${T.violet.stroke}" opacity="0.85"/>`);
    body.push(text(lx + 24, Y(12.5), 'history:\nmessages +\ntool results', { size: 13, weight: 600, fill: C.ink, anchor: 'start' }));
    body.push(`<rect x="${lx}" y="${Y(2) - 8}" width="16" height="16" rx="3" fill="${T.slate.stroke}"/>`);
    body.push(text(lx + 24, Y(2), 'system prompt\n+ tool schemas\n(resent every call)', { size: 13, weight: 600, fill: C.ink, anchor: 'start' }));
    body.push(note(x0 - 10, yb + 50, 'Example run: 6 calls ≈ 51k input tokens in total, because every call resends everything.', { size: 13 }));
    body.push(text(24, (yb + Y(max)) / 2, 'input tokens per call', { size: 13, weight: 650, fill: C.ink }).replace('<text ', `<text transform="rotate(-90 24 ${(yb + Y(max)) / 2})" `));
    return {
      w: lx + 150,
      h: yb + 70,
      title: 'Context grows every step of the agent loop',
      desc: 'Stacked bars for six LLM calls in one agent run. The system prompt and tool schemas (3k tokens) are resent every call, and the history of messages and tool results grows by about 2k each step, from 3.5k input tokens on call 1 to 13.5k on call 6, about 51k in total.',
      body,
    };
  },

  'agents-toolcall'() {
    const cols = [
      { x: 130, label: 'Your app', tone: 'indigo' },
      { x: 375, label: 'LLM API', tone: 'violet' },
      { x: 600, label: 'Tool', sub: 'orders API', tone: 'teal', w: 170 },
    ];
    const msgs = [
      { from: 0, to: 1, label: '1 messages + tool schemas' },
      { note: '2 model decides: get_order', at: 1, tone: 'violet' },
      { from: 1, to: 0, label: '3 tool_call {id, name, args}', color: C.violet },
      { note: '4 validate args + check policy', at: 0, tone: 'amber' },
      { from: 0, to: 2, wide: '5 run get_order(order_id="A-981")' },
      { from: 2, to: 0, wide: '6 {"status": "shipped", "eta": "2026-12-20"}', dashed: true, color: C.teal },
      { from: 0, to: 1, label: '7 tool_result (same id)' },
      { note: '8 no more tools needed', at: 1, tone: 'violet' },
      { from: 1, to: 0, label: '9 final text answer', color: C.green },
    ];
    const top = 16;
    const headH = 52;
    const first = 38;
    const step = 46;
    const s = seq({ cols, msgs, top, headW: 170, headH, first, step, size: 13.5 });
    const body = [s.body];
    msgs.forEach((m, i) => {
      if (!m.wide) return;
      const y = top + headH + first + i * step;
      body.push(pill((cols[0].x + cols[2].x) / 2, y - 14, m.wide, { size: 13, color: m.color || '#334155', border: '#e2e8f0' }));
    });
    body.push(note(cols[0].x - 85, s.bottom + 28, 'The model never runs anything. Only your app touches real systems: that is the security boundary.', { size: 13 }));
    return {
      w: 720,
      h: s.bottom + 46,
      title: 'One tool-calling round trip',
      desc: 'Your app sends messages and tool schemas to the LLM API. The model decides to call get_order and returns a tool_call with id, name and args. Your app validates the args and policy, runs get_order on the orders API, gets status shipped with an ETA, and sends a tool_result with the same id. The model needs no more tools and returns the final text answer.',
      body,
    };
  },

  'agents-plan-execute'() {
    return flow({
      title: 'Plan-and-execute with replanning',
      desc: 'A goal goes to a strong planner model that writes a plan (find order, check policy, draft). A cheaper executor runs one step at a time. If the step is OK and more steps remain, it moves to the next step; if all are done it returns the final answer; if a step fails, a replanner rewrites the remaining steps and hands them back to the executor.',
      colW: 190,
      rowH: 62,
      gapX: 44,
      gapY: 46,
      left: 14,
      nodes: {
        goal: { c: 0, r: 0, w: 120, label: 'Goal', tone: 'client' },
        pl: { c: 1, r: 0, w: 290, label: 'Planner', sub: 'strong model, writes the plan once', tone: 'violet' },
        plan: { c: 1, r: 1, w: 290, label: 'Plan', sub: '1 find order · 2 check policy · 3 draft', nowrap: true, tone: 'slate' },
        ex: { c: 1, r: 2, w: 290, label: 'Executor runs step i', sub: 'small ReAct loop · cheaper model + tools', nowrap: true, tone: 'indigo' },
        ok: { c: 1, r: 3, shape: 'diamond', w: 170, h: 70, label: 'Step OK?', nowrap: true, tone: 'amber' },
        rp: { c: 2, r: 3, label: 'Replanner', sub: 'rewrites remaining steps', tone: 'orange' },
        more: { c: 1, r: 4, shape: 'diamond', w: 170, h: 70, label: 'More steps?', nowrap: true, tone: 'amber' },
        fin: { c: 2, r: 4, label: 'Final answer', sub: 'all steps done', tone: 'green' },
      },
      edges: [
        ['goal', 'pl'],
        ['pl', 'plan'],
        ['plan', 'ex'],
        ['ex', 'ok'],
        ['ok', 'rp', { label: 'no', color: C.red }],
        ['rp', 'ex', { from: 't', to: 'r', color: C.orange, dashed: true, label: 'new steps' }],
        ['ok', 'more', { label: 'yes', color: C.green }],
        ['more', 'ex', { from: 'l', to: 'l', out: 36, label: 'yes: next step', color: C.indigo || C.blue }],
        ['more', 'fin', { label: 'no', color: C.green }],
      ],
    });
  },
};
