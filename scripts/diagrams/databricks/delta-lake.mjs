import { C, flow, heading, note } from '../flow.mjs';
import { T, arrow, box, group, pill, seq, text } from '../lib.mjs';
import { cell } from './_kit.mjs';

export default {
  'delta-table-anatomy'() {
    const out = [];
    const W = 700;
    out.push(group(16, 14, 380, 352, '_delta_log/ · the transaction log', { tone: 'violet', fill: 'tint' }));
    out.push(group(430, 14, 254, 352, 'Parquet data files', { tone: 'blue', fill: 'tint' }));
    const commits = [
      ['000.json', 'CREATE TABLE: schema, protocol', 'violet'],
      ['001.json', 'INSERT: add part-1, add part-2', 'violet'],
      ['002.json', 'UPDATE: remove part-1, add part-3', 'violet'],
      ['… 003 – 009.json', 'one file per commit', 'slate'],
      ['010.checkpoint.parquet', 'full table state at version 10', 'amber'],
      ['_last_checkpoint', 'pointer → version 10', 'amber'],
    ];
    const cy = (i) => 52 + i * 52;
    commits.forEach(([l, s, tone], i) => out.push(box(32, cy(i), 300, 44, l, { tone, sub: s, size: 14, subSize: 12, r: 8 })));
    const files = [
      ['part-1.parquet', 'removed in v2 · stays on\ndisk until VACUUM', 'bad', true],
      ['part-2.parquet', 'live', 'green', false],
      ['part-3.parquet', 'live (added in v2)', 'green', false],
    ];
    const fy = (i) => 70 + i * 92;
    files.forEach(([l, s, tone, dashed], i) => out.push(box(446, fy(i), 222, 58, l, { tone, sub: s, size: 14, subSize: 11.5, dashed, r: 8 })));
    out.push(arrow([334, cy(1) + 16, 444, fy(0) + 22], { color: C.green, width: 1.6 }));
    out.push(arrow([334, cy(1) + 26, 444, fy(1) + 29], { color: C.green, width: 1.6 }));
    out.push(arrow([334, cy(2) + 18, 444, fy(0) + 42], { color: C.red, width: 1.6, dashed: true }));
    out.push(arrow([334, cy(2) + 30, 444, fy(2) + 29], { color: C.green, width: 1.6 }));
    out.push(text(446, 346, 'green = add · red = remove', { size: 12, weight: 600, fill: C.muted, anchor: 'start' }));
    const ry = 400;
    out.push(heading(16, ry - 12, 'HOW A READER BUILDS VERSION N', { color: '#334155' }));
    const steps = ['1  read\n_last_checkpoint', '2  load the\ncheckpoint', '3  replay newer\nJSON commits', '4  = list of\nlive files'];
    steps.forEach((s, i) => {
      const x = 16 + i * 172;
      out.push(cell(x, ry, 148, 46, s, { tone: i === 3 ? 'green' : 'slate', size: 12.5 }));
      if (i < 3) out.push(arrow([x + 150, ry + 23, x + 170, ry + 23], { color: '#334155', width: 2 }));
    });
    return {
      w: W,
      h: ry + 62,
      title: 'Inside a Delta table: the log plus Parquet files',
      desc: 'A Delta table is a _delta_log folder plus Parquet files. Commit 001 adds part-1 and part-2. Commit 002 (an UPDATE) removes part-1 and adds part-3; part-1 stays on disk until VACUUM. Every 10 commits a checkpoint stores the full state. A reader reads _last_checkpoint, loads the checkpoint, replays later JSON commits and gets the list of live files.',
      body: out,
    };
  },

  'delta-occ'() {
    const s = seq({
      cols: [
        { x: 120, label: 'Writer A', tone: 'blue' },
        { x: 350, label: '_delta_log', tone: 'violet' },
        { x: 580, label: 'Writer B', tone: 'orange' },
      ],
      headW: 170,
      step: 42,
      top: 14,
      msgs: [
        { from: 0, to: 1, label: '1  read snapshot v10' },
        { from: 2, to: 1, label: '1  read snapshot v10' },
        { note: '2  write new Parquet files (invisible to readers)', at: 1, tone: 'slate' },
        { from: 0, to: 1, label: '3  create 11.json ✓ wins', color: C.green },
        { from: 2, to: 1, label: '3  create 11.json ✗ already exists', color: C.red },
        { note: '4  did A change anything B read?', at: 1, tone: 'amber' },
        { divider: 'NO overlap (e.g. both were blind appends)' },
        { from: 2, to: 1, label: 'retry automatically as 12.json ✓', color: C.green },
        { divider: 'YES overlap (same files / rows)' },
        { from: 1, to: 2, label: 'ConcurrentAppendException', color: C.red, dashed: true },
      ],
    });
    return {
      w: 700,
      h: s.bottom + 14,
      title: 'Optimistic concurrency control in Delta',
      desc: 'Writers A and B both read snapshot v10 and write new Parquet files. A creates 11.json first and wins. B fails to create 11.json, so Delta checks whether A changed anything B read. If not, B retries automatically as 12.json. If they overlap, B gets ConcurrentAppendException.',
      body: [s.body],
    };
  },

  'delta-merge'() {
    return flow({
      title: 'How a MERGE (upsert) decides what to do with each row',
      desc: 'The source batch is deduplicated so each key appears once, then joined to the target on the key (plus a clustering predicate to prune files). Matched rows are updated or deleted only if newer, unmatched source rows are inserted, and target rows missing from a full-snapshot source can be soft-deleted.',
      colW: 208,
      rowH: 58,
      gapX: 22,
      gapY: 36,
      nodes: {
        s: { c: 1, r: 0, label: 'Source batch', sub: 'today’s customer updates', tone: 'client' },
        d: { c: 1, r: 1, label: 'Deduplicate source', sub: 'row_number() per key → keep latest', tone: 'amber' },
        j: { c: 0, r: 2, cs: 3, w: 560, label: 'Join to target ON t.id = s.id', sub: 'add a cluster / partition predicate so only a few files are scanned', tone: 'indigo' },
        m: { c: 0, r: 3, label: 'WHEN MATCHED', sub: 'UPDATE or DELETE, only if s.updated_at > t.updated_at', tone: 'blue', h: 74 },
        n: { c: 1, r: 3, label: 'WHEN NOT MATCHED', sub: 'INSERT the new row', tone: 'green', h: 74 },
        b: { c: 2, r: 3, label: 'NOT MATCHED BY SOURCE', sub: 'row missing from a full snapshot → soft delete', tone: 'slate', h: 74, size: 14 },
      },
      edges: [
        ['s', 'd'],
        ['d', 'j'],
        ['j', 'm', { from: 'b', to: 't', fo: -230 }],
        ['j', 'n', { from: 'b', to: 't' }],
        ['j', 'b', { from: 'b', to: 't', fo: 230 }],
      ],
      extra: (p) => [
        text(p.d.r + 12, p.d.cy, 'duplicate keys →\nMERGE fails', { size: 12, weight: 700, fill: C.red, anchor: 'start' }),
        note(p.m.l, p.m.b + 30, 'The "only if newer" guard makes MERGE idempotent: replaying the same batch changes nothing.', { size: 13, weight: 600 }),
      ],
      bottom: 22,
    });
  },

  'delta-time-travel'() {
    const out = [];
    const x0 = 40;
    const x1 = 660;
    const days = 35;
    const X = (d) => x0 + ((d + days) / days) * (x1 - x0);
    const ay = 250;
    out.push(heading(20, 28, 'TIME TRAVEL NEEDS BOTH THE LOG ENTRY AND THE DATA FILES', { color: '#334155' }));
    out.push(`<rect x="${X(-30)}" y="62" width="${X(0) - X(-30)}" height="44" rx="8" fill="${T.violet.fill}" stroke="${T.violet.stroke}" stroke-width="2"/>`);
    out.push(text((X(-30) + X(0)) / 2, 84, 'Log retention: 30 days of commit history (DESCRIBE HISTORY)', { size: 13, weight: 700, fill: T.violet.text }));
    out.push(`<rect x="${X(-7)}" y="120" width="${X(0) - X(-7)}" height="56" rx="8" fill="${T.green.fill}" stroke="${T.green.stroke}" stroke-width="2"/>`);
    out.push(text((X(-7) + X(0)) / 2, 148, 'VACUUM keeps\nfiles 7 days', { size: 12.5, weight: 700, fill: T.green.text }));
    out.push(`<rect x="${X(-30)}" y="120" width="${X(-7) - X(-30)}" height="56" rx="8" fill="${T.rose.fill}" stroke="${T.rose.stroke}" stroke-width="2" stroke-dasharray="6 5"/>`);
    out.push(text((X(-30) + X(-7)) / 2, 148, 'commits still listed, but their files were\ndeleted by VACUUM → time travel FAILS', { size: 12.5, weight: 700, fill: T.rose.text }));
    out.push(`<path d="M${x0},${ay} H${x1}" stroke="#334155" stroke-width="2"/>`);
    [-35, -30, -21, -14, -7, 0].forEach((d) => {
      out.push(`<path d="M${X(d)},${ay - 6} V${ay + 6}" stroke="#334155" stroke-width="2"/>`);
      out.push(text(X(d), ay + 24, d === 0 ? 'today' : `${-d} days ago`, { size: 12, weight: 600, fill: C.muted }));
    });
    const vs = [-33, -28, -24, -19, -15, -11, -8, -5, -3, -1];
    vs.forEach((d, i) => {
      const ok = d >= -7;
      const inLog = d >= -30;
      const c = ok ? T.green.stroke : inLog ? T.rose.stroke : '#cbd5e1';
      out.push(`<circle cx="${X(d)}" cy="${ay - 30}" r="9" fill="${c}"/>`);
      out.push(text(X(d), ay - 30, `v${i + 40}`, { size: 9.5, weight: 700, fill: '#fff' }));
    });
    out.push(note(20, ay + 56, 'Grey = beyond log retention (gone). Red = listed in history but unreadable. Green = VERSION AS OF works.', { size: 12.5, weight: 600 }));
    out.push(note(20, ay + 78, 'Time travel is not a backup: use DEEP CLONE or replication for disaster recovery.', { size: 12.5, weight: 600, fill: C.red }));
    return {
      w: 700,
      h: ay + 96,
      title: 'Time travel, log retention and VACUUM',
      desc: 'The transaction log keeps 30 days of commit history. VACUUM deletes unreferenced data files older than 7 days. Versions from the last 7 days can be read with VERSION AS OF; versions between 7 and 30 days old are listed in history but their files are gone, so time travel fails; older versions are gone entirely.',
      body: out,
    };
  },

  'delta-data-skipping'() {
    const out = [];
    out.push(pill(350, 26, 'SELECT … WHERE customer_id = 42', { size: 14, color: '#1e293b', bg: '#eff6ff', border: '#3b82f6', padX: 14 }));
    const panel = (x0, title, tone, files, cap) => {
      out.push(group(x0, 52, 322, 290, title, { tone, fill: 'tint' }));
      files.forEach(([range, read], i) => {
        const y = 96 + i * 50;
        out.push(cell(x0 + 18, y, 120, 40, `file ${i + 1}`, { tone: read ? 'blue' : 'slate', opacity: read ? undefined : 0.5, size: 13 }));
        out.push(text(x0 + 150, y + 13, `min–max: ${range}`, { size: 12, weight: 600, fill: C.muted, anchor: 'start' }));
        out.push(text(x0 + 150, y + 30, read ? 'READ: 42 may be here' : 'SKIP: 42 not in range', { size: 12, weight: 700, fill: read ? C.blue : '#94a3b8', anchor: 'start' }));
      });
      out.push(note(x0 + 18, 310, cap, { size: 13, weight: 700, fill: T[tone].text }));
    };
    panel(16, 'NOT CLUSTERED (random order)', 'rose', [['1 – 980', true], ['3 – 990', true], ['2 – 995', true], ['5 – 999', true]], 'reads 4 of 4 files (full scan)');
    panel(362, 'CLUSTERED (liquid / Z-order)', 'green', [['1 – 250', true], ['251 – 500', false], ['501 – 750', false], ['751 – 999', false]], 'reads 1 of 4 files (75% skipped)');
    return {
      w: 700,
      h: 358,
      title: 'Data skipping with per-file min/max statistics',
      desc: 'Delta stores min and max values per file. For WHERE customer_id = 42, unclustered files all have wide overlapping ranges, so every file is read. After clustering, each file holds a narrow range, so only the file whose range covers 42 is read and the rest are skipped.',
      body: out,
    };
  },

  'delta-layout-choice'() {
    const rows = [
      ['New table (the usual case)', 'Liquid clustering: CLUSTER BY (keys) or CLUSTER BY AUTO', 'green'],
      ['Filter / join columns change over time', 'Liquid clustering: ALTER … CLUSTER BY, no rewrite needed', 'green'],
      ['Legacy table you cannot migrate yet', 'OPTIMIZE … ZORDER BY (2–3 columns), re-run regularly', 'amber'],
      ['Low-cardinality column, ≥ 1 GB per value, every query filters it', 'Hive-style partitioning is acceptable', 'orange'],
      ['High-cardinality column (customer_id, timestamp)', 'Never partition by it → millions of tiny files', 'bad'],
    ];
    const nodes = {};
    const edges = [];
    rows.forEach(([q, a, tone], i) => {
      nodes[`q${i}`] = { c: 0, r: i, label: q, tone: 'slate', size: 14, h: 56 };
      nodes[`a${i}`] = { c: 1, r: i, label: a, tone, size: 14, h: 56 };
      edges.push([`q${i}`, `a${i}`, { color: T[tone === 'bad' ? 'rose' : tone].stroke }]);
    });
    return flow({
      title: 'Choosing a file layout for a Delta table',
      desc: 'New tables and tables whose filter columns change: liquid clustering. Legacy tables not yet migrated: OPTIMIZE with ZORDER. Low-cardinality columns with at least 1 GB per value that every query filters: partitioning is acceptable. Never partition by a high-cardinality column.',
      nodes,
      edges,
      colW: 292,
      rowH: 56,
      gapX: 60,
      gapY: 14,
      top: 26,
      extra: (p) => [
        text(p.q0.cx, p.q0.t - 16, 'SITUATION', { size: 12.5, weight: 800, fill: C.muted }),
        text(p.a0.cx, p.a0.t - 16, 'LAYOUT', { size: 12.5, weight: 800, fill: C.muted }),
      ],
    });
  },

  'delta-deletion-vectors'() {
    const out = [];
    const rowsCells = (x, y, n, del, tone) => {
      for (let k = 0; k < n; k++) {
        const d = del.includes(k);
        out.push(`<rect x="${x + k * 20}" y="${y}" width="16" height="30" rx="3" fill="${d ? T.rose.stroke : T[tone].fill}" stroke="${d ? T.rose.stroke : T[tone].stroke}" stroke-width="1.3"/>`);
      }
    };
    out.push(group(16, 14, 668, 150, 'WITHOUT deletion vectors · copy-on-write', { tone: 'rose', fill: 'tint' }));
    out.push(text(34, 64, 'file A (1 GB)', { size: 13, weight: 700, fill: '#1e293b', anchor: 'start' }));
    rowsCells(34, 76, 12, [3], 'blue');
    out.push(arrow([292, 91, 366, 91], { color: C.red, width: 2.5, label: 'rewrite all', ly: 116 }));
    out.push(text(380, 64, 'file A′ (1 GB, brand new)', { size: 13, weight: 700, fill: '#1e293b', anchor: 'start' }));
    rowsCells(380, 76, 11, [], 'blue');
    out.push(note(34, 146, 'Delete 1 row → rewrite the whole 1 GB file. Slow DELETE / UPDATE / MERGE.', { size: 13, weight: 600, fill: '#9f1239' }));

    out.push(group(16, 184, 668, 184, 'WITH deletion vectors · merge-on-read', { tone: 'green', fill: 'tint' }));
    out.push(text(34, 234, 'file A (unchanged)', { size: 13, weight: 700, fill: '#1e293b', anchor: 'start' }));
    rowsCells(34, 246, 12, [3], 'blue');
    out.push(arrow([292, 261, 372, 261], { color: C.green, width: 2.5, label: 'tiny bitmap', ly: 286 }));
    out.push(box(384, 238, 220, 46, 'deletion vector', { tone: 'amber', sub: '"row 4 is deleted" · a few KB', size: 14, subSize: 12 }));
    out.push(note(34, 322, 'Readers skip the marked rows. OPTIMIZE or REORG TABLE … APPLY (PURGE) rewrites later,\nwhich is what makes a GDPR delete physical (then VACUUM).', { size: 13, weight: 600, fill: '#065f46' }));
    return {
      w: 700,
      h: 384,
      title: 'Deletion vectors: copy-on-write vs merge-on-read',
      desc: 'Without deletion vectors, deleting one row rewrites the entire 1 GB file. With deletion vectors, Delta writes a small bitmap marking the deleted row and readers skip it; OPTIMIZE or REORG PURGE physically rewrites the file later, followed by VACUUM.',
      body: out,
    };
  },
};
