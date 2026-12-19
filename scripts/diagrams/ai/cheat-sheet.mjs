import { C, bands, flow, note } from '../flow.mjs';
import { arrow, text } from '../lib.mjs';

export default {
  'cheatsheet-big-picture'() {
    const rows = [
      { label: 'System design + tech-lead judgement', tone: 'dark', center: true },
      { label: 'PRODUCTION', sub: 'serving, evals, security, LLMOps', tone: 'teal' },
      { label: 'AGENTS', sub: 'tools, the agent loop, patterns, MCP', tone: 'indigo' },
      { label: 'KNOWLEDGE', sub: 'embeddings, RAG, fine-tuning', tone: 'green' },
      { label: 'LLMs', sub: 'training, sampling, prompting', tone: 'violet' },
      { label: 'FOUNDATIONS', sub: 'ML, neural nets, transformers', tone: 'blue' },
    ];
    const x = 74;
    const y = 24;
    const { body, bottom } = bands(rows, { x, y, w: 600, h: 54, gap: 10, labelW: 190 });
    const ax = 40;
    return {
      w: 698,
      h: bottom + 24,
      title: 'The whole AI engineering course on one diagram',
      desc: 'Layers stacked from bottom to top: foundations (ML, neural nets, transformers), LLMs (training, sampling, prompting), knowledge (embeddings, RAG, fine-tuning), agents (tools, loop, patterns, MCP), production (serving, evals, security, LLMOps), and on top system design and tech-lead judgement.',
      body: [
        ...body,
        arrow([ax, bottom - 6, ax, y + 8], { color: '#94a3b8', width: 2.5 }),
        text(ax - 12, (y + bottom) / 2, 'each layer builds on the one below', { size: 12.5, weight: 700, fill: C.muted }).replace('<text ', `<text transform="rotate(-90 ${ax - 12} ${(y + bottom) / 2})" `),
      ],
    };
  },

  'cheatsheet-rag'() {
    const off = [
      ['Load', 'docs, wiki, tickets'],
      ['Parse', 'text, tables, OCR'],
      ['Chunk', '200–800 tokens'],
      ['Enrich metadata', 'source, ACL, date'],
      ['Embed', 'text → vector'],
      ['Index', 'vectors + BM25'],
    ];
    const on = [
      ['Query', 'user question', 'client'],
      ['Rewrite', 'standalone search query', 'blue'],
      ['Hybrid retrieve', 'BM25 + dense · top 20–50', 'blue'],
      ['RRF + rerank', 'fuse, then cross-encoder', 'blue'],
      ['Top 3–8 chunks', 'into the prompt', 'blue'],
      ['LLM → cited answer', 'or "not found"', 'violet'],
    ];
    const nodes = {};
    const edges = [];
    off.forEach(([label, sub], i) => (nodes[`o${i}`] = { c: 0, r: i, label, sub, tone: i === 5 ? 'db' : 'green', h: 50, size: 15 }));
    on.forEach(([label, sub, tone], i) => (nodes[`n${i}`] = { c: 1, r: i, label, sub, tone, h: 50, size: 15 }));
    for (let i = 0; i < 5; i++) {
      edges.push([`o${i}`, `o${i + 1}`]);
      edges.push([`n${i}`, `n${i + 1}`]);
    }
    edges.push(['o5', 'n2', { from: 'r', to: 'l', color: C.green, dashed: true, label: 'reads' }]);
    return flow({
      title: 'RAG: offline indexing and online query',
      desc: 'Offline: load, parse, chunk, enrich metadata, embed and index. Online: the query is rewritten, hybrid retrieval (BM25 plus dense) reads the index for the top 20 to 50, RRF and a reranker pick the top 3 to 8 chunks, and the LLM writes a cited answer.',
      nodes,
      edges,
      colW: 240,
      rowH: 50,
      gapX: 84,
      gapY: 18,
      top: 40,
      groups: [
        { ids: off.map((_, i) => `o${i}`), label: 'OFFLINE · when docs change', tone: 'green' },
        { ids: on.map((_, i) => `n${i}`), label: 'ONLINE · every question', tone: 'blue' },
      ],
    });
  },

  'cheatsheet-agent-loop'() {
    return flow({
      title: 'The agent loop',
      desc: 'The user gives a goal to the LLM. The LLM decides: it either emits a tool call, which your code runs (API, DB) and returns as an observation, or, when no more tool calls are needed or a limit is hit, it returns the final answer to the user.',
      colW: 170,
      rowH: 62,
      gapX: 110,
      gapY: 74,
      right: 20,
      nodes: {
        user: { c: 0, r: 0, label: 'User', tone: 'client' },
        llm: { c: 1, r: 0, w: 190, label: 'LLM decides', sub: 'next tool, or done?', tone: 'violet' },
        code: { c: 1, r: 1, w: 190, label: 'Your code runs it', sub: 'API, DB, …', tone: 'indigo' },
      },
      edges: [
        ['user', 'llm', { fo: -14, to_off: -14, label: 'goal', ldy: -16 }],
        ['llm', 'user', { fo: 14, to_off: 14, color: C.green, label: 'final answer', ldy: 16 }],
        ['llm', 'code', { fo: -40, to_off: -40, label: 'tool call', color: C.violet, ldx: -44 }],
        ['code', 'llm', { fo: 40, to_off: 40, label: 'observation', color: C.teal, ldx: 54 }],
      ],
      extra: (p) => [note(p.user.l, p.code.cy - 8, 'Stops when there are no\nmore tool calls, or a\nlimit is hit.', { size: 13 })],
    });
  },

  'cheatsheet-prompt-rag-ft'() {
    const leaf = (c, label, sub, tone) => ({ c, r: 3, label, sub, tone, size: 14.5, subSize: 12.5, h: 70 });
    return flow({
      title: 'Prompt vs RAG vs fine-tune',
      desc: 'Start with a good prompt and 3 to 5 examples; if it passes your eval set, ship it. If not, ask whether knowledge or behaviour is missing. Missing knowledge that is large, changing, access-controlled or needs citations calls for RAG, otherwise long context. Missing behaviour such as fixed format, tone, a narrow task or cost calls for a LoRA fine-tune with evals, otherwise a better prompt, tools or model. Often the answer is both RAG and a small tuned model.',
      colW: 150,
      rowH: 58,
      gapX: 22,
      gapY: 62,
      nodes: {
        q1: { c: 1.5, r: 0, w: 330, label: 'Does a good prompt + 3–5 examples pass your eval set?', tone: 'amber', size: 15 },
        ship: { c: 0, r: 1, label: 'Ship the prompt', tone: 'green', size: 15 },
        q2: { c: 1.5, r: 1, w: 290, label: 'Missing KNOWLEDGE or missing BEHAVIOUR?', tone: 'amber', size: 15 },
        q3: { c: 0.5, r: 2, w: 300, label: 'Large, changing, ACLs or citations needed?', tone: 'amber', size: 15 },
        q4: { c: 2.5, r: 2, w: 300, label: 'Fixed format, tone, narrow task or cost?', tone: 'amber', size: 15 },
        lc: leaf(0, 'Long context', '(or RAG)', 'slate'),
        rag: leaf(1, 'RAG', 'retrieve your docs', 'blue'),
        lora: leaf(2, 'LoRA fine-tune', '+ evals', 'violet'),
        better: leaf(3, 'Better prompt', 'or tools, or model', 'slate'),
        both: { c: 1.5, r: 4, w: 380, label: 'Often both: RAG + a small tuned model', tone: 'teal', size: 15, h: 50 },
      },
      edges: [
        ['q1', 'ship', { from: 'l', to: 't', label: 'yes', color: C.green }],
        ['q1', 'q2', { label: 'no', color: C.red }],
        ['q2', 'q3', { from: 'b', to: 't', label: 'knowledge', color: C.blue }],
        ['q2', 'q4', { from: 'b', to: 't', label: 'behaviour', color: C.violet }],
        ['q3', 'lc', { from: 'b', to: 't', fo: -86, label: 'no', color: C.red }],
        ['q3', 'rag', { from: 'b', to: 't', fo: 86, label: 'yes', color: C.green }],
        ['q4', 'lora', { from: 'b', to: 't', fo: -86, label: 'yes', color: C.green }],
        ['q4', 'better', { from: 'b', to: 't', fo: 86, label: 'no', color: C.red }],
        ['rag', 'both', { from: 'b', to: 't', to_off: -86, dashed: true, color: C.teal }],
        ['lora', 'both', { from: 'b', to: 't', to_off: 86, dashed: true, color: C.teal }],
      ],
    });
  },

  'cheatsheet-workflow-agent'() {
    const steps = [
      ['Steps known in advance?', 'yes', 'Workflow', 'chain, route, parallelize', 'green'],
      ['Worth the extra cost and risk?', 'no', 'Narrow the scope', 'keep a human in charge', 'bad'],
      ['Actions risky or irreversible?', 'yes', 'Agent + guard rails', 'read-only tools + human approval', 'orange'],
    ];
    const nodes = {};
    const edges = [];
    steps.forEach(([q, word, label, sub, tone], i) => {
      nodes[`q${i}`] = { c: 0, r: i, label: q, tone: 'amber', size: 15 };
      nodes[`x${i}`] = { c: 1, r: i, label, sub, tone, size: 15 };
      edges.push([`q${i}`, `x${i}`, { label: word, color: word === 'yes' ? C.green : C.red }]);
    });
    nodes.single = { c: 0, r: 3, label: 'Single agent', sub: 'step, cost and loop limits', tone: 'violet', size: 15 };
    nodes.q3 = { c: 0, r: 4, label: 'Separable sub-tasks AND evals show a gain?', tone: 'amber', size: 15 };
    nodes.multi = { c: 1, r: 4, label: 'Consider multi-agent', sub: 'orchestrator + workers', tone: 'violet', size: 15 };
    edges.push(['q0', 'q1', { label: 'no', color: C.red }]);
    edges.push(['q1', 'q2', { label: 'yes', color: C.green }]);
    edges.push(['q2', 'single', { label: 'no', color: C.red }]);
    edges.push(['single', 'q3', { color: C.muted }]);
    edges.push(['q3', 'multi', { label: 'yes', color: C.green }]);
    return flow({
      title: 'Workflow vs agent decision tree',
      desc: 'If steps are known in advance, build a workflow. If not, and the value is not worth the extra cost and risk, narrow the scope and keep a human in charge. If actions are risky or irreversible, use an agent with read-only tools and human approval. Otherwise use a single agent with step, cost and loop limits, and consider multi-agent only if sub-tasks are separable and evals show a gain.',
      nodes,
      edges,
      colW: 290,
      rowH: 58,
      gapX: 72,
      gapY: 48,
      extra: (p) => [note(p.multi.l, p.multi.b + 26, 'otherwise stay with one agent', { size: 13 })],
      bottom: 10,
    });
  },

  'cheatsheet-api-selfhost'() {
    const nodes = {
      q0: { c: 0, r: 0, label: 'Data must stay in-house AND no private or regional API fits?', tone: 'amber', size: 14.5 },
      x0: { c: 1, r: 0, label: 'Self-host', tone: 'violet' },
      q1: { c: 0, r: 1, label: 'Steady high volume AND open model passes evals AND GPU skills?', tone: 'amber', size: 14.5 },
      x1: { c: 1, r: 1, label: 'Self-host', sub: 'or managed open-model hosting', tone: 'violet' },
      api: { c: 0, r: 2, label: 'Hosted API behind a gateway', sub: 'the default', tone: 'green' },
    };
    const vs = [
      ['Already on Postgres, moderate scale', 'pgvector'],
      ['Already on Elasticsearch / OpenSearch, need keyword search', 'Search engine with vectors'],
      ['Very large scale, high QPS, advanced features', 'Dedicated vector DB'],
      ['Prototype or in-process only', 'FAISS-style library'],
    ];
    const edges = [
      ['q0', 'x0', { label: 'yes', color: C.green }],
      ['q0', 'q1', { label: 'no', color: C.red }],
      ['q1', 'x1', { label: 'yes', color: C.green }],
      ['q1', 'api', { label: 'no', color: C.red }],
    ];
    vs.forEach(([sit, pick], i) => {
      nodes[`s${i}`] = { c: 0, r: 3.1 + i * 0.68, h: 52, label: sit, tone: 'slate', size: 14.5 };
      nodes[`p${i}`] = { c: 1, r: 3.1 + i * 0.68, h: 52, label: pick, tone: 'db', size: 15 };
      edges.push([`s${i}`, `p${i}`, { color: C.green }]);
    });
    return flow({
      title: 'API vs self-host, and which vector store',
      desc: 'LLM access: self-host only if data must stay in-house with no acceptable private or regional API, or if volume is steady and high, an open model passes evals and the team has GPU skills; otherwise use a hosted API behind a gateway. Vector store: pgvector on Postgres at moderate scale, a search engine with vectors if already on Elasticsearch or OpenSearch, a dedicated vector DB at very large scale, a FAISS-style library for prototypes.',
      nodes,
      edges,
      colW: 300,
      rowH: 62,
      gapX: 50,
      gapY: 46,
      top: 16,
      groups: [
        { ids: ['q0', 'x0', 'q1', 'x1', 'api'], label: 'LLM ACCESS', tone: 'violet' },
        { ids: ['s0', 'p0', 's1', 'p1', 's2', 'p2', 's3', 'p3'], label: 'VECTOR STORE', tone: 'green' },
      ],
    });
  },
};
