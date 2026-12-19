import { C, flow, note } from '../flow.mjs';
import { badge, text } from '../lib.mjs';

export default {
  'iq-answer-shape'() {
    const steps = [
      ['One line', 'answer in the first sentence', 'blue'],
      ['How it works', '2–3 points on the mechanism', 'indigo'],
      ['Example + number', '10M × 768 × 4 bytes ≈ 31 GB', 'teal'],
      ['Trade-off', 'cost, failure mode, alternative', 'amber'],
      ['In production we…', 'pin versions, trace, gate on evals', 'green'],
    ];
    const nodes = {};
    const edges = [];
    steps.forEach(([label, sub, tone], i) => {
      nodes[`s${i}`] = { c: 0, r: i, label, sub, tone, h: 54 };
      if (i) edges.push([`s${i - 1}`, `s${i}`]);
    });
    return flow({
      title: 'The 5-step answer shape',
      desc: 'Answer in five steps in about two minutes: one-line answer, how it works, an example with a number, the trade-off, and what you do in production.',
      nodes,
      edges,
      colW: 330,
      rowH: 54,
      gapY: 18,
      right: 92,
      extra: (p) => {
        const out = steps.map((s, i) => badge(p[`s${i}`].l + 24, p[`s${i}`].cy, i + 1, { tone: s[2], r: 13 }));
        const x = p.s0.r + 22;
        out.push(`<path d="M${x - 8},${p.s0.t + 4} H${x} V${p.s4.b - 4} H${x - 8}" fill="none" stroke="#94a3b8" stroke-width="2"/>`);
        out.push(text(x + 12, (p.s0.t + p.s4.b) / 2 - 10, '~2 min', { size: 15, weight: 800, fill: '#334155', anchor: 'start' }));
        out.push(text(x + 12, (p.s0.t + p.s4.b) / 2 + 12, 'total', { size: 13, weight: 500, fill: C.muted, anchor: 'start' }));
        return out;
      },
    });
  },

  'iq-prompt-to-tokens'() {
    return flow({
      title: 'Prompt to streamed tokens',
      desc: 'The client request passes the API gateway (auth, tenant, rate limits), the app service (history, input guardrails, RAG and tools, prompt building) and the LLM gateway (routing, cache, retries, fallback, cost log). The model server tokenizes, queues, prefills the KV cache and runs the decode loop; tokens stream back through output guardrails to the client, and the trace and cost are stored.',
      colW: 128,
      rowH: 52,
      gapX: 18,
      gapY: 26,
      right: 30,
      nodes: {
        client: { c: 0, r: 0, cs: 4, w: 300, label: 'Client', sub: 'SSE stream', tone: 'client' },
        api: { c: 0, r: 1, cs: 4, w: 520, label: 'API gateway', sub: 'auth, tenant, rate limit (requests + tokens)', tone: 'service' },
        app: { c: 0, r: 2, cs: 4, w: 520, label: 'App service', sub: 'history, input guardrails, RAG / tools, build prompt', tone: 'service' },
        gw: { c: 0, r: 3, cs: 4, w: 520, label: 'LLM gateway', sub: 'route model, cache, timeout, retry, fallback, cost log', tone: 'teal' },
        tok: { c: 0, r: 4.4, label: 'Tokenize', tone: 'violet', h: 60 },
        queue: { c: 1, r: 4.4, label: 'Queue', sub: 'continuous batching', tone: 'violet', h: 60, subSize: 12.5 },
        pre: { c: 2, r: 4.4, label: 'Prefill', sub: 'fills KV cache', tone: 'violet', h: 60 },
        dec: { c: 3, r: 4.4, label: 'Decode loop', sub: '1 token / step', tone: 'violet', h: 60 },
        out: { c: 3, r: 5.75, label: 'Output guardrails', tone: 'amber', h: 60 },
        trace: { c: 1.5, r: 5.75, cs: 1, w: 190, label: 'Store trace + cost', tone: 'db', h: 60 },
      },
      edges: [
        ['client', 'api'],
        ['api', 'app'],
        ['app', 'gw'],
        ['gw', 'tok', { from: 'b', to: 't', fo: -219 }],
        ['tok', 'queue'],
        ['queue', 'pre'],
        ['pre', 'dec'],
        ['dec', 'out', { color: C.violet }],
        ['out', 'trace', { from: 'l', to: 'r' }],
        ['out', 'client', { from: 'r', to: 'r', out: 26, color: C.blue, dashed: true, label: 'tokens stream back', at: 2 }],
      ],
      groups: [{ ids: ['tok', 'queue', 'pre', 'dec'], label: 'MODEL SERVER', tone: 'violet', pad: 12, align: 'middle' }],
    });
  },

  'iq-rag-two-lines'() {
    const off = ['Docs', 'Parse', 'Chunk', 'Metadata + ACL', 'Embed', 'Index'];
    const on = ['Query', 'Rewrite', 'Hybrid search + ACL', 'RRF fuse', 'Rerank', 'Top-k into prompt', 'LLM', 'Answer + citations', 'Faithfulness check'];
    const nodes = {};
    const edges = [];
    off.forEach((label, i) => {
      nodes[`o${i}`] = { c: 0, r: i, label, tone: i === 5 ? 'db' : 'green', h: 38, size: 15 };
      if (i) edges.push([`o${i - 1}`, `o${i}`]);
    });
    on.forEach((label, i) => {
      const tone = i === 0 ? 'client' : i === 6 ? 'violet' : i === 7 ? 'teal' : i === 8 ? 'amber' : 'blue';
      nodes[`n${i}`] = { c: 1, r: i, label, tone, h: 38, size: 15 };
      if (i) edges.push([`n${i - 1}`, `n${i}`]);
    });
    edges.push(['o5', 'n2', { from: 'r', to: 'l', color: C.green, dashed: true, label: 'reads' }]);
    return flow({
      title: 'RAG in two lines',
      desc: 'Offline: docs are parsed, chunked, given metadata and ACLs, embedded and indexed. Online: the query is rewritten, searched with hybrid search and an ACL filter over that index, fused with RRF, reranked, the top-k chunks go into the prompt, the LLM answers with citations and a faithfulness check runs.',
      nodes,
      edges,
      colW: 220,
      rowH: 38,
      gapX: 80,
      gapY: 14,
      top: 14,
      groups: [
        { ids: off.map((_, i) => `o${i}`), label: 'OFFLINE · when docs change', tone: 'green' },
        { ids: on.map((_, i) => `n${i}`), label: 'ONLINE · every question', tone: 'blue' },
      ],
    });
  },

  'iq-agent-loop'() {
    return flow({
      title: 'The agent loop: the model decides, your code acts',
      desc: 'The LLM decides; if it returns a tool call (name plus JSON arguments) your code runs the tool and appends the result, then the LLM decides again. When there is no tool call or a step limit is hit, the loop ends with the final answer.',
      colW: 170,
      rowH: 64,
      gapX: 64,
      gapY: 56,
      top: 40,
      nodes: {
        llm: { c: 0, r: 0, label: 'LLM decides', sub: 'next step', tone: 'violet' },
        q: { c: 1, r: 0, shape: 'diamond', w: 170, h: 92, label: 'Tool call?', tone: 'amber' },
        code: { c: 2, r: 0, label: 'Your code runs the tool', sub: 'validate, auth, execute', tone: 'service' },
        fin: { c: 1, r: 1, label: 'Final answer', tone: 'green' },
      },
      edges: [
        ['llm', 'q'],
        ['q', 'code', { label: 'yes', color: C.violet }],
        ['code', 'llm', { from: 't', to: 't', out: 34, label: 'result appended as a message', color: C.indigo }],
        ['q', 'fin', { label: 'no tool call / limit hit', color: C.green }],
      ],
      extra: (p) => [note(p.code.l - 6, p.fin.cy - 8, 'Security lives here:\nauth, allow-lists,\napprovals, step limit.', { size: 13.5 })],
    });
  },
};
