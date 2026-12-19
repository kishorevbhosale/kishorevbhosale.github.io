import { C, flow, grid, heading, note } from '../flow.mjs';
import { T, arrow, seq, text } from '../lib.mjs';
import { line } from './_kit.mjs';

const s = { size: 14, subSize: 11.5 };

export default {
  'sr-flow'() {
    const q = seq({
      cols: [
        { x: 95, label: 'Producer', tone: 'client' },
        { x: 275, label: 'Schema Registry', tone: 'amber' },
        { x: 445, label: 'Kafka', tone: 'queue' },
        { x: 610, label: 'Consumer', tone: 'green' },
      ],
      headW: 150,
      step: 40,
      size: 12.5,
      msgs: [
        { from: 0, to: 1, label: 'register Order v2', badge: 1 },
        { note: 'compatibility check ✓', at: 1, tone: 'amber' },
        { from: 1, to: 0, label: 'schema id = 17', dashed: true },
        { from: 0, to: 2, label: '[magic byte | id 17 | Avro bytes]', badge: 2 },
        { from: 3, to: 2, label: 'poll()', badge: 3 },
        { from: 3, to: 1, label: 'GET schema 17 (then cached)', badge: 4 },
        { note: 'deserialize ✓', at: 3, tone: 'green' },
      ],
    });
    return {
      w: 700,
      h: q.bottom + 36,
      title: 'How Schema Registry works',
      desc: 'The producer registers the Order schema version 2; the registry checks compatibility and returns id 17. Each message carries a magic byte, the schema id and the Avro bytes instead of the full schema. The consumer polls, fetches schema 17 once and caches it, then deserializes into its own reader schema.',
      body: [q.body, note(20, q.bottom + 22, 'Incompatible change? The registry rejects it at deploy time, before bad data ever reaches the topic.', { size: 13, weight: 600, fill: C.violet })],
    };
  },

  'sr-compat'() {
    const g = grid(
      [
        ['Mode', 'Deploy first', 'Safe changes', 'Use when'],
        [{ text: 'BACKWARD (default)', tone: 'green', bold: true }, 'consumers', 'delete a field; add a field WITH a default', 'most topics; you own the consumers'],
        [{ text: 'FORWARD', tone: 'blue', bold: true }, 'producers', 'add a field; delete a field that had a default', 'many consumers you do not control'],
        [{ text: 'FULL', tone: 'violet', bold: true }, 'either', 'add or delete only fields with defaults', 'shared, long-lived business events'],
        [{ text: 'NONE', tone: 'rose', bold: true }, '—', 'anything (no check)', 'never in production'],
      ],
      { x: 10, y: 10, colW: [160, 110, 240, 170], rowH: [38, 52], size: 12.5 },
    );
    const y = g.bottom + 26;
    return {
      w: 700,
      h: y + 36,
      title: 'Schema compatibility modes',
      desc: 'Backward, the default, means new consumers can read old data: deploy consumers first; you may delete fields or add fields with defaults. Forward means old consumers can read new data: deploy producers first. Full means both. None disables checks. Transitive variants check against all previous versions, not just the last.',
      body: [
        g.body,
        note(10, y, 'Golden rule: every new field gets a default, never reuse or rename a field, never change a type.', { size: 13, weight: 700, fill: C.green }),
        note(10, y + 20, '*_TRANSITIVE variants check against ALL old versions, not only the previous one.', { size: 13, weight: 600 }),
      ],
    };
  },

  'conn-arch'() {
    const x = { size: 13.5, subSize: 11 };
    return flow({
      title: 'Kafka Connect: move data in and out without code',
      desc: 'Source connectors such as Debezium, JDBC or S3 read from databases, files and SaaS systems and write to Kafka topics. Sink connectors read topics and write to a data lake or warehouse, search or a vector database. Connectors run on a cluster of Connect workers configured through a REST API; converters handle serialization and single message transforms make small per-record changes.',
      colW: 120,
      rowH: 60,
      gapX: 22,
      gapY: 22,
      bottom: 54,
      nodes: {
        db: { c: 0, r: 0, label: 'Databases', sub: 'Postgres, MySQL', tone: 'db', ...x },
        fs: { c: 0, r: 1, label: 'Files / SaaS', sub: 'S3, Salesforce', tone: 'external', ...x },
        sc: { c: 1, r: 0.5, label: 'Source connectors', sub: 'Debezium, JDBC', tone: 'blue', ...x },
        k: { c: 2, r: 0.5, label: 'Kafka topics', tone: 'queue', ...x },
        sk: { c: 3, r: 0.5, label: 'Sink connectors', sub: 'S3, JDBC, Elastic', tone: 'blue', ...x },
        dw: { c: 4, r: 0, label: 'Lake / DWH', sub: 'Databricks, Snowflake', tone: 'green', ...x },
        vs: { c: 4, r: 1, label: 'Search / vector', sub: 'Elastic, pgvector', tone: 'green', ...x },
      },
      edges: [
        ['db', 'sc', { from: 'r', to: 'l' }],
        ['fs', 'sc', { from: 'r', to: 'l' }],
        ['sc', 'k'],
        ['k', 'sk'],
        ['sk', 'dw', { from: 'r', to: 'l' }],
        ['sk', 'vs', { from: 'r', to: 'l' }],
      ],
      groups: [{ ids: ['sc', 'sk'], label: 'Connect worker cluster (distributed mode)', tone: 'indigo', align: 'middle', padTop: 36 }],
      extra: (p) => [
        note(20, p.fs.b + 30, 'Config = JSON via REST. Workers keep connector configs, offsets and status in Kafka topics.', { size: 13, weight: 600 }),
        note(20, p.fs.b + 50, 'Converters = (de)serialization (Avro/JSON/Protobuf). SMTs = light per-record edits (rename, mask, route).', { size: 13, weight: 600, fill: C.violet }),
      ],
    });
  },

  'conn-debezium'() {
    return flow({
      title: 'Change data capture with Debezium',
      desc: 'The application writes to PostgreSQL as usual. Debezium reads the database write-ahead log, so there is no polling and no extra load on tables, and publishes one event per row change to a topic per table, with operation, before and after images and source position. Consumers use the events to update caches, search indexes, the data lake or embeddings.',
      colW: 150,
      rowH: 64,
      gapX: 30,
      gapY: 30,
      bottom: 30,
      nodes: {
        app: { c: 0, r: 0, label: 'Application', sub: 'normal INSERT/UPDATE', tone: 'service', ...s },
        pg: { c: 1, r: 0, label: 'PostgreSQL', tone: 'db', shape: 'cyl', size: 14 },
        wal: { c: 1, r: 1, label: 'WAL / binlog', sub: 'commit log', tone: 'slate', ...s },
        dz: { c: 2, r: 1, label: 'Debezium', sub: 'reads the log, no polling', tone: 'blue', ...s },
        t: { c: 3, r: 1, label: 'db.public.orders', sub: '{op, before, after, lsn}', tone: 'queue', ...s },
        use: { c: 3, r: 0, label: 'Consumers', sub: 'cache · search · lake · embeddings', tone: 'green', ...s },
      },
      edges: [
        ['app', 'pg'],
        ['pg', 'wal'],
        ['wal', 'dz'],
        ['dz', 't'],
        ['t', 'use'],
      ],
      extra: (p) => [note(20, p.wal.b + 30, 'Key = primary key → all changes of one row stay ordered. Deletes become a delete event + tombstone.', { size: 13, weight: 600, fill: C.violet })],
    });
  },

  'str-duality'() {
    const out = [];
    out.push(heading(20, 26, 'STREAM–TABLE DUALITY', { color: '#334155' }));
    const ev = grid(
      [
        ['KStream (all events)', 'city'],
        ['user-1', 'Pune'],
        ['user-2', 'Delhi'],
        ['user-1', 'Mumbai'],
        ['user-3', 'Goa'],
      ],
      { x: 20, y: 44, colW: [170, 80], rowH: [36, 34], size: 13, headerTone: 'blue' },
    );
    const tb = grid(
      [
        ['KTable (latest)', 'city'],
        ['user-1', 'Mumbai'],
        ['user-2', 'Delhi'],
        ['user-3', 'Goa'],
      ],
      { x: 430, y: 44, colW: [170, 80], rowH: [36, 34], size: 13, headerTone: 'green' },
    );
    out.push(ev.body, tb.body);
    out.push(arrow([276, 100, 424, 100], { color: C.green, width: 2.2, label: 'keep latest per key', labelSize: 11.5 }));
    out.push(arrow([424, 150, 276, 150], { color: C.blue, width: 2.2, label: 'each update = event', labelSize: 11.5 }));
    out.push(note(20, 238, 'KStream = facts that happened (clicks, payments). KTable = current state (profile, balance).', { size: 13, weight: 600 }));
    out.push(note(20, 260, 'A KTable is backed by a compacted changelog topic, so it can be rebuilt after a crash.', { size: 13, weight: 600, fill: C.violet }));
    return {
      w: 700,
      h: 278,
      title: 'Stream-table duality',
      desc: 'A KStream holds every event: user-1 Pune, user-2 Delhi, user-1 Mumbai, user-3 Goa. Aggregating to the latest value per key produces a KTable: user-1 Mumbai, user-2 Delhi, user-3 Goa. In the other direction, each table update is an event in a changelog stream.',
      body: out,
    };
  },

  'str-topology'() {
    const x = { size: 13.5, subSize: 11 };
    return flow({
      title: 'A Kafka Streams topology with a state store',
      desc: 'The app reads the orders topic, filters paid orders, groups by key, and counts per one-minute window. The count lives in a local RocksDB state store that is backed up to a compacted changelog topic for recovery. Results are written to an output topic.',
      colW: 120,
      rowH: 62,
      gapX: 22,
      gapY: 34,
      bottom: 30,
      nodes: {
        src: { c: 0, r: 0, label: 'orders', sub: 'source topic', tone: 'queue', ...x },
        f: { c: 1, r: 0, label: 'filter', sub: 'status = PAID', tone: 'indigo', ...x },
        g: { c: 2, r: 0, label: 'groupByKey', sub: 'key = storeId', tone: 'indigo', ...x },
        a: { c: 3, r: 0, label: 'count', sub: '1-min windows', tone: 'indigo', ...x },
        out: { c: 4, r: 0, label: 'paid-per-min', sub: 'output topic', tone: 'queue', ...x },
        st: { c: 3, r: 1, label: 'State store', sub: 'RocksDB, local', tone: 'amber', ...x },
        cl: { c: 4, r: 1, label: 'changelog', sub: 'compacted topic', tone: 'amber', ...x },
      },
      edges: [
        ['src', 'f'],
        ['f', 'g'],
        ['g', 'a'],
        ['a', 'out'],
        ['a', 'st', { both: true, dashed: true }],
        ['st', 'cl'],
      ],
      groups: [{ ids: ['f', 'g', 'a', 'st'], label: 'your app (a plain Java library, scales like consumers)', tone: 'slate', align: 'middle' }],
      extra: (p) => [note(20, p.st.b + 42, 'Crash or rescale → the new instance restores the store from the changelog, then continues.', { size: 13, weight: 600, fill: C.violet })],
    });
  },

  'str-windows'() {
    const out = [];
    const x0 = 150;
    const x1 = 670;
    const X = (m) => x0 + (m / 20) * (x1 - x0);
    const rows = [
      ['Tumbling', '5 min, no overlap', [[0, 5], [5, 10], [10, 15], [15, 20]], 'blue'],
      ['Hopping', 'size 10, advance 5', [[0, 10], [5, 15], [10, 20]], 'violet'],
      ['Session', 'gap 3 min of inactivity', [[1, 6], [11, 13], [16, 19]], 'green'],
    ];
    rows.forEach(([name, sub, wins, tone], i) => {
      const y = 30 + i * 84;
      out.push(text(20, y + 14, name, { size: 14.5, weight: 750, fill: T[tone].text, anchor: 'start' }));
      out.push(text(20, y + 34, sub, { size: 12, weight: 600, fill: C.muted, anchor: 'start' }));
      wins.forEach(([a, b], j) => {
        const dy = tone === 'violet' ? (j % 2) * 20 : 0;
        const c = T[tone];
        out.push(`<rect x="${X(a) + 2}" y="${y + dy}" width="${X(b) - X(a) - 4}" height="26" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>`);
      });
    });
    const ay = 30 + 3 * 84 + 6;
    out.push(`<path d="M${x0},${ay} H${x1}" stroke="#334155" stroke-width="2"/>`);
    for (let m = 0; m <= 20; m += 5) {
      out.push(line(X(m), ay - 5, X(m), ay + 5, { color: '#334155', width: 2 }));
      out.push(text(X(m), ay + 20, `${m} min`, { size: 11.5, weight: 600, fill: C.muted }));
    }
    [1, 2, 4, 6, 11, 12, 13, 16, 18, 19].forEach((m) => out.push(`<circle cx="${X(m)}" cy="${ay - 16}" r="5" fill="${T.orange.stroke}"/>`));
    out.push(text(x0 - 10, ay - 12, 'events', { size: 12, weight: 700, fill: T.orange.text, anchor: 'end' }));
    return {
      w: 700,
      h: ay + 36,
      title: 'Window types in stream processing',
      desc: 'Tumbling windows are fixed five-minute buckets that do not overlap. Hopping windows have a size of ten minutes and advance every five, so they overlap and an event can fall in two windows. Session windows group bursts of activity separated by at least three minutes of inactivity, so their length varies.',
      body: out,
    };
  },

  'spring-flow'() {
    const x = { size: 13.5, subSize: 11 };
    return flow({
      title: 'Spring Kafka building blocks',
      desc: 'A service calls KafkaTemplate send, which uses a producer factory to write to the orders topic. A listener container with concurrency three runs consumer threads that call your KafkaListener method. When the method throws, the DefaultErrorHandler retries with backoff and then a DeadLetterPublishingRecoverer sends the record to orders.DLT.',
      colW: 124,
      rowH: 62,
      gapX: 18,
      gapY: 40,
      bottom: 12,
      nodes: {
        svc: { c: 0, r: 0, label: 'OrderService', sub: 'template.send()', tone: 'service', ...x },
        tp: { c: 1, r: 0, label: 'KafkaTemplate', sub: 'ProducerFactory', tone: 'blue', ...x },
        t: { c: 2, r: 0, label: 'orders', sub: 'topic', tone: 'queue', ...x },
        ct: { c: 3, r: 0, label: 'Listener container', sub: 'concurrency = 3', tone: 'indigo', ...x },
        l: { c: 4, r: 0, label: '@KafkaListener', sub: 'your method', tone: 'green', ...x },
        eh: { c: 3, r: 1, label: 'Error handler', sub: 'DefaultErrorHandler\nretry + backoff', tone: 'amber', ...x },
        dlt: { c: 2, r: 1, label: 'orders.DLT', sub: 'DeadLetterPublishing Recoverer', tone: 'bad', ...x },
      },
      edges: [
        ['svc', 'tp'],
        ['tp', 't'],
        ['t', 'ct'],
        ['ct', 'l'],
        ['l', 'eh', { from: 'b', to: 'r', label: 'throws', labelSize: 11.5, color: C.red }],
        ['eh', 'dlt', { color: C.red }],
      ],
    });
  },
};
