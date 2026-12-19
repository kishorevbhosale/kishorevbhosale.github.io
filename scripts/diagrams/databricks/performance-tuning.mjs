import { C, flow, grid, heading, note } from '../flow.mjs';
import { T, arrow, text } from '../lib.mjs';
import { bar, line } from './_kit.mjs';

export default {
  'perf-method'() {
    return flow({
      title: 'Tune with evidence, not guesses',
      desc: 'A loop: measure a baseline (duration, cost), find the bottleneck in the Spark UI or query profile, form one hypothesis, change one thing, then measure again. Keep the change only if the numbers improve; repeat until the target is met.',
      colW: 200,
      rowH: 74,
      gapX: 30,
      gapY: 40,
      nodes: {
        m: { c: 0, r: 0, label: '1 · Baseline', sub: 'duration, cost, rows', tone: 'blue' },
        f: { c: 1, r: 0, label: '2 · Find bottleneck', sub: 'Spark UI / query profile', tone: 'violet' },
        h: { c: 2, r: 0, label: '3 · One hypothesis', sub: '"stage 4 is skewed"', tone: 'amber' },
        c: { c: 2, r: 1, label: '4 · Change ONE thing', sub: 'e.g. enable skew join', tone: 'orange' },
        r: { c: 1, r: 1, label: '5 · Measure again', sub: 'same data, same size', tone: 'teal' },
        k: { c: 0, r: 1, label: '6 · Keep or revert', sub: 'repeat until target met', tone: 'green' },
      },
      edges: [
        ['m', 'f'],
        ['f', 'h'],
        ['h', 'c'],
        ['c', 'r'],
        ['r', 'k'],
        ['k', 'm', { color: C.green, dashed: true }],
      ],
      bottom: 6,
    });
  },

  'perf-5s'() {
    const rows = [
      ['Problem', 'What you see', 'First fixes'],
      [{ text: 'Skew', tone: 'rose' }, 'one task runs 10× longer', 'AQE skew join · salting'],
      [{ text: 'Spill', tone: 'orange' }, '"spill (disk)" in stage metrics', 'more memory per task · fewer bytes'],
      [{ text: 'Shuffle', tone: 'amber' }, 'huge shuffle read / write', 'broadcast small side · filter early'],
      [{ text: 'Storage', tone: 'teal' }, 'many tiny files · no skipping', 'OPTIMIZE · liquid clustering'],
      [{ text: 'Serialization', tone: 'violet' }, 'slow Python UDF stages', 'built-in functions · pandas UDF'],
    ];
    const g = grid(rows, { x: 20, y: 20, colW: [130, 250, 290], rowH: [40, 46], size: 13.5, headerTone: 'dark' });
    return {
      w: 710,
      h: g.bottom + 20,
      title: 'The 5 S: most Spark slowness is one of these',
      desc: 'Skew: one task runs much longer; fix with AQE skew join or salting. Spill: spill to disk in stage metrics; give more memory per task or process fewer bytes. Shuffle: large shuffle read and write; broadcast the small side and filter early. Storage: many tiny files and no data skipping; OPTIMIZE and liquid clustering. Serialization: slow Python UDF stages; use built-in functions or pandas UDFs.',
      body: g.body,
    };
  },

  'perf-skew'() {
    const out = [];
    const tasks = (x0, title, tone, vals, caption, ctone) => {
      out.push(heading(x0, 26, title, { color: T[tone].text }));
      const base = 210;
      vals.forEach((v, i) => {
        const h = v * 15;
        const x = x0 + i * 38;
        out.push(bar(x, base - h, 28, h, v > 6 ? 'rose' : tone, { r: 4 }));
        out.push(text(x + 14, base + 16, `t${i + 1}`, { size: 11.5, weight: 600, fill: C.muted }));
      });
      out.push(line(x0 - 6, base, x0 + vals.length * 38, base, { color: '#94a3b8' }));
      out.push(text(x0 + (vals.length * 38) / 2, base + 42, caption, { size: 13, weight: 700, fill: T[ctone].text }));
    };
    tasks(24, 'BEFORE: ONE HOT KEY HAS 80% OF ROWS', 'blue', [1, 1.2, 0.9, 11, 1, 1.1, 0.8, 1], 'stage waits for t4 → 11 min', 'rose');
    tasks(380, 'AFTER: SALT OR AQE SKEW SPLIT', 'green', [2.1, 2.2, 2, 2.3, 2.1, 2.2, 2, 2.1], 'all tasks finish ≈ 2.3 min', 'green');
    out.push(arrow([338, 140, 368, 140], { color: C.green, width: 2.5 }));
    out.push(note(24, 290, 'Spot it: in the Spark UI stage page, max task time ≫ median. Fix: AQE skewJoin, salt the hot key,\nor broadcast the small side so the big side is never shuffled.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 334,
      title: 'Data skew: one task holds the whole stage hostage',
      desc: 'Before: eight tasks, seven finish in about a minute but task 4 holds the hot key with most rows and takes eleven minutes, so the stage takes eleven minutes. After salting or AQE skew split, work is evenly spread and every task finishes in about 2.3 minutes.',
      body: out,
    };
  },
};
