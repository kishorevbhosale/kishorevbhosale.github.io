import { C, flow, note } from '../flow.mjs';
import { pill } from '../lib.mjs';

export default {
  'labs-capstone'() {
    return flow({
      title: 'Capstone architecture (online path)',
      desc: 'Cursor talks to the unified MCP server over stdio and JSON-RPC; a CLI or app calls the Agent API with HTTP POST /support. Both make HTTP tool calls to the Tickets API and the RAG API. The RAG API and the Agent API send LLM calls through the LiteLLM gateway, which uses OpenAI in the cloud and falls back to a local Ollama model.',
      colW: 250,
      rowH: 58,
      gapX: 90,
      gapY: 46,
      right: 20,
      nodes: {
        cursor: { c: 0, r: 0, label: 'Cursor (MCP host)', tone: 'client' },
        cli: { c: 1, r: 0, label: 'CLI / curl / app', tone: 'client' },
        mcp: { c: 0, r: 1, label: 'Unified MCP server', sub: '4 tools, resource, prompt', tone: 'service', h: 80 },
        agent: { c: 1, r: 1, label: 'Agent API :8005', sub: 'guard, 8-step loop, approval, traces', tone: 'service', h: 80 },
        tickets: { c: 0, r: 2.15, label: 'Tickets API :8080', sub: 'system of record (in-memory)', tone: 'db', h: 80 },
        rag: { c: 1, r: 2.15, label: 'RAG API :8004', sub: 'BM25 + dense + RRF, rerank, citations', tone: 'service', h: 80 },
        llm: { c: 1, r: 3.25, label: 'LiteLLM :4000', sub: 'keys, retry, cache, fallback, spend', tone: 'teal' },
        openai: { c: 1, r: 4.3, w: 150, dx: -82, label: 'OpenAI', sub: 'cloud', tone: 'violet' },
        ollama: { c: 1, r: 4.3, w: 150, dx: 82, label: 'Ollama', sub: 'local fallback', tone: 'violet' },
      },
      edges: [
        ['cursor', 'mcp', { label: 'stdio, JSON-RPC' }],
        ['cli', 'agent', { label: 'HTTP POST /support' }],
        ['mcp', 'tickets', { from: 'b', to: 't' }],
        ['mcp', 'rag', { from: 'b', to: 't' }],
        ['agent', 'tickets', { from: 'b', to: 't' }],
        ['agent', 'rag', { from: 'b', to: 't' }],
        ['rag', 'llm', { label: 'chat completion', color: C.teal }],
        ['agent', 'llm', { from: 'r', to: 'r', out: 30, color: C.teal, label: 'LLM calls', at: 1 }],
        ['llm', 'openai', { from: 'b', to: 't', color: C.violet }],
        ['llm', 'ollama', { from: 'b', to: 't', color: C.violet, dashed: true }],
      ],
      extra: (p) => [
        pill((p.mcp.cx + p.agent.cx) / 2, (p.mcp.b + p.tickets.t) / 2, 'HTTP tool calls', { size: 12.5 }),
        note(p.tickets.l, p.llm.t + 6, 'Every model call goes\nthrough one gateway:\nkeys, cache and fallback\nlive in one place.', { size: 13.5 }),
      ],
    });
  },

  'labs-offline'() {
    const lanes = [
      ['Index the docs', 'green', ['docs/*.md', 'Heading-aware chunks', 'BM25 + bge-small vectors', 'In-memory index']],
      ['Evals · CI nightly', 'amber', ['CI nightly', 'Regenerate eval answers', 'Faithfulness + abstain tests', 'Gate']],
      ['Tool contract · each MCP release', 'indigo', ['MCP release', 'Snapshot tools/list schema', 'Diff in code review']],
    ];
    const tones = {
      green: ['slate', 'green', 'green', 'db'],
      amber: ['slate', 'violet', 'amber', 'green'],
      indigo: ['slate', 'service', 'amber'],
    };
    const nodes = {};
    const edges = [];
    const groups = [];
    lanes.forEach(([label, tone, steps], li) => {
      const ids = steps.map((s, i) => {
        const id = `l${li}s${i}`;
        nodes[id] = { c: i, r: li * 1.55, label: s, tone: tones[tone][i], h: 58, size: 15 };
        if (i) edges.push([`l${li}s${i - 1}`, id]);
        return id;
      });
      groups.push({ ids, label, tone, pad: 14 });
    });
    return flow({
      title: 'Capstone offline path',
      desc: 'Three offline jobs: markdown docs are chunked by heading, indexed with BM25 and bge-small vectors into an in-memory index; CI nightly regenerates eval answers and runs faithfulness and abstain tests as a gate; each MCP release snapshots the tools/list schema and diffs it in code review.',
      nodes,
      edges,
      groups,
      colW: 144,
      rowH: 58,
      gapX: 26,
      gapY: 30,
      top: 22,
    });
  },
};
