import { C, flow, grid, heading, note } from '../flow.mjs';
import { T, arrow, text } from '../lib.mjs';

export default {
  'ldp-pipeline-dag'() {
    return flow({
      title: 'A declarative pipeline: you declare tables, the engine runs them',
      desc: 'Landing files feed orders_bronze, a streaming table using Auto Loader. orders_silver is a streaming table with expectations; bad rows go to a quarantine table. daily_revenue is a materialized view read by BI and Genie. The engine infers the order, manages checkpoints, retries, compute and table maintenance.',
      colW: 150,
      rowH: 70,
      gapX: 28,
      gapY: 40,
      bottom: 6,
      nodes: {
        src: { c: 0, r: 0, label: 'Landing files', sub: 'JSON in a volume', tone: 'slate', size: 14.5, subSize: 12 },
        b: { c: 1, r: 0, label: 'orders_bronze', sub: 'STREAMING TABLE\nAuto Loader', tone: 'orange', size: 14.5, subSize: 11.5 },
        s: { c: 2, r: 0, label: 'orders_silver', sub: 'STREAMING TABLE\n+ expectations', tone: 'blue', size: 14.5, subSize: 11.5 },
        g: { c: 3, r: 0, label: 'daily_revenue', sub: 'MATERIALIZED VIEW\naggregate', tone: 'green', size: 14.5, subSize: 11.5 },
        q: { c: 2, r: 1, label: 'orders_quarantine', sub: 'rows that failed rules', tone: 'bad', dashed: true, size: 14, subSize: 11.5 },
        bi: { c: 3, r: 1, label: 'BI · Genie · ML', tone: 'client', size: 14.5 },
        eng: { c: 0, r: 2, cs: 4, h: 58, dy: -12, label: 'The engine handles: dependency order · checkpoints · retries · schema · compute · OPTIMIZE / VACUUM', tone: 'violet', size: 14 },
      },
      edges: [
        ['src', 'b'],
        ['b', 's'],
        ['s', 'g'],
        ['s', 'q', { dashed: true, color: C.red }],
        ['g', 'bi'],
      ],
    });
  },

  'ldp-st-vs-mv'() {
    return flow({
      title: 'Streaming table vs materialized view',
      desc: 'A streaming table processes each new source row exactly once and never revisits old rows, so upstream corrections are not reflected: use it to ingest. A materialized view keeps its result equal to its query, refreshing incrementally when possible or fully otherwise: use it for joins and aggregates.',
      colW: 300,
      rowH: 62,
      gapX: 56,
      gapY: 44,
      top: 22,
      bottom: 34,
      nodes: {
        s1: { c: 0, r: 0, label: 'New rows arrive', sub: 'append-only source (files, Kafka, bronze)', tone: 'slate' },
        s2: { c: 0, r: 1, label: 'STREAMING TABLE', sub: 'each row processed ONCE · old rows never revisited', tone: 'orange' },
        m1: { c: 1, r: 0, label: 'Source rows change', sub: 'updates, deletes, late corrections', tone: 'slate' },
        m2: { c: 1, r: 1, label: 'MATERIALIZED VIEW', sub: 'result always equals the query · incremental or full refresh', tone: 'green' },
      },
      edges: [
        ['s1', 's2', { label: 'only new data', color: C.orange }],
        ['m1', 'm2', { label: 'refresh', color: C.green }],
      ],
      groups: [
        { ids: ['s1', 's2'], label: 'USE TO INGEST', tone: 'orange' },
        { ids: ['m1', 'm2'], label: 'USE TO JOIN + AGGREGATE', tone: 'green' },
      ],
      extra: (p) => [
        note(p.s2.l, p.s2.b + 36, '✗ a correction to an old row is lost', { size: 13, weight: 700, fill: C.red }),
        note(p.m2.l, p.m2.b + 36, '✓ corrections show up on next refresh', { size: 13, weight: 700, fill: C.green }),
      ],
    });
  },

  'ldp-expectations'() {
    return flow({
      title: 'Expectations: three ways to react to a bad row',
      desc: 'Each row is checked against a rule such as amount >= 0. EXPECT keeps the row and records a metric. ON VIOLATION DROP ROW removes it and records a metric. ON VIOLATION FAIL UPDATE stops the flow and rolls back. To keep bad rows for investigation, route them to a quarantine table instead of dropping them.',
      colW: 206,
      rowH: 74,
      gapX: 26,
      gapY: 44,
      bottom: 40,
      nodes: {
        r: { c: 0, r: 0, cs: 3, w: 380, label: 'Row checked against a rule', sub: 'CONSTRAINT valid_amount EXPECT (amount >= 0)', tone: 'client' },
        w: { c: 0, r: 1, label: 'EXPECT (warn)', sub: 'keep the row · count the violation', tone: 'amber' },
        d: { c: 1, r: 1, label: 'DROP ROW', sub: 'remove the row · count it', tone: 'orange' },
        f: { c: 2, r: 1, label: 'FAIL UPDATE', sub: 'stop the flow · roll back the batch', tone: 'bad' },
      },
      edges: [
        ['r', 'w', { from: 'b', to: 't', fo: -150 }],
        ['r', 'd', { from: 'b', to: 't' }],
        ['r', 'f', { from: 'b', to: 't', fo: 150 }],
      ],
      extra: (p) => [note(p.w.l, p.w.b + 30, 'Dropping silently loses data → better: flag rows and route failures to a quarantine table.', { size: 13, weight: 600 })],
    });
  },

  'ldp-auto-cdc'() {
    const out = [];
    out.push(heading(20, 26, 'CDC EVENTS (ARRIVAL ORDER)', { color: '#334155' }));
    const ev = [
      ['arrives', 'seq', 'customer', 'city'],
      ['1st', '1', 'C1', 'Pune'],
      ['2nd', '3', 'C1', 'Delhi'],
      [{ text: '3rd (late!)', tone: 'rose' }, { text: '2', tone: 'rose' }, { text: 'C1', tone: 'rose' }, { text: 'Mumbai', tone: 'rose' }],
    ];
    out.push(grid(ev, { x: 20, y: 40, colW: [80, 42, 70, 72], rowH: [32], size: 12.5 }).body);
    out.push(arrow([292, 104, 340, 104], { color: C.violet, width: 2.5 }));
    out.push(text(316, 128, 'SEQUENCE', { size: 11, weight: 800, fill: C.violet }));
    out.push(text(316, 142, 'BY seq', { size: 11, weight: 800, fill: C.violet }));
    out.push(heading(346, 26, 'SCD TYPE 2 TARGET (ORDERED BY seq)', { color: '#334155' }));
    const res = [
      ['customer', 'city', '__START_AT', '__END_AT'],
      ['C1', 'Pune', '1', '2'],
      ['C1', { text: 'Mumbai', tone: 'rose' }, '2', '3'],
      ['C1', { text: 'Delhi', tone: 'green' }, '3', { text: 'NULL = current', tone: 'green' }],
    ];
    out.push(grid(res, { x: 346, y: 40, colW: [70, 64, 84, 120], rowH: [32], size: 12 }).body);
    out.push(note(20, 196, 'Mumbai arrived last but has seq 2, so AUTO CDC slots it into history between Pune and Delhi.\nWithout SEQUENCE BY, the late event would wrongly overwrite the current city (Delhi).', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 238,
      title: 'AUTO CDC with SEQUENCE BY handles out-of-order events',
      desc: 'CDC events arrive in the order Pune (seq 1), Delhi (seq 3), then Mumbai (seq 2, late). AUTO CDC orders by the sequence column, so the SCD Type 2 target has Pune from 1 to 2, Mumbai from 2 to 3 and Delhi from 3 onwards as the current row.',
      body: out,
    };
  },
};

void T;
