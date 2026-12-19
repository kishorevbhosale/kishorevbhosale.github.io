import { C, flow, grid, heading, note } from '../flow.mjs';
import { T, arrow, box, text } from '../lib.mjs';
import { cell, cellX, log } from './_kit.mjs';

export default {
  'msg-sync-vs-async'() {
    const s = { size: 14, subSize: 11.5 };
    return flow({
      title: 'Synchronous chain vs asynchronous events',
      desc: 'Top: in a synchronous chain the client waits while the order service calls the email service, which calls the SMS service; latency adds up and one failure breaks the whole request. Bottom: the order service saves the order, publishes an order-placed event to a Kafka topic and responds immediately; email, SMS and analytics consumers process the event independently.',
      colW: 140,
      rowH: 56,
      gapX: 36,
      gapY: 24,
      nodes: {
        a1: { c: 0, r: 0, label: 'Client', sub: 'waits 1.2 s', tone: 'client', ...s },
        a2: { c: 1, r: 0, label: 'Order service', tone: 'service', ...s },
        a3: { c: 2, r: 0, label: 'Email service', tone: 'service', ...s },
        a4: { c: 3, r: 0, label: 'SMS service', sub: 'down → all fail', tone: 'bad', ...s },
        b1: { c: 0, r: 2.4, label: 'Client', sub: 'gets 202 in 40 ms', tone: 'client', ...s },
        b2: { c: 1, r: 2.4, label: 'Order service', sub: 'save + publish', tone: 'service', ...s },
        b3: { c: 2, r: 2.4, label: 'Kafka topic', sub: 'order-placed', tone: 'queue', ...s },
        e1: { c: 3, r: 1.5, label: 'Email', sub: 'consumer', tone: 'green', ...s },
        e2: { c: 3, r: 2.4, label: 'SMS', sub: 'retries later if down', tone: 'green', ...s },
        e3: { c: 3, r: 3.3, label: 'Analytics', sub: 'added later, no code change', tone: 'green', ...s },
      },
      edges: [
        ['a1', 'a2', { label: 'call' }],
        ['a2', 'a3', { label: 'wait' }],
        ['a3', 'a4', { label: 'wait' }],
        ['b1', 'b2'],
        ['b2', 'b3'],
        ['b3', 'e1', { from: 'r', to: 'l' }],
        ['b3', 'e2'],
        ['b3', 'e3', { from: 'r', to: 'l' }],
      ],
      groups: [
        { ids: ['a1', 'a2', 'a3', 'a4'], label: 'SYNCHRONOUS · latency adds up, one failure breaks the chain', tone: 'rose' },
        { ids: ['b1', 'b2', 'b3', 'e1', 'e2', 'e3'], label: 'ASYNCHRONOUS · respond fast, consumers work independently', tone: 'green' },
      ],
    });
  },

  'msg-p2p-vs-pubsub'() {
    const s = { size: 14, subSize: 12 };
    return flow({
      title: 'Point-to-point queue vs publish-subscribe topic',
      desc: 'Top: in a point-to-point queue each message goes to exactly one of the competing workers, so work is shared. Bottom: in publish-subscribe every subscriber gets its own copy of every message. Kafka supports both: consumers in the same group share partitions like a queue, while different groups each receive all messages.',
      colW: 180,
      rowH: 50,
      gapX: 60,
      gapY: 20,
      bottom: 62,
      nodes: {
        p: { c: 0, r: 0.5, label: 'Producer', tone: 'client', ...s },
        q: { c: 1, r: 0.5, label: 'Queue', sub: 'm1 m2 m3 m4', tone: 'queue', ...s },
        w1: { c: 2, r: 0, label: 'Worker 1', sub: 'gets m1, m3', tone: 'service', ...s },
        w2: { c: 2, r: 1, label: 'Worker 2', sub: 'gets m2, m4', tone: 'service', ...s },
        pub: { c: 0, r: 3.1, label: 'Publisher', tone: 'client', ...s },
        t: { c: 1, r: 3.1, label: 'Topic', sub: 'm1 m2 m3 m4', tone: 'queue', ...s },
        s1: { c: 2, r: 2.6, label: 'Email subscriber', sub: 'gets m1–m4', tone: 'green', ...s },
        s2: { c: 2, r: 3.6, label: 'Analytics subscriber', sub: 'gets m1–m4', tone: 'green', ...s },
      },
      edges: [
        ['p', 'q'],
        ['q', 'w1', { from: 'r', to: 'l' }],
        ['q', 'w2', { from: 'r', to: 'l' }],
        ['pub', 't'],
        ['t', 's1', { from: 'r', to: 'l' }],
        ['t', 's2', { from: 'r', to: 'l' }],
      ],
      groups: [
        { ids: ['p', 'q', 'w1', 'w2'], label: 'POINT-TO-POINT · each message processed by ONE worker', tone: 'indigo' },
        { ids: ['pub', 't', 's1', 's2'], label: 'PUBLISH-SUBSCRIBE · every subscriber gets a copy', tone: 'green' },
      ],
      extra: (pos) => [
        note(pos.pub.l - 16, pos.s2.b + 44, 'Kafka does both: consumers in the SAME group share partitions (queue);\nDIFFERENT consumer groups each get every message (pub-sub).', {
          size: 13,
          weight: 650,
          fill: C.violet,
        }),
      ],
    });
  },

  'msg-queue-vs-log'() {
    const out = [];
    out.push(heading(20, 28, 'TRADITIONAL QUEUE (RabbitMQ, SQS) · a message is deleted once a consumer acks it', { color: T.indigo.text }));
    const qx = 40;
    for (let i = 0; i < 8; i++) {
      const gone = i < 3;
      out.push(cell(qx + i * 66, 48, 58, 34, gone ? 'deleted' : `m${i + 1}`, { tone: gone ? 'slate' : 'indigo', size: 12, opacity: gone ? 0.4 : undefined, dashed: gone }));
    }
    out.push(box(qx + 8 * 66 + 14, 42, 130, 46, 'Consumer', { tone: 'service', sub: 'takes m4 next', size: 14, subSize: 11.5 }));
    out.push(note(40, 108, 'No history: a new consumer cannot read m1–m3, and you cannot replay after a bug fix.', { size: 13, weight: 600 }));

    out.push(heading(20, 158, 'KAFKA LOG · messages stay for the retention period; each group keeps its own offset', { color: T.violet.text }));
    const lx = 40;
    const ly = 196;
    const W = 44;
    const G = 6;
    out.push(log(lx, ly, 12, { w: W, gap: G, h: 34, tones: { 0: 'slate', 1: 'slate', 2: 'slate', 3: 'slate' }, size: 12.5 }));
    out.push(text(lx, ly - 12, 'offset 0 (oldest)', { size: 11.5, weight: 600, fill: C.muted, anchor: 'start' }));
    const ex = cellX(lx, 12, W, G);
    out.push(arrow([ex + 50, ly + 17, ex + 6, ly + 17], { color: C.blue, width: 2.2 }));
    out.push(text(ex + 28, ly - 12, 'producer appends', { size: 11.5, weight: 700, fill: C.blue }));
    const mark = (off, label, color, dy) => {
      const cx = cellX(lx, off, W, G) + W / 2;
      out.push(arrow([cx, ly + 34 + dy, cx, ly + 38], { color, width: 2.2 }));
      out.push(text(cx, ly + 48 + dy, label, { size: 12.5, weight: 700, fill: color }));
    };
    mark(4, 'group "billing" → next read offset 4', C.green, 30);
    mark(9, 'group "analytics" → offset 9', C.orange, 62);
    out.push(note(40, ly + 136, 'Replay = move a group\'s offset back. A brand-new group can read the full history from offset 0.', { size: 13, weight: 600, fill: C.violet }));
    out.push(note(40, ly + 158, 'Grey cells: old segments are deleted by retention time/size, not by consumption.', { size: 13, weight: 600 }));
    return {
      w: 720,
      h: ly + 176,
      title: 'Message queue vs Kafka log',
      desc: 'Top: in a traditional queue, acknowledged messages are deleted, so there is no history and no replay. Bottom: Kafka keeps an append-only log; the billing group is at offset 4 and the analytics group at offset 9, each reading independently. Replay means moving an offset back; old data is removed only by retention.',
      body: out,
    };
  },

  'msg-choose'() {
    const g = grid(
      [
        ['Your need', 'Pick', 'Why'],
        ['Many services react to the same events, replay, high throughput, stream processing', { text: 'Kafka', tone: 'violet', bold: true }, 'Durable partitioned log, consumer groups, ordering per key, millions msg/s'],
        ['Task queue, complex routing, per-message ack, priorities, low-moderate volume', { text: 'RabbitMQ', tone: 'orange', bold: true }, 'Smart broker: exchanges, routing keys, per-message TTL and priority'],
        ['Simple managed queue or fan-out on AWS, zero ops', { text: 'SQS + SNS', tone: 'amber', bold: true }, 'Serverless, pay per request, visibility timeout, built-in DLQ'],
        ['Caller needs the answer right now (read a price, validate a card)', { text: 'REST / gRPC', tone: 'blue', bold: true }, 'A queue adds latency and complexity when the flow is request/response'],
        ['Managed Kafka without running brokers', { text: 'MSK / Confluent', tone: 'teal', bold: true }, 'Same Kafka APIs; the provider runs brokers, upgrades and storage'],
      ],
      { x: 10, y: 10, colW: [270, 130, 280], rowH: [40, 58, 58, 50, 58, 50], size: 12.5 },
    );
    return {
      w: 700,
      h: g.bottom + 12,
      title: 'Choosing a messaging technology',
      desc: 'Kafka for many consumers of the same events, replay, high throughput and stream processing. RabbitMQ for task queues with complex routing and priorities. SQS and SNS for simple managed queues and fan-out on AWS. REST or gRPC when the caller needs an immediate answer. MSK or Confluent Cloud for managed Kafka.',
      body: g.body,
    };
  },
};
