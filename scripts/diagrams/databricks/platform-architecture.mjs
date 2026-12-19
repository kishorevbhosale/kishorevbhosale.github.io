import { C, bands, flow, heading, note } from '../flow.mjs';
import { text } from '../lib.mjs';

export default {
  'plat-two-tier-vs-lakehouse'() {
    return flow({
      title: 'Two-tier lake + warehouse vs the lakehouse',
      desc: 'Before: sources land in a data lake for data science, then ETL copies a curated subset into a proprietary warehouse for BI, giving two copies and two security models. Lakehouse: sources land once in open Parquet + Delta files on cloud storage, and BI, ETL, streaming, ML and GenAI all use the same governed tables.',
      colW: 290,
      rowH: 64,
      gapX: 56,
      gapY: 52,
      top: 22,
      bottom: 64,
      nodes: {
        a0: { c: 0, r: 0, label: 'Sources', sub: 'apps, databases, events, files', tone: 'client' },
        a1: { c: 0, r: 1, label: 'Data lake', sub: 'raw files on S3 / HDFS · used by data science', tone: 'green' },
        a2: { c: 0, r: 2, label: 'Data warehouse', sub: 'a second, curated copy · proprietary format · used by BI', tone: 'orange' },
        b0: { c: 1, r: 0, label: 'Sources', sub: 'apps, databases, events, files', tone: 'client' },
        b1: { c: 1, r: 1, label: 'ONE copy in open format', sub: 'Parquet files + Delta Lake on S3 / ADLS / GCS', tone: 'green' },
        b2: { c: 1, r: 2, label: 'Every workload, same tables', sub: 'BI · ETL · streaming · ML · GenAI, all governed by Unity Catalog', tone: 'indigo' },
      },
      edges: [
        ['a0', 'a1'],
        ['a1', 'a2', { label: 'ETL copy', color: C.red }],
        ['b0', 'b1'],
        ['b1', 'b2', { label: 'read in place', color: C.green }],
      ],
      groups: [
        { ids: ['a0', 'a1', 'a2'], label: 'BEFORE · two tiers (lake + warehouse)', tone: 'rose' },
        { ids: ['b0', 'b1', 'b2'], label: 'LAKEHOUSE · one tier', tone: 'green' },
      ],
      extra: (p) => [
        note(p.a2.l, p.a2.b + 36, '✗ two copies, two security models\n✗ warehouse data is hours stale\n✗ pay ETL just to move bytes', { fill: C.red, weight: 600 }),
        note(p.b2.l, p.b2.b + 36, '✓ one copy, one governance model\n✓ fresh data for every team\n✓ cheap storage, elastic compute', { fill: C.green, weight: 600 }),
      ],
    });
  },

  'plat-lakehouse-stack'() {
    const rows = [
      { label: 'Workloads', sub: 'BI dashboards · SQL · ETL · streaming · ML · GenAI agents', tone: 'amber' },
      { label: 'Engines', sub: 'Spark + Photon · SQL warehouses · Structured Streaming · MLflow / Mosaic AI', tone: 'indigo' },
      { label: 'Governance', sub: 'Unity Catalog: grants, lineage, audit, sharing, discovery', tone: 'violet' },
      { label: 'Table format', sub: 'Delta Lake: ACID transactions, time travel, schema, MERGE', tone: 'teal' },
      { label: 'Storage', sub: 'YOUR cloud object storage: Parquet files on S3 / ADLS / GCS', tone: 'green' },
    ];
    const x = 20;
    const y = 46;
    const { body, bottom } = bands(rows, { x, y, w: 650, h: 54, gap: 8, labelW: 160, size: 16, subSize: 14 });
    return {
      w: 690,
      h: bottom + 50,
      title: 'The lakehouse as a stack of layers',
      desc: 'From bottom to top: your cloud object storage holding Parquet files; Delta Lake adding ACID transactions; Unity Catalog adding governance; engines such as Spark, Photon, SQL warehouses and MLflow; and on top the workloads: BI, SQL, ETL, streaming, ML and GenAI.',
      body: [
        heading(x, 28, 'READ BOTTOM → TOP: EACH LAYER ADDS ONE CAPABILITY', { color: '#334155' }),
        body,
        note(x, bottom + 30, 'Cheap open files (lake) + transactions and governance (warehouse) = lakehouse.', { size: 13.5, weight: 600 }),
      ],
    };
  },

  'plat-planes'() {
    return flow({
      title: 'Control plane vs compute plane',
      desc: 'Users and BI tools talk to the Databricks-managed control plane (UI, notebooks, jobs scheduler, cluster manager, Unity Catalog). The control plane launches classic compute in your cloud account or serverless compute in Databricks’ account. Both read and write your data in your own cloud storage.',
      colW: 300,
      rowH: 66,
      gapX: 48,
      gapY: 50,
      bottom: 40,
      nodes: {
        u: { c: 0.5, r: 0, w: 300, h: 48, label: 'Users · BI tools · REST API', tone: 'client' },
        cp: { c: 0, r: 1, cs: 2, label: 'CONTROL PLANE (Databricks account)', sub: 'Web UI · notebooks · jobs scheduler · cluster manager · Unity Catalog · query history · audit logs', tone: 'indigo' },
        cl: { c: 0, r: 2, label: 'Classic compute plane', sub: 'VMs in YOUR cloud account and VNet/VPC · driver + workers', tone: 'orange' },
        sv: { c: 1, r: 2, label: 'Serverless compute plane', sub: 'Databricks-managed, isolated per workspace · starts in seconds', tone: 'teal' },
        st: { c: 0, r: 3, cs: 2, label: 'YOUR cloud storage (S3 / ADLS / GCS)', sub: 'Delta tables · volumes · checkpoints: your table data stays here', tone: 'db' },
      },
      edges: [
        ['u', 'cp'],
        ['cp', 'cl', { from: 'b', to: 't', fo: -174, label: 'launch + manage' }],
        ['cp', 'sv', { from: 'b', to: 't', fo: 174, label: 'launch + manage' }],
        ['cl', 'st', { from: 'b', to: 't', to_off: -174, label: 'read / write', color: C.green, both: true }],
        ['sv', 'st', { from: 'b', to: 't', to_off: 174, label: 'read / write', color: C.green, both: true }],
      ],
      extra: (p) => [note(p.st.l, p.st.b + 30, 'Control plane = the brain (metadata, UI, scheduling). Compute plane = the muscle (processes data).', { size: 13, weight: 600 })],
    });
  },

  'plat-account-hierarchy'() {
    const ws = [
      ['dev', 'blue'],
      ['staging', 'amber'],
      ['prod', 'green'],
    ];
    const nodes = {
      acct: { c: 1, r: 0, w: 380, label: 'Databricks account', sub: 'users, groups, service principals (SCIM) · billing', tone: 'slate' },
      ms: { c: 1, r: 1, w: 380, label: 'Unity Catalog metastore', sub: 'ONE per region, shared by all workspaces there', tone: 'violet' },
    };
    const edges = [['acct', 'ms']];
    ws.forEach(([n, tone], i) => {
      nodes[`w${i}`] = { c: i, r: 2, label: `${n} workspace`, sub: 'notebooks, jobs, compute', tone };
      nodes[`k${i}`] = { c: i, r: 3, label: `${n}_sales catalog`, sub: 'bronze · silver · gold', tone, shape: 'box', dashed: false };
      edges.push(['ms', `w${i}`, { from: 'b', to: 't', fo: (i - 1) * 120 }]);
      edges.push([`w${i}`, `k${i}`, { label: 'bound to', dashed: true, color: C.violet }]);
    });
    return flow({
      title: 'Account, metastore, workspaces and catalogs',
      desc: 'One Databricks account holds identities and billing. One Unity Catalog metastore per region is shared by the dev, staging and prod workspaces. Each workspace is bound to its own catalog (dev_sales, staging_sales, prod_sales) so dev compute cannot write to prod data.',
      nodes,
      edges,
      colW: 210,
      rowH: 60,
      gapX: 22,
      gapY: 50,
      bottom: 34,
      extra: (p) => [note(p.k0.l, p.k0.b + 30, 'Workspace-catalog binding: the dev workspace simply cannot see prod_sales.', { size: 13, weight: 600 })],
    });
  },

  'plat-compute-choice'() {
    const rows = [
      ['Exploring or developing in a notebook?', 'All-purpose cluster or serverless notebook', 'blue'],
      ['Scheduled production pipeline?', 'Serverless job or job cluster (cheaper DBU rate)', 'green'],
      ['Dashboards, BI tools, SQL, dbt?', 'SQL warehouse (serverless)', 'violet'],
      ['Real-time model or agent API?', 'Model Serving endpoint', 'teal'],
      ['Need RDDs, GPUs, custom images or strict VPC rules?', 'Classic compute, dedicated access mode', 'orange'],
    ];
    const nodes = {};
    const edges = [];
    rows.forEach(([q, a, tone], i) => {
      nodes[`q${i}`] = { c: 0, r: i, label: q, tone: 'slate', size: 14.5, h: 54 };
      nodes[`a${i}`] = { c: 1, r: i, label: a, tone, size: 14.5, h: 54 };
      edges.push([`q${i}`, `a${i}`, { label: 'yes', color: C.green }]);
    });
    return flow({
      title: 'Which compute should I use?',
      desc: 'Notebook development: all-purpose cluster or serverless notebook. Scheduled production: serverless job or job cluster. BI and SQL: serverless SQL warehouse. Real-time model or agent: Model Serving endpoint. RDDs, GPUs, custom images or strict networking: classic compute in dedicated access mode.',
      nodes,
      edges,
      colW: 292,
      rowH: 54,
      gapX: 70,
      gapY: 14,
      top: 26,
      extra: (p) => [
        text(p.q0.cx, p.q0.t - 16, 'YOUR WORKLOAD', { size: 12.5, weight: 800, fill: C.muted }),
        text(p.a0.cx, p.a0.t - 16, 'USE THIS', { size: 12.5, weight: 800, fill: C.muted }),
      ],
    });
  },
};
