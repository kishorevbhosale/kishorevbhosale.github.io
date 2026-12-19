import { C, flow, note } from '../flow.mjs';

export default {
  'jobs-dag'() {
    return flow({
      title: 'A Lakeflow Job is a DAG of tasks',
      desc: 'A table-update trigger on orders_raw starts the daily_sales job. ingest_orders (pipeline task) and ingest_customers (notebook task) run in parallel. check_quality (SQL task) waits for both. An if/else task is_month_end runs monthly_close only on the first day of the month. refresh_gold is a for-each task over us, eu and apac. notify_downstream runs only if all tasks succeed.',
      colW: 122,
      rowH: 62,
      gapX: 20,
      gapY: 26,
      bottom: 40,
      nodes: {
        t: { c: 0, r: 1, label: 'Trigger', sub: 'table update\norders_raw', tone: 'slate', size: 13.5, subSize: 11 },
        a: { c: 1, r: 0, label: 'ingest_orders', sub: 'pipeline task', tone: 'blue', size: 13, subSize: 11 },
        b: { c: 1, r: 2, label: 'ingest_customers', sub: 'notebook task', tone: 'blue', size: 12.5, subSize: 11 },
        q: { c: 2, r: 1, label: 'check_quality', sub: 'SQL task', tone: 'teal', size: 13, subSize: 11 },
        m: { c: 3, r: 0, shape: 'diamond', w: 118, h: 64, label: 'month end?', tone: 'violet', size: 12.5 },
        mc: { c: 4, r: 0, label: 'monthly_close', sub: 'only if true', tone: 'amber', size: 13, subSize: 11 },
        g: { c: 3, r: 2, label: 'refresh_gold', sub: 'for-each:\nus · eu · apac', tone: 'amber', size: 13, subSize: 11, stack: true },
        n: { c: 4, r: 2, label: 'notify', sub: 'run_if:\nALL_SUCCESS', tone: 'green', size: 13, subSize: 11 },
      },
      edges: [
        ['t', 'a', { from: 'r', to: 'l' }],
        ['t', 'b', { from: 'r', to: 'l' }],
        ['a', 'q', { from: 'r', to: 'l', to_off: -12 }],
        ['b', 'q', { from: 'r', to: 'l', to_off: 12 }],
        ['q', 'm', { from: 'r', to: 'l' }],
        ['q', 'g', { from: 'r', to: 'l' }],
        ['m', 'mc', { color: C.green }],
        ['g', 'n'],
      ],
      extra: (p) => [note(p.t.l, p.b.b + 32, 'Each task: depends-on · retries · timeout · run-if. Tasks can share job compute, so no cluster start per task.', { size: 13, weight: 600 })],
    });
  },

  'jobs-bundle-targets'() {
    return flow({
      title: 'One bundle, many environments',
      desc: 'A single Git repository holds databricks.yml, resources such as jobs and pipelines, and source code. Running databricks bundle deploy with target dev, staging or prod deploys the same definitions to each workspace with different variables: catalog names, run-as identity, schedules and compute sizes.',
      colW: 200,
      rowH: 74,
      gapX: 30,
      gapY: 48,
      nodes: {
        repo: { c: 0, r: 0, cs: 3, label: 'Git repo = the bundle', sub: 'databricks.yml · resources/*.yml (jobs, pipelines) · src/', tone: 'slate', size: 15 },
        d: { c: 0, r: 1, label: 'target: dev', sub: 'dev_sales · runs as you\n[dev you] prefix · paused', tone: 'blue' },
        s: { c: 1, r: 1, label: 'target: staging', sub: 'staging_sales\nruns as CI principal', tone: 'amber' },
        p: { c: 2, r: 1, label: 'target: prod', sub: 'prod_sales · scheduled\nruns as service principal', tone: 'green' },
      },
      edges: [
        ['repo', 'd', { from: 'b', to: 't', fo: -230, label: 'deploy -t dev' }],
        ['repo', 's', { from: 'b', to: 't', label: 'deploy -t staging' }],
        ['repo', 'p', { from: 'b', to: 't', fo: 230, label: 'deploy -t prod' }],
      ],
      bottom: 6,
    });
  },

  'jobs-cicd'() {
    return flow({
      title: 'CI/CD for Databricks with bundles',
      desc: 'A developer opens a pull request. CI runs bundle validate and unit tests. After merge to main, CD deploys to staging and runs integration tests on sample data. A release or approval then deploys to prod, authenticated as a service principal with OAuth or workload identity federation, never a personal token.',
      colW: 124,
      rowH: 80,
      gapX: 18,
      gapY: 30,
      bottom: 36,
      nodes: {
        pr: { c: 0, r: 0, label: 'Pull request', sub: 'feature branch', tone: 'slate', size: 14, subSize: 11.5 },
        ci: { c: 1, r: 0, label: 'CI', sub: 'validate +\nunit tests', tone: 'blue', size: 14, subSize: 11.5 },
        st: { c: 2, r: 0, label: 'Staging', sub: 'deploy +\ne2e tests', tone: 'amber', size: 14, subSize: 11.5 },
        ap: { c: 3, r: 0, label: 'Approval', sub: 'release tag /\nmanual gate', tone: 'violet', size: 14, subSize: 11.5 },
        pd: { c: 4, r: 0, label: 'Prod', sub: 'deploy as a\nrobot identity', tone: 'green', size: 14, subSize: 11.5 },
      },
      edges: [
        ['pr', 'ci'],
        ['ci', 'st'],
        ['st', 'ap'],
        ['ap', 'pd'],
      ],
      extra: (p) => [note(p.pr.l, p.pr.b + 32, 'Auth from CI: service principal + OAuth / workload identity federation. Never a personal access token.', { size: 13, weight: 600 })],
    });
  },
};
