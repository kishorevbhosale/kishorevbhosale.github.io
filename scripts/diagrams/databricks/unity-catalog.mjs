import { C, flow, grid, note } from '../flow.mjs';
import { T, arrow, box, seq, text } from '../lib.mjs';

export default {
  'uc-hierarchy'() {
    const leaves = [
      ['Tables', 'managed or external'],
      ['Views', 'views, MVs, metric views'],
      ['Volumes', 'files: CSV, PDF, images'],
      ['Functions', 'UDFs · agent tools'],
      ['Models', 'MLflow versions + aliases'],
    ];
    const nodes = {
      ms: { c: 1, r: 0, cs: 3, w: 330, label: 'Metastore (one per region)', sub: 'top-level container, shared by workspaces', tone: 'amber' },
      cred: { c: 0, r: 1, cs: 2, w: 250, dx: -10, label: 'Storage credentials + external locations', sub: 'who may touch which cloud path', tone: 'slate', size: 14 },
      cat: { c: 2, r: 1, label: 'Catalog', sub: 'prod_sales', tone: 'violet' },
      sh: { c: 3, r: 1, cs: 2, w: 250, dx: 10, label: 'Shares · recipients · connections', sub: 'Delta Sharing and Federation', tone: 'slate', size: 14 },
      sc: { c: 2, r: 2, label: 'Schema', sub: 'silver', tone: 'indigo' },
    };
    const edges = [
      ['ms', 'cat', { from: 'b', to: 't' }],
      ['ms', 'cred', { from: 'b', to: 't', fo: -130, dashed: true }],
      ['ms', 'sh', { from: 'b', to: 't', fo: 130, dashed: true }],
      ['cat', 'sc'],
    ];
    leaves.forEach(([l, s], i) => {
      nodes[`l${i}`] = { c: i, r: 3, label: l, sub: s, tone: ['green', 'blue', 'orange', 'teal', 'pink'][i], size: 14.5, subSize: 12 };
      edges.push(['sc', `l${i}`, { from: 'b', to: 't' }]);
    });
    return flow({
      title: 'Unity Catalog object hierarchy',
      desc: 'A metastore (one per region) contains catalogs; each catalog contains schemas; each schema contains tables, views, volumes, functions and models. Storage credentials, external locations, shares, recipients and connections hang directly off the metastore. Objects are addressed as catalog.schema.object.',
      nodes,
      edges,
      colW: 124,
      rowH: 58,
      gapX: 12,
      gapY: 40,
      bottom: 36,
      extra: (p) => [
        note(p.l0.l, p.l0.b + 30, 'Three-level name: catalog.schema.object  →  prod_sales.silver.orders', { size: 13.5, weight: 700, fill: '#334155', mono: false }),
      ],
    });
  },

  'uc-storage-access'() {
    const s = seq({
      cols: [
        { x: 86, label: 'User or job', tone: 'client' },
        { x: 262, label: 'Compute', tone: 'indigo' },
        { x: 438, label: 'Unity Catalog', tone: 'violet' },
        { x: 614, label: 'Cloud storage', tone: 'db' },
      ],
      headW: 150,
      step: 44,
      top: 14,
      size: 13,
      msgs: [
        { from: 0, to: 1, label: 'SELECT … orders', badge: 1 },
        { from: 1, to: 2, label: 'may this user read it?', badge: 2 },
        { note: 'USE CATALOG + USE SCHEMA + SELECT ✓', at: 2, tone: 'green' },
        { from: 2, to: 1, label: 'temporary token', color: C.violet, dashed: true, badge: 3 },
        { from: 1, to: 3, label: 'read files with token', color: C.green, badge: 4 },
        { from: 3, to: 1, label: 'Parquet data', dashed: true },
        { from: 1, to: 0, label: 'rows (after filters, masks)', badge: 5 },
      ],
    });
    return {
      w: 700,
      h: s.bottom + 44,
      title: 'How Unity Catalog controls access to cloud storage',
      desc: 'The user or job sends a query to compute. Compute asks Unity Catalog whether the user has USE CATALOG, USE SCHEMA and SELECT. If yes, Unity Catalog vends a short-lived token scoped to that table’s path. Compute reads the Parquet files with the token and returns rows after row filters and column masks.',
      body: [s.body, note(20, s.bottom + 26, 'Users never hold cloud keys. The storage credential (IAM role / managed identity) stays inside Unity Catalog.', { size: 13, weight: 600 })],
    };
  },

  'uc-privilege-chain'() {
    return flow({
      title: 'The privilege chain needed to read a table',
      desc: 'Reading a table needs USE CATALOG on the catalog, USE SCHEMA on the schema and SELECT on the table. If any link is missing, the query fails with PERMISSION_DENIED even when SELECT was granted. A SELECT granted on a schema is inherited by all current and future tables in it.',
      colW: 148,
      rowH: 64,
      gapX: 34,
      gapY: 44,
      top: 4,
      bottom: 10,
      nodes: {
        a: { c: 0, r: 0, label: 'USE CATALOG', sub: 'on prod_sales', tone: 'violet' },
        b: { c: 1, r: 0, label: 'USE SCHEMA', sub: 'on gold', tone: 'indigo' },
        s: { c: 2, r: 0, label: 'SELECT', sub: 'on the table (or inherited)', tone: 'blue' },
        ok: { c: 3, r: 0, label: '✓ can read', sub: 'gold.daily_sales', tone: 'green' },
        x1: { c: 0, r: 1, cs: 2, label: 'SELECT granted, USE SCHEMA missing', tone: 'slate', size: 14.5 },
        x2: { c: 2, r: 1, cs: 2, label: '✗ PERMISSION_DENIED', sub: 'every link is required', tone: 'bad' },
        g: { c: 0, r: 2, cs: 2, label: 'GRANT SELECT ON SCHEMA gold TO analysts', tone: 'amber', size: 14 },
        t1: { c: 2, r: 2, label: 'inherited by existing tables ✓', tone: 'green', size: 14 },
        t2: { c: 3, r: 2, label: '… and future tables ✓', tone: 'green', size: 14 },
      },
      edges: [
        ['a', 'b', { label: '+' }],
        ['b', 's', { label: '+' }],
        ['s', 'ok', { label: '=' }],
        ['x1', 'x2', { color: C.red }],
        ['g', 't1', { color: C.green }],
        ['t1', 't2', { color: C.green }],
      ],
      extra: (p) => [note(p.g.l, p.g.b + 30, 'Grant to groups, not people. Make a group the owner so access survives staff changes.', { size: 13, weight: 600 })],
    });
  },

  'uc-row-col-security'() {
    const out = [];
    const src = [
      ['name', 'region', 'phone'],
      ['Asha', 'EU', '+44 7700 900123'],
      ['Bob', 'US', '+1 415 555 0199'],
      ['Chen', 'EU', '+33 6 1234 5678'],
    ];
    const cw = [70, 66, 150];
    const tx = 350 - 143;
    out.push(text(350, 24, 'prod_sales.silver.customers (stored once)', { size: 14, weight: 750, fill: '#1e293b' }));
    out.push(grid(src, { x: tx, y: 38, colW: cw, rowH: [30], size: 13 }).body);
    out.push(text(350, 176, 'row filter on region  +  column mask on phone', { size: 12.5, weight: 700, fill: C.violet }));
    out.push(arrow([300, 190, 170, 228], { color: C.violet, width: 2 }));
    out.push(arrow([400, 190, 530, 228], { color: C.violet, width: 2 }));
    const left = [
      ['name', 'region', 'phone'],
      ['Asha', 'EU', { text: '***-***-0123', tone: 'amber' }],
      ['Chen', 'EU', { text: '***-***-5678', tone: 'amber' }],
    ];
    const right = [
      ['name', 'region', 'phone'],
      ['Asha', 'EU', '+44 7700 900123'],
      ['Bob', 'US', '+1 415 555 0199'],
      ['Chen', 'EU', '+33 6 1234 5678'],
    ];
    out.push(text(163, 252, 'Analyst in group sales-EU', { size: 13.5, weight: 750, fill: T.blue.text }));
    out.push(grid(left, { x: 20, y: 266, colW: cw, rowH: [30], size: 12.5, headerTone: 'blue' }).body);
    out.push(text(537, 252, 'Admin in pii-readers', { size: 13.5, weight: 750, fill: T.green.text }));
    out.push(grid(right, { x: 394, y: 266, colW: cw, rowH: [30], size: 12.5, headerTone: 'green' }).body);
    out.push(note(20, 266 + 3 * 30 + 20, 'EU rows only, phone masked.', { size: 12.5, weight: 600, fill: T.blue.text }));
    out.push(note(20, 418, 'Same table, same query, different results: the rules live ON the table, so every tool and path is protected.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 436,
      title: 'Row filters and column masks',
      desc: 'One customers table has a row filter on region and a column mask on phone. An analyst in sales-EU sees only EU rows with masked phone numbers. An admin in pii-readers sees all rows with full phone numbers. The rules are attached to the table, so every access path is protected.',
      body: out,
    };
  },

  'uc-sharing-vs-federation'() {
    return flow({
      title: 'Delta Sharing vs Lakehouse Federation',
      desc: 'Delta Sharing is outbound: you share live tables from your lakehouse with another organization or tool, which reads your files through short-lived URLs without copying. Lakehouse Federation is inbound: you register an external database such as Postgres or Snowflake as a foreign catalog and your analysts query it; queries are pushed down to the source.',
      colW: 290,
      rowH: 60,
      gapX: 56,
      gapY: 56,
      top: 22,
      bottom: 0,
      nodes: {
        p: { c: 0, r: 0, label: 'Your lakehouse (provider)', sub: 'gold.daily_sales in Unity Catalog', tone: 'green' },
        sh: { c: 0, r: 1, label: 'SHARE + RECIPIENT', sub: 'a subset of tables, audited', tone: 'violet' },
        r: { c: 0, r: 2, label: 'Partner org · Power BI · pandas', sub: 'reads your files via short-lived URLs · no copy', tone: 'client' },
        ext: { c: 1, r: 0, label: 'External database', sub: 'Postgres · SQL Server · Snowflake', tone: 'orange' },
        fc: { c: 1, r: 1, label: 'CONNECTION + FOREIGN CATALOG', sub: 'registered in Unity Catalog', tone: 'violet' },
        a: { c: 1, r: 2, label: 'Your analysts and jobs', sub: 'query is pushed down to the source DB', tone: 'client' },
      },
      edges: [
        ['p', 'sh'],
        ['sh', 'r', { label: 'outbound', color: C.green }],
        ['ext', 'fc'],
        ['fc', 'a', { label: 'inbound', color: C.orange }],
      ],
      groups: [
        { ids: ['p', 'sh', 'r'], label: 'DELTA SHARING · you expose data', tone: 'green' },
        { ids: ['ext', 'fc', 'a'], label: 'FEDERATION · you query their data', tone: 'orange' },
      ],
    });
  },
};

void box;
