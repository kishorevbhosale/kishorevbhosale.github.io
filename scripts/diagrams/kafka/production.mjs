import { C, bands, flow, grid, note } from '../flow.mjs';

const s = { size: 14, subSize: 11.5 };

export default {
  'perf-knobs'() {
    const g = grid(
      [
        ['Goal', 'Producer', 'Consumer', 'Topic / broker'],
        [
          { text: 'Throughput', tone: 'blue', bold: true },
          'linger.ms 10–50, batch.size 64–256 KB, compression lz4 / zstd',
          'fetch.min.bytes ↑, max.poll.records ↑, batch processing',
          'more partitions + consumers, more brokers',
        ],
        [{ text: 'Latency', tone: 'amber', bold: true }, 'linger.ms 0–5, small batches', 'fetch.max.wait.ms ↓, fast handler', 'avoid overloaded brokers, keep ISR healthy'],
        [
          { text: 'Durability', tone: 'green', bold: true },
          'acks=all, idempotence on, retries on',
          'commit after processing, idempotent handler',
          'RF = 3, min.insync.replicas = 2, rack-aware',
        ],
      ],
      { x: 10, y: 10, colW: [110, 200, 190, 180], rowH: [38, 72, 56, 64], size: 12.5 },
    );
    return {
      w: 700,
      h: g.bottom + 12,
      title: 'Tuning knobs by goal',
      desc: 'For throughput, raise linger.ms and batch.size and compress on the producer, fetch more per poll on the consumer, and add partitions and brokers. For latency, keep linger.ms low and fetch wait short. For durability, use acks=all with idempotence, commit after processing, and replication factor 3 with min.insync.replicas 2.',
      body: g.body,
    };
  },

  'perf-partitions'() {
    const b = bands(
      [
        { label: '1 · Target', sub: 'peak 100 MB/s today → plan for 2× growth = 200 MB/s', tone: 'blue' },
        { label: '2 · Measure', sub: 'one partition: producer ≈ 20 MB/s, consumer ≈ 10 MB/s (your handler!)', tone: 'indigo' },
        { label: '3 · Compute', sub: 'max(200 / 20, 200 / 10) = 20 partitions', tone: 'violet' },
        { label: '4 · Headroom', sub: 'pick 24: easy to divide across 2, 3, 4, 6, 8 consumers', tone: 'green' },
        { label: '5 · Sanity', sub: 'too many = slower failover, more memory/files, longer rebalances', tone: 'amber' },
      ],
      { x: 20, y: 16, w: 660, h: 46, gap: 8, labelW: 150, size: 14.5, subSize: 13 },
    );
    return {
      w: 700,
      h: b.bottom + 16,
      title: 'Sizing partitions in five steps',
      desc: 'Target the peak throughput with growth, for example 200 megabytes per second. Measure per-partition producer and consumer throughput. Partitions equal the maximum of target divided by producer rate and target divided by consumer rate, here 20. Add headroom and pick a number that divides well, such as 24. Avoid too many partitions because failover, memory and rebalances get slower.',
      body: b.body,
    };
  },

  'ops-metrics'() {
    const b = bands(
      [
        { label: 'Consumer lag', sub: 'per group & partition; growing lag = consumers too slow', tone: 'rose' },
        { label: 'Under-replicated', sub: '> 0 = a follower is behind or a broker is down', tone: 'amber' },
        { label: 'Offline partitions', sub: '> 0 = no leader → reads & writes fail. Page now', tone: 'rose' },
        { label: 'ISR shrink / expand', sub: 'flapping = slow disk, network or GC on a broker', tone: 'amber' },
        { label: 'Request latency', sub: 'produce / fetch p99; request queue time ↑ = overloaded', tone: 'blue' },
        { label: 'Disk & network', sub: 'disk used vs retention; bytes in/out per broker', tone: 'blue' },
        { label: 'Rebalance rate', sub: 'frequent rebalances = slow poll loop or unstable pods', tone: 'violet' },
      ],
      { x: 20, y: 16, w: 660, h: 44, gap: 7, labelW: 200, size: 14, subSize: 13 },
    );
    return {
      w: 700,
      h: b.bottom + 16,
      title: 'The Kafka metrics that matter',
      desc: 'Seven signals to monitor: consumer lag, under-replicated partitions, offline partitions, ISR shrink and expand rate, produce and fetch request latency, disk and network usage, and consumer group rebalance rate.',
      body: b.body,
    };
  },

  'ops-lag-playbook'() {
    const d = { shape: 'diamond', tone: 'amber', w: 190, h: 78, size: 13.5 };
    return flow({
      title: 'Playbook: consumer lag keeps growing',
      desc: 'Start with growing consumer lag. If only a few partitions lag, it is a hot partition from a skewed key. Otherwise, if the group rebalances often, stabilize it with poll settings and static membership. Otherwise, if processing is slow, speed up the handler or add consumers up to the partition count. Otherwise it is a traffic spike: scale out and plan more partitions.',
      colW: 230,
      rowH: 70,
      gapX: 60,
      gapY: 26,
      nodes: {
        st: { c: 0, r: 0, label: 'Consumer lag keeps growing', tone: 'bad', ...s },
        d1: { c: 0, r: 1, label: 'Only a few\npartitions lag?', ...d },
        a1: { c: 1, r: 1, label: 'Hot partition', sub: 'skewed key → better key, salting, split the heavy tenant', tone: 'green', ...s },
        d2: { c: 0, r: 2, label: 'Group rebalancing\noften?', ...d },
        a2: { c: 1, r: 2, label: 'Stabilize the group', sub: 'smaller max.poll.records, larger max.poll.interval.ms, static membership', tone: 'green', ...s },
        d3: { c: 0, r: 3, label: 'Handler slow?', ...d },
        a3: { c: 1, r: 3, label: 'Speed up processing', sub: 'slow DB/API? batch writes, cache, async I/O; add consumers ≤ partitions', tone: 'green', ...s },
        a4: { c: 0, r: 4, label: 'Traffic spike', sub: 'scale out now; add partitions for the future', tone: 'blue', ...s },
      },
      edges: [
        ['st', 'd1'],
        ['d1', 'a1', { label: 'yes' }],
        ['d1', 'd2', { label: 'no' }],
        ['d2', 'a2', { label: 'yes' }],
        ['d2', 'd3', { label: 'no' }],
        ['d3', 'a3', { label: 'yes' }],
        ['d3', 'a4', { label: 'no' }],
      ],
    });
  },

  'ops-multi-dc'() {
    return flow({
      title: 'Disaster recovery across regions with MirrorMaker 2',
      desc: 'Applications in region A use Kafka cluster A. MirrorMaker 2 asynchronously replicates topics and translated consumer group offsets to cluster B in region B. On a regional failure, applications in region B take over from the translated offsets. Because replication is asynchronous, a few seconds of data can be lost.',
      colW: 150,
      rowH: 64,
      gapX: 30,
      gapY: 30,
      bottom: 54,
      nodes: {
        a: { c: 0, r: 0, label: 'Apps', sub: 'region A', tone: 'client', ...s },
        k1: { c: 1, r: 0, label: 'Kafka cluster A', sub: 'active · 3 AZs', tone: 'queue', ...s },
        mm: { c: 2, r: 0, label: 'MirrorMaker 2', sub: 'topics + offsets', tone: 'amber', ...s },
        k2: { c: 3, r: 0, label: 'Kafka cluster B', sub: 'standby · region B', tone: 'queue', ...s },
        b: { c: 3, r: 1, label: 'Apps', sub: 'region B, on failover', tone: 'client', dashed: true, ...s },
      },
      edges: [
        ['a', 'k1', { both: true }],
        ['k1', 'mm'],
        ['mm', 'k2'],
        ['b', 'k2', { dashed: true, both: true }],
      ],
      extra: (p) => [
        note(20, p.b.b + 28, 'High availability inside one region = 3 brokers across 3 AZs (RF 3). Cross-region DR = async mirroring.', { size: 13, weight: 600 }),
        note(20, p.b.b + 48, 'Async → RPO of seconds (some data can be lost). Consumers must tolerate duplicates after failover.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },
};
