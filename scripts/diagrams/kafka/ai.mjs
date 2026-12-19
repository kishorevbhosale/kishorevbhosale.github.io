import { C, flow, note } from '../flow.mjs';

const s = { size: 14, subSize: 11.5 };

export default {
  'ai-backbone'() {
    return flow({
      title: 'Kafka as the event backbone of an AI platform',
      desc: 'App events, database changes captured with CDC, and user clicks or IoT signals flow into Kafka, which keeps a replayable history. From Kafka, stream processors compute real-time features for a feature store, a RAG indexer chunks and embeds documents into a vector database, AI agents react to business events and publish actions, and LLM telemetry plus raw events land in the lake for evaluation and training.',
      colW: 190,
      rowH: 60,
      gapX: 56,
      gapY: 18,
      nodes: {
        s1: { c: 0, r: 0.5, label: 'App events', sub: 'orders, tickets, payments', tone: 'blue', ...s },
        s2: { c: 0, r: 1.5, label: 'DB changes (CDC)', sub: 'docs, products, profiles', tone: 'blue', ...s },
        s3: { c: 0, r: 2.5, label: 'Clicks / IoT', sub: 'behaviour signals', tone: 'blue', ...s },
        k: { c: 1, r: 0, rs: 4, label: 'Kafka', sub: 'event backbone\n\nordered per key\nreplayable history\ndecoupled teams', tone: 'violet', size: 18, subSize: 13 },
        o1: { c: 2, r: 0, label: 'Real-time features', sub: 'Flink / Streams → feature store', tone: 'green', ...s },
        o2: { c: 2, r: 1, label: 'RAG indexer', sub: 'chunk → embed → vector DB', tone: 'green', ...s },
        o3: { c: 2, r: 2, label: 'AI agents', sub: 'react to events, publish actions', tone: 'green', ...s },
        o4: { c: 2, r: 3, label: 'Telemetry & lake', sub: 'prompts, tokens, cost, evals, training data', tone: 'green', ...s },
      },
      edges: [
        ['s1', 'k', { from: 'r', to: 'l' }],
        ['s2', 'k', { from: 'r', to: 'l' }],
        ['s3', 'k', { from: 'r', to: 'l' }],
        ['k', 'o1', { from: 'r', to: 'l' }],
        ['k', 'o2', { from: 'r', to: 'l' }],
        ['k', 'o3', { from: 'r', to: 'l' }],
        ['k', 'o4', { from: 'r', to: 'l' }],
      ],
    });
  },

  'ai-streaming-rag'() {
    return flow({
      title: 'Streaming RAG indexing pipeline',
      desc: 'Documents change in a CMS or database. Debezium publishes each change to the docs.changes topic keyed by document id. A group of embedding workers chunks the text, calls the embedding model in batches under a rate limit, and writes chunk vectors to docs.vectors. A sink connector upserts them into the vector database by chunk id, and the RAG application always answers from fresh data. Failures go to a dead-letter topic.',
      colW: 150,
      rowH: 64,
      gapX: 28,
      gapY: 40,
      bottom: 54,
      nodes: {
        src: { c: 0, r: 0, label: 'CMS / DB', sub: 'docs change', tone: 'db', ...s },
        cdc: { c: 1, r: 0, label: 'Debezium', sub: 'CDC', tone: 'blue', ...s },
        t1: { c: 2, r: 0, label: 'docs.changes', sub: 'key = docId', tone: 'queue', ...s },
        w: { c: 3, r: 0, label: 'Embedding workers', sub: 'chunk · batch 64 · rate-limit', tone: 'indigo', ...s },
        t2: { c: 3, r: 1, label: 'docs.vectors', sub: 'key = chunkId', tone: 'queue', ...s },
        sk: { c: 2, r: 1, label: 'Sink connector', sub: 'upsert / delete', tone: 'blue', ...s },
        vdb: { c: 1, r: 1, label: 'Vector DB', sub: 'always fresh', tone: 'db', ...s },
        app: { c: 0, r: 1, label: 'RAG app', sub: 'answers with citations', tone: 'green', ...s },
      },
      edges: [
        ['src', 'cdc'],
        ['cdc', 't1'],
        ['t1', 'w'],
        ['w', 't2'],
        ['t2', 'sk'],
        ['sk', 'vdb'],
        ['app', 'vdb'],
      ],
      extra: (p) => [
        note(20, p.app.b + 30, 'Doc deleted → tombstone → vectors deleted (no stale answers, no data-retention leaks).', { size: 13, weight: 600 }),
        note(20, p.app.b + 50, 'New embedding model? Start a new consumer group from offset 0 and rebuild a new index side by side.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'ai-llm-queue'() {
    return flow({
      title: 'Async LLM request queue with priorities and rate limits',
      desc: 'The client sends a request to the API, which validates it, publishes it to a high or low priority requests topic and returns 202 with a request id. Inference workers consume from both topics, favouring high priority, and respect token-per-minute limits for the model provider or GPU pool. Results go to the llm.responses topic and a notifier pushes them back to the client by webhook or WebSocket.',
      colW: 150,
      rowH: 60,
      gapX: 30,
      gapY: 26,
      bottom: 54,
      nodes: {
        c: { c: 0, r: 0.5, label: 'Client', sub: 'chat / batch job', tone: 'client', ...s },
        api: { c: 1, r: 0.5, label: 'API', sub: 'validate → 202 + requestId', tone: 'service', ...s },
        hi: { c: 2, r: 0, label: 'llm.requests.high', sub: 'interactive users', tone: 'queue', ...s },
        lo: { c: 2, r: 1, label: 'llm.requests.low', sub: 'batch, back-office', tone: 'queue', ...s },
        wk: { c: 3, r: 0.5, label: 'Inference workers', sub: 'token-bucket rate limit, GPU / LLM API', tone: 'indigo', ...s },
        out: { c: 3, r: 2, label: 'llm.responses', sub: 'key = requestId', tone: 'queue', ...s },
        nt: { c: 1, r: 2, label: 'Notifier', sub: 'webhook / WebSocket', tone: 'green', ...s },
      },
      edges: [
        ['c', 'api'],
        ['api', 'hi', { from: 'r', to: 'l' }],
        ['api', 'lo', { from: 'r', to: 'l' }],
        ['hi', 'wk', { from: 'r', to: 'l' }],
        ['lo', 'wk', { from: 'r', to: 'l', dashed: true }],
        ['wk', 'out'],
        ['out', 'nt'],
        ['nt', 'c', { from: 'l', to: 'b' }],
      ],
      extra: (p) => [
        note(20, p.nt.b + 30, 'Absorbs spikes, enforces provider rate limits, retries 429s without losing requests, and gives cost control.', { size: 13, weight: 600 }),
        note(20, p.nt.b + 50, 'Not for a live chat token stream: stream tokens over SSE; use Kafka for the jobs, events and audit around it.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'ai-agent-bus'() {
    return flow({
      title: 'Event-driven multi-agent system on Kafka',
      desc: 'A business event such as order delayed triggers an orchestrator agent, which plans steps and publishes tasks to the agent.tasks topic. Specialist agents for support, refunds and notifications consume the tasks they own and publish results to agent.results, which the orchestrator consumes to decide the next step. Every event is also an audit trail that can be replayed for debugging and evaluation.',
      colW: 150,
      rowH: 58,
      gapX: 30,
      gapY: 22,
      bottom: 54,
      nodes: {
        ev: { c: 0, r: 1, label: 'Business event', sub: 'order.delayed', tone: 'client', ...s },
        or: { c: 1, r: 1, label: 'Orchestrator agent', sub: 'plans the steps', tone: 'violet', ...s },
        tk: { c: 2, r: 1, label: 'agent.tasks', sub: 'key = caseId', tone: 'queue', ...s },
        a1: { c: 3, r: 0, label: 'Support agent', sub: 'drafts reply (LLM)', tone: 'green', ...s },
        a2: { c: 3, r: 1, label: 'Refund agent', sub: 'calls payment tool', tone: 'green', ...s },
        a3: { c: 3, r: 2, label: 'Notify agent', sub: 'email / SMS', tone: 'green', ...s },
        rs: { c: 1, r: 2.5, label: 'agent.results', sub: 'all agents publish here', tone: 'queue', ...s },
      },
      edges: [
        ['ev', 'or'],
        ['or', 'tk'],
        ['tk', 'a1', { from: 'r', to: 'l' }],
        ['tk', 'a2'],
        ['tk', 'a3', { from: 'r', to: 'l' }],
        ['a3', 'rs', { from: 'b', to: 'r' }],
        ['rs', 'or', { label: 'next step', labelSize: 11.5 }],
      ],
      extra: (p) => [
        note(20, p.rs.b + 30, 'Each agent = a consumer group: scale, deploy and fail independently. Key = caseId keeps one case in order.', { size: 13, weight: 600 }),
        note(20, p.rs.b + 50, 'The topics are a full audit trail: replay a case to debug or evaluate a new prompt or model.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'ai-realtime-features'() {
    return flow({
      title: 'Real-time features for ML and LLM personalisation',
      desc: 'Click and transaction events stream through Kafka into Flink or Kafka Streams, which compute windowed features per user such as clicks in the last five minutes. Features are written to an online feature store for millisecond lookups and to the offline store for training. At request time the model server or LLM prompt builder fetches fresh features. Predictions are published back to Kafka for monitoring and labels.',
      colW: 150,
      rowH: 62,
      gapX: 28,
      gapY: 30,
      bottom: 52,
      nodes: {
        ev: { c: 0, r: 0, label: 'Events', sub: 'clicks, payments', tone: 'blue', ...s },
        k: { c: 1, r: 0, label: 'Kafka', sub: 'key = userId', tone: 'queue', ...s },
        fl: { c: 2, r: 0, label: 'Flink / Streams', sub: '5-min windows', tone: 'indigo', ...s },
        on: { c: 3, r: 0, label: 'Online store', sub: 'Redis, ms lookup', tone: 'amber', ...s },
        off: { c: 2, r: 1, label: 'Offline store', sub: 'lake, for training', tone: 'amber', ...s },
        ms: { c: 3, r: 1, label: 'Model / LLM', sub: 'features in prompt', tone: 'violet', ...s },
        pr: { c: 1, r: 1, label: 'predictions topic', sub: 'monitoring, labels', tone: 'queue', ...s },
      },
      edges: [
        ['ev', 'k'],
        ['k', 'fl'],
        ['fl', 'on'],
        ['fl', 'off'],
        ['on', 'ms'],
        ['ms', 'pr', { from: 'b', to: 'b', label: 'log every prediction', labelSize: 11.5 }],
      ],
      extra: (p) => [note(20, p.ms.b + 68, 'Same feature code for online and offline avoids training/serving skew.', { size: 13, weight: 600, fill: C.violet })],
    });
  },
};
