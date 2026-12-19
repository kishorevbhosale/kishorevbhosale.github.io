import { C, flow, note } from '../flow.mjs';
import { T, arrow, box, cyl, group, text } from '../lib.mjs';
import { cell } from './_kit.mjs';

export default {
  'ing-decision'() {
    const rows = [
      ['Cloud storage files', 'Auto Loader', 'scales to millions of files', 'green'],
      ['SaaS apps (Salesforce…)', 'Lakeflow Connect', 'managed connector, no code', 'teal'],
      ['OLTP DB changes', 'Lakeflow Connect CDC', 'or Debezium → Kafka', 'teal'],
      ['Kafka · Kinesis', 'Structured Streaming', 'offsets in checkpoint', 'violet'],
      ['Occasional file drops', 'COPY INTO', 'idempotent SQL', 'amber'],
    ];
    const nodes = {
      br: { c: 2, r: 0, rs: 5, w: 150, label: 'Bronze tables', sub: 'raw · append-only\n+ source file\n+ ingest time', tone: 'db', size: 15.5 },
    };
    const edges = [];
    rows.forEach(([src, tool, sub, tone], i) => {
      nodes[`s${i}`] = { c: 0, r: i, label: src, tone: 'slate', size: 14, h: 56 };
      nodes[`t${i}`] = { c: 1, r: i, label: tool, sub, tone, size: 14.5, subSize: 12, h: 56 };
      edges.push([`s${i}`, `t${i}`]);
      edges.push([`t${i}`, 'br', { from: 'r', to: 'l', to_off: (i - 2) * 70, color: C.green }]);
    });
    return flow({
      title: 'Which ingestion tool for which source',
      desc: 'Files in cloud storage use Auto Loader. SaaS apps use Lakeflow Connect managed connectors. OLTP database changes use Lakeflow Connect CDC or Debezium and Kafka. Event streams use Structured Streaming sources. Occasional batch file drops use COPY INTO. All land in raw, append-only bronze tables.',
      nodes,
      edges,
      colW: 214,
      rowH: 56,
      gapX: 32,
      gapY: 14,
      top: 24,
      bottom: 30,
      extra: (p) => [
        text(p.s0.cx, p.s0.t - 16, 'SOURCE', { size: 12.5, weight: 800, fill: C.muted }),
        text(p.t0.cx, p.t0.t - 16, 'TOOL', { size: 12.5, weight: 800, fill: C.muted }),
        text(p.br.cx, p.s0.t - 16, 'LANDS IN', { size: 12.5, weight: 800, fill: C.muted }),
        note(p.s4.l, p.s4.b + 28, 'Need to query an external DB without copying? Lakehouse Federation (no bronze at all).', { size: 13, weight: 600 }),
      ],
    });
  },

  'ing-autoloader'() {
    return flow({
      title: 'How Auto Loader ingests files exactly once',
      desc: 'New files land in a volume. Auto Loader discovers them by directory listing or file notifications and records every file path in a RocksDB store inside the checkpoint, so no file is processed twice. Each micro-batch parses files with the schema saved in the schema location, sends non-matching values to _rescued_data and commits atomically to a bronze Delta table.',
      colW: 206,
      rowH: 62,
      gapX: 34,
      gapY: 46,
      bottom: 34,
      nodes: {
        land: { c: 0, r: 0, label: 'New files land', sub: '/Volumes/…/landing/orders/', tone: 'slate' },
        disc: { c: 1, r: 0, label: 'Discover new files', sub: 'directory listing or file notifications', tone: 'amber' },
        st: { c: 2, r: 0, label: 'File state (RocksDB)', sub: 'in the checkpoint: each file processed once', tone: 'violet' },
        sch: { c: 0, r: 1, label: 'Schema location', sub: 'inferred schema + hints, versioned', tone: 'orange' },
        mb: { c: 1, r: 1, label: 'Micro-batch', sub: 'parse files with the schema', tone: 'blue' },
        res: { c: 2, r: 1, label: '_rescued_data column', sub: 'values that do not fit the schema', tone: 'bad' },
        br: { c: 1, r: 2, label: 'Bronze Delta table', sub: 'atomic commit per batch', tone: 'db' },
      },
      edges: [
        ['land', 'disc'],
        ['disc', 'st', { color: C.violet }],
        ['disc', 'mb'],
        ['sch', 'mb', { both: true, dashed: true, color: C.orange }],
        ['mb', 'res', { dashed: true, color: C.red }],
        ['mb', 'br', { color: C.green }],
      ],
      extra: (p) => [note(p.sch.l, p.br.b + 30, 'Exactly-once = file state (no file twice) + offsets log (replayable batch) + Delta (atomic commit).', { size: 13, weight: 600 })],
    });
  },

  'ing-schema-evolution'() {
    const steps = [
      ['1  A new column "coupon" appears', 'in tomorrow’s JSON files', 'slate'],
      ['2  The stream STOPS (by design)', 'UnknownFieldException', 'bad'],
      ['3  Schema location is updated', 'coupon is added to the saved schema', 'amber'],
      ['4  Job retry restarts the stream', 'automatic in jobs and pipelines', 'blue'],
      ['5  Continues with the new column', 'no data lost', 'green'],
    ];
    const modes = [
      ['rescue', 'never fails · new fields go to _rescued_data'],
      ['failOnNewColumns', 'fails until you change the schema'],
      ['none', 'ignores new columns'],
    ];
    const nodes = {};
    const edges = [];
    steps.forEach(([l, s, tone], i) => {
      nodes[`s${i}`] = { c: 0, r: i, label: l, sub: s, tone, h: 50, size: 14.5, subSize: 12.5 };
      if (i) edges.push([`s${i - 1}`, `s${i}`]);
    });
    modes.forEach(([l, s], i) => (nodes[`m${i}`] = { c: 1, r: i + 1, label: l, sub: s, tone: 'slate', h: 50, size: 14.5, subSize: 12.5, dashed: true }));
    return flow({
      title: 'Auto Loader schema evolution with addNewColumns',
      desc: 'With the default addNewColumns mode, a new column makes the stream stop with UnknownFieldException, the schema location is updated, the job retry restarts the stream and it continues with the new column. Other modes: rescue never fails and puts new fields in _rescued_data; failOnNewColumns fails until you change the schema; none ignores new columns.',
      nodes,
      edges,
      colW: 310,
      rowH: 50,
      gapX: 40,
      gapY: 20,
      top: 26,
      extra: (p) => [
        text(p.s0.cx, p.s0.t - 16, 'DEFAULT: addNewColumns', { size: 12.5, weight: 800, fill: C.blue }),
        text(p.m0.cx, p.m0.t - 16, 'OTHER schemaEvolutionMode VALUES', { size: 12.5, weight: 800, fill: C.muted }),
      ],
    });
  },

  'ing-jdbc'() {
    const out = [];
    out.push(group(16, 14, 668, 128, 'DEFAULT · one connection, one task', { tone: 'rose', fill: 'tint' }));
    out.push(box(36, 56, 170, 60, 'Spark', { tone: 'blue', sub: '1 task (others idle)', size: 15, subSize: 12 }));
    out.push(arrow([208, 86, 470, 86], { color: C.red, width: 3, label: '1 connection · whole table', labelSize: 12.5 }));
    out.push(cyl(476, 50, 190, 74, 'Postgres', { sub: '50M rows', tone: 'db' }));

    out.push(group(16, 160, 668, 264, 'PARTITIONED · partitionColumn + bounds + numPartitions', { tone: 'green', fill: 'tint' }));
    const ranges = ['order_id 1 – 12.5M', '12.5M – 25M', '25M – 37.5M', '37.5M – 50M'];
    ranges.forEach((r, i) => {
      const y = 202 + i * 46;
      out.push(cell(36, y, 200, 36, `task ${i + 1}: ${r}`, { tone: 'blue', size: 12.5 }));
      out.push(arrow([238, y + 18, 470, 290], { color: C.green, width: 1.8 }));
    });
    out.push(cyl(476, 252, 190, 76, 'Postgres', { sub: '4 parallel queries', tone: 'db' }));
    out.push(note(36, 404, 'Bounds only decide the stride; they do not filter rows. Mind the source DB’s connection limit.', { size: 12.5, weight: 600, fill: '#065f46' }));
    return {
      w: 700,
      h: 438,
      title: 'Parallel JDBC reads',
      desc: 'By default a JDBC read uses one connection and one task, reading the whole table serially. With partitionColumn, lowerBound, upperBound and numPartitions, Spark splits the key range into strides and runs one query per task in parallel.',
      body: out,
    };
  },
};

void T;
