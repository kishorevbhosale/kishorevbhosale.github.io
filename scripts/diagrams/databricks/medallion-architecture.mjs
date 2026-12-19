import { C, flow, grid, heading, note } from '../flow.mjs';
import { T, arrow, box, group, text } from '../lib.mjs';

export default {
  'med-layers'() {
    const srcs = [
      ['Kafka orders', 'events'],
      ['Postgres CDC', 'customers'],
      ['S3 CSV files', 'products'],
    ];
    const bronze = [
      ['orders_raw', 'raw JSON'],
      ['customers_cdc', 'change events'],
      ['products_raw', 'CSV rows'],
    ];
    const silver = [
      ['orders', 'typed, deduped'],
      ['dim_customer', 'SCD2 history'],
      ['dim_product', 'SCD1 current'],
    ];
    const nodes = {
      gold: { c: 3, r: 0, rs: 3, label: 'GOLD', sub: 'fct_sales\ndaily_revenue\ncustomer_360\nML features', tone: 'amber', size: 15.5, subSize: 12.5 },
      use: { c: 4, r: 0, rs: 3, label: 'Consumers', sub: 'BI dashboards\nGenie\nML models\napps · agents', tone: 'client', size: 15, subSize: 12.5 },
      q: { c: 2, r: 3, h: 46, label: 'quarantine', sub: 'rejected rows', tone: 'bad', dashed: true, size: 13.5, subSize: 11.5 },
    };
    const edges = [['gold', 'use', { color: C.amber }]];
    const step = 76;
    srcs.forEach(([l, s], i) => {
      nodes[`s${i}`] = { c: 0, r: i, label: l, sub: s, tone: 'slate', size: 13.5, subSize: 11.5 };
      nodes[`b${i}`] = { c: 1, r: i, label: bronze[i][0], sub: bronze[i][1], tone: 'orange', size: 13.5, subSize: 11.5 };
      nodes[`v${i}`] = { c: 2, r: i, label: silver[i][0], sub: silver[i][1], tone: 'slate', fill: '#f1f5f9', size: 13.5, subSize: 11.5 };
      edges.push([`s${i}`, `b${i}`]);
      edges.push([`b${i}`, `v${i}`]);
      edges.push([`v${i}`, 'gold', { from: 'r', to: 'l', to_off: (i - 1) * step }]);
    });
    edges.push(['v2', 'q', { dashed: true, color: C.red }]);
    return flow({
      title: 'Medallion architecture: bronze, silver, gold',
      desc: 'Kafka orders, Postgres CDC and S3 product files land raw in bronze tables (orders_raw, customers_cdc, products_raw). Silver cleans, types and deduplicates them into orders, dim_customer (SCD2) and dim_product (SCD1), sending rejected rows to quarantine. Gold builds business tables such as fct_sales, daily_revenue, customer_360 and ML features for BI, Genie, ML and agents.',
      nodes,
      edges,
      colW: 118,
      rowH: 58,
      gapX: 22,
      gapY: 18,
      top: 48,
      bottom: 4,
      extra: (p) => {
        const hdr = [
          ['SOURCES', '', '#475569', p.s0],
          ['BRONZE', 'raw · append-only', T.orange.text, p.b0],
          ['SILVER', 'clean · conformed', '#334155', p.v0],
          ['GOLD', 'business-ready', T.amber.text, p.gold],
          ['USE', '', T.blue.text, p.use],
        ];
        return hdr.map(([h, s, color, n]) => [
          text(n.cx, 24, h, { size: 13, weight: 800, fill: color }),
          s ? text(n.cx, 42, s, { size: 11, weight: 600, fill: C.muted }) : '',
        ]);
      },
    });
  },

  'med-idempotent'() {
    const out = [];
    const panel = (x0, title, tone, rows, verdict, vtone) => {
      out.push(group(x0, 14, 322, 250, title, { tone, fill: 'tint' }));
      rows.forEach(([label, count, t], i) => {
        const y = 60 + i * 64;
        out.push(text(x0 + 18, y + 22, label, { size: 13, weight: 700, fill: '#1e293b', anchor: 'start' }));
        out.push(box(x0 + 170, y, 134, 46, count, { tone: t, size: 14 }));
        if (i < rows.length - 1) out.push(arrow([x0 + 237, y + 48, x0 + 237, y + 62], { color: '#94a3b8', width: 1.8 }));
      });
      out.push(text(x0 + 161, 244, verdict, { size: 13.5, weight: 800, fill: T[vtone].text }));
    };
    panel(16, 'mode("append")', 'rose', [['run for 12-16', '100 rows', 'blue'], ['fails late, retried', '200 rows', 'rose'], ['re-run by operator', '300 rows', 'rose']], '✗ duplicates on every retry', 'rose');
    panel(362, 'REPLACE WHERE date = 12-16', 'green', [['run for 12-16', '100 rows', 'blue'], ['fails late, retried', '100 rows', 'green'], ['re-run by operator', '100 rows', 'green']], '✓ same result every time', 'green');
    out.push(note(16, 290, 'Idempotent = run it twice, get the same table. Use replaceWhere, MERGE or checkpoints.', { size: 13, weight: 600 }));
    return {
      w: 700,
      h: 306,
      title: 'Why every batch write must be idempotent',
      desc: 'With append, a retried or re-run job for 12-16 adds the same 100 rows again, giving 200 then 300 rows. With REPLACE WHERE date = 12-16, every run atomically replaces that day, so the table always has 100 rows.',
      body: out,
    };
  },

  'med-star-schema'() {
    return flow({
      title: 'Star schema: one fact table surrounded by dimensions',
      desc: 'fct_sales in the centre holds one row per order line with measures (quantity, net_amount) and foreign keys. Around it are dim_customer (SCD2), dim_product, dim_date and dim_store, which hold descriptive attributes used to filter and group.',
      colW: 200,
      rowH: 70,
      gapX: 30,
      gapY: 36,
      nodes: {
        c: { c: 0, r: 0, label: 'dim_customer', sub: 'segment, country · SCD2', tone: 'blue' },
        p: { c: 2, r: 0, label: 'dim_product', sub: 'category, brand', tone: 'violet' },
        f: { c: 1, r: 1, label: 'fct_sales', sub: 'one row per order line\nmeasures + foreign keys', tone: 'amber', h: 86 },
        d: { c: 0, r: 2, label: 'dim_date', sub: 'day, month, holiday', tone: 'teal' },
        s: { c: 2, r: 2, label: 'dim_store', sub: 'city, region', tone: 'green' },
      },
      edges: [
        ['c', 'f', { from: 'r', to: 't', fo: 0, to_off: -40, label: 'customer_sk' }],
        ['p', 'f', { from: 'l', to: 't', to_off: 40, label: 'product_sk' }],
        ['d', 'f', { from: 'r', to: 'b', to_off: -40, label: 'date_key' }],
        ['s', 'f', { from: 'l', to: 'b', to_off: 40, label: 'store_sk' }],
      ],
      extra: (p) => [note(p.d.l, p.d.b + 30, 'Facts = numbers you add up. Dimensions = words you filter and group by.', { size: 13, weight: 600 })],
      bottom: 22,
    });
  },

  'med-scd'() {
    const out = [];
    out.push(heading(20, 24, 'CUSTOMER C1 MOVES FROM PUNE TO DELHI ON 2026-06-01', { color: '#334155' }));
    out.push(text(20, 56, 'SCD Type 1 · overwrite', { size: 14, weight: 750, fill: T.orange.text, anchor: 'start', middle: false }));
    out.push(grid([['customer_id', 'city'], ['C1', { text: 'Delhi', tone: 'orange' }]], { x: 20, y: 68, colW: [110, 110], rowH: [32], size: 12.5, headerTone: 'orange' }).body);
    out.push(note(20, 156, 'History is lost: old reports\nnow show Delhi too.', { size: 12.5, weight: 600, fill: T.orange.text }));
    out.push(text(276, 56, 'SCD Type 2 · new row per change', { size: 14, weight: 750, fill: T.blue.text, anchor: 'start', middle: false }));
    const rows = [
      ['customer_id', 'city', 'valid_from', 'valid_to', 'is_current'],
      ['C1', 'Pune', '2025-01-01', '2026-06-01', 'false'],
      ['C1', { text: 'Delhi', tone: 'green' }, '2026-06-01', 'NULL', { text: 'true', tone: 'green' }],
    ];
    out.push(grid(rows, { x: 276, y: 68, colW: [86, 60, 86, 86, 86], rowH: [32], size: 12, headerTone: 'blue' }).body);
    out.push(note(276, 188, 'Full history kept. Join facts on the date range\n(order_ts between valid_from and valid_to) = point-in-time join.', { size: 12.5, weight: 600, fill: T.blue.text }));
    return {
      w: 700,
      h: 228,
      title: 'Slowly changing dimensions: Type 1 vs Type 2',
      desc: 'When customer C1 moves from Pune to Delhi, SCD Type 1 overwrites the city, losing history. SCD Type 2 closes the old Pune row with valid_to 2026-06-01 and inserts a new current Delhi row, so facts can be joined to the version valid at their timestamp.',
      body: out,
    };
  },
};
