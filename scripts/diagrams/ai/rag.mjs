import { C, flow, note } from '../flow.mjs';
import { text } from '../lib.mjs';

export default {
  'rag-pipeline'() {
    const off = ['Sources|PDF, wiki, tickets', 'Parse|text + OCR, keep headings', 'Chunk|300–800 tokens', 'Enrich|metadata + ACL', 'Embed|text → vector', 'Index|vectors + BM25'];
    const on = ['User question|+ user identity (ACL)', 'Rewrite query|standalone search query', 'Hybrid search|keyword + vector, ACL filter', 'Rerank|top 50 → best 5', 'Build context|5 chunks labelled [S1]…', 'LLM|answers only from sources', 'Answer + citations|"…within 1 year [S1]"'];
    const nodes = {};
    off.forEach((s, i) => {
      const [label, sub] = s.split('|');
      nodes[`o${i}`] = { c: 0, r: i, label, sub, tone: i === 5 ? 'db' : 'green', h: 54 };
    });
    on.forEach((s, i) => {
      const [label, sub] = s.split('|');
      nodes[`n${i}`] = { c: 1, r: i, label, sub, tone: i === 0 ? 'client' : i === 5 ? 'violet' : i === 6 ? 'teal' : 'blue', h: 54 };
    });
    const edges = [];
    for (let i = 0; i < 5; i++) edges.push([`o${i}`, `o${i + 1}`]);
    for (let i = 0; i < 6; i++) edges.push([`n${i}`, `n${i + 1}`]);
    edges.push(['o5', 'n2', { from: 'r', to: 'l', color: C.green, label: 'reads', dashed: true }]);
    return flow({
      title: 'RAG end to end: offline indexing and online query',
      desc: 'Offline: sources are parsed, chunked, enriched, embedded and indexed. Online: the question is rewritten, searched with hybrid search, reranked, assembled into context and answered by the LLM with citations.',
      nodes,
      edges,
      colW: 250,
      rowH: 54,
      gapX: 80,
      gapY: 20,
      top: 40,
      groups: [
        { ids: off.map((_, i) => `o${i}`), label: 'OFFLINE · runs when documents change', tone: 'green' },
        { ids: on.map((_, i) => `n${i}`), label: 'ONLINE · runs for every question', tone: 'blue' },
      ],
    });
  },

  'rag-parent-child'() {
    return flow({
      title: 'Parent-child (small-to-big) retrieval',
      desc: 'The query matches small child chunk c2 precisely; the system then sends the whole parent section P7 to the LLM for full context.',
      colW: 190,
      rowH: 70,
      gapX: 22,
      gapY: 58,
      nodes: {
        q: { c: 0, r: 0, cs: 3, w: 520, label: 'Query: "refund for a broken item after 6 months"', tone: 'client', h: 50 },
        c1: { c: 0, r: 1, label: 'child c1', sub: '"Refunds within 30 days for any reason…"', tone: 'slate', size: 14.5 },
        c2: { c: 1, r: 1, label: 'child c2 ✓ match', sub: '"Defective items: refunds up to 1 year…"', tone: 'amber', size: 14.5 },
        c3: { c: 2, r: 1, label: 'child c3', sub: '"Refunds go to the original payment method…"', tone: 'slate', size: 14.5 },
        llm: { c: 0, r: 2, cs: 3, w: 520, label: 'LLM receives ALL of P7 (1,400 tokens)', sub: 'precise match + full surrounding context', tone: 'violet', h: 56 },
      },
      groups: [{ ids: ['c1', 'c2', 'c3'], label: 'Parent P7 · "Section 4 Refunds" · 1,400 tokens', tone: 'green', pad: 14 }],
      edges: [
        ['q', 'c2', { label: '1 search small chunks', color: C.blue, ldx: 92, ldy: -6 }],
        ['c2', 'llm', { label: '2 return the whole parent', color: C.green, from: 'b', to: 't', ldx: 104, ldy: 2 }],
      ],
      extra: (p) => [note(p.c1.l, p.llm.b + 30, 'Small chunks match precisely. Big parents give the LLM enough context to answer.', { size: 13 })],
      bottom: 22,
    });
  },

  'rag-retrieve-rerank'() {
    return flow({
      title: 'Retrieve wide, rerank, send narrow',
      desc: 'The query runs BM25 and vector search in parallel (top 50 each), Reciprocal Rank Fusion merges them, a cross-encoder reranks the 50 candidates and only the top 5 go into the prompt.',
      colW: 250,
      rowH: 56,
      gapX: 40,
      gapY: 40,
      nodes: {
        q: { c: 0.5, r: 0, w: 220, label: 'User query', tone: 'client' },
        bm: { c: 0, r: 1, label: 'BM25 keyword search', sub: 'top 50 · exact words, codes, names', tone: 'orange' },
        vec: { c: 1, r: 1, label: 'Vector search', sub: 'top 50 · meaning, paraphrases', tone: 'violet' },
        rrf: { c: 0.5, r: 2, w: 460, label: 'RRF fuse → 50 candidates', sub: 'score = Σ 1 / (60 + rank)', tone: 'blue' },
        ce: { c: 0.5, r: 3, w: 340, label: 'Cross-encoder rerank', sub: 'reads query + chunk together · ~100 ms', tone: 'indigo' },
        top: { c: 0.5, r: 4, w: 220, label: 'Top 5 → prompt', tone: 'green' },
      },
      edges: [
        ['q', 'bm', { from: 'b', to: 't' }],
        ['q', 'vec', { from: 'b', to: 't' }],
        ['bm', 'rrf', { from: 'b', to: 't', to_off: -60 }],
        ['vec', 'rrf', { from: 'b', to: 't', to_off: 60 }],
        ['rrf', 'ce'],
        ['ce', 'top'],
      ],
      extra: (p) => [
        text(p.rrf.r + 14, p.rrf.cy, 'wide:\nrecall', { size: 12.5, weight: 700, fill: C.blue, anchor: 'start' }),
        text(p.top.r + 14, p.top.cy, 'narrow:\nprecision', { size: 12.5, weight: 700, fill: C.green, anchor: 'start' }),
        note(p.bm.l, p.top.b + 30, 'Filters (tenant, ACL, version) run INSIDE both searches, never after.', { size: 13 }),
      ],
      bottom: 22,
    });
  },

  'rag-acl'() {
    return flow({
      title: 'Document-level access control at retrieval time',
      desc: "The user's SSO token resolves to groups; the search filters by tenant and ACL groups, so HR-only chunks are never returned to an engineer.",
      colW: 280,
      rowH: 58,
      gapX: 60,
      gapY: 44,
      nodes: {
        u: { c: 0, r: 0, label: 'User signs in (SSO token)', sub: 'Priya, engineering', tone: 'client' },
        g: { c: 1, r: 0, label: 'Resolve groups (IdP)', sub: '["eng", "all-employees"]', tone: 'amber' },
        s: { c: 0, r: 1, cs: 2, w: 560, label: 'search(query, filter)', sub: 'tenant_id = "acme" AND acl_groups ∩ user_groups ≠ ∅', tone: 'blue', subSize: 13.5 },
        ok: { c: 0, r: 2, label: '✓ Eng + all-employee chunks', sub: 'reach the prompt', tone: 'green' },
        no: { c: 1, r: 2, label: '✗ HR-only chunks', sub: 'acl = ["hr-team"] · never returned', tone: 'bad', dashed: true },
      },
      edges: [
        ['u', 'g', { label: 'token' }],
        ['g', 's', { from: 'b', to: 't', to_off: 170, label: 'cached ~5 min', ldx: 0 }],
        ['s', 'ok', { from: 'b', to: 't', fo: -170, color: C.green }],
        ['s', 'no', { from: 'b', to: 't', fo: 170, color: C.red, dashed: true }],
      ],
      extra: (p) => [note(p.ok.l, p.ok.b + 30, 'The filter is the security boundary. "Do not reveal HR data" in a prompt is not access control.', { size: 13 })],
      bottom: 22,
    });
  },

  'rag-corrective'() {
    return flow({
      title: 'Corrective RAG (CRAG)',
      desc: 'Retrieved chunks are graded by a small LLM: relevant chunks go to generation, ambiguous ones trigger a query rewrite and second retrieval, irrelevant ones fall back to another source or an honest abstain.',
      colW: 186,
      rowH: 56,
      gapX: 26,
      gapY: 56,
      right: 30,
      nodes: {
        q: { c: 1, r: 0, label: 'User query', tone: 'client' },
        r: { c: 1, r: 1, label: 'Retrieve chunks', tone: 'blue' },
        g: { c: 1, r: 2, label: 'Grade chunks', sub: 'small LLM: relevant?', tone: 'amber' },
        gen: { c: 0, r: 3, label: 'Generate answer', sub: 'with citations', tone: 'green' },
        no: { c: 1, r: 3, label: 'Fallback or abstain', sub: 'web search, or "I don\'t know"', tone: 'bad' },
        rw: { c: 2, r: 3, label: 'Rewrite query', sub: 'then retrieve again', tone: 'orange' },
      },
      edges: [
        ['q', 'r'],
        ['r', 'g'],
        ['g', 'gen', { from: 'l', to: 't', label: 'relevant', color: C.green }],
        ['g', 'no', { label: 'irrelevant', color: C.red }],
        ['g', 'rw', { from: 'r', to: 't', label: 'ambiguous', color: C.orange }],
        ['rw', 'r', { from: 'r', to: 'r', color: C.orange, dashed: true, label: 'retry once', out: 22 }],
      ],
    });
  },

  'rag-debug'() {
    const qs = [
      ['Is the answer in the corpus at all?', 'no', 'CONTENT GAP', 'write or fix the document'],
      ['Is the parsed chunk text correct?', 'no', 'PARSING BUG', 'tables, OCR, headers'],
      ['Is the right chunk in the top 50?', 'no', 'RETRIEVAL MISS', 'hybrid search, embedder, filters, chunking, query rewrite'],
      ['Is it in the top-k sent to the LLM?', 'no', 'RANKING MISS', 'add a reranker, raise k'],
      ['Is the answer still wrong?', 'yes', 'GENERATION MISS', 'prompt, chunk order, conflicting chunks, model'],
      ['Is the citation wrong?', 'yes', 'CITATION BUG', 'chunk IDs, citation validator'],
    ];
    const nodes = { start: { c: 0, r: 0, label: 'Bad answer reported', sub: 'open the trace: query, filters, chunks + ranks, prompt', tone: 'slate', h: 60 } };
    const edges = [];
    qs.forEach(([q, ans, diag, fix], i) => {
      nodes[`q${i}`] = { c: 0, r: i + 1, label: q, tone: i < 4 ? 'blue' : 'violet', h: 52, size: 15 };
      nodes[`d${i}`] = { c: 1, r: i + 1, label: diag, sub: fix, tone: 'bad', h: 52, size: 14.5, subSize: 12.5 };
      edges.push([`q${i}`, `d${i}`, { label: ans, color: C.red }]);
      edges.push([i ? `q${i - 1}` : 'start', `q${i}`, { label: i ? (qs[i - 1][1] === 'no' ? 'yes' : 'no') : undefined, color: C.green }]);
    });
    return flow({
      title: 'Debugging RAG: retrieval miss vs generation miss',
      desc: 'Walk down the questions in order. The first four check whether the right text reached the prompt (retrieval side); the last two check whether the model used it well (generation side).',
      nodes,
      edges,
      colW: 292,
      rowH: 52,
      gapX: 64,
      gapY: 26,
      top: 4,
      left: 22,
      extra: (p) => [
        `<path d="M${p.q0.l - 14},${p.q0.t} V${p.q3.b}" stroke="#3b82f6" stroke-width="4" stroke-linecap="round"/>`,
        text(p.q0.l - 24, (p.q0.t + p.q3.b) / 2, 'RETRIEVAL SIDE', { size: 11.5, weight: 800, fill: C.blue }).replace('<text ', `<text transform="rotate(-90 ${p.q0.l - 24} ${(p.q0.t + p.q3.b) / 2})" `),
        `<path d="M${p.q4.l - 14},${p.q4.t} V${p.q5.b}" stroke="#8b5cf6" stroke-width="4" stroke-linecap="round"/>`,
        text(p.q4.l - 24, (p.q4.t + p.q5.b) / 2, 'GENERATION', { size: 11.5, weight: 800, fill: C.violet }).replace('<text ', `<text transform="rotate(-90 ${p.q4.l - 24} ${(p.q4.t + p.q5.b) / 2})" `),
      ],
    });
  },
};
