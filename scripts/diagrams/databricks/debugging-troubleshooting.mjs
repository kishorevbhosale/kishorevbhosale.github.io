import { C, flow, note } from '../flow.mjs';

export default {
  'dbg-where-to-look'() {
    return flow({
      title: 'Where to look first',
      desc: 'Job failed: open the run page and the failing task output, then driver logs. Job slow: Spark UI stages and the query profile. Cluster will not start: event log and cloud quota or network errors. Access denied: the exact error, then SHOW GRANTS and the external location. Bad numbers: Delta history, row counts and expectations metrics.',
      colW: 196,
      rowH: 56,
      gapX: 34,
      gapY: 14,
      nodes: {
        a: { c: 0, r: 0, label: 'Job failed', tone: 'bad' },
        b: { c: 0, r: 1, label: 'Job is slow', tone: 'amber' },
        c: { c: 0, r: 2, label: 'Cluster won\'t start', tone: 'orange' },
        d: { c: 0, r: 3, label: 'PERMISSION_DENIED', tone: 'violet' },
        e: { c: 0, r: 4, label: 'Numbers look wrong', tone: 'teal' },
        a2: { c: 1, r: 0, cs: 2, label: 'Run page → failed task → driver log (find the FIRST error)', tone: 'slate', size: 13 },
        b2: { c: 1, r: 1, cs: 2, label: 'Spark UI: slowest stage · max vs median task · spill', tone: 'slate', size: 13 },
        c2: { c: 1, r: 2, cs: 2, label: 'Compute event log: quota, subnet IPs, init script, policy', tone: 'slate', size: 13 },
        d2: { c: 1, r: 3, cs: 2, label: 'Who is running? SHOW GRANTS · external location · cloud role', tone: 'slate', size: 13 },
        e2: { c: 1, r: 4, cs: 2, label: 'DESCRIBE HISTORY · row counts per layer · expectation metrics', tone: 'slate', size: 13 },
      },
      edges: ['a', 'b', 'c', 'd', 'e'].map((k) => [k, `${k}2`]),
      bottom: 6,
    });
  },

  'dbg-oom'() {
    return flow({
      title: 'Out of memory: driver or executor?',
      desc: 'Driver OOM is usually caused by collect(), toPandas() or broadcasting a large table, or too many small files to list; fix by keeping data distributed, writing to a table, or increasing driver size. Executor OOM is caused by skewed partitions, large partitions, wide rows or heavy UDFs; fix with more partitions, AQE skew handling, or more memory per core.',
      colW: 318,
      rowH: 60,
      gapX: 34,
      gapY: 30,
      nodes: {
        q: { c: 0, r: 0, cs: 2, w: 380, label: 'java.lang.OutOfMemoryError — where?', tone: 'bad', size: 15 },
        d: { c: 0, r: 1, h: 52, label: 'DRIVER', sub: 'one machine', tone: 'blue' },
        e: { c: 1, r: 1, h: 52, label: 'EXECUTOR', sub: 'one task\'s partition is too big', tone: 'orange' },
        dc: { c: 0, r: 2, h: 92, label: 'Causes', sub: 'collect() / toPandas() on big data\nbroadcast of a large table\nmillions of files to list', tone: 'slate', size: 14, subSize: 12.5 },
        ec: { c: 1, r: 2, h: 92, label: 'Causes', sub: 'skewed or huge partitions\nexplode() / wide rows\nheavy Python UDF', tone: 'slate', size: 14, subSize: 12.5 },
        df: { c: 0, r: 3, h: 78, label: 'Fixes', sub: 'keep it distributed: write to a table\nlimit / sample · bigger driver', tone: 'green', size: 14, subSize: 12.5 },
        ef: { c: 1, r: 3, h: 78, label: 'Fixes', sub: 'more partitions · AQE skew join\nfewer cores per executor = more memory each', tone: 'green', size: 14, subSize: 12.5 },
      },
      edges: [
        ['q', 'd', { from: 'b', to: 't', fo: -176 }],
        ['q', 'e', { from: 'b', to: 't', fo: 176 }],
        ['d', 'dc'],
        ['e', 'ec'],
        ['dc', 'df'],
        ['ec', 'ef'],
      ],
      bottom: 6,
    });
  },

  'dbg-permission'() {
    return flow({
      title: 'Debugging PERMISSION_DENIED step by step',
      desc: 'Check which identity runs the code (user, job run-as, or service principal). Check USE CATALOG and USE SCHEMA on the parents, then SELECT or MODIFY on the object. For path or file errors, check the external location and storage credential, and finally the cloud IAM role or network rules.',
      colW: 300,
      rowH: 64,
      gapX: 34,
      gapY: 22,
      nodes: {
        a: { c: 0, r: 0, label: '1 · Who is running it?', sub: 'you · job run-as · service principal', tone: 'blue' },
        b: { c: 0, r: 1, label: '2 · Parent privileges', sub: 'USE CATALOG + USE SCHEMA', tone: 'indigo' },
        c: { c: 0, r: 2, label: '3 · Object privilege', sub: 'SELECT / MODIFY on the table', tone: 'violet' },
        d: { c: 1, r: 0, label: '4 · Path error?', sub: 'external location: READ FILES', tone: 'amber' },
        e: { c: 1, r: 1, label: '5 · Storage credential', sub: 'cloud role can reach the bucket', tone: 'orange' },
        f: { c: 1, r: 2, label: '6 · Network / firewall', sub: 'private link, storage firewall', tone: 'rose' },
      },
      edges: [
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'd', { from: 'r', to: 'l' }],
        ['d', 'e'],
        ['e', 'f'],
      ],
      extra: (p) => [note(p.c.l, p.c.b + 30, 'Most common miss: SELECT granted, but USE CATALOG / USE SCHEMA on the parents is missing.', { size: 13, weight: 600 })],
      bottom: 36,
    });
  },
};
