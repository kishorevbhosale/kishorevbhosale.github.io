import { C, flow, grid, heading, note } from '../flow.mjs';
import { arrow, box, text } from '../lib.mjs';
import { cell, cellX, line, log } from './_kit.mjs';

export default {
  'arch-cluster'() {
    const b = { size: 15, subSize: 12.5 };
    return flow({
      title: 'A Kafka cluster: controllers, brokers and partition leaders',
      desc: 'A KRaft controller quorum of three nodes stores cluster metadata and elects partition leaders. Three brokers each hold replicas of partitions P0, P1 and P2; each partition has one leader on a different broker and followers on the others. Producers and consumers fetch metadata from any broker and then talk directly to the leader of each partition.',
      colW: 200,
      rowH: 84,
      gapX: 40,
      gapY: 50,
      nodes: {
        ctl: { c: 0, r: 0, cs: 3, h: 64, label: 'KRaft controller quorum (3 nodes)', sub: 'cluster metadata: topics, partitions, leaders, ISR · elects new leaders on failure', tone: 'amber', ...b },
        b1: { c: 0, r: 1, label: 'Broker 1', sub: 'P0 leader\nP1 follower\nP2 follower', tone: 'violet', ...b },
        b2: { c: 1, r: 1, label: 'Broker 2', sub: 'P0 follower\nP1 leader\nP2 follower', tone: 'violet', ...b },
        b3: { c: 2, r: 1, label: 'Broker 3', sub: 'P0 follower\nP1 follower\nP2 leader', tone: 'violet', ...b },
        cl: { c: 0, r: 2, cs: 3, h: 60, label: 'Producers & consumers', sub: 'get metadata from any broker, then read/write the LEADER of each partition directly', tone: 'client', ...b },
      },
      edges: [
        ['ctl', 'b1', { from: 'b', to: 't', fo: -240, dashed: true, color: '#d97706' }],
        ['ctl', 'b2', { from: 'b', to: 't', dashed: true, color: '#d97706', label: 'metadata' }],
        ['ctl', 'b3', { from: 'b', to: 't', fo: 240, dashed: true, color: '#d97706' }],
        ['cl', 'b1', { from: 't', to: 'b', fo: -240, both: true }],
        ['cl', 'b2', { from: 't', to: 'b', both: true }],
        ['cl', 'b3', { from: 't', to: 'b', fo: 240, both: true }],
      ],
    });
  },

  'arch-topic-partitions'() {
    const out = [];
    out.push(heading(20, 26, 'TOPIC "orders" = 3 PARTITIONS · EACH PARTITION IS AN ORDERED, APPEND-ONLY LOG', { color: '#334155' }));
    out.push(box(20, 108, 124, 72, 'Producer', { tone: 'client', sub: 'key = "user-42"', size: 15, subSize: 12 }));
    out.push(box(166, 108, 124, 72, 'Partitioner', { tone: 'amber', sub: 'hash(key) % 3\n= 1', size: 15, subSize: 12 }));
    out.push(arrow([144, 144, 164, 144], { color: C.blue, width: 2 }));
    const lx = 350;
    const rows = [
      ['P0', 70, 8, {}],
      ['P1', 128, 9, { 8: 'blue' }],
      ['P2', 186, 6, {}],
    ];
    rows.forEach(([name, y, n, tones]) => {
      out.push(log(lx, y, n, { label: name, w: 32, gap: 4, tones, labels: tones[8] ? { 8: 'new' } : {} }));
      const hit = name === 'P1';
      out.push(arrow([290, 144, 306, 144, 306, y + 15, 318, y + 15], { color: hit ? C.blue : '#cbd5e1', width: hit ? 2.4 : 1.6, dashed: !hit }));
    });
    out.push(text(lx, 56, 'offset 0 (oldest) →', { size: 11.5, weight: 600, fill: C.muted, anchor: 'start' }));
    out.push(text(cellX(lx, 8, 32, 4) + 16, 118, 'offset 8', { size: 11.5, weight: 700, fill: C.blue }));
    out.push(note(20, 250, 'Same key → same partition → events for user-42 stay in order. No ordering across partitions.', { size: 13, weight: 600, fill: C.violet }));
    out.push(note(20, 272, 'Offset = position inside ONE partition: "P0 offset 5" and "P1 offset 5" are different records.', { size: 13, weight: 600 }));
    out.push(note(20, 294, 'Partitions are the unit of parallelism: 3 partitions → at most 3 consumers in a group work in parallel.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 312,
      title: 'A topic is split into partitions',
      desc: 'The orders topic has three partitions, P0, P1 and P2, each an ordered append-only log with its own offsets. The producer sends a record with key user-42; the partitioner computes hash of key modulo 3, which is 1, so the record is appended to P1 at offset 8. Same key always goes to the same partition, which gives per-key ordering.',
      body: out,
    };
  },

  'arch-record'() {
    const g = grid(
      [
        ['Field', 'Example', 'Why it matters'],
        [{ text: 'key', bold: true, tone: 'amber' }, '"user-42" (bytes)', 'Chooses the partition → ordering per key; used by compaction'],
        [{ text: 'value', bold: true, tone: 'violet' }, '{"orderId": 991, "amount": 49.90}', 'The payload: JSON, Avro or Protobuf bytes. Null = tombstone'],
        [{ text: 'headers', bold: true, tone: 'blue' }, 'traceId=ab12, eventType=OrderPlaced', 'Metadata for tracing and routing without parsing the value'],
        [{ text: 'timestamp', bold: true, tone: 'teal' }, '2026-12-18T10:15:00Z', 'Event time (CreateTime) or broker time (LogAppendTime)'],
        [{ text: 'offset', bold: true, tone: 'green' }, '1042 (set by the broker)', 'Position in the partition; consumers track progress by offset'],
      ],
      { x: 10, y: 10, colW: [110, 260, 310], rowH: [38, 50], size: 12.5 },
    );
    return {
      w: 700,
      h: g.bottom + 12,
      title: 'Anatomy of a Kafka record',
      desc: 'A Kafka record has a key that chooses the partition, a value holding the payload bytes, optional headers for metadata such as a trace id, a timestamp, and an offset assigned by the broker that marks its position in the partition.',
      body: g.body,
    };
  },

  'arch-segments'() {
    const out = [];
    out.push(heading(20, 26, 'PARTITION orders-1 ON DISK = A FOLDER OF SEGMENT FILES', { color: '#334155' }));
    const segs = [
      ['00000000.log', 'offsets 0 – 999', 'slate', 'closed'],
      ['00001000.log', 'offsets 1000 – 1999', 'slate', 'closed'],
      ['00002000.log', 'offsets 2000 – 2417 …', 'violet', 'ACTIVE · new writes'],
    ];
    segs.forEach(([name, sub, tone, tag], i) => {
      const x = 30 + i * 220;
      out.push(box(x, 60, 200, 70, name, { tone, sub, size: 14.5, subSize: 12, dashed: i === 0 }));
      out.push(text(x + 100, 150, tag, { size: 12, weight: 750, fill: i === 2 ? C.violet : C.muted }));
      out.push(cell(x + 6, 164, 90, 26, '.index', { tone: 'slate', size: 11.5 }));
      out.push(cell(x + 104, 164, 90, 26, '.timeindex', { tone: 'slate', size: 11.5 }));
    });
    out.push(arrow([680, 95, 672, 95], { color: C.blue, width: 2 }));
    out.push(text(640, 48, 'append →', { size: 12, weight: 700, fill: C.blue }));
    out.push(line(130, 200, 130, 214, { color: C.red, width: 2 }));
    out.push(text(130, 226, '✗ deleted first by retention', { size: 12, weight: 700, fill: C.red }));
    out.push(note(20, 262, 'Retention (retention.ms / retention.bytes) deletes whole old segments, never single messages.', { size: 13, weight: 600 }));
    out.push(note(20, 284, '.index maps offset → byte position, .timeindex maps time → offset, so a consumer can jump anywhere fast.', { size: 13, weight: 600 }));
    out.push(note(20, 306, 'Why Kafka is fast: sequential disk writes, OS page cache, batching, and zero-copy sends to consumers.', { size: 13, weight: 600, fill: C.violet }));
    return {
      w: 700,
      h: 324,
      title: 'How a partition is stored: segments and indexes',
      desc: 'A partition is a folder of segment files. Older segments are closed; the active segment receives new writes. Each segment has an offset index and a time index. Retention deletes whole old segments. Sequential writes, the OS page cache, batching and zero-copy make Kafka fast.',
      body: out,
    };
  },

  'arch-compaction'() {
    const out = [];
    out.push(heading(20, 26, 'LOG COMPACTION (cleanup.policy=compact) · KEEP ONLY THE LATEST VALUE PER KEY', { color: '#334155' }));
    const before = [
      ['K1', 'Pune'],
      ['K2', 'Delhi'],
      ['K1', 'Mumbai'],
      ['K3', 'Goa'],
      ['K2', 'Noida'],
      ['K1', 'Pune'],
      ['K3', 'null'],
    ];
    const keep = [4, 5, 6];
    const W = 84;
    const G = 8;
    out.push(text(20, 74, 'before', { size: 13, weight: 750, fill: C.muted, anchor: 'start' }));
    before.forEach(([k, v], i) => {
      const x = 80 + i * (W + G);
      out.push(text(x + W / 2, 50, `offset ${i}`, { size: 11, weight: 600, fill: C.muted }));
      out.push(cell(x, 58, W, 40, `${k}\n${v}`, { tone: keep.includes(i) ? 'violet' : 'slate', size: 12, opacity: keep.includes(i) ? undefined : 0.55 }));
    });
    out.push(arrow([350, 108, 350, 138], { color: C.violet, width: 2, label: 'cleaner thread', labelSize: 11.5 }));
    out.push(text(20, 170, 'after', { size: 13, weight: 750, fill: C.muted, anchor: 'start' }));
    keep.forEach((i, j) => {
      const x = 80 + j * (W + G);
      const [k, v] = before[i];
      out.push(cell(x, 150, W, 40, `${k}\n${v}`, { tone: v === 'null' ? 'rose' : 'violet', size: 12 }));
      out.push(text(x + W / 2, 206, `offset ${i}`, { size: 11, weight: 600, fill: C.muted }));
    });
    out.push(text(80 + 3 * (W + G) + 10, 170, '← K3 = null is a tombstone: the key is removed later', { size: 12, weight: 650, fill: C.red, anchor: 'start' }));
    out.push(note(20, 240, 'Offsets never change; compaction only removes older records for a key.', { size: 13, weight: 600 }));
    out.push(note(20, 262, 'Use for: latest state per key (user profile, config, prices), Kafka Streams changelogs, __consumer_offsets.', { size: 13, weight: 600, fill: C.violet }));
    return {
      w: 720,
      h: 280,
      title: 'Log compaction keeps the latest value per key',
      desc: 'Before compaction the log has several values for keys K1, K2 and K3. After the cleaner runs, only the latest record per key remains: K2 Noida at offset 4, K1 Pune at offset 5, and K3 null at offset 6, which is a tombstone that removes the key later. Offsets never change.',
      body: out,
    };
  },
};
