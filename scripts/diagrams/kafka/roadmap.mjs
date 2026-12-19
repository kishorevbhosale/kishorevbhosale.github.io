import { bands, flow } from '../flow.mjs';

export default {
  'kafka-roadmap'() {
    const b = bands(
      [
        { label: '1 · Foundations', sub: 'sync vs async · queue vs log · when to use Kafka', tone: 'blue' },
        { label: '2 · Architecture', sub: 'brokers · topics · partitions · offsets · replication · KRaft', tone: 'indigo' },
        { label: '3 · Clients', sub: 'producers · consumers · groups · commits · rebalancing', tone: 'violet' },
        { label: '4 · Reliability', sub: 'delivery semantics · idempotency · transactions · retries · DLQ', tone: 'teal' },
        { label: '5 · Ecosystem', sub: 'Schema Registry · Connect & CDC · Kafka Streams · Spring Kafka', tone: 'green' },
        { label: '6 · Production', sub: 'tuning · partition sizing · lag · monitoring · troubleshooting', tone: 'amber' },
        { label: '7 · Staff & AI', sub: 'event-driven AI · streaming RAG · LLM queues · system design', tone: 'rose' },
      ],
      { x: 20, y: 16, w: 660, h: 46, gap: 8, labelW: 180, size: 14.5, subSize: 13 },
    );
    return {
      w: 700,
      h: b.bottom + 16,
      title: 'Kafka learning roadmap',
      desc: 'Seven stages from bottom to top of the learning path: foundations of async messaging, Kafka architecture, producer and consumer clients, reliability, the ecosystem, production operations, and finally staff-level system design and AI use cases.',
      body: b.body,
    };
  },

  'kafka-big-picture'() {
    return flow({
      title: 'Kafka in one picture',
      desc: 'Producers such as an order service, a CDC connector reading database changes, and clickstream collectors write events to a Kafka cluster of brokers, topics and replicated partitions. Independent consumers read the same events: a payment service, a stream processor, and sink connectors to a warehouse or vector database. Schema Registry holds the data contracts.',
      colW: 190,
      rowH: 62,
      gapX: 60,
      gapY: 22,
      nodes: {
        p1: { c: 0, r: 0, label: 'Order service', sub: 'producer', tone: 'blue', size: 14.5, subSize: 12 },
        p2: { c: 0, r: 1, label: 'Debezium (CDC)', sub: 'database changes', tone: 'blue', size: 14.5, subSize: 12 },
        p3: { c: 0, r: 2, label: 'Web / mobile', sub: 'clickstream events', tone: 'blue', size: 14.5, subSize: 12 },
        k: { c: 1, r: 0, rs: 3, label: 'Kafka cluster', sub: 'brokers · topics\npartitions · offsets\nreplicated, durable,\nreplayable log', tone: 'violet', size: 17, subSize: 13 },
        c1: { c: 2, r: 0, label: 'Payment service', sub: 'consumer group A', tone: 'green', size: 14.5, subSize: 12 },
        c2: { c: 2, r: 1, label: 'Kafka Streams / Flink', sub: 'real-time processing', tone: 'green', size: 14.5, subSize: 12 },
        c3: { c: 2, r: 2, label: 'Sink connectors', sub: 'lake · search · vector DB', tone: 'green', size: 14.5, subSize: 12 },
        sr: { c: 1, r: 3, h: 52, label: 'Schema Registry', sub: 'data contracts', tone: 'amber', size: 14, subSize: 12 },
      },
      edges: [
        ['p1', 'k', { from: 'r', to: 'l', to_off: -84 }],
        ['p2', 'k', { from: 'r', to: 'l' }],
        ['p3', 'k', { from: 'r', to: 'l', to_off: 84 }],
        ['k', 'c1', { from: 'r', to: 'l', fo: -84 }],
        ['k', 'c2', { from: 'r', to: 'l' }],
        ['k', 'c3', { from: 'r', to: 'l', fo: 84 }],
        ['sr', 'k', { dashed: true, both: true, color: '#d97706' }],
      ],
    });
  },
};
