import { C, flow, heading } from '../flow.mjs';
import { T, arrow, box, group, seq, text } from '../lib.mjs';

const RESP = '#64748b';
const NOTIFY = '#b45309';

export default {
  'mcp-nxm'() {
    const w = 640;
    const appX = 40;
    const toolX = 450;
    const bw = 150;
    const bh = 44;
    const apps = ['Cursor / IDE', 'Support bot', 'CI agent'];
    const body = [];
    const panel = (y0, after) => {
      const tone = after ? 'green' : 'rose';
      body.push(group(16, y0, w - 32, 262, '', { tone, fill: 'tint', dashed: false }));
      body.push(heading(36, y0 + 28, after ? 'AFTER · N + M: everyone speaks MCP' : 'BEFORE · N × M: a custom connector per pair', { color: after ? C.green : C.red }));
      const rows = [0, 1, 2].map((i) => y0 + 48 + i * 62);
      const tools = after ? ['GitHub server', 'Tickets server', 'Billing server'] : ['GitHub', 'Tickets', 'Billing'];
      if (!after) {
        rows.forEach((ya) => rows.forEach((yt) => body.push(arrow([appX + bw, ya + bh / 2, toolX - 2, yt + bh / 2], { color: '#f43f5e', head: false, width: 1.8 }))));
      } else {
        const hx = 250;
        const hw = 140;
        const hy = rows[1] - 14;
        const hh = bh + 28;
        rows.forEach((y) => {
          body.push(arrow([appX + bw, y + bh / 2, hx - 2, hy + hh / 2], { color: C.green, width: 2 }));
          body.push(arrow([hx + hw, hy + hh / 2, toolX - 2, y + bh / 2], { color: C.green, width: 2 }));
        });
        body.push(box(hx, hy, hw, hh, 'MCP', { tone: 'violet', sub: 'JSON-RPC\n"USB-C for tools"', size: 17, subSize: 12.5 }));
      }
      rows.forEach((y, i) => {
        body.push(box(appX, y, bw, bh, apps[i], { tone: 'client', size: 14.5 }));
        body.push(box(toolX, y, bw, bh, tools[i], { tone: 'teal', size: 14.5 }));
      });
      body.push(
        text(w / 2, y0 + 240, after ? '5 MCP hosts + 20 MCP servers = 25 pieces of work' : '5 AI apps × 20 systems = 100 custom connectors, each with its own auth', {
          size: 13.5,
          weight: 700,
          fill: after ? T.green.text : T.rose.text,
        }),
      );
    };
    panel(14, false);
    panel(296, true);
    return {
      w,
      h: 574,
      title: 'From N x M connectors to one standard plug',
      desc: 'Before MCP, every AI app needs its own connector to every tool, so lines cross everywhere: 5 apps and 20 systems need 100 connectors. After MCP, each app and each tool speaks MCP once, so 5 hosts and 20 servers need only 25 pieces of work.',
      body,
    };
  },

  'mcp-architecture'() {
    const wide = 3 * 196 + 2 * 30;
    return flow({
      title: 'One host, three clients, three servers',
      desc: 'The host (Cursor, Claude or your agent) owns the UI, the LLM conversation, user consent and security policy, and runs one MCP client per server. The clients connect to a local filesystem server over stdio, a tickets server over Streamable HTTP, and a GitHub SaaS server over Streamable HTTP with OAuth. The tickets server wraps the tickets REST API.',
      colW: 196,
      rowH: 50,
      gapX: 30,
      gapY: 58,
      top: 14,
      nodes: {
        host: { c: 0, r: 0, cs: 3, w: wide - 20, label: 'UI · LLM conversation · user consent · security policy', tone: 'indigo', size: 14.5, h: 44 },
        c1: { c: 0, r: 1, label: 'MCP client', tone: 'client', dy: -24 },
        c2: { c: 1, r: 1, label: 'MCP client', tone: 'client', dy: -24 },
        c3: { c: 2, r: 1, label: 'MCP client', tone: 'client', dy: -24 },
        s1: { c: 0, r: 2, label: 'Filesystem server', sub: 'local', tone: 'teal' },
        s2: { c: 1, r: 2, label: 'Tickets server', sub: 'your team', tone: 'teal' },
        s3: { c: 2, r: 2, label: 'GitHub server', sub: 'SaaS', tone: 'teal' },
        api: { c: 1, r: 3, label: 'Tickets REST API', tone: 'slate', h: 44, dy: -8 },
      },
      groups: [{ ids: ['host', 'c1', 'c2', 'c3'], label: 'HOST · Cursor, Claude, your agent', tone: 'indigo', pad: 14 }],
      edges: [
        ['c1', 's1', { label: 'stdio' }],
        ['c2', 's2', { label: 'Streamable HTTP' }],
        ['c3', 's3', { label: 'HTTP + OAuth' }],
        ['s2', 'api'],
      ],
      extra: (p) => [
        text(p.s3.cx, p.api.cy, 'Servers cannot see the\nconversation or each other', { size: 12.5, weight: 600, fill: C.muted }),
        text(p.s1.cx, p.api.cy, '1 client per server', { size: 12.5, weight: 600, fill: C.muted }),
      ],
    });
  },

  'mcp-lifecycle'() {
    const { body, bottom } = seq({
      cols: [
        { x: 120, label: 'MCP client', sub: 'inside the host', tone: 'client', w: 190 },
        { x: 600, label: 'MCP server', tone: 'teal', w: 190 },
      ],
      headH: 54,
      step: 42,
      first: 30,
      size: 13.5,
      msgs: [
        { divider: '1 · handshake' },
        { from: 0, to: 1, label: 'initialize {protocolVersion, capabilities, clientInfo}' },
        { from: 1, to: 0, label: 'result {protocolVersion, capabilities, serverInfo}', dashed: true, color: RESP },
        { from: 0, to: 1, label: 'notifications/initialized   (no id → no reply)', color: NOTIFY },
        { divider: '2 · discover tools' },
        { from: 0, to: 1, label: 'tools/list' },
        { from: 1, to: 0, label: 'result {tools: [name, description, inputSchema]}', dashed: true, color: RESP },
        { divider: '3 · LLM picks a tool, host checks allowlist / approval' },
        { from: 0, to: 1, label: 'tools/call {name: "search_tickets", arguments}' },
        { from: 1, to: 0, label: 'notifications/progress   (optional, streamed)', color: NOTIFY },
        { from: 1, to: 0, label: 'result {content: [...], isError: false}', dashed: true, color: C.green },
      ],
    });
    const ly = bottom + 24;
    const legend = [
      ['request (has id)', '#334155', false],
      ['response (same id)', RESP, true],
      ['notification (no id)', NOTIFY, false],
    ];
    const items = legend.map(([l, c, d], i) => {
      const x = 40 + i * 225;
      return arrow([x, ly, x + 36, ly], { color: c, dashed: d }) + text(x + 46, ly, l, { size: 12.5, weight: 600, fill: C.muted, anchor: 'start' });
    });
    return {
      w: 720,
      h: ly + 22,
      title: 'MCP lifecycle: initialize, list tools, call a tool',
      desc: 'Sequence between an MCP client and server. Handshake: initialize request with protocol version and capabilities, result with server info, then a notifications/initialized message that has no reply. Discovery: tools/list returns names, descriptions and input schemas. Call: after the LLM picks a tool and the host checks the allowlist, tools/call runs, optional progress notifications stream back, and the result returns with isError false.',
      body: [body, items],
    };
  },

  'mcp-oauth'() {
    const { body, bottom } = seq({
      cols: [
        { x: 100, label: 'MCP client', tone: 'client', w: 160 },
        { x: 400, label: 'MCP server', sub: 'resource server', tone: 'teal', w: 170 },
        { x: 630, label: 'IdP', sub: 'Okta, Entra, Keycloak', tone: 'amber', w: 170 },
      ],
      headH: 54,
      step: 40,
      first: 30,
      size: 13.5,
      msgs: [
        { divider: '1 · discover who issues tokens' },
        { from: 0, to: 1, label: 'POST /mcp   (no token)' },
        { from: 1, to: 0, label: '401 + WWW-Authenticate', dashed: true, color: C.red },
        { from: 0, to: 1, label: 'GET protected-resource metadata' },
        { from: 1, to: 0, label: 'authorization servers + resource id', dashed: true, color: RESP },
        { divider: '2 · user logs in at the IdP' },
        { from: 0, to: 2, label: 'discover AS metadata, register client' },
        { from: 0, to: 2, label: 'authorize: PKCE + resource = MCP server URL' },
        { note: 'user consents', at: 2 },
        { from: 2, to: 0, label: 'access token  (aud = MCP server, scopes)', dashed: true, color: C.green },
        { divider: '3 · call with the token' },
        { from: 0, to: 1, label: 'POST /mcp + Bearer token' },
        { note: 'check aud, exp, scope', at: 1 },
        { from: 1, to: 0, label: '200 result  (or 403 insufficient_scope)', dashed: true, color: RESP },
      ],
    });
    return {
      w: 720,
      h: bottom + 14,
      title: 'Simplified MCP authorization flow (OAuth 2.1)',
      desc: 'The client calls the MCP server without a token and gets 401 with a pointer to resource metadata, which names the authorization server. The client discovers the IdP, registers, and runs an authorization request with PKCE and the MCP server URL as the resource; the user consents and the IdP returns an access token whose audience is the MCP server. The client calls again with the bearer token; the server checks audience, expiry and scope and returns 200, or 403 insufficient_scope.',
      body: [body],
    };
  },

  'mcp-production'() {
    const wide = 3 * 150 + 2 * 24;
    return flow({
      title: 'Enterprise MCP setup: gateway and registry in front of team-owned servers',
      desc: 'Hosts such as Cursor, a support bot and an internal chat call one MCP gateway that checks OAuth audience and scopes, applies per-team tool allowlists and per-user rate limits, and writes audit logs and OpenTelemetry traces. The gateway only routes to servers in the registry of approved servers, owners and versions: tickets-mcp, billing-mcp and kb-mcp, which wrap the Tickets API, Billing API and a vector DB.',
      colW: 150,
      rowH: 52,
      gapX: 24,
      gapY: 44,
      nodes: {
        h1: { c: 0, r: 0, label: 'Cursor / IDE', tone: 'client', size: 14.5 },
        h2: { c: 1, r: 0, label: 'Support bot', tone: 'client', size: 14.5 },
        h3: { c: 2, r: 0, label: 'Internal chat', tone: 'client', size: 14.5 },
        gw: { c: 0, r: 1, cs: 3, w: wide, label: 'MCP gateway', sub: 'OAuth check (aud, scopes) · tool allowlist per team\nrate limits per user / tool · audit log + OTel traces', tone: 'amber', nowrap: true, h: 74 },
        reg: { c: 3, r: 1, label: 'Registry', sub: 'approved servers, owners, versions', tone: 'slate', h: 74, subSize: 12.5 },
        s1: { c: 0, r: 2, label: 'tickets-mcp', tone: 'teal', size: 14.5 },
        s2: { c: 1, r: 2, label: 'billing-mcp', tone: 'teal', size: 14.5 },
        s3: { c: 2, r: 2, label: 'kb-mcp', tone: 'teal', size: 14.5 },
        b1: { c: 0, r: 3, label: 'Tickets API', tone: 'slate', size: 14.5 },
        b2: { c: 1, r: 3, label: 'Billing API', tone: 'slate', size: 14.5 },
        b3: { c: 2, r: 3, label: 'Vector DB', tone: 'db', shape: 'cyl', size: 14.5, h: 58 },
      },
      edges: [
        ['h1', 'gw', { from: 'b', to: 't', to_off: -174 }],
        ['h2', 'gw', { from: 'b', to: 't' }],
        ['h3', 'gw', { from: 'b', to: 't', to_off: 174 }],
        ['gw', 's1', { from: 'b', to: 't', fo: -174 }],
        ['gw', 's2', { from: 'b', to: 't' }],
        ['gw', 's3', { from: 'b', to: 't', fo: 174 }],
        ['s1', 'b1'],
        ['s2', 'b2'],
        ['s3', 'b3'],
        ['reg', 'gw', { dashed: true, color: C.muted }],
      ],
      extra: (p) => [
        text(p.reg.cx, p.s3.cy - 6, 'Hosts may only\nuse catalog\nentries', { size: 12.5, weight: 600, fill: C.muted }),
      ],
    });
  },
};
