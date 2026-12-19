import { C, flow, note } from '../flow.mjs';
import { T, box, group, text } from '../lib.mjs';
import { cell } from './_kit.mjs';

export default {
  'sql-scale-up-out'() {
    const out = [];
    out.push(group(16, 14, 326, 240, 'SCALE UP = bigger size', { tone: 'blue', fill: 'tint' }));
    out.push(text(179, 62, 'one heavy query is slow', { size: 13, weight: 700, fill: '#1e293b' }));
    [['Small', 40, 70, 50], ['Medium', 122, 88, 80], ['Large', 222, 104, 120]].forEach(([l, x, w, h]) => {
      out.push(box(x, 212 - h, w, h, l, { tone: 'blue', size: 13 }));
    });
    out.push(text(179, 238, 'more cores per cluster → faster per query', { size: 12, weight: 600, fill: C.muted }));
    out.push(group(358, 14, 326, 240, 'SCALE OUT = more clusters', { tone: 'green', fill: 'tint' }));
    out.push(text(521, 62, 'many users queue at 9 AM', { size: 13, weight: 700, fill: '#1e293b' }));
    for (let i = 0; i < 3; i++) out.push(box(380 + i * 100, 96, 82, 96, `M #${i + 1}`, { tone: 'green', size: 13, sub: 'same size', subSize: 11 }));
    out.push(text(521, 238, 'min/max clusters → more queries in parallel', { size: 12, weight: 600, fill: C.muted }));
    return {
      w: 700,
      h: 270,
      title: 'SQL warehouse: scale up vs scale out',
      desc: 'Scale up by choosing a bigger warehouse size (Small, Medium, Large) when a single heavy query is slow. Scale out by raising the maximum number of clusters when many concurrent users are queuing; each cluster is the same size and runs queries in parallel.',
      body: out,
    };
  },

  'sql-caches'() {
    return flow({
      title: 'Why the second run of a query is faster',
      desc: 'A query first checks the result cache: if the same query ran on unchanged data, the result returns instantly. Otherwise it reads files, using the local disk cache on the warehouse SSDs if they were read recently, and only falls back to cloud object storage for data not cached.',
      colW: 200,
      rowH: 70,
      gapX: 36,
      gapY: 26,
      nodes: {
        q: { c: 0, r: 0, label: 'Query arrives', tone: 'client' },
        r: { c: 1, r: 0, label: 'Result cache', sub: 'same query + same data?', tone: 'green' },
        d: { c: 1, r: 1, label: 'Disk cache (SSD)', sub: 'files read recently?', tone: 'amber' },
        s: { c: 1, r: 2, label: 'Cloud storage', sub: 'read Parquet files', tone: 'slate' },
        a: { c: 2, r: 0, label: 'instant answer', tone: 'green', size: 14 },
        b: { c: 2, r: 1, label: 'fast local read', tone: 'amber', size: 14 },
        c: { c: 2, r: 2, label: 'slowest path', tone: 'slate', size: 14 },
      },
      edges: [
        ['q', 'r'],
        ['r', 'a', { label: 'hit', color: C.green }],
        ['r', 'd', { label: 'miss' }],
        ['d', 'b', { label: 'hit', color: C.amber }],
        ['d', 's', { label: 'miss' }],
        ['s', 'c'],
      ],
      extra: (p) => [note(p.q.l, p.s.b + 32, 'Benchmark tip: run each query twice and report the cold (first) run, or you only measure the cache.', { size: 13, weight: 600 })],
      bottom: 36,
    });
  },

  'sql-sargable'() {
    const out = [];
    const files = (x0, y0, hit) =>
      Array.from({ length: 8 }, (_, i) => {
        const read = hit.includes(i);
        return cell(x0 + (i % 4) * 74, y0 + Math.floor(i / 4) * 46, 66, 38, `file ${i + 1}`, { tone: read ? 'blue' : 'slate', opacity: read ? 1 : 0.45, size: 12, weight: read ? 700 : 500 });
      });
    out.push(group(16, 14, 326, 238, 'Function on the column', { tone: 'rose', fill: 'tint' }));
    out.push(text(179, 62, "WHERE date(order_ts) = '2026-12-16'", { size: 12.5, weight: 700, fill: '#1e293b', mono: true }));
    out.push(files(36, 92, [0, 1, 2, 3, 4, 5, 6, 7]));
    out.push(text(179, 220, '✗ reads all 8 files: min/max can\'t be used', { size: 13, weight: 750, fill: T.rose.text }));
    out.push(group(358, 14, 326, 238, 'Range on the raw column', { tone: 'green', fill: 'tint' }));
    out.push(text(521, 56, "WHERE order_ts >= '2026-12-16'", { size: 12.5, weight: 700, fill: '#1e293b', mono: true }));
    out.push(text(521, 74, "AND order_ts < '2026-12-17'", { size: 12.5, weight: 700, fill: '#1e293b', mono: true }));
    out.push(files(378, 92, [5]));
    out.push(text(521, 220, '✓ skips 7 files using min/max stats', { size: 13, weight: 750, fill: T.green.text }));
    return {
      w: 700,
      h: 266,
      title: 'Write filters the engine can use to skip files',
      desc: 'Wrapping the column in a function, such as date(order_ts) = a date, hides it from file statistics, so all eight files are read. A plain range on the raw column, order_ts from 16 December up to 17 December, lets the engine use min and max statistics to read only one file.',
      body: out,
    };
  },

  'sql-mv-refresh'() {
    return flow({
      title: 'Materialized view refresh: incremental when it can, full when it must',
      desc: 'When source Delta tables change, a materialized view refresh first checks whether the query and change feed allow an incremental update; if so it processes only changed rows. Otherwise, for example with non-deterministic functions or unsupported operators, it recomputes the full result. Either way readers see the old result until the refresh commits.',
      colW: 200,
      rowH: 66,
      gapX: 34,
      gapY: 32,
      nodes: {
        s: { c: 0, r: 0, rs: 2, label: 'Source tables change', sub: 'Delta · row tracking / CDF on', tone: 'slate' },
        d: { c: 1, r: 0, rs: 2, shape: 'diamond', w: 168, h: 110, label: 'incremental possible?', tone: 'violet', size: 13.5 },
        i: { c: 2, r: 0, label: 'Incremental refresh', sub: 'process only changed rows', tone: 'green' },
        f: { c: 2, r: 1, label: 'Full recompute', sub: 'e.g. non-deterministic functions', tone: 'amber' },
      },
      edges: [
        ['s', 'd'],
        ['d', 'i', { from: 'r', to: 'l', label: 'yes', color: C.green }],
        ['d', 'f', { from: 'r', to: 'l', label: 'no', color: C.orange }],
      ],
      extra: (p) => [note(p.s.l, p.f.b + 32, 'Readers see the old result until the refresh commits. The pipeline event log shows which refresh type ran.', { size: 12.5, weight: 600 })],
      bottom: 34,
    });
  },
};
