import { C, bands, flow, note } from '../flow.mjs';

export default {
  'sd-framework'() {
    const b = bands(
      [
        { label: '1 · Clarify', sub: 'consumers · latency · correctness · compliance · scale', tone: 'blue' },
        { label: '2 · Data', sub: 'sources · append vs updates · ordering · skew · schema changes', tone: 'indigo' },
        { label: '3 · Draw it', sub: 'ingest → bronze → silver → gold → serve', tone: 'violet' },
        { label: '4 · Store + process', sub: 'clustering · CDF · streaming vs batch · idempotency', tone: 'teal' },
        { label: '5 · Govern', sub: 'catalogs per env · groups · PII masking · lineage', tone: 'green' },
        { label: '6 · Operate', sub: 'retries · quality gates · alerts · DR · cost', tone: 'amber' },
      ],
      { x: 20, y: 16, w: 660, h: 48, gap: 8, labelW: 190, size: 14, subSize: 12.5 },
    );
    return {
      w: 700,
      h: b.bottom + 16,
      title: 'A repeatable answer structure for lakehouse design questions',
      desc: 'Six steps: clarify requirements, understand the data, draw the architecture from ingestion to serving, decide storage and processing, apply governance, and cover operations including reliability and cost.',
      body: b.body,
    };
  },

  'sd-cdc'() {
    return flow({
      title: 'CDC from many OLTP tables into the lakehouse',
      desc: 'Postgres or SQL Server change logs are captured by Lakeflow Connect or Debezium with Kafka into append-only bronze change tables. AUTO CDC, sequenced by log position (LSN), produces silver current-state SCD1 tables and SCD2 history tables. Gold materialized views are served by a serverless SQL warehouse. A config table drives the generated pipeline for all 200 tables.',
      colW: 150,
      rowH: 66,
      gapX: 28,
      gapY: 28,
      nodes: {
        db: { c: 0, r: 0, rs: 2, label: 'OLTP databases', sub: 'Postgres or\nSQL Server\n200 tables', tone: 'slate', size: 14, subSize: 11.5 },
        lc: { c: 1, r: 0, label: 'Lakeflow Connect', sub: 'log-based CDC', tone: 'blue', size: 13.5, subSize: 11.5 },
        kf: { c: 1, r: 1, label: 'Debezium → Kafka', sub: 'alternative', tone: 'blue', dashed: true, size: 13.5, subSize: 11.5 },
        br: { c: 2, r: 0, rs: 2, label: 'bronze CDC', sub: 'append-only events\nop · lsn\nbefore / after', tone: 'orange', size: 14, subSize: 11.5 },
        s1: { c: 3, r: 0, label: 'silver (SCD1)', sub: 'AUTO CDC → current', tone: 'slate', fill: '#f1f5f9', size: 13.5, subSize: 11.5 },
        s2: { c: 3, r: 1, label: 'silver history', sub: 'AUTO CDC → SCD2', tone: 'slate', fill: '#f1f5f9', size: 13.5, subSize: 11.5 },
        g: { c: 3, r: 2, label: 'gold MVs', sub: 'serverless SQL', tone: 'amber', size: 13.5, subSize: 11.5 },
        cfg: { c: 0, r: 2, cs: 3, h: 52, label: 'Config table (keys, sequence col, SCD type) → one generated pipeline', tone: 'violet', size: 13 },
      },
      edges: [
        ['db', 'lc', { from: 'r', to: 'l', fo: -20 }],
        ['db', 'kf', { from: 'r', to: 'l', fo: 20 }],
        ['lc', 'br', { from: 'r', to: 'l', to_off: -20 }],
        ['kf', 'br', { from: 'r', to: 'l', to_off: 20 }],
        ['br', 's1', { from: 'r', to: 'l', fo: -20 }],
        ['br', 's2', { from: 'r', to: 'l', fo: 20 }],
        ['s2', 'g'],
      ],
      extra: (p) => [note(p.cfg.l, p.cfg.b + 30, 'SEQUENCE BY lsn (log position), never wall-clock time. Hard deletes come through the log.', { size: 13, weight: 600 })],
      bottom: 32,
    });
  },

  'sd-fraud'() {
    return flow({
      title: 'Real-time fraud scoring',
      desc: 'Card transactions flow from Kafka into Structured Streaming, which computes windowed features per card into an online feature store, alongside daily batch features. A Model Serving endpoint looks up features and scores each transaction; decisions go back to Kafka for the authorization system and everything lands in Delta for audit. Chargeback labels arriving weeks later join inference tables for monitoring and retraining.',
      colW: 150,
      rowH: 62,
      gapX: 26,
      gapY: 30,
      nodes: {
        k: { c: 0, r: 0, label: 'Kafka', sub: 'card transactions', tone: 'slate', size: 14, subSize: 11.5 },
        ss: { c: 1, r: 0, label: 'Streaming', sub: 'per-card counts', tone: 'blue', size: 14, subSize: 11.5 },
        fs: { c: 2, r: 0, label: 'Online features', sub: 'low-latency lookup', tone: 'teal', size: 14, subSize: 11.5 },
        ms: { c: 3, r: 0, label: 'Model Serving', sub: 'score < 1 s', tone: 'violet', size: 14, subSize: 11.5 },
        bf: { c: 2, r: 1, label: 'Batch features', sub: '90-day, daily', tone: 'teal', dashed: true, size: 14, subSize: 11.5 },
        out: { c: 3, r: 1, label: 'Decision', sub: 'to auth system', tone: 'green', size: 14, subSize: 11.5 },
        dl: { c: 1, r: 1, label: 'Delta audit', sub: 'inference tables', tone: 'amber', size: 14, subSize: 11.5 },
        lb: { c: 0, r: 1, label: 'Chargebacks', sub: 'labels → retrain', tone: 'rose', size: 14, subSize: 11.5 },
      },
      edges: [
        ['k', 'ss'],
        ['ss', 'fs'],
        ['fs', 'ms'],
        ['bf', 'fs', { dashed: true }],
        ['ms', 'out'],
        ['out', 'dl', { from: 'b', to: 'b', label: 'log all' }],
        ['lb', 'dl'],
      ],
      bottom: 12,
    });
  },

  'sd-gdpr'() {
    return flow({
      title: 'Right to be forgotten in a lakehouse',
      desc: 'A deletion request lands in a requests table. A scheduled job looks up every table holding that customer, using UC tags or lineage, and runs DELETE or MERGE across bronze, silver and gold. With deletion vectors the delete is quick; old files still hold the data until VACUUM runs after the retention period. Downstream materialized views refresh and the job logs proof of deletion.',
      colW: 150,
      rowH: 70,
      gapX: 26,
      gapY: 34,
      nodes: {
        r: { c: 0, r: 0, label: 'Delete request', sub: 'customer_id → requests table', tone: 'client', size: 14, subSize: 11.5 },
        f: { c: 1, r: 0, label: 'Find the data', sub: 'UC tags (PII) + lineage', tone: 'violet', size: 14, subSize: 11.5 },
        d: { c: 2, r: 0, label: 'DELETE / MERGE', sub: 'bronze · silver · gold', tone: 'orange', size: 14, subSize: 11.5 },
        v: { c: 3, r: 0, label: 'VACUUM', sub: 'after retention:\nold files gone', tone: 'bad', size: 14, subSize: 11.5 },
        m: { c: 2, r: 1, label: 'Refresh MVs', sub: 'downstream copies', tone: 'green', size: 14, subSize: 11.5 },
        a: { c: 3, r: 1, label: 'Audit log', sub: 'proof of deletion', tone: 'amber', size: 14, subSize: 11.5 },
      },
      edges: [
        ['r', 'f'],
        ['f', 'd'],
        ['d', 'v'],
        ['d', 'm'],
        ['m', 'a'],
      ],
      extra: (p) => [note(p.r.l, p.m.b + 30, 'DELETE alone is not enough: time travel keeps old files until VACUUM. Or store PII encrypted and delete the key.', { size: 13, weight: 600 })],
      bottom: 34,
    });
  },
};
