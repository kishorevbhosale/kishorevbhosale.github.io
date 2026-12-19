import { bands } from '../flow.mjs';

export default {
  'dbx-big-picture'() {
    const b = bands(
      [
        { label: 'Use', sub: 'Dashboards · Genie · Databricks Apps · ML models · Agents', tone: 'blue' },
        { label: 'Build', sub: 'Notebooks · Lakeflow Pipelines · Jobs · Databricks SQL · MLflow', tone: 'violet' },
        { label: 'Ingest', sub: 'Auto Loader · Lakeflow Connect · Structured Streaming · COPY INTO', tone: 'teal' },
        { label: 'Compute', sub: 'Spark + Photon on serverless, classic clusters or SQL warehouses', tone: 'orange' },
        { label: 'Govern', sub: 'Unity Catalog: permissions · lineage · audit · sharing · tags', tone: 'amber' },
        { label: 'Store', sub: 'Delta Lake tables (Parquet + _delta_log) in your cloud storage', tone: 'green' },
      ],
      { x: 20, y: 16, w: 660, h: 50, gap: 8, labelW: 120, size: 15, subSize: 13 },
    );
    return {
      w: 700,
      h: b.bottom + 16,
      title: 'Databricks in one picture',
      desc: 'Six layers from top to bottom: Use (dashboards, Genie, apps, ML models, agents), Build (notebooks, Lakeflow Pipelines, Jobs, Databricks SQL, MLflow), Ingest (Auto Loader, Lakeflow Connect, Structured Streaming, COPY INTO), Compute (Spark and Photon on serverless, classic or SQL warehouses), Govern (Unity Catalog), and Store (Delta Lake tables in your cloud storage).',
      body: b.body,
    };
  },
};
