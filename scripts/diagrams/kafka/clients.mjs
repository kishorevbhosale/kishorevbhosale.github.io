import { C, flow, heading, note } from '../flow.mjs';
import { seq, text } from '../lib.mjs';
import { cell, cellX, line, log } from './_kit.mjs';

const s = { size: 14, subSize: 11.5 };

export default {
  'prod-internals'() {
    return flow({
      title: 'Inside the Kafka producer',
      desc: 'Your thread calls send, which serializes key and value, picks a partition, and appends the record to a per-partition batch in the record accumulator, then returns immediately. A background sender thread drains full or lingered batches, compresses them and sends them to each partition leader. The broker writes and replicates, then acknowledges, and your callback or future receives the metadata or an exception.',
      colW: 150,
      rowH: 70,
      gapX: 26,
      gapY: 40,
      bottom: 52,
      nodes: {
        app: { c: 0, r: 0, label: 'producer.send()', sub: 'your thread, returns at once', tone: 'client', ...s },
        ser: { c: 1, r: 0, label: 'Serializer', sub: 'key & value → bytes', tone: 'amber', ...s },
        part: { c: 2, r: 0, label: 'Partitioner', sub: 'key hash → partition', tone: 'amber', ...s },
        acc: { c: 3, r: 0, label: 'Record accumulator', sub: 'one batch per partition\nbatch.size · linger.ms', tone: 'violet', ...s },
        snd: { c: 3, r: 1, label: 'Sender thread', sub: 'compress, send to leaders\nmax.in.flight = 5', tone: 'indigo', ...s },
        br: { c: 2, r: 1, label: 'Broker (leader)', sub: 'append + replicate', tone: 'green', ...s },
        cb: { c: 1, r: 1, label: 'Callback / Future', sub: 'offset or exception', tone: 'client', ...s },
      },
      edges: [
        ['app', 'ser'],
        ['ser', 'part'],
        ['part', 'acc'],
        ['acc', 'snd'],
        ['snd', 'br'],
        ['br', 'cb'],
      ],
      extra: (p) => [
        note(20, p.cb.b + 30, 'Retriable errors (leader moved, timeout) are retried automatically until delivery.timeout.ms (2 min).', { size: 13, weight: 600 }),
        note(20, p.cb.b + 50, 'Always handle the callback exception: a failed send is silent if you ignore it.', { size: 13, weight: 600, fill: C.red }),
      ],
    });
  },

  'prod-partitioning'() {
    return flow({
      title: 'How the producer chooses a partition',
      desc: 'A record with a key is hashed with murmur2 modulo the number of partitions, so the same key always lands on the same partition. A record with a null key uses the sticky partitioner, which fills a batch for one partition before switching. A custom partitioner can apply business rules such as routing large tenants to dedicated partitions.',
      colW: 190,
      rowH: 58,
      gapX: 46,
      gapY: 18,
      bottom: 34,
      nodes: {
        a1: { c: 0, r: 0, label: 'key = "user-42"', tone: 'client', ...s },
        a2: { c: 1, r: 0, label: 'murmur2(key) % 6', tone: 'amber', ...s },
        a3: { c: 2, r: 0, label: 'always P3', sub: 'per-key ordering ✓', tone: 'green', ...s },
        b1: { c: 0, r: 1, label: 'key = null', tone: 'client', ...s },
        b2: { c: 1, r: 1, label: 'Sticky partitioner', tone: 'amber', ...s },
        b3: { c: 2, r: 1, label: 'fill one batch, then switch', sub: 'even spread, big batches', tone: 'blue', ...s },
        c1: { c: 0, r: 2, label: 'custom Partitioner', tone: 'client', ...s },
        c2: { c: 1, r: 2, label: 'your rule', tone: 'amber', ...s },
        c3: { c: 2, r: 2, label: 'VIP tenant → P0–P1', sub: 'isolate noisy tenants', tone: 'violet', ...s },
      },
      edges: [
        ['a1', 'a2'],
        ['a2', 'a3'],
        ['b1', 'b2'],
        ['b2', 'b3'],
        ['c1', 'c2'],
        ['c2', 'c3'],
      ],
      extra: (p) => [
        note(20, p.c1.b + 30, 'Adding partitions changes hash % N → existing keys can move to a new partition and lose ordering.', { size: 13, weight: 600, fill: C.red }),
      ],
    });
  },

  'prod-idempotent'() {
    const q = seq({
      cols: [
        { x: 170, label: 'Producer', tone: 'client', sub: 'PID 7' },
        { x: 530, label: 'Broker (leader)', tone: 'green' },
      ],
      headW: 170,
      headH: 54,
      step: 42,
      size: 13,
      msgs: [
        { from: 0, to: 1, label: 'batch seq=5 (order #991)', badge: 1 },
        { note: 'written at offset 200', at: 1, tone: 'green' },
        { from: 1, to: 0, label: 'ack lost on the network', lost: true, color: C.red },
        { note: 'timeout → retry', at: 0, tone: 'amber' },
        { from: 0, to: 1, label: 'batch seq=5 again', badge: 2 },
        { note: 'PID 7 seq 5 already written → drop duplicate', at: 1, tone: 'violet' },
        { from: 1, to: 0, label: 'ack offset 200', dashed: true, color: C.green },
      ],
    });
    return {
      w: 700,
      h: q.bottom + 40,
      title: 'Idempotent producer removes retry duplicates',
      desc: 'The producer with id 7 sends a batch with sequence number 5, which the broker writes at offset 200. The acknowledgement is lost, so the producer retries the same batch with sequence 5. The broker sees that producer 7 sequence 5 is already written, drops the duplicate and acknowledges offset 200 again.',
      body: [q.body, note(20, q.bottom + 24, 'enable.idempotence=true (default since Kafka 3.0): no duplicates and no reordering from retries, per partition.', { size: 13, weight: 600, fill: C.violet })],
    };
  },

  'cons-group'() {
    const p = { size: 14, subSize: 11.5, tone: 'queue', h: 38 };
    return flow({
      title: 'Consumer groups share work; different groups read independently',
      desc: 'The orders topic has four partitions. Group billing has two consumers: A1 reads P0 and P1, A2 reads P2 and P3, so the work is shared. Group analytics has a single consumer B1 that reads all four partitions. Both groups receive every message, each tracking its own offsets.',
      colW: 170,
      rowH: 38,
      gapX: 70,
      gapY: 16,
      bottom: 50,
      nodes: {
        p0: { c: 1, r: 0, label: 'P0', ...p },
        p1: { c: 1, r: 1, label: 'P1', ...p },
        p2: { c: 1, r: 2, label: 'P2', ...p },
        p3: { c: 1, r: 3, label: 'P3', ...p },
        a1: { c: 2, r: 0.5, h: 58, label: 'Consumer A1', sub: 'P0, P1', tone: 'green', ...s },
        a2: { c: 2, r: 2.5, h: 58, label: 'Consumer A2', sub: 'P2, P3', tone: 'green', ...s },
        b1: { c: 0, r: 1.5, h: 70, label: 'Consumer B1', sub: 'P0, P1, P2, P3', tone: 'blue', ...s },
      },
      edges: [
        ['p0', 'a1', { from: 'r', to: 'l', to_off: -12 }],
        ['p1', 'a1', { from: 'r', to: 'l', to_off: 12 }],
        ['p2', 'a2', { from: 'r', to: 'l', to_off: -12 }],
        ['p3', 'a2', { from: 'r', to: 'l', to_off: 12 }],
        ['p0', 'b1', { from: 'l', to: 'r', to_off: -24, color: C.blue }],
        ['p1', 'b1', { from: 'l', to: 'r', to_off: -8, color: C.blue }],
        ['p2', 'b1', { from: 'l', to: 'r', to_off: 8, color: C.blue }],
        ['p3', 'b1', { from: 'l', to: 'r', to_off: 24, color: C.blue }],
      ],
      groups: [
        { ids: ['p0', 'p1', 'p2', 'p3'], label: 'topic "orders"', tone: 'violet', align: 'middle' },
        { ids: ['a1', 'a2'], label: 'group "billing"', tone: 'green', align: 'middle' },
        { ids: ['b1'], label: 'group "analytics"', tone: 'blue', align: 'middle' },
      ],
      extra: (pos) => [
        note(20, pos.p3.b + 50, 'Same group: each partition → exactly ONE consumer (work is shared, order per partition kept).', { size: 13, weight: 600 }),
        note(20, pos.p3.b + 70, 'Different groups: each gets ALL messages and commits its own offsets.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'cons-scaling'() {
    const out = [];
    out.push(heading(20, 26, 'TOPIC WITH 4 PARTITIONS · WHAT HAPPENS AS YOU ADD CONSUMERS TO ONE GROUP', { color: '#334155' }));
    const cases = [
      [2, '2 consumers', 'each reads 2 partitions'],
      [4, '4 consumers', 'max parallelism'],
      [6, '6 consumers', '2 sit idle ✗'],
    ];
    const px = (k) => 230 + k * 115;
    cases.forEach(([n, title, sub], i) => {
      const y = 52 + i * 118;
      out.push(text(20, y + 30, title, { size: 14.5, weight: 750, fill: C.ink, anchor: 'start' }));
      out.push(text(20, y + 52, sub, { size: 12.5, weight: 600, fill: n === 6 ? C.red : C.muted, anchor: 'start' }));
      for (let k = 0; k < 4; k++) out.push(cell(px(k), y, 80, 28, `P${k}`, { tone: 'violet', size: 12.5 }));
      const span = px(3) + 80 - px(0);
      const cw = n === 6 ? 62 : 80;
      const step = n === 1 ? 0 : (span - cw) / (n - 1);
      const cxs = Array.from({ length: n }, (_, j) => px(0) + j * step);
      cxs.forEach((x, j) => {
        const idle = j >= 4;
        out.push(cell(x, y + 62, cw, 28, idle ? 'idle' : `C${j + 1}`, { tone: idle ? 'rose' : 'green', size: 12.5, dashed: idle }));
      });
      for (let k = 0; k < 4; k++) {
        const j = n >= 4 ? k : Math.floor((k * n) / 4);
        out.push(line(px(k) + 40, y + 28, cxs[j] + cw / 2, y + 62, { color: '#64748b', width: 1.6 }));
      }
    });
    const y = 52 + 3 * 118;
    out.push(note(20, y, 'Max useful consumers in a group = number of partitions. Plan partitions for your future peak.', { size: 13, weight: 600, fill: C.violet }));
    out.push(note(20, y + 22, 'Need more parallelism than partitions? Process records concurrently inside a consumer (keyed thread pool).', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: y + 40,
      title: 'Scaling consumers in a group',
      desc: 'With four partitions: two consumers each read two partitions; four consumers each read one partition, the maximum parallelism; six consumers leave two idle because a partition is read by only one consumer in a group.',
      body: out,
    };
  },

  'cons-offsets'() {
    const out = [];
    out.push(heading(20, 26, 'ONE PARTITION, SEEN BY ONE CONSUMER GROUP', { color: '#334155' }));
    const lx = 40;
    const W = 44;
    const G = 6;
    const tones = {};
    for (let i = 0; i < 12; i++) tones[i] = i < 5 ? 'green' : i < 8 ? 'amber' : 'slate';
    out.push(log(lx, 80, 12, { w: W, gap: G, h: 34, tones, size: 12.5 }));
    const cx = (i) => cellX(lx, i, W, G);
    const brace = (a, b, label, color) => {
      const x1 = cx(a);
      const x2 = cx(b) + W;
      out.push(`<path d="M${x1},${74} V66 H${x2} V74" fill="none" stroke="${color}" stroke-width="1.8"/>`);
      out.push(text((x1 + x2) / 2, 56, label, { size: 12, weight: 700, fill: color }));
    };
    brace(0, 4, 'processed & committed', C.green);
    brace(5, 7, 'polled, in progress', C.amber);
    brace(8, 11, 'not read yet', C.muted);
    const mark = (i, label, color, dy) => {
      const x = cx(i) - G / 2;
      out.push(line(x, 76, x, 130 + dy, { color, width: 2.4, dashed: true }));
      out.push(text(x, 146 + dy, label, { size: 12.5, weight: 750, fill: color }));
    };
    mark(5, 'committed offset = 5', C.green, 0);
    mark(8, 'position = 8 (next poll)', C.amber, 30);
    mark(12, 'log end offset = 12', C.violet, 0);
    out.push(note(20, 214, 'Lag = log end offset − committed offset = 12 − 5 = 7 records.', { size: 13.5, weight: 700, fill: C.violet }));
    out.push(note(20, 236, 'If the consumer crashes now, the group restarts from 5 → offsets 5–7 are processed again (at-least-once).', { size: 13, weight: 600 }));
    out.push(note(20, 258, 'Committed offsets live in the internal compacted topic __consumer_offsets.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 276,
      title: 'Committed offset, position, log end offset and lag',
      desc: 'Offsets 0 to 4 are processed and committed, 5 to 7 are polled and in progress, 8 to 11 are not yet read. The committed offset is 5, the consumer position is 8, and the log end offset is 12, so lag is 7. After a crash the group restarts from offset 5.',
      body: out,
    };
  },

  'cons-rebalance'() {
    return flow({
      title: 'Eager vs cooperative rebalancing',
      desc: 'Eager rebalancing: when a consumer joins, every consumer revokes all partitions, processing stops for the whole group, then everything is reassigned. Cooperative incremental rebalancing: only the partitions that need to move are revoked, the other consumers keep processing, and the moved partitions are assigned in a follow-up round.',
      colW: 150,
      rowH: 62,
      gapX: 26,
      gapY: 70,
      bottom: 54,
      nodes: {
        e1: { c: 0, r: 0, label: 'C3 joins', sub: 'group of C1, C2', tone: 'client', ...s },
        e2: { c: 1, r: 0, label: 'Revoke ALL', sub: 'every consumer drops every partition', tone: 'bad', ...s },
        e3: { c: 2, r: 0, label: 'Stop the world', sub: 'whole group paused', tone: 'bad', ...s },
        e4: { c: 3, r: 0, label: 'Reassign all', sub: 'then resume', tone: 'amber', ...s },
        k1: { c: 0, r: 1, label: 'C3 joins', sub: 'group of C1, C2', tone: 'client', ...s },
        k2: { c: 1, r: 1, label: 'Revoke only P5', sub: 'the one partition that moves', tone: 'green', ...s },
        k3: { c: 2, r: 1, label: 'Others keep going', sub: 'C1, C2 still process', tone: 'green', ...s },
        k4: { c: 3, r: 1, label: 'Give P5 to C3', sub: 'second, short round', tone: 'green', ...s },
      },
      edges: [
        ['e1', 'e2'],
        ['e2', 'e3'],
        ['e3', 'e4'],
        ['k1', 'k2'],
        ['k2', 'k3'],
        ['k3', 'k4'],
      ],
      groups: [
        { ids: ['e1', 'e2', 'e3', 'e4'], label: 'EAGER (old default: Range / RoundRobin)', tone: 'rose' },
        { ids: ['k1', 'k2', 'k3', 'k4'], label: 'COOPERATIVE (CooperativeSticky, or new KIP-848 protocol)', tone: 'green' },
      ],
      extra: (p) => [
        note(20, p.k1.b + 46, 'Triggers: consumer joins/leaves/crashes, poll() gap > max.poll.interval.ms, missed heartbeats, partitions added.', { size: 13, weight: 600 }),
        note(20, p.k1.b + 66, 'Kubernetes rolling deploys? Use static membership (group.instance.id) to avoid a rebalance per pod restart.', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'del-commit-timing'() {
    return flow({
      title: 'When you commit decides what happens on a crash',
      desc: 'Top: commit before processing, then crash during processing; on restart the group continues after the committed offset, so the message is lost: at-most-once. Bottom: process first, then crash before the commit; on restart the message is processed again, a duplicate: at-least-once, which is safe when the consumer is idempotent.',
      colW: 150,
      rowH: 60,
      gapX: 26,
      gapY: 70,
      nodes: {
        a1: { c: 0, r: 0, label: 'poll()', sub: 'gets offset 10', tone: 'client', ...s },
        a2: { c: 1, r: 0, label: 'commit 11', tone: 'amber', ...s },
        a3: { c: 2, r: 0, label: 'process… crash ✗', tone: 'bad', ...s },
        a4: { c: 3, r: 0, label: 'restart at 11', sub: 'offset 10 LOST', tone: 'bad', ...s },
        b1: { c: 0, r: 1, label: 'poll()', sub: 'gets offset 10', tone: 'client', ...s },
        b2: { c: 1, r: 1, label: 'process ✓', tone: 'green', ...s },
        b3: { c: 2, r: 1, label: 'crash before commit ✗', tone: 'amber', ...s },
        b4: { c: 3, r: 1, label: 'restart at 10', sub: 'processed TWICE', tone: 'amber', ...s },
      },
      edges: [
        ['a1', 'a2'],
        ['a2', 'a3'],
        ['a3', 'a4'],
        ['b1', 'b2'],
        ['b2', 'b3'],
        ['b3', 'b4'],
      ],
      groups: [
        { ids: ['a1', 'a2', 'a3', 'a4'], label: 'COMMIT BEFORE PROCESSING → at-most-once (loss)', tone: 'rose' },
        { ids: ['b1', 'b2', 'b3', 'b4'], label: 'COMMIT AFTER PROCESSING → at-least-once (duplicates) ✓ usual choice', tone: 'green' },
      ],
    });
  },
};
