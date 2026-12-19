import { C, flow, grid, heading, note } from '../flow.mjs';
import { T, arrow, text } from '../lib.mjs';

export default {
  'ml-lifecycle'() {
    return flow({
      title: 'The ML lifecycle on Databricks',
      desc: 'Delta tables in Unity Catalog feed feature tables. Training runs are tracked in MLflow experiments. The best model is registered in Unity Catalog with versions and aliases, then deployed to Model Serving or used for batch inference. Inference tables and Lakehouse Monitoring watch drift and quality, which triggers retraining.',
      colW: 150,
      rowH: 74,
      gapX: 26,
      gapY: 36,
      nodes: {
        d: { c: 0, r: 0, label: 'Data', sub: 'Delta tables in UC', tone: 'slate', size: 14.5, subSize: 12 },
        f: { c: 1, r: 0, label: 'Features', sub: 'feature tables\n(point-in-time)', tone: 'teal', size: 14.5, subSize: 12 },
        t: { c: 2, r: 0, label: 'Train + track', sub: 'MLflow runs:\nparams, metrics', tone: 'blue', size: 14.5, subSize: 12 },
        r: { c: 3, r: 0, label: 'Register', sub: 'UC model\nversion + alias', tone: 'violet', size: 14.5, subSize: 12 },
        s: { c: 3, r: 1, label: 'Serve', sub: 'real-time endpoint\nor batch scoring', tone: 'green', size: 14.5, subSize: 12 },
        m: { c: 2, r: 1, label: 'Monitor', sub: 'inference tables\ndrift, quality', tone: 'amber', size: 14.5, subSize: 12 },
        x: { c: 1, r: 1, label: 'Retrain', sub: 'scheduled job or\ndrift alert', tone: 'orange', size: 14.5, subSize: 12 },
      },
      edges: [
        ['d', 'f'],
        ['f', 't'],
        ['t', 'r'],
        ['r', 's'],
        ['s', 'm'],
        ['m', 'x'],
        ['x', 't', { from: 't', to: 'b', to_off: -30, color: C.orange, dashed: true }],
      ],
      extra: (p) => [note(p.d.l, p.x.b + 30, 'Everything is a UC asset: one place for permissions and lineage from table → feature → model → endpoint.', { size: 13, weight: 600 })],
      bottom: 34,
    });
  },

  'ml-aliases'() {
    return flow({
      title: 'Aliases: move a pointer, not the code',
      desc: 'The registered model prod.ml.churn has versions 5, 6 and 7. The champion alias points to version 6, which the serving endpoint and batch job load as models:/prod.ml.churn@champion. The challenger alias points to the new version 7 under evaluation. Promotion means moving champion to version 7; rollback means moving it back to version 6.',
      colW: 150,
      rowH: 62,
      gapX: 30,
      gapY: 44,
      nodes: {
        v3: { c: 0, r: 1, label: 'version 5', sub: 'old', tone: 'slate', size: 14, subSize: 12 },
        v4: { c: 1, r: 1, label: 'version 6', sub: 'in production', tone: 'green', size: 14, subSize: 12 },
        v5: { c: 2, r: 1, label: 'version 7', sub: 'new, evaluating', tone: 'blue', size: 14, subSize: 12 },
        ch: { c: 1, r: 0, shape: 'pill', label: '@champion', tone: 'green', size: 14 },
        cl: { c: 2, r: 0, shape: 'pill', label: '@challenger', tone: 'blue', size: 14 },
        use: { c: 3, r: 0, rs: 2, label: 'Serving + batch jobs', sub: 'always load\nmodels:/prod.ml.churn\n@champion', tone: 'client', size: 14, subSize: 12 },
      },
      edges: [
        ['ch', 'v4', { color: C.green }],
        ['cl', 'v5', { color: C.blue }],
      ],
      groups: [{ ids: ['v3', 'v4', 'v5'], label: 'prod.ml.churn (UC registered model)', tone: 'violet' }],
      extra: (p) => [note(p.v3.l, p.v3.b + 40, 'Promote = move @champion to v7. Rollback = move it back to v6. No code or endpoint change.', { size: 13, weight: 600 })],
      bottom: 36,
    });
  },

  'ml-point-in-time'() {
    const out = [];
    out.push(heading(20, 24, 'LABELS (CHURN EVENTS)', { color: '#334155' }));
    out.push(grid([['customer', 'label_ts', 'churned'], ['C1', '2026-03-10', 'yes']], { x: 20, y: 36, colW: [80, 100, 74], rowH: [32], size: 12.5 }).body);
    out.push(heading(310, 24, 'FEATURE TABLE: spend_30d OVER TIME', { color: '#334155' }));
    const feats = [
      ['customer', 'feature_ts', 'spend_30d'],
      ['C1', '2026-02-01', '₹4,200'],
      [{ text: 'C1', tone: 'green' }, { text: '2026-03-01', tone: 'green' }, { text: '₹3,900 ✓ use', tone: 'green' }],
      [{ text: 'C1', tone: 'rose' }, { text: '2026-03-20', tone: 'rose' }, { text: '₹0 ✗ future', tone: 'rose' }],
    ];
    out.push(grid(feats, { x: 310, y: 36, colW: [80, 110, 130], rowH: [32], size: 12.5 }).body);
    out.push(arrow([270, 90, 302, 114], { color: C.green, width: 2.2 }));
    out.push(text(146, 150, 'join: latest feature', { size: 12.5, weight: 700, fill: T.green.text }));
    out.push(text(146, 168, 'with feature_ts ≤ label_ts', { size: 12.5, weight: 700, fill: T.green.text }));
    out.push(note(20, 214, 'A naive join on customer would pick the latest row (₹0 after they left) → the model "sees the future"\nand looks perfect offline but fails in production. A timestamp_lookup_key does the safe as-of join.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 256,
      title: 'Point-in-time joins prevent label leakage',
      desc: 'Customer C1 churned on 10 March. The feature table has spend_30d on 1 February, 1 March and 20 March. A point-in-time join takes the latest feature at or before the label time, 1 March, not the 20 March value that leaks the future.',
      body: out,
    };
  },
};
