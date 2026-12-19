import { C, flow, hbars, note } from '../flow.mjs';
import { T, arrow, box, markerId, pill, text } from '../lib.mjs';

/** Quadratic curved arrow from (x1,y1) to (x2,y2) bending through control point (qx,qy). */
const curve = (x1, y1, qx, qy, x2, y2, color, o = {}) =>
  `<path d="M${x1},${y1} Q${qx},${qy} ${x2},${y2}" fill="none" stroke="${color}" stroke-width="${o.width || 2.4}"${o.dashed ? ' stroke-dasharray="6 5"' : ''} marker-end="url(#${markerId(color)})"/>`;

const onCircle = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [+(cx + r * Math.cos(a)).toFixed(1), +(cy + r * Math.sin(a)).toFixed(1)];
};

const state = (cx, cy, r, label, sub, tone) => {
  const c = T[tone];
  return (
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="3"/>` +
    text(cx, cy - 14, label, { size: 15.5, weight: 800, fill: c.text }) +
    text(cx, cy + 16, sub, { size: 12.5, weight: 500, fill: C.muted })
  );
};

export default {
  'llmops-architecture'() {
    const wide = 3 * 190 + 2 * 34;
    return flow({
      title: 'Request path through a production GenAI platform',
      desc: 'Client calls the API gateway, which calls the AI orchestration service. Orchestration uses a cache, a vector DB and tools or MCP servers, and sends every model call through the LLM gateway, which routes to provider A, provider B or self-hosted vLLM. Every hop emits traces, metrics and cost into observability, which feeds offline and online evals.',
      colW: 190,
      rowH: 56,
      gapX: 34,
      gapY: 40,
      right: 14,
      nodes: {
        client: { c: 0, r: 0, label: 'Client', sub: 'web / mobile app', tone: 'client', h: 78 },
        api: { c: 1, r: 0, label: 'API gateway', sub: 'authN · WAF\nuser limits', tone: 'teal', h: 78 },
        orch: { c: 0, r: 1, cs: 3, w: wide, label: 'AI orchestration service', sub: 'builds prompts · RAG · agents · guardrails', tone: 'service' },
        cache: { c: 0, r: 2, label: 'Cache', sub: 'Redis', tone: 'cache' },
        vec: { c: 1, r: 2, label: 'Vector DB', sub: 'retrieval', tone: 'db', shape: 'cyl', h: 62 },
        tools: { c: 2, r: 2, label: 'Tools / MCP', sub: 'internal APIs', tone: 'slate' },
        gw: { c: 0, r: 3, cs: 3, w: wide, label: 'LLM GATEWAY', sub: 'keys · quotas · retry · fallback · routing · cost · tracing', tone: 'amber' },
        pa: { c: 0, r: 4, label: 'Provider A', tone: 'violet' },
        pb: { c: 1, r: 4, label: 'Provider B', tone: 'violet' },
        vllm: { c: 2, r: 4, label: 'vLLM', sub: 'self-hosted', tone: 'violet' },
        obs: { c: 0, r: 5, cs: 3, w: wide, label: 'Observability → Eval (offline + online)', sub: 'every hop emits prompt version, model, tokens, latency, cost, tenant', tone: 'green', dashed: true },
      },
      edges: [
        ['client', 'api'],
        ['api', 'orch', { from: 'b', to: 't' }],
        ['orch', 'cache', { from: 'b', to: 't', fo: -224 }],
        ['orch', 'vec', { from: 'b', to: 't' }],
        ['orch', 'tools', { from: 'b', to: 't', fo: 224 }],
        ['orch', 'gw', { from: 'r', to: 'r', out: 22 }],
        ['gw', 'pa', { from: 'b', to: 't', fo: -224, color: C.violet }],
        ['gw', 'pb', { from: 'b', to: 't', color: C.violet }],
        ['gw', 'vllm', { from: 'b', to: 't', fo: 224, color: C.violet }],
      ],
      extra: (p) => [
        text(p.gw.r + 8, (p.tools.b + p.gw.t) / 2, 'every model call', { size: 12.5, weight: 700, fill: C.muted, anchor: 'end' }),
      ],
    });
  },

  'llmops-circuit-breaker'() {
    const r = 64;
    const Cc = [120, 160];
    const O = [560, 160];
    const H = [340, 330];
    const body = [];
    body.push(arrow([Cc[0] + r + 4, Cc[1], O[0] - r - 6, O[1]], { color: C.red, width: 2.4 }));
    body.push(pill(340, 128, 'failure rate > 50%\nin the last 20 calls', { size: 13, color: T.rose.text, bg: T.rose.fill, border: T.rose.stroke }));
    const o1 = onCircle(...O, r + 3, 100);
    const h1 = onCircle(...H, r + 6, 0);
    body.push(curve(...o1, 566, 334, ...h1, C.amber));
    body.push(pill(606, 300, 'after 60 s', { size: 13, color: T.amber.text, bg: T.amber.fill, border: T.amber.stroke }));
    const h2 = onCircle(...H, r + 3, -42);
    const o2 = onCircle(...O, r + 6, 142);
    body.push(curve(...h2, 444, 232, ...o2, C.red, { dashed: true }));
    body.push(pill(384, 222, 'a probe fails', { size: 13, color: T.rose.text, bg: T.rose.fill, border: T.rose.stroke }));
    const h3 = onCircle(...H, r + 3, 196);
    const c3 = onCircle(...Cc, r + 6, 72);
    body.push(curve(...h3, 176, 330, ...c3, C.green));
    body.push(pill(104, 330, 'probes succeed', { size: 13, color: T.green.text, bg: T.green.fill, border: T.green.stroke }));
    body.push(state(...Cc, r, 'CLOSED', 'traffic flows\nnormally', 'green'));
    body.push(state(...O, r, 'OPEN', 'skip primary,\nuse fallback', 'rose'));
    body.push(state(...H, r, 'HALF-OPEN', 'a few probe\ncalls test it', 'amber'));
    body.push(text(Cc[0], Cc[1] - r - 16, 'healthy', { size: 12.5, weight: 700, fill: C.green }));
    body.push(text(O[0], O[1] - r - 16, 'fail fast, no timeouts', { size: 12.5, weight: 700, fill: C.red }));
    return {
      w: 680,
      h: 384,
      title: 'Circuit breaker on a model deployment',
      desc: 'Three states. CLOSED: traffic flows normally. When the failure rate in the last 20 calls exceeds 50% the breaker goes OPEN and traffic skips the primary and goes to the fallback. After 60 seconds it goes HALF-OPEN and sends a few probe calls: if they succeed it returns to CLOSED, if a probe fails it goes back to OPEN.',
      body: [`<g transform="translate(0,-48)">`, body, '</g>'],
    };
  },

  'llmops-cascade'() {
    return flow({
      title: 'Cascade: pay for the big model only when the cheap answer fails a check',
      desc: 'Every request goes to the small model first. A check (schema, confidence or verifier) passes about 80% of answers, which are returned. The other 20% escalate to the large model. Average cost is $0.0016 per request versus $0.006 for always using the large model.',
      colW: 230,
      rowH: 54,
      gapX: 60,
      gapY: 40,
      nodes: {
        req: { c: 0.5, r: 0, w: 200, label: 'Request', tone: 'client' },
        small: { c: 0.5, r: 1, w: 230, label: 'Small model', sub: '$0.0004 per request', tone: 'violet' },
        chk: { c: 0.5, r: 2, w: 180, h: 96, label: 'Passes check?', shape: 'diamond', tone: 'amber' },
        ok: { c: 0, r: 3, label: 'Return answer', sub: '~80% stop here', tone: 'green' },
        big: { c: 1, r: 3, label: 'Large model', sub: '$0.006 · ~20% escalate', tone: 'violet' },
        ok2: { c: 1, r: 4, label: 'Return answer', tone: 'green' },
      },
      edges: [
        ['req', 'small'],
        ['small', 'chk'],
        ['chk', 'ok', { from: 'l', to: 't', color: C.green, label: 'pass' }],
        ['chk', 'big', { from: 'r', to: 't', color: C.red, label: 'fail' }],
        ['big', 'ok2'],
      ],
      extra: (p) => {
        const bars = hbars(
          [
            { label: 'Always large', value: 0.006, display: '$0.0060', tone: 'rose' },
            { label: 'Cascade', value: 0.0016, display: '$0.0016  (−73%)', tone: 'green' },
          ],
          { x: 24, y: p.ok2.b + 46, labelW: 130, barW: 270, h: 26, gap: 12, size: 14 },
        );
        return [
          text(p.chk.l - 14, p.chk.cy - 30, 'schema /\nconfidence /\nverifier', { size: 12.5, weight: 500, fill: C.muted, anchor: 'end' }),
          note(24, p.ok2.b + 30, 'Average cost per request = 0.0004 + 0.2 × 0.006', { size: 13, weight: 700, fill: C.ink }),
          bars.body,
        ];
      },
      bottom: 96,
    });
  },

  'llmops-retry-amplification'() {
    const cx = 450;
    const ys = [44, 118, 192, 266];
    const lv1 = [-160, 0, 160].map((d) => cx + d);
    const lv2 = lv1.flatMap((x) => [-54, 0, 54].map((d) => x + d));
    const lv3 = lv2.flatMap((x) => [-18, 0, 18].map((d) => x + d));
    const body = [];
    const link = (a, ya, b, yb) => `<path d="M${a},${ya} L${b},${yb}" stroke="#cbd5e1" stroke-width="1.5"/>`;
    lv1.forEach((x) => body.push(link(cx, ys[0], x, ys[1])));
    lv2.forEach((x, i) => body.push(link(lv1[Math.floor(i / 3)], ys[1], x, ys[2])));
    lv3.forEach((x, i) => body.push(link(lv2[Math.floor(i / 3)], ys[2], x, ys[3])));
    const dot = (x, y, r, tone) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${T[tone].stroke}" stroke="#ffffff" stroke-width="1.5"/>`;
    body.push(dot(cx, ys[0], 11, 'blue'));
    lv1.forEach((x) => body.push(dot(x, ys[1], 9, 'indigo')));
    lv2.forEach((x) => body.push(dot(x, ys[2], 7.5, 'orange')));
    lv3.forEach((x) => body.push(dot(x, ys[3], 6, 'rose')));
    const rows = [
      ['1 user request', '', 'blue'],
      ['Client retries 3×', '3 calls', 'indigo'],
      ['Orchestrator 3×', '9 calls', 'orange'],
      ['Gateway 3×', '27 calls', 'rose'],
    ];
    rows.forEach(([l, n], i) => {
      body.push(text(24, ys[i] - (n ? 8 : 0), l, { size: 14.5, weight: 700, fill: T[rows[i][2]].text, anchor: 'start' }));
      if (n) body.push(text(24, ys[i] + 12, n, { size: 13, weight: 500, fill: C.muted, anchor: 'start' }));
    });
    body.push(box(200, 306, 500, 54, 'Provider gets 27 calls for 1 failure', { tone: 'bad', sub: 'retry storm → more 429s → longer outage', size: 15, subSize: 13 }));
    body.push(arrow([cx, ys[3] + 10, cx, 304], { color: C.red, width: 2 }));
    body.push(note(24, 394, 'Fix: retry in ONE layer only (usually the gateway), with backoff, jitter and a deadline.', { size: 13.5, weight: 600, fill: C.ink }));
    return {
      w: 720,
      h: 416,
      title: 'Retry amplification',
      desc: 'One user request; the client retries 3 times, each orchestrator call retries 3 times and each gateway call retries 3 times, so the provider receives 27 calls for a single failure. Retry in one layer only.',
      body,
    };
  },

  'llmops-release-pipeline'() {
    const spine = [
      ['pr', 'Pull request', 'prompt · model · index · tools · code', 'slate'],
      ['unit', 'Unit + contract tests', 'mocked LLM, schemas, templates', 'indigo'],
      ['gate', 'EVAL GATE', 'golden set vs prod baseline', 'amber'],
      ['stage', 'Staging', '+ load test', 'indigo'],
      ['canary', 'Canary', '1% → 5% → 25% · sticky users', 'teal'],
      ['prod', 'Production', '100% of traffic', 'green'],
    ];
    const nodes = {};
    const edges = [];
    spine.forEach(([id, label, sub, tone], i) => {
      nodes[id] = { c: 0, r: i, label, sub, tone, subSize: 12.5 };
      if (i) edges.push([spine[i - 1][0], id]);
    });
    nodes.block = { c: 1, r: 2, label: 'Block merge', sub: 'author fixes and retries', tone: 'bad' };
    nodes.back = { c: 1, r: 4, label: 'Roll back', sub: 'flip label / flag in seconds', tone: 'bad' };
    edges.push(['gate', 'block', { color: C.red, label: 'score drops', ldy: -18 }]);
    edges.push(['canary', 'back', { color: C.red, label: 'SLO / quality\nbreach', ldy: 28 }]);
    return flow({
      title: 'Release pipeline for prompts and models',
      desc: 'Any change to a prompt, model, index, tools or code goes through unit and contract tests, an eval gate against the production baseline, staging with a load test, a canary at 1, 5 and 25 percent with sticky users, then production. A score drop at the eval gate blocks the merge; an SLO or quality breach during the canary triggers a rollback by flipping a label or flag.',
      nodes,
      edges,
      colW: 270,
      rowH: 52,
      gapX: 116,
      gapY: 26,
    });
  },

  'llmops-degradation'() {
    const steps = [
      ['Primary model', 'full RAG, best quality', 'violet'],
      ['Fallback model', 'with its own prompt variant', 'indigo'],
      ['Lighter request', 'fewer chunks, shorter max_tokens, no rerank', 'blue'],
      ['Cached answers', 'for common questions', 'orange'],
      ['Classic search / FAQ links', 'no LLM at all', 'slate'],
      ['Honest message + human handoff', 'always available', 'teal'],
    ];
    const bw = 372;
    const bh = 56;
    const dx = 56;
    const dy = 80;
    const x0 = 24;
    const y0 = 24;
    const body = [];
    steps.forEach((s, i) => {
      const x = x0 + i * dx;
      const y = y0 + i * dy;
      if (i < steps.length - 1) body.push(arrow([x + dx + 26, y + bh + 1, x + dx + 26, y + dy - 2], { color: C.line, width: 2 }));
      body.push(box(x, y, bw, bh, '', { tone: s[2], r: 10 }));
      const c = T[s[2]];
      body.push(`<circle cx="${x + 26}" cy="${y + bh / 2}" r="14" fill="${c.stroke}"/>`);
      body.push(text(x + 26, y + bh / 2, `L${i}`, { size: 13, weight: 800, fill: '#ffffff' }));
      body.push(text(x + 52, y + 21, s[0], { size: 15, weight: 700, fill: c.text, anchor: 'start', middle: false }));
      body.push(text(x + 52, y + 41, s[1], { size: 13, weight: 500, fill: C.muted, anchor: 'start', middle: false }));
    });
    body.push(note(x0, y0 + 4 * dy + 4, 'When something breaks,\nstep down one level.\nNever jump straight\nto an error page.', { size: 13.5, weight: 600, fill: C.ink }));
    return {
      w: 700,
      h: y0 + 5 * dy + bh + 24,
      title: 'Graceful degradation ladder',
      desc: 'A descending staircase of six levels: primary model with full RAG; fallback model with its own prompt variant; a lighter request with fewer chunks, shorter max_tokens and no rerank; cached answers for common questions; classic search or FAQ links with no LLM; and an honest message with human handoff, which is always available.',
      body,
    };
  },
};
