import { C, flow } from '../flow.mjs';
import { arrow, badge, pill, text } from '../lib.mjs';

export default {
  'aisd-framework'() {
    const steps = [
      ['Clarify', 'users, job, metrics, worst failure', 'blue', 0],
      ['Requirements', 'quality, latency, cost, safety', 'blue', 1],
      ['Estimate', 'QPS, tokens, $ per month', 'blue', 2],
      ['High-level design', 'online + offline paths', 'indigo', 3.75],
      ['Deep dives', 'retrieval, model, evals, guardrails', 'indigo', 4.75],
      ['Scale + reliability', '10x, provider outage, fallbacks', 'green', 6.5],
      ['Trade-offs + roadmap', 'v1 → v2 → v3, what not to build', 'green', 7.5],
    ];
    const mins = [null, null, '3–5 min', '8–10 min', '12–15 min', '4–5 min', '3–5 min'];
    const nodes = {};
    const edges = [];
    steps.forEach(([label, sub, tone, r], i) => {
      nodes[`s${i}`] = { c: 0, r, label, sub, tone, h: 52 };
      if (i) edges.push([`s${i - 1}`, `s${i}`]);
    });
    return flow({
      title: 'Seven steps for any AI system design round',
      desc: 'Frame the problem (clarify, requirements, estimate), design it (high-level design, deep dives), then harden it (scale and reliability, trade-offs and roadmap), with a time budget for each step in a 45-minute round.',
      nodes,
      edges,
      colW: 380,
      rowH: 52,
      gapY: 18,
      top: 14,
      right: 100,
      groups: [
        { ids: ['s0', 's1', 's2'], label: 'FRAME IT · ~10 min', tone: 'blue' },
        { ids: ['s3', 's4'], label: 'DESIGN IT · ~22 min', tone: 'indigo' },
        { ids: ['s5', 's6'], label: 'HARDEN IT · ~8 min', tone: 'green' },
      ],
      extra: (p) => {
        const out = [];
        steps.forEach((s, i) => {
          const q = p[`s${i}`];
          out.push(badge(q.l + 26, q.cy, i + 1, { tone: s[2], r: 13 }));
          if (mins[i]) out.push(text(q.r + 30, q.cy, mins[i], { size: 13.5, weight: 650, fill: C.muted, anchor: 'start' }));
        });
        const a = p.s0;
        const b = p.s1;
        const x = a.r + 28;
        out.push(`<path d="M${x - 8},${a.cy} H${x} V${b.cy} H${x - 8}" fill="none" stroke="#94a3b8" stroke-width="2"/>`);
        out.push(text(x + 10, (a.cy + b.cy) / 2, '5–7 min', { size: 13.5, weight: 650, fill: C.muted, anchor: 'start' }));
        return out;
      },
    });
  },

  'aisd-cost'() {
    const x0 = 20;
    const barX = 250;
    const barW = 330;
    const max = 21600;
    const rows = [
      { label: 'Baseline', sub: 'large model, 8 chunks', lo: 21600, hi: 21600, display: '~$21,600', tone: 'rose' },
      { label: 'Optimised', sub: '70% small model, caching, 5 chunks', lo: 8000, hi: 10000, display: '~$8–10k', tone: 'green' },
    ];
    const body = [text(x0, 28, 'Internal RAG assistant · 1.1M requests/month', { size: 15, weight: 700, fill: C.ink, anchor: 'start', middle: false })];
    rows.forEach((r, i) => {
      const y = 56 + i * 70;
      const c = { rose: '#f43f5e', green: '#10b981' }[r.tone];
      body.push(text(x0, y + 14, r.label, { size: 15, weight: 700, fill: C.ink, anchor: 'start', middle: false }));
      body.push(text(x0, y + 34, r.sub, { size: 12.5, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
      body.push(`<rect x="${barX}" y="${y}" width="${barW}" height="38" rx="6" fill="#f1f5f9"/>`);
      body.push(`<rect x="${barX}" y="${y}" width="${((r.lo / max) * barW).toFixed(1)}" height="38" rx="6" fill="${c}" opacity="0.9"/>`);
      if (r.hi > r.lo) {
        body.push(`<rect x="${(barX + (r.lo / max) * barW).toFixed(1)}" y="${y}" width="${(((r.hi - r.lo) / max) * barW).toFixed(1)}" height="38" fill="${c}" opacity="0.4"/>`);
      }
      body.push(text(barX + barW + 12, y + 19, r.display, { size: 14.5, weight: 700, fill: C.ink, anchor: 'start' }));
    });
    body.push(text(x0, 210, 'Per request: (4,550 in × $3 + 400 out × $15) / 1M ≈ $0.02. Prices are illustrative.', { size: 13, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
    return {
      w: 680,
      h: 230,
      title: 'Cost levers cut the monthly bill by more than half',
      desc: 'For an internal RAG assistant at 1.1M requests per month, a large model with 8 chunks costs about $21,600 per month; routing 70 percent to a small model, prompt caching and 5 chunks instead of 8 brings it to roughly $8,000 to $10,000.',
      body,
    };
  },

  'aisd-rag-assistant'() {
    return flow({
      title: 'Enterprise RAG assistant with permission-aware retrieval',
      desc: 'Offline: connectors publish change events to Kafka, documents are parsed, chunked and embedded into a hybrid index that also stores ACLs synced every 5 minutes. Online: the user goes through the gateway with SSO to the orchestrator, which calls the retriever (ACL-filtered search), identity, guardrails and the LLM gateway.',
      colW: 144,
      rowH: 60,
      gapX: 26,
      gapY: 40,
      top: 14,
      nodes: {
        conn: { c: 0, r: 0, label: 'Connectors', sub: 'Confluence, SharePoint', tone: 'slate' },
        kafka: { c: 1, r: 0, label: 'Kafka', sub: 'change events', tone: 'teal' },
        parse: { c: 2, r: 0, label: 'Parse + chunk', sub: 'by headings', tone: 'green' },
        embed: { c: 3, r: 0, label: 'Embed workers', tone: 'green' },
        acl: { c: 0, r: 1, label: 'ACL sync', sub: 'every 5 min', tone: 'amber' },
        idx: { c: 3, r: 1, label: 'Hybrid index', sub: 'vectors + BM25 + ACL per chunk', tone: 'db' },
        user: { c: 0, r: 2.6, label: 'User', sub: 'web, Slack, Teams', tone: 'client' },
        gw: { c: 1, r: 2.6, label: 'Gateway', sub: '+ SSO login', tone: 'service' },
        orch: { c: 2, r: 2.6, label: 'Orchestrator', tone: 'service' },
        ret: { c: 3, r: 2.6, label: 'Retriever', sub: 'rerank 50 → 6', tone: 'service' },
        idn: { c: 1, r: 3.6, label: 'Identity', sub: 'user → groups', tone: 'amber' },
        guard: { c: 2, r: 3.6, label: 'Guardrails', sub: 'input + output', tone: 'amber' },
        llm: { c: 3, r: 3.6, label: 'LLM gateway', sub: 'small / large', tone: 'violet' },
      },
      edges: [
        ['conn', 'kafka'],
        ['kafka', 'parse'],
        ['parse', 'embed'],
        ['embed', 'idx'],
        ['acl', 'idx', { label: 'permissions', color: C.amber }],
        ['idx', 'ret', { color: C.green }],
        ['user', 'gw'],
        ['gw', 'orch'],
        ['orch', 'ret'],
        ['orch', 'idn', { from: 'b', to: 't', fo: -30 }],
        ['orch', 'guard', { from: 'b', to: 't' }],
        ['orch', 'llm', { from: 'b', to: 't', fo: 30 }],
      ],
      groups: [
        { ids: ['conn', 'kafka', 'parse', 'embed', 'acl', 'idx'], label: 'OFFLINE · keep the index fresh and permission-aware', tone: 'green' },
        { ids: ['user', 'gw', 'orch', 'ret', 'idn', 'guard', 'llm'], label: 'ONLINE · answer one question', tone: 'blue' },
      ],
      extra: (p) => [pill(p.idx.cx, (p.idx.b + 16 + p.ret.t - 34) / 2, 'ACL-filtered search', { size: 12.5, color: C.green })],
    });
  },

  'aisd-support-agent'() {
    return flow({
      title: 'Support agent: routed flows with a tool gateway',
      desc: 'Customer messages go through the conversation service and a small-model intent and risk router into an intent flow (agent loop, max 5 steps). The flow uses a tool gateway, policy RAG, the LLM gateway, or hands off to a human. The tool gateway calls the order, refund and shipping services as the customer.',
      colW: 150,
      rowH: 62,
      gapX: 24,
      gapY: 40,
      nodes: {
        cust: { c: 0, r: 0, label: 'Customer', sub: 'web, app, email', tone: 'client' },
        conv: { c: 1, r: 0, label: 'Conversation service', sub: 'state in Postgres', tone: 'service' },
        router: { c: 2, r: 0, label: 'Intent + risk router', sub: 'small model', tone: 'violet' },
        flow: { c: 3, r: 0, label: 'Intent flow', sub: 'loop, ≤ 5 steps', tone: 'service' },
        tg: { c: 0, r: 1.1, label: 'Tool gateway', sub: 'limits, idempotency keys', tone: 'amber', h: 78 },
        rag: { c: 1, r: 1.1, label: 'Policy RAG', sub: 'versioned docs, citations', tone: 'green', h: 78 },
        llm: { c: 2, r: 1.1, label: 'LLM gateway', sub: 'small / large, cached prefix', tone: 'violet', h: 78 },
        hand: { c: 3, r: 1.1, label: 'Human handoff', sub: 'with a 5-line summary', tone: 'teal', h: 78 },
        order: { c: 0, r: 2.45, label: 'Order service', tone: 'slate' },
        refund: { c: 1, r: 2.45, label: 'Refund service', sub: 'auto only ≤ $100', tone: 'slate' },
        ship: { c: 2, r: 2.45, label: 'Shipping API', tone: 'slate' },
      },
      edges: [
        ['cust', 'conv'],
        ['conv', 'router'],
        ['router', 'flow'],
        ['flow', 'hand', { from: 'b', to: 't' }],
        ['flow', 'llm', { from: 'b', to: 't' }],
        ['flow', 'rag', { from: 'b', to: 't' }],
        ['flow', 'tg', { from: 'b', to: 't' }],
        ['tg', 'order', { from: 'b', to: 't' }],
        ['tg', 'refund', { from: 'b', to: 't' }],
        ['tg', 'ship', { from: 'b', to: 't' }],
      ],
      groups: [{ ids: ['order', 'refund', 'ship'], tone: 'slate', pad: 14 }],
      extra: (p) => [text(p.ship.r + 30, p.ship.cy, 'Business services,\ncalled with the\ncustomer\'s identity', { size: 13.5, weight: 600, fill: C.muted, anchor: 'start' })],
    });
  },

  'aisd-code-review'() {
    return flow({
      title: 'Code-review bot: async pipeline with a verify pass',
      desc: 'A git webhook puts the PR on a queue; the context builder gathers the diff, callers, tests and rules using a code index; pass 1 reviews each file chunk, pass 2 verifies each comment by quoting the line; at most 5 to 10 ranked comments are published and developer feedback tunes the categories.',
      colW: 260,
      rowH: 54,
      gapX: 110,
      gapY: 26,
      nodes: {
        hook: { c: 0, r: 0, label: 'Git webhook', sub: 'PR opened / updated', tone: 'slate' },
        q: { c: 0, r: 1, label: 'Queue', sub: 'async, results within 5 min', tone: 'teal' },
        ctx: { c: 0, r: 2, label: 'Context builder', sub: 'diff, callers, tests, rules', tone: 'service' },
        p1: { c: 0, r: 3, label: 'Pass 1: review', sub: 'per file chunk, via LLM gateway', tone: 'violet' },
        p2: { c: 0, r: 4, label: 'Pass 2: verify', sub: '"quote the line" or drop it', tone: 'amber' },
        pub: { c: 0, r: 5, label: 'Publish', sub: 'top 5–10 comments, no lint dups', tone: 'green' },
        idx: { c: 1, r: 2, label: 'Code index', sub: 'symbols, call graph, embeddings', tone: 'db' },
        fb: { c: 1, r: 5, label: 'Developer feedback', sub: 'resolved, replies', tone: 'client' },
      },
      edges: [
        ['hook', 'q'],
        ['q', 'ctx'],
        ['ctx', 'p1'],
        ['p1', 'p2'],
        ['p2', 'pub', { color: C.green }],
        ['idx', 'ctx', { label: 'related code', color: C.green }],
        ['pub', 'fb'],
        ['fb', 'p1', { from: 't', to: 'r', dashed: true, color: C.blue, label: 'precision per category', at: 0 }],
      ],
    });
  },

  'aisd-gateway'() {
    const steps = [
      ['1  Identity', 'service id → tenant, app, data class'],
      ['2  Quotas', 'token buckets on tokens/min, monthly budgets'],
      ['3  Guardrails', 'PII redaction, injection checks'],
      ['4  Cache', 'exact match, keys scoped by tenant'],
      ['5  Router', 'logical model → provider, fallbacks, breakers'],
    ];
    const nodes = {
      apps: { c: 0, r: 0, cs: 4, w: 380, label: 'Team apps and agents', sub: 'SDK, OpenAI-compatible API', tone: 'client' },
    };
    const edges = [['apps', 'g0']];
    steps.forEach(([label, sub], i) => {
      nodes[`g${i}`] = { c: 0, r: 1.35 + i * 0.92, cs: 4, w: 600, h: 44, label, sub, tone: 'service', nowrap: true, size: 15, subSize: 13 };
      if (i) edges.push([`g${i - 1}`, `g${i}`, { width: 1.5 }]);
    });
    Object.assign(nodes, {
      pa: { c: 0, r: 6.6, label: 'Provider A', sub: 'primary', tone: 'violet' },
      pb: { c: 1, r: 6.6, label: 'Provider B', sub: 'fallback', tone: 'violet' },
      self: { c: 2, r: 6.6, label: 'Self-hosted', sub: 'vLLM pool', tone: 'violet' },
      kafka: { c: 3, r: 6.6, label: 'Kafka', sub: 'async logs, cost', tone: 'teal' },
      ledger: { c: 2, r: 7.75, cs: 2, w: 300, label: 'Traces, cost ledger', sub: 'chargeback, evals', tone: 'db' },
    });
    return flow({
      title: 'Multi-tenant AI gateway',
      desc: 'Team apps call one gateway that runs five steps in order: identity, token quotas, guardrails, tenant-scoped cache and a router. The router sends traffic to a primary provider, a fallback provider or a self-hosted vLLM pool, and logs go asynchronously through Kafka to traces, a cost ledger, chargeback and evals.',
      nodes,
      edges,
      colW: 150,
      rowH: 52,
      gapX: 24,
      gapY: 22,
      groups: [{ ids: ['g0', 'g1', 'g2', 'g3', 'g4'], label: 'AI GATEWAY · stateless, multi-AZ', tone: 'indigo', pad: 14 }],
      extra: (p) => {
        const out = [];
        const g = p.g4;
        const gb = g.b + 14;
        for (const id of ['pa', 'pb', 'self']) out.push(arrow([p[id].cx, gb, p[id].cx, p[id].t - 2], { color: C.violet }));
        out.push(arrow([p.kafka.cx, gb, p.kafka.cx, p.kafka.t - 2], { color: C.teal, dashed: true }));
        out.push(arrow([p.kafka.cx, p.kafka.b, p.kafka.cx, p.ledger.t - 2], { color: C.teal }));
        out.push(text(p.pa.l, p.ledger.cy, 'Restricted data → self-hosted\nor approved in-region only.', { size: 13, weight: 500, fill: C.muted, anchor: 'start' }));
        return out;
      },
    });
  },

  'aisd-search'() {
    return flow({
      title: 'Search: LLMs offline, classic ranking online',
      desc: 'Online path with no LLM call: query, query service, candidate generation (BM25, ANN and filters, about 1,000 items), a GBDT ranker and a business re-rank. Offline and nearline: an LLM rewrites head queries, the catalog is enriched and embedded by an LLM into the ANN and keyword index, and click events from Kafka feed the feature store.',
      colW: 180,
      rowH: 58,
      gapX: 56,
      gapY: 30,
      top: 14,
      nodes: {
        q: { c: 2, r: 0, label: 'Query', tone: 'client' },
        qs: { c: 2, r: 1, label: 'Query service', sub: 'spell, rewrite, embed', tone: 'service' },
        cand: { c: 2, r: 2, label: 'Candidates', sub: 'BM25 + ANN, ~1,000', tone: 'service' },
        rank: { c: 2, r: 3, label: 'Ranker', sub: 'GBDT on features', tone: 'service' },
        rr: { c: 2, r: 4, label: 'Re-rank', sub: 'stock, diversity', tone: 'green' },
        rw: { c: 1, r: 1, label: 'LLM rewrites', sub: 'head queries, daily', tone: 'violet' },
        cat: { c: 0, r: 1, label: 'Catalog', sub: '10M products', tone: 'slate' },
        enr: { c: 0, r: 2, label: 'LLM enrich', sub: '+ embed', tone: 'violet' },
        idx: { c: 1, r: 2, label: 'ANN + keyword index', tone: 'db' },
        kafka: { c: 0, r: 3, label: 'Kafka events', sub: 'clicks, carts, orders', tone: 'teal' },
        fs: { c: 1, r: 3, label: 'Feature store', sub: 'Redis', tone: 'db' },
      },
      edges: [
        ['q', 'qs'],
        ['qs', 'cand'],
        ['cand', 'rank'],
        ['rank', 'rr'],
        ['rw', 'qs', { color: C.violet }],
        ['cat', 'enr'],
        ['enr', 'idx'],
        ['idx', 'cand', { color: C.green }],
        ['kafka', 'fs'],
        ['fs', 'rank', { color: C.green }],
      ],
      groups: [
        { ids: ['rw', 'cat', 'enr', 'idx', 'kafka', 'fs'], label: 'OFFLINE / NEARLINE · LLMs live here', tone: 'violet' },
        { ids: ['q', 'qs', 'cand', 'rank', 'rr'], label: 'ONLINE · p99 < 200 ms', tone: 'blue' },
      ],
      extra: (p) => [text(p.cat.l, p.rr.cy, 'No LLM call on the online path:\n2,000 QPS × LLM ≈ $110k/month + 200–500 ms.', { size: 13.5, weight: 600, fill: C.red, anchor: 'start' })],
    });
  },

  'aisd-extraction'() {
    return flow({
      title: 'Document extraction: validate, then post or review',
      desc: 'Documents arrive by email, SFTP or API into an object store and queue, are classified, OCR-ed and extracted by an LLM into a JSON schema with source spans. Validation rules decide: high-confidence documents post to the ERP automatically, low-confidence ones go to a human review UI that shows only the weak fields; corrections feed the eval set.',
      colW: 260,
      rowH: 56,
      gapX: 60,
      gapY: 28,
      nodes: {
        src: { c: 0, r: 0, label: 'Sources', sub: 'email, SFTP, API', tone: 'slate' },
        store: { c: 0, r: 1, label: 'Object store + queue', sub: 'retries, dead-letter queue', tone: 'teal' },
        cls: { c: 0, r: 2, label: 'Classify', sub: 'doc type, scan quality', tone: 'service' },
        ocr: { c: 0, r: 3, label: 'OCR + layout', tone: 'service' },
        llm: { c: 1, r: 3, label: 'LLM extract', sub: 'JSON schema + source span', tone: 'violet' },
        val: { c: 1, r: 4, label: 'Validate', sub: 'totals add up, vendor, PO, duplicates', tone: 'amber' },
        hr: { c: 0, r: 5, label: 'Human review UI', sub: 'only weak fields shown', tone: 'bad' },
        erp: { c: 1, r: 5.6, label: 'ERP posting', sub: 'straight-through > 80%', tone: 'green' },
      },
      edges: [
        ['src', 'store'],
        ['store', 'cls'],
        ['cls', 'ocr'],
        ['ocr', 'llm'],
        ['llm', 'val'],
        ['val', 'hr', { from: 'l', to: 't', label: 'low confidence', color: C.red }],
        ['val', 'erp', { label: 'high confidence', color: C.green }],
        ['hr', 'erp', { from: 'b', to: 'l', label: 'fixed', color: C.green }],
      ],
      extra: (p) => [
        text(p.hr.cx, p.hr.b + 50, 'corrections feed the eval set', { size: 13, weight: 600, fill: C.muted, italic: true }),
      ],
      bottom: 30,
    });
  },
};
