import { C, flow, heading, note } from '../flow.mjs';
import { T, arrow, box, group, pill, text } from '../lib.mjs';
import { bar, cell, line } from './_kit.mjs';

export default {
  'spark-architecture'() {
    const nodes = {
      code: { c: 0, r: 0, label: 'Your code', sub: 'notebook or job · actions: write, count, collect', tone: 'client' },
      cm: { c: 2, r: 0, label: 'Cluster manager', sub: 'Databricks: starts VMs and executors', tone: 'slate' },
      drv: { c: 0, r: 1, cs: 3, label: 'DRIVER (one per cluster, the planner)', sub: 'SparkSession → Catalyst builds the plan → DAG scheduler splits it into stages → task scheduler sends tasks', tone: 'indigo' },
    };
    const edges = [
      ['code', 'drv', { from: 'b', to: 't', to_off: -230 }],
      ['cm', 'drv', { from: 'b', to: 't', to_off: 230, dashed: true, label: 'starts executors' }],
    ];
    for (let i = 0; i < 3; i++) {
      nodes[`e${i}`] = { c: i, r: 2, h: 116, label: `Executor ${i + 1}`, sub: 'worker VM: runs tasks', tone: 'green' };
      edges.push(['drv', `e${i}`, { from: 'b', to: 't', fo: (i - 1) * 230, label: i === 1 ? 'tasks ↓  results ↑' : undefined, both: true }]);
    }
    return flow({
      title: 'Spark architecture: one driver, many executors',
      desc: 'Your code runs on the driver, which builds the plan with Catalyst, splits it into stages and sends tasks to executors. The cluster manager starts the executors. Each executor is a worker VM whose cores are task slots; it also holds cached data and shuffle files.',
      nodes,
      edges,
      colW: 200,
      rowH: 64,
      gapX: 30,
      gapY: 62,
      bottom: 38,
      extra: (p) => {
        const out = [];
        for (let i = 0; i < 3; i++) {
          const e = p[`e${i}`];
          const w = 34;
          const gap = 8;
          const x0 = e.cx - (4 * w + 3 * gap) / 2;
          for (let k = 0; k < 4; k++) out.push(cell(x0 + k * (w + gap), e.b - 30, w, 20, `slot`, { tone: 'green', fill: '#ffffff', size: 11 }));
        }
        out.push(note(p.e0.l, p.e0.b + 30, 'Parallelism = total cores. 10 workers × 8 cores = 80 tasks at once; 2,000 partitions run in 25 "waves".', { size: 13, weight: 600 }));
        return out;
      },
    });
  },

  'spark-job-stage-task'() {
    const W = 700;
    const out = [];
    out.push(pill(W / 2, 26, 'agg.write.saveAsTable(...)   →   an ACTION starts 1 job', { size: 14, color: '#1e293b', bg: '#fffbeb', border: '#f59e0b', padX: 14 }));
    const s1y = 84;
    const tw = 142;
    const s1x = [36, 198, 360, 522];
    out.push(group(22, s1y - 34, W - 44, 112, 'STAGE 1 · narrow work, no data moves between machines', { tone: 'blue', fill: 'tint' }));
    s1x.forEach((x, i) => out.push(box(x, s1y, tw, 64, `Task ${i + 1}`, { tone: 'blue', sub: `partition ${i + 1}\nscan · filter · sum`, size: 14.5, subSize: 12 })));
    const s2y = 286;
    const t2w = 184;
    const s2x = [44, 258, 472];
    const ends = s2x.map((x) => x + t2w / 2);
    s1x.forEach((x) => ends.forEach((ex) => out.push(arrow([x + tw / 2, s1y + 66, ex, s2y - 4], { color: '#f97316', width: 1.4 }))));
    out.push(pill(W / 2, 214, 'SHUFFLE (Exchange) = stage boundary · data moves over the network', { size: 13, color: '#7c2d12', bg: '#fff7ed', border: '#f97316', padX: 12 }));
    out.push(group(22, s2y - 34, W - 44, 112, 'STAGE 2 · reads shuffle blocks, one task per shuffle partition', { tone: 'green', fill: 'tint' }));
    s2x.forEach((x, i) => out.push(box(x, s2y, t2w, 64, `Task ${i + 5}`, { tone: 'green', sub: `shuffle partition ${i + 1}\nfinal sum · write Delta`, size: 14.5, subSize: 12 })));
    out.push(note(22, s2y + 108, 'Application → Job (one per action) → Stage (split at every shuffle) → Task (one per partition, on one core)', { size: 13, weight: 600 }));
    return {
      w: W,
      h: s2y + 126,
      title: 'Jobs, stages and tasks for one write',
      desc: 'The write action starts one job. Stage 1 runs four tasks, one per input partition, each scanning, filtering and partially summing. A shuffle moves rows by key over the network, which is the stage boundary. Stage 2 runs one task per shuffle partition to compute the final sum and write Delta files.',
      body: out,
    };
  },

  'spark-narrow-wide'() {
    const out = [];
    const panel = (x0, title, tone, wide, cap) => {
      const c = T[tone];
      out.push(group(x0, 16, 322, 268, title, { tone, fill: 'tint' }));
      const ys = [70, 130, 190];
      const lx = x0 + 22;
      const rx = x0 + 210;
      ys.forEach((y, i) => {
        out.push(cell(lx, y, 90, 36, `part ${i + 1}`, { tone: 'slate', size: 13 }));
        out.push(cell(rx, y, 90, 36, `part ${i + 1}′`, { tone, size: 13 }));
      });
      ys.forEach((y, i) => {
        if (!wide) out.push(arrow([lx + 92, y + 18, rx - 3, y + 18], { color: c.stroke, width: 2 }));
        else ys.forEach((y2) => out.push(arrow([lx + 92, y + 18, rx - 3, y2 + 18], { color: c.stroke, width: 1.5 })));
      });
      out.push(note(x0 + 14, 252, cap, { size: 12.5, weight: 600, fill: c.text }));
    };
    panel(16, 'NARROW · filter, select, withColumn', 'green', false, 'each output needs ONE input partition\n→ same stage, no network');
    panel(362, 'WIDE · groupBy, join, distinct, orderBy', 'orange', true, 'each output needs rows from ALL inputs\n→ SHUFFLE over the network → new stage');
    return {
      w: 700,
      h: 300,
      title: 'Narrow vs wide transformations',
      desc: 'Narrow: each output partition is computed from one input partition, so it stays in the same stage without network traffic. Wide: each output partition needs rows from all input partitions, so Spark shuffles data over the network and starts a new stage.',
      body: out,
    };
  },

  'spark-catalyst'() {
    const steps = [
      ['SQL or DataFrame code', null, 'client'],
      ['Unresolved logical plan', 'parsed; names not checked yet', 'slate'],
      ['Analyzed logical plan', 'tables + columns looked up in the catalog', 'blue'],
      ['Optimized logical plan', 'pushdown · pruning · constant folding', 'indigo'],
      ['Physical plan', 'join strategy chosen from table stats', 'violet'],
      ['Code generation / Photon', 'fused into one function, or native Photon', 'green'],
    ];
    const notes = {
      2: ['UNRESOLVED_COLUMN errors', 'are raised here'],
      3: ['Python UDF = black box', 'no pushdown through it, no Photon'],
      4: ['Stale statistics', '→ wrong join → broadcast OOM'],
    };
    const nodes = {};
    const edges = [];
    steps.forEach(([label, sub, tone], i) => {
      nodes[`s${i}`] = { c: 0, r: i, label, sub, tone, h: 52, size: 15 };
      if (i) edges.push([`s${i - 1}`, `s${i}`]);
    });
    Object.entries(notes).forEach(([i, [l, s]]) => {
      nodes[`n${i}`] = { c: 1, r: Number(i), label: l, sub: s, tone: 'bad', dashed: true, h: 52, size: 14, w: 280 };
      edges.push([`s${i}`, `n${i}`, { dashed: true, color: C.red, head: false }]);
    });
    return flow({
      title: 'Catalyst: from your query to running code',
      desc: 'Code becomes an unresolved logical plan, then an analyzed plan after catalog lookup (unresolved-column errors happen here), then an optimized plan with filter pushdown and column pruning (Python UDFs block this), then a physical plan whose join strategy depends on statistics, and finally generated code or Photon execution.',
      nodes,
      edges,
      colW: 320,
      rowH: 52,
      gapX: 40,
      gapY: 26,
      top: 26,
      extra: (p) => [
        text(p.s0.cx, p.s0.t - 16, 'THE PIPELINE', { size: 12.5, weight: 800, fill: C.muted }),
        text(p.n2.cx, p.s0.t - 16, 'WHAT CAN GO WRONG', { size: 12.5, weight: 800, fill: C.red }),
      ],
    });
  },

  'spark-aqe'() {
    const out = [];
    const W = 700;
    out.push(heading(20, 28, 'AQE RE-PLANS AFTER EACH SHUFFLE, USING REAL SIZES INSTEAD OF ESTIMATES', { color: '#334155' }));
    const rowY = [52, 172, 292];
    const titles = [
      ['1  Coalesce partitions', 'merge many tiny post-\nshuffle partitions'],
      ['2  Split skewed partitions', 'one huge partition →\nseveral normal tasks'],
      ['3  Switch join strategy', 'one side is small at\nruntime → broadcast it'],
    ];
    rowY.forEach((y, i) => {
      out.push(`<rect x="16" y="${y}" width="${W - 32}" height="106" rx="12" fill="#f8fafc" stroke="#e2e8f0"/>`);
      out.push(text(32, y + 30, titles[i][0], { size: 15, weight: 750, fill: '#1e293b', anchor: 'start', middle: false }));
      out.push(text(32, y + 52, titles[i][1], { size: 12.5, weight: 500, fill: C.muted, anchor: 'start', middle: false, lh: 1.35 }));
      out.push(arrow([432, y + 53, 470, y + 53], { color: '#334155', width: 2.5 }));
    });
    const bars = (x0, base, hs, tones, w = 16, gap = 7) =>
      hs.forEach((h, k) => out.push(bar(x0 + k * (w + gap), base - h, w, h, tones[k] || 'slate')));
    const b1 = rowY[0] + 82;
    bars(220, b1, [10, 14, 8, 12, 9, 13, 11, 10], []);
    out.push(text(310, b1 + 16, 'before: 200 tiny partitions', { size: 12, weight: 600, fill: C.muted }));
    bars(530, b1, [48, 52], ['green', 'green'], 34, 16);
    out.push(text(572, b1 + 16, 'after: few ~128 MB partitions', { size: 12, weight: 600, fill: C.muted }));
    const b2 = rowY[1] + 82;
    bars(220, b2, [14, 18, 62, 16, 13], ['slate', 'slate', 'rose', 'slate', 'slate'], 22, 9);
    out.push(text(310, b2 + 16, 'before: 1 task runs for hours', { size: 12, weight: 600, fill: C.muted }));
    bars(490, b2, [14, 18, 21, 21, 20, 16, 13], ['slate', 'slate', 'orange', 'orange', 'orange', 'slate', 'slate'], 20, 7);
    out.push(text(572, b2 + 16, 'after: split into 3 sub-tasks', { size: 12, weight: 600, fill: C.muted }));
    const y3 = rowY[2] + 30;
    out.push(box(220, y3, 200, 50, 'Sort-merge join', { tone: 'slate', sub: 'planned: estimate 2 GB', size: 14, subSize: 12 }));
    out.push(box(486, y3, 196, 50, 'Broadcast hash join', { tone: 'green', sub: 'runtime: only 8 MB', size: 14, subSize: 12 }));
    return {
      w: W,
      h: rowY[2] + 122,
      title: 'Adaptive Query Execution: three runtime fixes',
      desc: 'AQE uses real shuffle sizes. 1: it coalesces many tiny partitions into a few right-sized ones. 2: it splits one skewed, oversized partition into several sub-tasks. 3: it switches a planned sort-merge join to a broadcast hash join when one side turns out to be small.',
      body: out,
    };
  },

  'spark-joins'() {
    const out = [];
    const W = 700;
    out.push(group(16, 14, W - 32, 232, 'BROADCAST HASH JOIN · small side copied to every executor', { tone: 'green', fill: 'tint' }));
    out.push(box(34, 82, 170, 62, 'dim_country', { tone: 'amber', sub: 'small: 5 MB', size: 15, subSize: 12.5 }));
    const ex = [262, 402, 542];
    ex.forEach((x, i) => {
      out.push(`<rect x="${x}" y="54" width="128" height="118" rx="10" fill="#ffffff" stroke="#10b981" stroke-width="1.6"/>`);
      out.push(text(x + 64, 70, `executor ${i + 1}`, { size: 12.5, weight: 700, fill: '#065f46' }));
      out.push(cell(x + 10, 82, 108, 34, `facts part ${i + 1}`, { tone: 'blue', size: 12 }));
      out.push(cell(x + 10, 124, 108, 34, 'dim copy', { tone: 'amber', size: 12 }));
      out.push(arrow([206, 128, 230, 128, 230, 184, x + 64, 184, x + 64, 160], { color: '#d97706', width: 1.6 }));
    });
    out.push(text(232, 200, 'copy the small table to every executor', { size: 12, weight: 600, fill: '#b45309', anchor: 'start' }));
    out.push(note(34, 228, 'The big table never moves → no shuffle. Risk: the "small" side is too big → driver/executor OOM.', { size: 12.5, weight: 600, fill: '#065f46' }));

    const y2 = 266;
    out.push(group(16, y2, W - 32, 236, 'SORT-MERGE JOIN · both sides shuffled by key, then merged', { tone: 'orange', fill: 'tint' }));
    out.push(box(34, y2 + 46, 160, 50, 'orders', { tone: 'blue', sub: 'big: 2 TB', size: 15, subSize: 12 }));
    out.push(box(34, y2 + 112, 160, 50, 'customers', { tone: 'violet', sub: 'big: 300 GB', size: 15, subSize: 12 }));
    const keys = ['keys A–H', 'keys I–P', 'keys Q–Z'];
    keys.forEach((k, i) => {
      const by = y2 + 42 + i * 50;
      [y2 + 71, y2 + 137].forEach((sy) => out.push(arrow([196, sy, 400, by + 20], { color: '#f97316', width: 1.3 })));
    });
    keys.forEach((k, i) => out.push(box(404, y2 + 42 + i * 50, 262, 40, `${k}: sort both sides → merge`, { tone: 'orange', size: 13.5 })));
    out.push(text(298, y2 + 180, 'shuffle by join key', { size: 12, weight: 600, fill: '#c2410c' }));
    out.push(note(34, y2 + 214, 'Default for big + big. Robust (spills gracefully) but pays a full shuffle and sort of both sides.', { size: 12.5, weight: 600, fill: '#7c2d12' }));
    return {
      w: W,
      h: y2 + 252,
      title: 'Broadcast hash join vs sort-merge join',
      desc: 'Broadcast hash join: the small dimension table is copied to every executor, so the big fact table is joined in place without a shuffle. Sort-merge join: both big tables are shuffled by join key into matching partitions, each partition is sorted and merged.',
      body: out,
    };
  },

  'spark-memory'() {
    const out = [];
    const x = 20;
    const y = 70;
    const h = 74;
    const W = 660;
    const segs = [
      ['Overhead', 'off-heap · Python\nworkers · Arrow', 'orange', 0.17],
      ['Reserved', '300 MB', 'slate', 0.1],
      ['User memory', 'your objects,\nUDF data', 'blue', 0.21],
      ['Execution', 'shuffles, joins,\nsorts, aggregates', 'green', 0.26],
      ['Storage', 'cache(),\nbroadcasts', 'violet', 0.26],
    ];
    let cx = x;
    const pos = [];
    segs.forEach(([label, sub, tone, f]) => {
      const w = W * f;
      const c = T[tone];
      out.push(`<rect x="${cx.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${h}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`);
      out.push(text(cx + w / 2, y + 22, label, { size: 14, weight: 750, fill: c.text }));
      out.push(text(cx + w / 2, y + 48, sub, { size: 11.5, weight: 500, fill: C.muted, lh: 1.25 }));
      pos.push([cx, w]);
      cx += w;
    });
    const brace = (x1, x2, yy, label, color) => {
      out.push(`<path d="M${x1 + 2},${yy + 10} V${yy} H${x2 - 2} V${yy + 10}" fill="none" stroke="${color}" stroke-width="2"/>`);
      out.push(text((x1 + x2) / 2, yy - 10, label, { size: 12.5, weight: 700, fill: color }));
    };
    brace(pos[0][0], pos[0][0] + pos[0][1], y - 16, 'outside the heap', '#c2410c');
    brace(pos[1][0], x + W, y - 16, 'JVM heap (spark.executor.memory)', '#334155');
    const ux = pos[3][0];
    const ux2 = pos[4][0] + pos[4][1];
    out.push(`<path d="M${ux + 2},${y + h + 6} V${y + h + 16} H${ux2 - 2} V${y + h + 6}" fill="none" stroke="#059669" stroke-width="2"/>`);
    out.push(text(ux2, y + h + 32, 'unified memory = 60% of heap · execution ⇄ storage borrow', { size: 12, weight: 700, fill: '#065f46', anchor: 'end' }));
    out.push(`<path d="M${pos[4][0]},${y - 2} V${y + h + 2}" stroke="#ffffff" stroke-width="3" stroke-dasharray="5 4"/>`);
    const ny = y + h + 64;
    out.push(box(x, ny, 320, 58, 'Execution memory full → SPILL', { tone: 'amber', sub: 'writes to local disk · slow but survives', size: 14.5, subSize: 12.5 }));
    out.push(box(x + 340, ny, 320, 58, 'Cannot spill / overhead exceeded → OOM', { tone: 'bad', sub: 'executor lost · "container killed" · exit 137', size: 14.5, subSize: 12.5 }));
    return {
      w: 700,
      h: ny + 76,
      title: 'Executor memory layout',
      desc: 'An executor has overhead memory outside the JVM heap for off-heap data and Python workers, plus a heap split into 300 MB reserved, user memory, and unified memory. Unified memory is shared by execution (shuffles, joins, sorts) and storage (cache, broadcasts). When execution memory is full Spark spills to disk; when it cannot spill, the executor runs out of memory.',
      body: out,
    };
  },
};

void line;
