import { C, flow, heading, note } from '../flow.mjs';
import { T, arrow, box, seq, text } from '../lib.mjs';
import { cell, line } from './_kit.mjs';

export default {
  'ss-unbounded-table'() {
    const out = [];
    out.push(heading(20, 26, 'A STREAM = A TABLE THAT KEEPS GROWING · EACH TRIGGER PROCESSES ONLY THE NEW ROWS', { color: '#334155' }));
    const cols = [
      ['trigger 1 · 12:00', 2, 0],
      ['trigger 2 · 12:01', 2, 2],
      ['trigger 3 · 12:02', 1, 4],
    ];
    cols.forEach(([label, fresh, old], i) => {
      const x = 30 + i * 228;
      out.push(text(x + 95, 56, label, { size: 13.5, weight: 750, fill: '#1e293b' }));
      out.push(text(x + 95, 76, 'input table', { size: 12, weight: 600, fill: C.muted }));
      for (let k = 0; k < old + fresh; k++) {
        const isNew = k >= old;
        out.push(cell(x + 20, 86 + k * 24, 150, 20, isNew ? 'new row' : 'already processed', { tone: isNew ? 'blue' : 'slate', size: 11, opacity: isNew ? undefined : 0.55 }));
      }
      const qy = 86 + 6 * 24 + 14;
      out.push(arrow([x + 95, 86 + (old + fresh) * 24 + 4, x + 95, qy - 2], { color: C.blue, width: 2 }));
      out.push(box(x + 10, qy, 170, 46, 'incremental query', { tone: 'indigo', sub: `reads ${fresh} new row${fresh > 1 ? 's' : ''}`, size: 13.5, subSize: 12 }));
      out.push(arrow([x + 95, qy + 48, x + 95, qy + 78], { color: C.green, width: 2 }));
      out.push(box(x + 10, qy + 80, 170, 40, 'Delta sink', { tone: 'green', sub: 'commit', size: 13.5, subSize: 11.5 }));
      if (i < 2) out.push(arrow([x + 190, 150, x + 222, 150], { color: '#94a3b8', width: 2, dashed: true }));
    });
    return {
      w: 700,
      h: 86 + 6 * 24 + 14 + 136,
      title: 'Structured Streaming: the unbounded table model',
      desc: 'A stream is treated as an input table that keeps growing. At each trigger Spark runs the same query incrementally over only the rows that arrived since the last trigger and commits the result to the Delta sink.',
      body: out,
    };
  },

  'ss-microbatch'() {
    const s = seq({
      cols: [
        { x: 90, label: 'Source', tone: 'orange', sub: undefined },
        { x: 270, label: 'Spark', tone: 'indigo' },
        { x: 440, label: 'Checkpoint', tone: 'violet' },
        { x: 610, label: 'Delta sink', tone: 'db' },
      ],
      headW: 150,
      step: 42,
      top: 14,
      size: 13,
      msgs: [
        { from: 1, to: 0, label: 'latest offset?', badge: 1 },
        { from: 0, to: 1, label: 'up to 120', dashed: true },
        { from: 1, to: 2, label: 'offsets/7 = 100–120', badge: 2, color: C.violet },
        { from: 1, to: 0, label: 'read 100–120', badge: 3 },
        { from: 1, to: 3, label: 'commit batch 7 (atomic)', badge: 4, color: C.green },
        { from: 1, to: 2, label: 'commits/7 = done', badge: 5, color: C.violet },
        { divider: 'crash between step 2 and step 5?' },
        { note: 'restart → offsets/7 has no commit → redo batch 7 with the SAME offsets', at: 1, tone: 'amber' },
        { note: 'Delta sees batch 7 already committed → no duplicate', at: 2, tone: 'green' },
      ],
    });
    return {
      w: 700,
      h: s.bottom + 14,
      title: 'One micro-batch and its checkpoint',
      desc: 'Spark asks the source for the latest offset, writes the planned range to the offsets log (write-ahead), reads that range, commits the batch to the Delta sink atomically, then writes the batch id to the commits log. After a crash Spark finds an offsets entry without a commit, re-runs that batch with the same offsets, and Delta skips the duplicate commit.',
      body: [s.body],
    };
  },

  'ss-exactly-once'() {
    return flow({
      title: 'Exactly-once needs three ingredients',
      desc: 'A replayable source (Kafka offsets, Delta versions, Auto Loader file list), plus a checkpoint acting as a write-ahead log, plus an idempotent or transactional sink such as Delta, together give exactly-once processing. Remove any one and you get duplicates or data loss.',
      colW: 154,
      rowH: 80,
      gapX: 28,
      gapY: 30,
      bottom: 30,
      nodes: {
        a: { c: 0, r: 0, label: 'Replayable source', sub: 'Kafka offsets, Delta versions, file lists', tone: 'orange', size: 14.5, subSize: 12 },
        b: { c: 1, r: 0, label: 'Checkpoint', sub: 'offsets saved before, commit after', tone: 'violet', size: 14.5, subSize: 12 },
        c: { c: 2, r: 0, label: 'Idempotent sink', sub: 'Delta commits each batch id once', tone: 'blue', size: 14.5, subSize: 12 },
        d: { c: 3, r: 0, label: 'Exactly-once', sub: 'every record lands one time', tone: 'green', size: 15 },
      },
      edges: [
        ['a', 'b', { label: '+' }],
        ['b', 'c', { label: '+' }],
        ['c', 'd', { label: '=' }],
      ],
      extra: (p) => [note(p.a.l, p.a.b + 30, 'Drop any one → at-least-once (duplicates) or at-most-once (data loss).', { size: 13, weight: 600, fill: C.red })],
    });
  },

  'ss-watermark'() {
    const out = [];
    const x0 = 50;
    const x1 = 650;
    const X = (m) => x0 + (m / 20) * (x1 - x0);
    out.push(heading(20, 26, 'WATERMARK = MAX EVENT TIME SEEN − 10 MINUTES', { color: '#334155' }));
    const wins = [
      [0, 5, 'green', 'closed → emitted'],
      [5, 10, 'amber', 'open'],
      [10, 15, 'slate', 'open'],
      [15, 20, 'slate', 'open'],
    ];
    wins.forEach(([a, b, tone, label]) => {
      const c = T[tone];
      out.push(`<rect x="${X(a) + 2}" y="50" width="${X(b) - X(a) - 4}" height="54" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>`);
      out.push(text((X(a) + X(b)) / 2, 68, `window 12:${String(a).padStart(2, '0')}–12:${String(b).padStart(2, '0')}`, { size: 12, weight: 700, fill: c.text }));
      out.push(text((X(a) + X(b)) / 2, 88, label, { size: 11, weight: 600, fill: C.muted }));
    });
    const ay = 232;
    out.push(`<path d="M${x0},${ay} H${x1}" stroke="#334155" stroke-width="2"/>`);
    for (let m = 0; m <= 20; m += 5) {
      out.push(`<path d="M${X(m)},${ay - 6} V${ay + 6}" stroke="#334155" stroke-width="2"/>`);
      out.push(text(X(m), ay + 22, `12:${String(m).padStart(2, '0')}`, { size: 12, weight: 600, fill: C.muted }));
    }
    out.push(text(x1, ay + 42, 'event time →', { size: 12, weight: 700, fill: C.muted, anchor: 'end' }));
    [1, 3, 4, 6, 8, 9, 12, 14, 17].forEach((m) => out.push(`<circle cx="${X(m)}" cy="${ay - 22}" r="7" fill="${T.blue.stroke}"/>`));
    out.push(line(X(17), 134, X(17), ay + 4, { color: T.blue.stroke, width: 2.5 }));
    out.push(text(X(17), 124, 'max event time 12:17', { size: 12, weight: 700, fill: T.blue.text }));
    out.push(line(X(7), 134, X(7), ay + 4, { color: C.violet, width: 2.5, dashed: true }));
    out.push(text(X(7), 124, 'watermark 12:07', { size: 12, weight: 700, fill: C.violet }));
    out.push(arrow([X(17) - 4, 156, X(7) + 4, 156], { color: C.violet, width: 1.8, label: '10 min', labelSize: 12 }));
    out.push(`<circle cx="${X(3)}" cy="${ay - 56}" r="8" fill="#ffffff" stroke="${C.red}" stroke-width="2.5"/>`);
    out.push(text(X(3), ay - 76, 'late 12:03 ✗', { size: 12, weight: 800, fill: C.red }));
    out.push(note(20, ay + 70, 'Red circle: an event from 12:03 that arrives now is older than the watermark (12:07) → dropped.', { size: 13, weight: 600, fill: C.red }));
    out.push(note(20, ay + 92, 'No watermark → state grows forever (slow, then OOM). Too short → real late events are silently dropped.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: ay + 110,
      title: 'Watermarks: when a window is final and late data is dropped',
      desc: 'Events are grouped into 5-minute windows by event time. The maximum event time seen is 12:17, so with a 10-minute threshold the watermark is 12:07. The 12:00–12:05 window is closed: it is emitted and its state dropped. A late event from 12:03 that arrives now is older than the watermark and is dropped.',
      body: out,
    };
  },
};
