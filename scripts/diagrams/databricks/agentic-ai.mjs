import { C, flow, note } from '../flow.mjs';
import { T, arrow, text } from '../lib.mjs';

export default {
  'agent-patterns'() {
    const out = [];
    const steps = [
      ['Prompt + LLM', 'one call', 'slate'],
      ['RAG chain', 'retrieve → answer', 'blue'],
      ['Workflow +\nLLM steps', 'code controls flow', 'teal'],
      ['Tool-calling\nagent', 'LLM picks tools', 'violet'],
      ['Multi-agent', 'supervisor routes', 'rose'],
    ];
    const w = 124;
    const gap = 10;
    steps.forEach(([l, s, tone], i) => {
      const x = 20 + i * (w + gap);
      const c = T[tone];
      out.push(`<rect x="${x}" y="40" width="${w}" height="76" rx="10" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>`);
      out.push(text(x + w / 2, 68, l, { size: 13, weight: 750, fill: c.text, lh: 1.2 }));
      out.push(text(x + w / 2, 102, s, { size: 11.5, weight: 500, fill: C.muted }));
    });
    out.push(arrow([20, 148, 680, 148], { color: C.violet, width: 2.5 }));
    out.push(text(20, 170, 'simple · cheap · predictable', { size: 12.5, weight: 700, fill: T.green.text, anchor: 'start' }));
    out.push(text(680, 170, 'flexible · costly · harder to test', { size: 12.5, weight: 700, fill: T.rose.text, anchor: 'end' }));
    out.push(text(350, 22, 'MORE AUTONOMY →', { size: 12, weight: 800, fill: C.violet }));
    out.push(note(20, 206, 'Start on the left. Move right only when your evaluation set shows the extra autonomy improves quality.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 224,
      title: 'Agent patterns: a spectrum of autonomy',
      desc: 'From least to most autonomous: prompt plus LLM, RAG chain, deterministic workflow with LLM steps, tool-calling agent, and multi-agent supervisor. Moving right adds flexibility but also cost, latency and evaluation difficulty.',
      body: out,
    };
  },

  'agent-architecture'() {
    return flow({
      title: 'Reference architecture for an agent on Databricks',
      desc: 'Users reach the agent through a Databricks App, Slack or an API. AI Gateway handles auth, rate limits, guardrails and usage logging. The agent serving endpoint runs a ResponsesAgent registered in Unity Catalog. It calls an LLM endpoint, a Vector Search index built from a chunk table fed by a document parsing pipeline, UC function tools over silver and gold tables, and Genie spaces or MCP servers. MLflow traces and inference tables feed evaluation and monitoring.',
      colW: 150,
      rowH: 60,
      gapX: 22,
      gapY: 32,
      nodes: {
        u: { c: 0, r: 0, cs: 4, h: 46, label: 'Users: Databricks App · Slack · API', tone: 'client', size: 14 },
        gw: { c: 0, r: 1, cs: 4, h: 50, label: 'AI Gateway', sub: 'auth · rate limits · guardrails · usage logs', tone: 'slate', size: 14 },
        ag: { c: 0, r: 2, cs: 4, h: 54, label: 'Agent serving endpoint', sub: 'ResponsesAgent · MLflow model in Unity Catalog', tone: 'violet', size: 14.5 },
        llm: { c: 0, r: 3, label: 'LLM endpoint', sub: 'Foundation Model API\nor external model', tone: 'blue', size: 13.5, subSize: 11.5 },
        vs: { c: 1, r: 3, label: 'Vector Search', sub: 'index over chunks', tone: 'teal', size: 13.5, subSize: 11.5 },
        fn: { c: 2, r: 3, label: 'UC functions', sub: 'SQL / Python tools', tone: 'green', size: 13.5, subSize: 11.5 },
        gn: { c: 3, r: 3, label: 'Genie · MCP', sub: 'managed or custom', tone: 'amber', size: 13.5, subSize: 11.5 },
        ch: { c: 1, r: 4, label: 'Chunk table', sub: 'Delta · CDF on', tone: 'slate', size: 13.5, subSize: 11.5 },
        tb: { c: 2, r: 4, label: 'Silver / Gold', sub: 'governed tables', tone: 'slate', size: 13.5, subSize: 11.5 },
        pdf: { c: 0, r: 4, label: 'PDFs in volume', sub: 'ai_parse_document', tone: 'slate', size: 13.5, subSize: 11.5 },
        mon: { c: 3, r: 4, label: 'Traces + eval', sub: 'MLflow · inference tables', tone: 'rose', size: 13.5, subSize: 11.5 },
      },
      edges: [
        ['u', 'gw'],
        ['gw', 'ag'],
        ['ag', 'llm', { from: 'b', to: 't', fo: -258 }],
        ['ag', 'vs', { from: 'b', to: 't', fo: -86 }],
        ['ag', 'fn', { from: 'b', to: 't', fo: 86 }],
        ['ag', 'gn', { from: 'b', to: 't', fo: 258 }],
        ['pdf', 'ch'],
        ['ch', 'vs', { label: 'sync' }],
        ['tb', 'fn'],
      ],
      extra: (p) => [note(p.pdf.l, p.pdf.b + 30, 'Every box is a Unity Catalog asset → one set of grants, lineage and audit for data, tools and models.', { size: 13, weight: 600 })],
      bottom: 34,
    });
  },

  'agent-rag-prep'() {
    return flow({
      title: 'Preparing documents for RAG',
      desc: 'PDFs land in a UC volume. ai_parse_document extracts text. Text is split into chunks of 300 to 1000 tokens with overlap, keeping headings and metadata such as source, date and access group. Chunks go to a Delta table with Change Data Feed on, and a Delta Sync Vector Search index re-embeds only changed rows.',
      colW: 124,
      rowH: 84,
      gapX: 18,
      gapY: 30,
      nodes: {
        a: { c: 0, r: 0, label: 'Documents', sub: 'PDFs, HTML\nin a UC volume', tone: 'slate', size: 14, subSize: 11.5 },
        b: { c: 1, r: 0, label: 'Parse', sub: 'ai_parse_\ndocument', tone: 'blue', size: 14, subSize: 11.5 },
        c: { c: 2, r: 0, label: 'Chunk', sub: '300–1000 tokens\n+ overlap', tone: 'teal', size: 14, subSize: 11.5 },
        d: { c: 3, r: 0, label: 'Chunk table', sub: 'text + metadata\nCDF on', tone: 'amber', size: 14, subSize: 11.5 },
        e: { c: 4, r: 0, label: 'Vector index', sub: 'Delta Sync:\nre-embed changes', tone: 'violet', size: 14, subSize: 11.5 },
      },
      edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']],
      extra: (p) => [note(p.a.l, p.a.b + 30, 'Retrieval quality is decided here: clean chunk boundaries + metadata for filters and citations.', { size: 12.5, weight: 600 })],
      bottom: 32,
    });
  },

  'agent-lifecycle'() {
    return flow({
      title: 'From notebook to production agent',
      desc: 'Author the agent in code, log it with MLflow including declared resources such as the LLM endpoint, vector index and UC functions, register it in Unity Catalog, deploy it with agents.deploy which creates the serving endpoint, review app and inference tables, then evaluate with MLflow judges and human feedback, feeding fixes back into the code.',
      colW: 124,
      rowH: 84,
      gapX: 18,
      gapY: 30,
      nodes: {
        a: { c: 0, r: 0, label: 'Author', sub: 'ResponsesAgent\n+ tools', tone: 'blue', size: 14, subSize: 11.5 },
        b: { c: 1, r: 0, label: 'Log', sub: 'mlflow log_model\n+ resources', tone: 'teal', size: 14, subSize: 11.5 },
        c: { c: 2, r: 0, label: 'Register', sub: 'UC model\nversion', tone: 'violet', size: 14, subSize: 11.5 },
        d: { c: 3, r: 0, label: 'Deploy', sub: 'agents.deploy:\nendpoint + review', tone: 'green', size: 14, subSize: 11.5 },
        e: { c: 4, r: 0, label: 'Evaluate', sub: 'judges · traces\nhuman feedback', tone: 'amber', size: 14, subSize: 11.5 },
      },
      edges: [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd'],
        ['d', 'e'],
        ['e', 'a', { from: 'b', to: 'b', color: C.orange, dashed: true, label: 'fix prompts, tools, data' }],
      ],
      extra: (p) => [note(p.a.l, p.a.b + 62, 'Declared resources let the endpoint get short-lived credentials automatically → no tokens in code.', { size: 13, weight: 600 })],
      bottom: 40,
    });
  },

  'agent-triage'() {
    return flow({
      title: 'An on-call triage agent for failed jobs',
      desc: 'A job failure event from system tables or a webhook triggers a triage agent on a serving endpoint. It uses read-only tools: get_run_error, get_recent_changes, table_history and search_runbook. The output is a classified root cause, suggested fix and runbook link, plus a draft ticket that a human approves before open_ticket runs.',
      colW: 150,
      rowH: 58,
      gapX: 24,
      gapY: 14,
      nodes: {
        t: { c: 0, r: 1, rs: 2, label: 'Job failed', sub: 'system.lakeflow\njob_run_timeline', tone: 'bad', size: 14, subSize: 11.5 },
        a: { c: 1, r: 1, rs: 2, label: 'Triage agent', sub: 'ResponsesAgent\non serving', tone: 'violet', size: 14.5, subSize: 12 },
        t1: { c: 2, r: 0, label: 'get_run_error', sub: 'system tables + Jobs API', tone: 'green', size: 13, subSize: 11 },
        t2: { c: 2, r: 1, label: 'get_recent_changes', sub: 'Git / bundle deploys', tone: 'green', size: 13, subSize: 11 },
        t3: { c: 2, r: 2, label: 'table_history', sub: 'DESCRIBE HISTORY', tone: 'green', size: 13, subSize: 11 },
        t4: { c: 2, r: 3, label: 'search_runbook', sub: 'Vector Search', tone: 'green', size: 13, subSize: 11 },
        o: { c: 3, r: 0, rs: 3, label: 'Output', sub: 'root cause:\nschema · OOM ·\npermissions · upstream\n+ suggested fix\n+ runbook link', tone: 'client', size: 14, subSize: 11.5 },
        h: { c: 3, r: 3, label: 'open_ticket', sub: 'only after human ✓', tone: 'amber', dashed: true, size: 13, subSize: 11 },
      },
      edges: [
        ['t', 'a'],
        ['a', 't1', { from: 'r', to: 'l', fo: -30 }],
        ['a', 't2', { from: 'r', to: 'l', fo: -10 }],
        ['a', 't3', { from: 'r', to: 'l', fo: 10 }],
        ['a', 't4', { from: 'r', to: 'l', fo: 30 }],
        ['t2', 'o', { from: 'r', to: 'l', color: C.blue }],
        ['t4', 'h', { from: 'r', to: 'l', color: C.orange, dashed: true }],
      ],
      bottom: 6,
    });
  },
};
