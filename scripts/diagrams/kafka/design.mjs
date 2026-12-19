import { C, bands, flow, note } from '../flow.mjs';

const s = { size: 14, subSize: 11.5 };

export default {
  'sd-kafka-framework'() {
    const b = bands(
      [
        { label: '1 · Why async?', sub: 'decoupling, spikes, fan-out, replay — or is sync REST enough?', tone: 'blue' },
        { label: '2 · Events', sub: 'event names, payload, schema, key (ordering unit), size', tone: 'indigo' },
        { label: '3 · Topics', sub: 'topic per event type, partitions from throughput, retention', tone: 'violet' },
        { label: '4 · Guarantees', sub: 'acks=all, outbox, idempotent consumers, ordering per key', tone: 'teal' },
        { label: '5 · Failures', sub: 'retries, DLT, poison pills, replay, consumer lag', tone: 'amber' },
        { label: '6 · Operate', sub: 'metrics, alerts, schema evolution, security, DR, cost', tone: 'green' },
      ],
      { x: 20, y: 16, w: 660, h: 46, gap: 8, labelW: 170, size: 14.5, subSize: 13 },
    );
    return {
      w: 700,
      h: b.bottom + 16,
      title: 'A repeatable answer structure for Kafka design questions',
      desc: 'Six steps: justify why asynchronous messaging is needed, define the events and their keys, design topics and partitions, state delivery guarantees, handle failures, and cover operations.',
      body: b.body,
    };
  },

  'sd-order-saga'() {
    return flow({
      title: 'Order processing as a choreography saga',
      desc: 'The order service publishes order.created. The payment service consumes it and publishes payment.done, which the inventory service consumes to reserve stock and publish stock.reserved, which the shipping service consumes. If payment fails, the payment service publishes payment.failed and the order service compensates by cancelling the order.',
      colW: 150,
      rowH: 60,
      gapX: 28,
      gapY: 34,
      bottom: 54,
      nodes: {
        f: { c: 2, r: 0, label: 'payment.failed', tone: 'bad', ...s },
        ord: { c: 0, r: 1, label: 'Order service', sub: 'outbox', tone: 'service', ...s },
        t1: { c: 1, r: 1, label: 'order.created', tone: 'queue', ...s },
        pay: { c: 2, r: 1, label: 'Payment service', tone: 'service', ...s },
        t2: { c: 3, r: 1, label: 'payment.done', tone: 'queue', ...s },
        inv: { c: 3, r: 2, label: 'Inventory service', tone: 'service', ...s },
        t3: { c: 2, r: 2, label: 'stock.reserved', tone: 'queue', ...s },
        sh: { c: 1, r: 2, label: 'Shipping service', tone: 'service', ...s },
      },
      edges: [
        ['ord', 't1'],
        ['t1', 'pay'],
        ['pay', 't2'],
        ['t2', 'inv'],
        ['inv', 't3'],
        ['t3', 'sh'],
        ['pay', 'f', { color: C.red }],
        ['f', 'ord', { from: 'l', to: 't', color: C.red, label: 'compensate: cancel order', labelSize: 11.5 }],
      ],
      extra: (p) => [
        note(20, p.sh.b + 30, 'Each service: local DB + outbox to publish, idempotent consumer to receive. Key = orderId everywhere.', { size: 13, weight: 600 }),
        note(20, p.sh.b + 50, 'Many steps or complex rules? Use orchestration (one coordinator, e.g. Temporal) instead of choreography.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'sd-clickstream'() {
    return flow({
      title: 'Clickstream analytics at 1 million events per second',
      desc: 'Web and mobile clients send batched events to a collector API, which produces to a clicks topic with 96 partitions keyed by user id and seven days of retention. Flink computes sessions and windowed aggregates into an OLAP store such as Pinot or ClickHouse for live dashboards. An S3 sink connector archives raw events to the data lake for training and backfills.',
      colW: 150,
      rowH: 64,
      gapX: 28,
      gapY: 34,
      bottom: 34,
      nodes: {
        cl: { c: 0, r: 0, label: 'Web / mobile', sub: 'batched, gzip', tone: 'client', ...s },
        api: { c: 1, r: 0, label: 'Collector API', sub: 'stateless, autoscaled', tone: 'service', ...s },
        t: { c: 2, r: 0, label: 'clicks', sub: '96 partitions · key = userId · 7 d', tone: 'queue', ...s },
        fl: { c: 3, r: 0, label: 'Flink', sub: 'sessions, windows', tone: 'indigo', ...s },
        ol: { c: 3, r: 1, label: 'OLAP store', sub: 'Pinot / ClickHouse', tone: 'db', ...s },
        sk: { c: 2, r: 1, label: 'S3 sink connector', sub: 'Parquet, hourly', tone: 'blue', ...s },
        lk: { c: 1, r: 1, label: 'Data lake', sub: 'training, backfill', tone: 'green', ...s },
      },
      edges: [
        ['cl', 'api'],
        ['api', 't'],
        ['t', 'fl'],
        ['fl', 'ol'],
        ['t', 'sk'],
        ['sk', 'lk'],
      ],
      extra: (p) => [note(20, p.lk.b + 30, 'Producer: acks=1 or all, linger 20 ms, zstd. Sizing: 1M × 1 KB = 1 GB/s → ~100 partitions at 10 MB/s each.', { size: 13, weight: 600, fill: C.violet })],
    });
  },
};
