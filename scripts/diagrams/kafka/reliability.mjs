import { C, flow, grid, note } from '../flow.mjs';
import { seq } from '../lib.mjs';

const s = { size: 14, subSize: 11.5 };

export default {
  'del-semantics'() {
    const g = grid(
      [
        ['Guarantee', 'How you get it', 'What can go wrong', 'Typical use'],
        [{ text: 'At-most-once', tone: 'rose', bold: true }, 'commit before processing; no retries', 'messages LOST on a crash', 'metrics, sampling'],
        [{ text: 'At-least-once', tone: 'green', bold: true }, 'acks=all + retries; commit AFTER processing', 'DUPLICATES after a crash or rebalance', 'default for business events + idempotent consumer'],
        [{ text: 'Exactly-once', tone: 'violet', bold: true }, 'idempotent producer + transactions + read_committed', 'only inside Kafka; side effects (email, HTTP) still need idempotency', 'Kafka Streams, read-process-write pipelines'],
      ],
      { x: 10, y: 10, colW: [130, 200, 190, 160], rowH: [38, 56, 62, 72], size: 12.5 },
    );
    return {
      w: 700,
      h: g.bottom + 12,
      title: 'Delivery semantics at a glance',
      desc: 'At-most-once commits before processing and can lose messages. At-least-once uses acks=all, retries and commits after processing; it can produce duplicates and is the default choice with an idempotent consumer. Exactly-once uses the idempotent producer, transactions and read_committed consumers, and applies only to Kafka-to-Kafka flows.',
      body: g.body,
    };
  },

  'del-transactions'() {
    const q = seq({
      cols: [
        { x: 95, label: 'App', tone: 'client' },
        { x: 265, label: 'Input topic', tone: 'queue' },
        { x: 440, label: 'Txn coordinator', tone: 'amber' },
        { x: 610, label: 'Output topic', tone: 'green' },
      ],
      headW: 150,
      step: 40,
      size: 12.5,
      msgs: [
        { from: 0, to: 2, label: 'initTransactions(txn.id)', badge: 1 },
        { from: 0, to: 1, label: 'poll() records', badge: 2 },
        { note: 'beginTransaction()', at: 0, tone: 'slate' },
        { from: 0, to: 3, label: 'send(results)  (uncommitted)', badge: 3 },
        { from: 0, to: 2, label: 'sendOffsetsToTransaction()', badge: 4 },
        { from: 0, to: 2, label: 'commitTransaction()', badge: 5, color: C.green },
        { from: 2, to: 3, label: 'commit markers', dashed: true, color: C.green },
        { note: 'now visible', at: 3, tone: 'green' },
        { divider: 'crash before step 5 → abort: output hidden, offsets not moved, batch redone' },
      ],
    });
    return {
      w: 700,
      h: q.bottom + 12,
      title: 'Exactly-once read-process-write with transactions',
      desc: 'The app registers a transactional id with the coordinator, polls input records, begins a transaction, sends results to the output topic as uncommitted, adds the consumed offsets to the same transaction, and commits. The coordinator writes commit markers, after which read_committed consumers see the results. If the app crashes before commit, the transaction is aborted and the batch is redone.',
      body: [q.body],
    };
  },

  'del-outbox'() {
    return flow({
      title: 'Transactional outbox pattern',
      desc: 'The order service writes the order row and an outbox event row in one local database transaction. Debezium reads the database log and publishes outbox rows to a Kafka topic, so the database and Kafka never disagree. Consumers must be idempotent because the relay is at-least-once.',
      colW: 150,
      rowH: 64,
      gapX: 30,
      gapY: 30,
      bottom: 54,
      nodes: {
        svc: { c: 0, r: 0.5, label: 'Order service', sub: 'one local DB tx', tone: 'service', ...s },
        ord: { c: 1, r: 0, label: 'orders table', tone: 'db', shape: 'cyl', size: 14 },
        ob: { c: 1, r: 1, label: 'outbox table', tone: 'db', shape: 'cyl', size: 14 },
        cdc: { c: 2, r: 1, label: 'Debezium (CDC)', sub: 'tails the DB log', tone: 'blue', ...s },
        k: { c: 3, r: 1, label: 'Kafka topic', sub: 'order-events\nkey = orderId', tone: 'queue', ...s },
        cons: { c: 3, r: 0, label: 'Consumers', sub: 'idempotent', tone: 'green', ...s },
      },
      edges: [
        ['svc', 'ord', { from: 'r', to: 'l' }],
        ['svc', 'ob', { from: 'r', to: 'l' }],
        ['ob', 'cdc'],
        ['cdc', 'k'],
        ['k', 'cons'],
      ],
      groups: [{ ids: ['ord', 'ob'], label: 'same transaction', tone: 'green', align: 'middle' }],
      extra: (p) => [
        note(20, p.ob.b + 40, 'Dual write (save to DB, then kafka.send) breaks when the app crashes in between: DB and Kafka disagree.', { size: 13, weight: 600, fill: C.red }),
        note(20, p.ob.b + 60, 'Outbox makes the DB the single source of truth; the relay guarantees the event is published at least once.', { size: 13, weight: 600 }),
      ],
    });
  },

  'del-idempotent-consumer'() {
    return flow({
      title: 'Idempotent consumer',
      desc: 'Each message carries a unique event id. The consumer checks whether the id was already processed. If yes, it skips the work and just commits the offset. If no, it does the business change and inserts the event id into a processed-events table with a unique key in the same database transaction, then commits the offset.',
      colW: 170,
      rowH: 70,
      gapX: 46,
      gapY: 36,
      nodes: {
        m: { c: 0, r: 0, label: 'Message', sub: 'eventId = e-91', tone: 'queue', ...s },
        d: { c: 1, r: 0, w: 150, h: 84, label: 'eventId already\nprocessed?', shape: 'diamond', tone: 'amber', size: 13.5 },
        skip: { c: 2, r: 0, label: 'Skip the work', sub: 'duplicate, do nothing', tone: 'slate', ...s },
        proc: { c: 1, r: 1, label: 'Process + save eventId', sub: 'ONE DB transaction, unique key', tone: 'green', ...s },
        com: { c: 2, r: 1, label: 'Commit offset', tone: 'blue', ...s },
      },
      edges: [
        ['m', 'd'],
        ['d', 'skip', { label: 'yes' }],
        ['d', 'proc', { label: 'no' }],
        ['proc', 'com'],
        ['skip', 'com', { dashed: true }],
      ],
    });
  },

  'err-retry-topics'() {
    return flow({
      title: 'Non-blocking retries with retry topics and a dead-letter topic',
      desc: 'The main consumer reads orders. On failure it publishes the record to orders-retry-10s, whose consumer waits ten seconds and retries. Further failure moves it to orders-retry-1m, and finally to orders-dlt, where an alert fires and engineers inspect, fix and replay. The main partition keeps moving meanwhile.',
      colW: 150,
      rowH: 60,
      gapX: 26,
      gapY: 40,
      bottom: 54,
      nodes: {
        t0: { c: 0, r: 0, label: 'orders', sub: 'main topic', tone: 'queue', ...s },
        t1: { c: 1, r: 0, label: 'orders-retry-10s', tone: 'amber', ...s },
        t2: { c: 2, r: 0, label: 'orders-retry-1m', tone: 'amber', ...s },
        t3: { c: 3, r: 0, label: 'orders-dlt', sub: 'dead letters', tone: 'bad', ...s },
        c0: { c: 0, r: 1, label: 'Main consumer', sub: 'success → commit', tone: 'green', ...s },
        c1: { c: 1, r: 1, label: 'Retry consumer', sub: 'waits 10 s, retries', tone: 'service', ...s },
        c2: { c: 2, r: 1, label: 'Retry consumer', sub: 'waits 1 min, retries', tone: 'service', ...s },
        c3: { c: 3, r: 1, label: 'Alert + replay', sub: 'inspect, fix, re-publish', tone: 'slate', ...s },
      },
      edges: [
        ['t0', 'c0'],
        ['c0', 't1', { from: 'r', to: 'l', label: 'fail', labelSize: 11.5 }],
        ['t1', 'c1'],
        ['c1', 't2', { from: 'r', to: 'l', label: 'fail', labelSize: 11.5 }],
        ['t2', 'c2'],
        ['c2', 't3', { from: 'r', to: 'l', label: 'fail', labelSize: 11.5, color: C.red }],
        ['t3', 'c3'],
      ],
      extra: (p) => [
        note(20, p.c0.b + 30, 'Main partition keeps moving (no head-of-line blocking). Trade-off: retried records lose order vs their key.', { size: 13, weight: 600 }),
        note(20, p.c0.b + 50, 'Send poison pills (bad JSON, failed validation) straight to the DLT: retrying will never fix them.', { size: 13, weight: 600, fill: C.red }),
      ],
    });
  },

  'err-decision'() {
    return flow({
      title: 'Choosing an error-handling strategy',
      desc: 'When processing fails, first ask whether the error is transient. If not, such as bad data or failed validation, send it to the dead-letter topic immediately. If it is transient, ask whether strict ordering per key is required. If yes, use blocking retries with backoff on the same partition. If no, use non-blocking retry topics, and send to the DLT when retries are exhausted.',
      colW: 150,
      rowH: 70,
      gapX: 30,
      gapY: 36,
      nodes: {
        e: { c: 0, r: 0, label: 'Processing failed', sub: 'exception in handler', tone: 'client', ...s },
        d1: { c: 1, r: 0, w: 150, h: 80, label: 'Transient?', shape: 'diamond', tone: 'amber', size: 14 },
        d2: { c: 2, r: 0, w: 150, h: 80, label: 'Strict order\nper key?', shape: 'diamond', tone: 'amber', size: 13.5 },
        blk: { c: 3, r: 0, w: 150, label: 'Blocking retry', sub: 'backoff on same partition', tone: 'blue', ...s },
        dlt: { c: 1, r: 1, label: 'Dead-letter topic', sub: 'poison pill, or retries exhausted', tone: 'bad', ...s },
        nb: { c: 2, r: 1, label: 'Retry topics', sub: 'non-blocking, with delays', tone: 'green', ...s },
      },
      edges: [
        ['e', 'd1'],
        ['d1', 'd2', { label: 'yes' }],
        ['d1', 'dlt', { label: 'no' }],
        ['d2', 'blk', { label: 'yes' }],
        ['d2', 'nb', { label: 'no' }],
        ['nb', 'dlt', { color: C.red }],
      ],
    });
  },
};
