import { T, actor, arrow, box, cross, cyl, diamond, group, measure, pill, seq, text, LINE } from './lib.mjs';

const BLUE = '#2563eb';
const ORANGE = '#ea580c';
const GREEN = '#059669';
const RED = '#e11d48';
const VIOLET = '#7c3aed';
const CYAN = '#0891b2';
const note = (x, y, s, o = {}) => text(x, y, s, { size: 13.5, weight: 500, fill: '#475569', lh: 1.45, ...o });

export default {
  /* ───────────── DNS ───────────── */
  'dns-lookup'() {
    const s = seq({
      cols: [
        { x: 105, label: 'Browser', tone: 'client', w: 130 },
        { x: 280, label: 'Resolver', tone: 'dns', sub: 'ISP / 8.8.8.8', w: 140 },
        { x: 455, label: 'Root', tone: 'slate', sub: '“.” server', w: 130 },
        { x: 605, label: 'TLD', tone: 'slate', sub: '.com server', w: 130 },
        { x: 755, label: 'Authoritative', tone: 'green', sub: 'ns1.google.com', w: 140 },
      ],
      headH: 54,
      step: 42,
      msgs: [
        { note: '1. browser cache → OS cache', at: 0, tone: 'blue' },
        { from: 0, to: 1, label: '2. www.google.com?', color: BLUE },
        { note: 'check own cache', at: 1 },
        { from: 1, to: 2, label: '3. www.google.com?' },
        { from: 2, to: 1, label: 'ask the .com TLD server', dashed: true },
        { from: 1, to: 3, label: '4. www.google.com?' },
        { from: 3, to: 1, label: 'ask ns1.google.com', dashed: true },
        { from: 1, to: 4, label: '5. www.google.com?' },
        { from: 4, to: 1, label: '142.250.183.4 (TTL 300 s)', dashed: true, color: GREEN },
        { from: 1, to: 0, label: '6. IP address', dashed: true, color: GREEN },
        { divider: '7. browser opens a connection to 142.250.183.4 · every layer caches the answer for the TTL' },
      ],
    });
    return {
      w: 840,
      h: s.bottom + 10,
      title: 'DNS resolution step by step',
      desc: 'The browser checks its caches, then the recursive resolver asks the root server, the .com TLD server and the authoritative name server, and returns the IP address.',
      body: [s.body],
    };
  },

  'dns-hierarchy'() {
    const n = (x, y, w, l, tn) => box(x, y, w, 46, l, { tone: tn, size: 15 });
    const e = (x1, y1, x2, y2) => `<path d="M${x1},${y1} V${(y1 + y2) / 2} H${x2} V${y2}" fill="none" stroke="#94a3b8" stroke-width="1.8"/>`;
    const legend = (y, t, s) => [text(600, y + 14, t, { size: 14.5, weight: 700, fill: '#1e293b', anchor: 'start', middle: false }), text(600, y + 34, s, { size: 12.5, weight: 500, fill: '#475569', anchor: 'start', middle: false })];
    return {
      w: 800,
      h: 400,
      title: 'DNS hierarchy',
      desc: 'The root zone sits on top, then top-level domains like .com, .org and .in, then domains like google.com, then hostnames like www.google.com.',
      body: [
        n(240, 20, 100, '.  (root)', 'slate'),
        e(290, 66, 105, 120),
        e(290, 66, 290, 120),
        e(290, 66, 475, 120),
        n(50, 120, 110, '.com', 'amber'),
        n(235, 120, 110, '.org', 'amber'),
        n(420, 120, 110, '.in', 'amber'),
        e(105, 166, 75, 220),
        e(105, 166, 205, 220),
        e(290, 166, 340, 220),
        e(475, 166, 475, 220),
        n(10, 220, 130, 'google.com', 'green'),
        n(148, 220, 116, 'amazon.com', 'green'),
        n(272, 220, 136, 'wikipedia.org', 'green'),
        n(420, 220, 110, 'gov.in', 'green'),
        e(75, 266, 40, 320),
        e(75, 266, 112, 320),
        e(340, 266, 340, 320),
        n(10, 320, 62, 'www', 'blue'),
        n(80, 320, 66, 'mail', 'blue'),
        n(306, 320, 68, 'en', 'blue'),
        `<path d="M580,10 V390" stroke="#e2e8f0" stroke-width="1.5"/>`,
        legend(20, 'Root servers', '13 named sets, worldwide'),
        legend(120, 'TLD servers', 'one per extension'),
        legend(220, 'Authoritative servers', 'hold the real records'),
        legend(320, 'Hostnames / records', 'A, AAAA, CNAME, MX…'),
      ],
    };
  },

  /* ───────────── CDN ───────────── */
  'cdn-overview'() {
    const edge = (x, y, city, area) => box(x, y, 170, 66, `Edge: ${city}`, { tone: 'cdn', sub: area, size: 15 });
    return {
      w: 760,
      h: 430,
      title: 'CDN: origin server plus edge servers around the world',
      desc: 'An origin server in the US fills edge servers in Frankfurt, Mumbai, Singapore and São Paulo; each user is served by the nearest edge.',
      body: [
        box(290, 160, 180, 96, 'Origin server', { tone: 'service', icon: 'server', sub: 'US-East (the source)' }),
        edge(30, 30, 'Frankfurt', 'serves Europe'),
        edge(560, 30, 'Mumbai', 'serves India'),
        edge(30, 300, 'São Paulo', 'serves S. America'),
        edge(560, 300, 'Singapore', 'serves SE Asia'),
        arrow([290, 180, 200, 96], { dashed: true, color: CYAN }),
        arrow([470, 180, 560, 96], { dashed: true, color: CYAN }),
        arrow([290, 236, 200, 300], { dashed: true, color: CYAN }),
        arrow([470, 236, 560, 300], { dashed: true, color: CYAN }),
        pill(380, 120, 'edges copy content from the origin', { size: 12.5, color: CYAN, border: '#67e8f9' }),
        note(380, 400, 'Users talk to the nearest edge (short distance = low latency). Only cache misses travel to the origin.'),
      ],
    };
  },

  'cdn-pull-vs-push'() {
    return {
      w: 760,
      h: 400,
      title: 'Pull CDN versus push CDN',
      desc: 'Pull: the edge fetches a file from the origin the first time a user asks for it. Push: you upload files to every edge before users ask.',
      body: [
        group(10, 10, 360, 380, 'Pull CDN (lazy, on demand)', { tone: 'cyan' }),
        actor(190, 44, 'User'),
        box(105, 150, 170, 60, 'Edge server', { tone: 'cdn' }),
        box(105, 260, 170, 56, 'Origin', { tone: 'service' }),
        arrow([190, 112, 190, 150], { color: BLUE, label: '1. request', lx: 240, ly: 131 }),
        arrow([165, 210, 165, 260], { color: ORANGE, label: '2. miss: pull', lx: 100, ly: 235 }),
        arrow([215, 260, 215, 210], { color: GREEN, dashed: true, label: '3. cache it', lx: 280, ly: 235 }),
        note(190, 350, '✓ Simple, caches only what is used\n✗ First user waits for the origin'),

        group(390, 10, 360, 380, 'Push CDN (eager, ahead of time)', { tone: 'violet' }),
        box(490, 48, 160, 56, 'Origin', { tone: 'service', sub: 'you upload' }),
        box(405, 170, 100, 50, 'Edge 1', { tone: 'cdn', size: 15 }),
        box(520, 170, 100, 50, 'Edge 2', { tone: 'cdn', size: 15 }),
        box(635, 170, 100, 50, 'Edge 3', { tone: 'cdn', size: 15 }),
        arrow([540, 104, 455, 170], { color: VIOLET }),
        arrow([570, 104, 570, 170], { color: VIOLET }),
        arrow([600, 104, 685, 170], { color: VIOLET }),
        pill(570, 138, 'push before release', { size: 12.5, color: VIOLET }),
        actor(455, 236, ''),
        actor(570, 236, ''),
        actor(685, 236, ''),
        note(570, 350, '✓ Every user hits a warm cache\n✗ More storage; you manage updates'),
      ],
    };
  },

  'cdn-cloud-workflow'() {
    return {
      w: 740,
      h: 400,
      title: 'CDN workflow with cloud storage',
      desc: 'Upload assets to cloud storage, point a CDN distribution at it, then each user request goes to the nearest edge, which serves from cache or pulls from the origin.',
      body: [
        box(20, 24, 190, 64, '1. Upload assets', { tone: 'client', sub: 'images · video · CSS' }),
        cyl(260, 16, 210, 82, 'Cloud storage', { sub: 'S3 / GCS = origin' }),
        box(520, 24, 200, 64, '2. CDN distribution', { tone: 'cdn', sub: 'origin = bucket URL', size: 15 }),
        arrow([210, 56, 260, 56]),
        arrow([520, 56, 470, 56], { dashed: true }),
        box(20, 170, 190, 64, '3. User requests', { tone: 'client', sub: 'from New York' }),
        box(260, 170, 210, 64, '4. Nearest edge', { tone: 'cdn', sub: 'New York PoP' }),
        diamond(620, 202, 190, 100, '5. In edge\ncache?'),
        arrow([210, 202, 260, 202]),
        arrow([470, 202, 525, 202]),
        arrow([620, 152, 620, 122, 365, 122, 365, 98], { color: ORANGE, label: '6. No: pull from origin, cache it', at: 1 }),
        arrow([620, 252, 620, 300], { color: GREEN, label: 'Yes', lx: 650, ly: 276 }),
        box(520, 300, 200, 70, '7. Deliver to user', { tone: 'green', sub: 'low latency' }),
        box(20, 300, 450, 70, '8. Next users in the same region', { tone: 'slate', sub: 'are served straight from the edge cache', size: 15 }),
      ],
    };
  },

  'cdn-cache-busting'() {
    const row = (y, tag, html, cdn, cdnTone, result, resultTone) => [
      pill(20 + measure(tag, 12.5, 600) / 2 + 7, y - 22, tag, { size: 12.5, color: '#334155', bg: '#f1f5f9', border: '#cbd5e1' }),
      box(20, y, 220, 76, 'index.html', { tone: 'client', sub: html }),
      box(290, y, 200, 76, 'CDN edge', { tone: cdnTone, sub: cdn }),
      box(540, y, 200, 76, 'User gets', { tone: resultTone, sub: result }),
      arrow([240, y + 38, 290, y + 38]),
      arrow([490, y + 38, 540, y + 38]),
    ];
    return {
      w: 760,
      h: 330,
      title: 'Cache busting with content-hashed file names',
      desc: 'Version 1 HTML points to app.3f9a.css, which is cached. Version 2 HTML points to app.8c1d.css, a new URL, so the CDN misses, fetches the new file and users see it immediately.',
      body: [
        row(44, 'release v1', 'links app.3f9a.css', 'app.3f9a.css → hit', 'cdn', 'v1 styles', 'slate'),
        row(186, 'release v2 (CSS changed)', 'links app.8c1d.css', 'new URL → miss →\nfetch from origin', 'amber', 'v2 styles at once', 'green'),
        note(380, 300, 'New content → new file name → new cache key. No purge needed; old files simply expire.'),
      ],
    };
  },

  /* ───────────── Load balancer ───────────── */
  'lb-placement'() {
    const lb = (y, s) => [box(90, y, 220, 50, 'Load balancer', { tone: 'lb', size: 15 }), text(340, y + 25, s, { size: 13.5, weight: 500, fill: '#475569', anchor: 'start' })];
    return {
      w: 600,
      h: 620,
      title: 'Where load balancers sit',
      desc: 'Load balancers between users and web servers, between web servers and application servers, and between application servers and databases.',
      body: [
        box(80, 20, 240, 60, 'Users', { tone: 'client', icon: 'user' }),
        lb(110, 'spreads user traffic\nacross web servers'),
        box(80, 200, 240, 60, 'Web servers', { tone: 'service', stack: true }),
        lb(290, 'spreads calls across\napplication servers'),
        box(80, 380, 240, 60, 'Application servers', { tone: 'service', stack: true }),
        lb(470, 'spreads queries\n(e.g. read replicas)'),
        cyl(110, 540, 180, 70, 'Databases'),
        arrow([200, 80, 200, 110]),
        arrow([200, 160, 200, 192]),
        arrow([200, 260, 200, 290]),
        arrow([200, 340, 200, 372]),
        arrow([200, 440, 200, 470]),
        arrow([200, 520, 200, 540]),
      ],
    };
  },

  'lb-algorithms'() {
    const panel = (x, y, title, lbLabel, servers, _labels, hi, extra) => {
      const out = [group(x, y, 360, 220, title, { tone: 'teal' })];
      out.push(box(x + 20, y + 88, 96, 56, lbLabel, { tone: 'lb', size: 14.5 }));
      servers.forEach(([l, s], i) => {
        const sy = y + 44 + i * 58;
        out.push(box(x + 196, sy, 148, 48, l, { tone: i === hi ? 'green' : 'service', sub: s, size: 14, subSize: 12.5 }));
        out.push(arrow([x + 116, y + 116, x + 196, sy + 24], { color: i === hi ? GREEN : LINE, width: i === hi ? 2.6 : 2 }));
      });
      if (extra) out.push(extra);
      return out;
    };
    return {
      w: 760,
      h: 480,
      title: 'Load balancing algorithms',
      desc: 'Round robin takes turns; weighted round robin gives bigger servers more requests; least connections picks the least busy server; IP hash always sends a client to the same server.',
      body: [
        panel(10, 10, 'Round robin: take turns', 'LB', [['Server 1', 'gets req 1, 4, 7'], ['Server 2', 'gets req 2, 5, 8'], ['Server 3', 'gets req 3, 6, 9']], [], -1),
        panel(390, 10, 'Weighted round robin', 'LB', [['Server 1', 'weight 3 → 3 of 5'], ['Server 2', 'weight 1 → 1 of 5'], ['Server 3', 'weight 1 → 1 of 5']], [], 0),
        panel(10, 250, 'Least connections', 'LB', [['Server 1', '12 active'], ['Server 2', '3 active ← next'], ['Server 3', '8 active']], [], 1),
        panel(390, 250, 'IP hash: same client → same server', 'Client\n10.1.1.7', [['Server 1'], ['Server 2', 'hash % 3 = 1'], ['Server 3']], [], 1),
      ],
    };
  },

  'lb-stateful-vs-stateless'() {
    return {
      w: 760,
      h: 330,
      title: 'Stateful versus stateless load balancer',
      desc: 'A stateful load balancer keeps a table mapping each client session to a server. A stateless load balancer keeps no table and computes the server from a hash of the client key.',
      body: [
        group(10, 10, 360, 310, 'Stateful LB: remembers sessions', { tone: 'amber' }),
        box(24, 70, 74, 50, 'Client A', { tone: 'client', size: 13.5 }),
        box(24, 170, 74, 50, 'Client B', { tone: 'client', size: 13.5 }),
        box(118, 60, 140, 170, '', { tone: 'lb' }),
        text(188, 84, 'LB', { size: 15, weight: 700, fill: T.teal.text }),
        `<rect x="130" y="102" width="116" height="112" rx="8" fill="#fff" stroke="#99f6e4"/>`,
        text(188, 120, 'session table', { size: 12, weight: 700, fill: '#475569' }),
        text(188, 150, 'A → Server 1', { size: 13, weight: 600, fill: '#1e293b' }),
        text(188, 178, 'B → Server 2', { size: 13, weight: 600, fill: '#1e293b' }),
        box(278, 70, 80, 50, 'Server 1', { tone: 'service', size: 13.5 }),
        box(278, 170, 80, 50, 'Server 2', { tone: 'service', size: 13.5 }),
        arrow([98, 95, 118, 95]),
        arrow([98, 195, 118, 195]),
        arrow([258, 95, 278, 95]),
        arrow([258, 195, 278, 195]),
        note(190, 270, 'Keeps users on the same server.\nTable must be shared if the LB fails.', { size: 13 }),

        group(390, 10, 360, 310, 'Stateless LB: computes, stores nothing', { tone: 'green' }),
        box(404, 70, 74, 50, 'Client A', { tone: 'client', size: 13.5 }),
        box(404, 170, 74, 50, 'Client B', { tone: 'client', size: 13.5 }),
        box(498, 60, 140, 170, 'LB', { tone: 'lb', sub: 'server =\nhash(client IP)\n% N', size: 15 }),
        box(658, 70, 80, 50, 'Server 1', { tone: 'service', size: 13.5 }),
        box(658, 170, 80, 50, 'Server 2', { tone: 'service', size: 13.5 }),
        arrow([478, 95, 498, 95]),
        arrow([478, 195, 498, 195]),
        arrow([638, 95, 658, 95]),
        arrow([638, 195, 658, 195]),
        note(570, 270, 'Fast and easy to scale. Adding a server\nremaps some clients (use consistent hashing).', { size: 13 }),
      ],
    };
  },

  'lb-l4-vs-l7'() {
    return {
      w: 760,
      h: 440,
      title: 'Layer 4 versus Layer 7 load balancing',
      desc: 'A Layer 4 load balancer only sees IP addresses and ports and forwards TCP connections to identical servers. A Layer 7 load balancer reads the HTTP request and routes by URL path to different server groups.',
      body: [
        group(10, 10, 740, 190, 'Layer 4 (transport): sees IP + port only', { tone: 'teal' }),
        box(30, 76, 120, 64, 'Client', { tone: 'client', icon: 'laptop', size: 15 }),
        box(220, 66, 210, 84, 'L4 load balancer', { tone: 'lb', sub: 'TCP/UDP · very fast\nno look inside packets', size: 15 }),
        box(540, 46, 190, 36, 'Server 1', { tone: 'service', size: 14 }),
        box(540, 92, 190, 36, 'Server 2', { tone: 'service', size: 14 }),
        box(540, 138, 190, 36, 'Server 3', { tone: 'service', size: 14 }),
        arrow([150, 108, 220, 108]),
        arrow([430, 100, 540, 64]),
        arrow([430, 108, 540, 110]),
        arrow([430, 116, 540, 156]),
        pill(485, 186, 'e.g. AWS NLB', { size: 12, color: '#134e4a', border: '#5eead4' }),

        group(10, 220, 740, 210, 'Layer 7 (application): reads URL, headers, cookies', { tone: 'indigo' }),
        box(30, 296, 120, 64, 'Client', { tone: 'client', icon: 'laptop', size: 15 }),
        box(220, 286, 210, 84, 'L7 load balancer', { tone: 'lb', sub: 'HTTP aware · TLS ends here\nsmart routing', size: 15 }),
        box(560, 256, 170, 44, 'API servers', { tone: 'service', size: 14.5 }),
        box(560, 310, 170, 44, 'Image servers', { tone: 'service', size: 14.5 }),
        box(560, 364, 170, 44, 'Video servers', { tone: 'service', size: 14.5 }),
        arrow([150, 328, 220, 328]),
        arrow([430, 318, 560, 278], { label: '/api/*', lx: 494, ly: 290, labelSize: 12 }),
        arrow([430, 328, 560, 332], { label: '/images/*', lx: 494, ly: 330, labelSize: 12 }),
        arrow([430, 338, 560, 386], { label: '/video/*', lx: 494, ly: 372, labelSize: 12 }),
        pill(325, 400, 'e.g. AWS ALB, NGINX', { size: 12, color: '#312e81', border: '#a5b4fc' }),
      ],
    };
  },

  'lb-high-availability'() {
    return {
      w: 720,
      h: 400,
      title: 'Active–standby load balancer pair',
      desc: 'Clients connect to a virtual IP held by the active load balancer. The standby watches heartbeats and takes over the virtual IP if the active one fails.',
      body: [
        box(270, 16, 180, 56, 'Clients', { tone: 'client', icon: 'user', size: 15 }),
        pill(360, 106, 'Virtual IP 203.0.113.10', { size: 13.5, color: '#134e4a', border: '#5eead4', bg: '#f0fdfa' }),
        arrow([360, 72, 360, 92]),
        box(110, 160, 200, 70, 'Active LB', { tone: 'green', sub: 'holds the virtual IP' }),
        box(410, 160, 200, 70, 'Standby LB', { tone: 'slate', sub: 'ready to take over', dashed: true }),
        arrow([330, 120, 240, 160], { color: GREEN }),
        arrow([390, 120, 480, 160], { dashed: true, color: '#94a3b8' }),
        arrow([310, 195, 410, 195], { both: true, dashed: true, color: RED, label: 'heartbeat', ly: 180 }),
        box(70, 300, 160, 56, 'Server 1', { tone: 'service' }),
        box(280, 300, 160, 56, 'Server 2', { tone: 'service' }),
        box(490, 300, 160, 56, 'Server 3', { tone: 'service' }),
        arrow([170, 230, 150, 300]),
        arrow([210, 230, 360, 300]),
        arrow([250, 230, 570, 300]),
        note(360, 386, 'Heartbeat stops → standby claims the virtual IP in seconds → clients never change address.'),
      ],
    };
  },

  'lb-global-vs-local'() {
    const region = (x, label) => [
      group(x, 200, 350, 190, label, { tone: 'slate' }),
      box(x + 85, 236, 180, 50, 'Local load balancer', { tone: 'lb', size: 14.5 }),
      box(x + 20, 322, 95, 46, 'Server', { tone: 'service', size: 14 }),
      box(x + 128, 322, 95, 46, 'Server', { tone: 'service', size: 14 }),
      box(x + 236, 322, 95, 46, 'Server', { tone: 'service', size: 14 }),
      arrow([x + 140, 286, x + 67, 322]),
      arrow([x + 175, 286, x + 175, 322]),
      arrow([x + 210, 286, x + 283, 322]),
    ];
    return {
      w: 760,
      h: 440,
      title: 'Global versus local load balancing',
      desc: 'A global load balancer (DNS based) sends each user to the nearest healthy region. Inside each region a local load balancer spreads requests across servers.',
      body: [
        actor(90, 20, 'Users in Europe'),
        actor(670, 20, 'Users in Asia'),
        box(270, 80, 220, 70, 'Global LB (GSLB)', { tone: 'dns', sub: 'DNS: Route 53 / Cloudflare' }),
        arrow([125, 50, 270, 105], { color: BLUE }),
        arrow([635, 50, 490, 105], { color: BLUE }),
        region(20, 'Region: eu-west'),
        region(390, 'Region: ap-south'),
        arrow([320, 150, 195, 236], { color: BLUE, label: 'nearest healthy region', lx: 225, ly: 180 }),
        arrow([440, 150, 565, 236], { color: BLUE }),
        note(380, 420, 'Global = picks the region (by location, health, load). Local = picks the server inside the region.'),
      ],
    };
  },

  /* ───────────── Proxy ───────────── */
  'proxy-basic'() {
    return {
      w: 720,
      h: 190,
      title: 'A proxy sits between the client and the internet',
      desc: 'Your request goes to the proxy, the proxy forwards it to the website, and the response comes back the same way.',
      body: [
        box(20, 40, 170, 90, 'You (client)', { tone: 'client', icon: 'laptop' }),
        box(275, 40, 170, 90, 'Proxy server', { tone: 'violet', icon: 'server', sub: 'the middleman' }),
        box(530, 40, 170, 90, 'Website', { tone: 'cdn', icon: 'globe', sub: 'on the internet' }),
        arrow([190, 85, 275, 85], { both: true }),
        arrow([445, 85, 530, 85], { both: true }),
        note(360, 168, 'Requests and responses both pass through the proxy.'),
      ],
    };
  },

  'proxy-forward'() {
    return {
      w: 760,
      h: 370,
      title: 'Forward proxy',
      desc: 'Laptops inside a company network send all traffic through a forward proxy, which filters, caches and logs requests. Websites see the proxy IP; blocked sites are refused.',
      body: [
        group(10, 16, 370, 300, 'Company network (clients)', { tone: 'blue' }),
        box(30, 56, 120, 54, 'Laptop 1', { tone: 'client', size: 14.5 }),
        box(30, 140, 120, 54, 'Laptop 2', { tone: 'client', size: 14.5 }),
        box(30, 224, 120, 54, 'Laptop 3', { tone: 'client', size: 14.5 }),
        box(220, 116, 150, 102, 'Forward proxy', { tone: 'violet', sub: 'filter · cache\nlog · hide IP', size: 15 }),
        arrow([150, 83, 220, 150]),
        arrow([150, 167, 220, 167]),
        arrow([150, 251, 220, 184]),
        group(420, 16, 330, 300, 'Internet (servers)', { tone: 'slate' }),
        box(560, 56, 170, 54, 'news.com', { tone: 'cdn', size: 15 }),
        box(560, 140, 170, 54, 'github.com', { tone: 'cdn', size: 15 }),
        box(560, 224, 170, 54, 'blocked.com', { tone: 'bad', size: 15 }),
        arrow([370, 150, 560, 83], { color: GREEN }),
        arrow([370, 167, 560, 167], { color: GREEN }),
        arrow([370, 190, 520, 245], { color: RED, dashed: true, head: false }),
        cross(530, 249, 9),
        note(380, 346, 'Protects the CLIENTS: websites see only the proxy’s IP, and the company controls what employees can reach.'),
      ],
    };
  },

  'proxy-reverse'() {
    return {
      w: 760,
      h: 370,
      title: 'Reverse proxy',
      desc: 'Clients on the internet connect to a reverse proxy, which terminates TLS, caches, compresses and load balances requests to backend servers in a private network.',
      body: [
        group(10, 16, 220, 300, 'Internet (clients)', { tone: 'blue' }),
        box(40, 56, 160, 54, 'Browser', { tone: 'client', size: 15 }),
        box(40, 140, 160, 54, 'Mobile app', { tone: 'client', size: 15 }),
        box(40, 224, 160, 54, 'Partner API', { tone: 'client', size: 15 }),
        group(270, 16, 480, 300, 'Your private network (servers)', { tone: 'indigo' }),
        box(290, 106, 180, 122, 'Reverse proxy', { tone: 'violet', sub: 'TLS termination\ncaching · gzip\nload balancing', size: 15 }),
        box(560, 56, 170, 54, 'App server 1', { tone: 'service', size: 15 }),
        box(560, 140, 170, 54, 'App server 2', { tone: 'service', size: 15 }),
        box(560, 224, 170, 54, 'App server 3', { tone: 'service', size: 15 }),
        arrow([200, 83, 290, 140]),
        arrow([200, 167, 290, 167]),
        arrow([200, 251, 290, 194]),
        arrow([470, 140, 560, 83]),
        arrow([470, 167, 560, 167]),
        arrow([470, 194, 560, 251]),
        note(380, 346, 'Protects the SERVERS: clients only ever see the proxy (e.g. NGINX, HAProxy, Envoy).'),
      ],
    };
  },

  'proxy-gateway-lb'() {
    const inst = (x) => [0, 1, 2].map((i) => box(x + i * 98, 430, 86, 44, `Instance ${i + 1}`, { tone: 'service', size: 13 }));
    return {
      w: 760,
      h: 500,
      title: 'Reverse proxy, API gateway and load balancer working together',
      desc: 'Clients reach a reverse proxy at the edge, which forwards to an API gateway that authenticates, rate limits and routes each API to a service; each service has a load balancer spreading traffic across its instances.',
      body: [
        box(290, 16, 180, 56, 'Clients', { tone: 'client', icon: 'user', size: 15 }),
        box(170, 106, 420, 70, 'Reverse proxy  (NGINX / Envoy)', { tone: 'violet', sub: 'edge: TLS · caching · compression · hides servers', size: 15.5 }),
        box(170, 210, 420, 70, 'API gateway  (Kong / AWS API Gateway)', { tone: 'amber', sub: 'API: auth · rate limiting · route /orders, /users · API keys', size: 15.5 }),
        box(50, 320, 290, 60, 'Load balancer', { tone: 'lb', sub: 'order-service instances', size: 15 }),
        box(420, 320, 290, 60, 'Load balancer', { tone: 'lb', sub: 'user-service instances', size: 15 }),
        inst(50),
        inst(420),
        arrow([380, 72, 380, 106]),
        arrow([380, 176, 380, 210]),
        arrow([300, 280, 195, 320], { label: '/orders', lx: 228, ly: 296, labelSize: 12 }),
        arrow([460, 280, 565, 320], { label: '/users', lx: 532, ly: 296, labelSize: 12 }),
        ...[50, 420].flatMap((x) => [arrow([x + 110, 380, x + 43, 430]), arrow([x + 145, 380, x + 141, 430]), arrow([x + 180, 380, x + 239, 430])]),
      ],
    };
  },

  /* ───────────── Protocols ───────────── */
  'protocols-overview'() {
    const chip = (x, y, w, l, kind, s) =>
      box(x, y, w, s ? 54 : 40, l, { tone: kind === 'tcp' ? 'blue' : kind === 'udp' ? 'amber' : 'slate', sub: s, size: 14.5, subSize: 12, r: 9 });
    const layer = (y, h, name, sub) => [box(20, y, 720, h, '', { tone: 'slate', fill: '#ffffff' }), text(36, y + 30, name, { size: 15.5, weight: 750, fill: '#1e293b', anchor: 'start', middle: false }), text(36, y + 50, sub, { size: 12.5, weight: 500, fill: '#64748b', anchor: 'start', middle: false })];
    return {
      w: 760,
      h: 470,
      title: 'Where the popular network protocols live',
      desc: 'Application protocols HTTP, HTTPS, WebSocket, gRPC, SMTP and FTP run over TCP; DNS and HTTP/3 run over UDP (HTTP/3 through QUIC). TCP, UDP and QUIC sit on IP, which sits on Ethernet or Wi-Fi.',
      body: [
        layer(16, 120, 'Application', 'what apps speak'),
        chip(200, 30, 120, 'HTTP', 'tcp'),
        chip(334, 30, 120, 'HTTPS', 'tcp'),
        chip(468, 30, 120, 'WebSocket', 'tcp'),
        chip(602, 30, 120, 'gRPC', 'tcp'),
        chip(200, 82, 120, 'SMTP · email', 'tcp'),
        chip(334, 82, 120, 'FTP · files', 'tcp'),
        chip(468, 82, 120, 'DNS', 'udp'),
        chip(602, 82, 120, 'HTTP/3', 'udp'),
        layer(152, 88, 'Transport', 'how bytes travel'),
        chip(200, 168, 165, 'TCP', 'tcp', 'reliable · ordered'),
        chip(380, 168, 165, 'UDP', 'udp', 'fast · no guarantees'),
        chip(560, 168, 162, 'QUIC', 'udp', 'on UDP, for HTTP/3'),
        layer(256, 76, 'Network', 'where to go'),
        chip(200, 272, 522, 'IP', 'net', 'addresses + routing packets across networks'),
        layer(348, 66, 'Link', 'the physical hop'),
        chip(200, 361, 522, 'Ethernet · Wi-Fi · 4G/5G', 'net'),
        `<rect x="200" y="436" width="18" height="14" rx="3" fill="${T.blue.fill}" stroke="${T.blue.stroke}" stroke-width="1.5"/>`,
        text(226, 448, 'runs on TCP', { size: 13, weight: 600, fill: '#334155', anchor: 'start', middle: false }),
        `<rect x="350" y="436" width="18" height="14" rx="3" fill="${T.amber.fill}" stroke="${T.amber.stroke}" stroke-width="1.5"/>`,
        text(376, 448, 'runs on UDP', { size: 13, weight: 600, fill: '#334155', anchor: 'start', middle: false }),
      ],
    };
  },

  'tcp-handshake'() {
    const s = seq({
      cols: [
        { x: 170, label: 'Client', tone: 'client' },
        { x: 560, label: 'Server', tone: 'service' },
      ],
      step: 40,
      msgs: [
        { divider: '1. Three-way handshake (connection setup)' },
        { from: 0, to: 1, label: 'SYN  (seq = 100)', color: BLUE },
        { from: 1, to: 0, label: 'SYN-ACK  (seq = 300, ack = 101)', color: BLUE },
        { from: 0, to: 1, label: 'ACK  (ack = 301)', color: BLUE },
        { divider: '2. Send data: every segment is acknowledged' },
        { from: 0, to: 1, label: 'segments 1, 2, 3' },
        { from: 1, to: 0, label: 'ACK 3  (got everything up to 3)', dashed: true, color: GREEN },
        { from: 0, to: 1, label: 'segment 4', lost: true },
        { note: 'no ACK before timeout → resend', at: 0, tone: 'rose' },
        { from: 0, to: 1, label: 'segment 4 (retransmitted)' },
        { from: 1, to: 0, label: 'ACK 4', dashed: true, color: GREEN },
        { divider: '3. Close the connection' },
        { from: 0, to: 1, label: 'FIN', color: VIOLET },
        { from: 1, to: 0, label: 'ACK + FIN', color: VIOLET },
        { from: 0, to: 1, label: 'ACK', color: VIOLET },
      ],
    });
    return {
      w: 730,
      h: s.bottom + 10,
      title: 'TCP: handshake, acknowledgements, retransmission and close',
      desc: 'SYN, SYN-ACK, ACK opens the connection; data segments are acknowledged; a lost segment is retransmitted after a timeout; FIN and ACK close the connection.',
      body: [s.body],
    };
  },

  'tcp-vs-udp'() {
    const tcp = seq({
      cols: [
        { x: 95, label: 'Sender', tone: 'client', w: 130 },
        { x: 285, label: 'Receiver', tone: 'service', w: 130 },
      ],
      top: 52,
      step: 40,
      size: 13.5,
      msgs: [
        { from: 0, to: 1, label: 'packet 1' },
        { from: 1, to: 0, label: 'ACK 1', dashed: true, color: GREEN },
        { from: 0, to: 1, label: 'packet 2', lost: true },
        { note: 'no ACK → resend', at: 0, tone: 'rose' },
        { from: 0, to: 1, label: 'packet 2 (again)' },
        { from: 1, to: 0, label: 'ACK 2', dashed: true, color: GREEN },
        { from: 0, to: 1, label: 'packet 3' },
      ],
    });
    const udp = seq({
      cols: [
        { x: 475, label: 'Sender', tone: 'client', w: 130 },
        { x: 665, label: 'Receiver', tone: 'service', w: 130 },
      ],
      top: 52,
      step: 40,
      size: 13.5,
      msgs: [
        { from: 0, to: 1, label: 'packet 1' },
        { from: 0, to: 1, label: 'packet 2', lost: true },
        { from: 0, to: 1, label: 'packet 3' },
        { from: 0, to: 1, label: 'packet 4' },
        { note: 'got 1, 3, 4: no retry', at: 1, tone: 'amber' },
      ],
    });
    const h = tcp.bottom + 70;
    return {
      w: 760,
      h,
      title: 'TCP versus UDP delivery',
      desc: 'TCP acknowledges every packet and resends lost ones, so data arrives complete and in order. UDP just sends; a lost packet is simply gone, which is faster.',
      body: [
        group(10, 8, 360, h - 16, 'TCP: reliable, ordered', { tone: 'blue', align: 'middle', size: 15 }),
        tcp.body,
        note(190, h - 36, 'Web pages, APIs, payments, files', { size: 13, weight: 600, fill: '#1e3a8a' }),
        group(390, 8, 360, h - 16, 'UDP: fast, fire and forget', { tone: 'amber', align: 'middle', size: 15 }),
        udp.body,
        note(570, h - 36, 'Video calls, games, live streams, DNS', { size: 13, weight: 600, fill: '#78350f' }),
      ],
    };
  },

  'http-request-response'() {
    const s = seq({
      cols: [
        { x: 150, label: 'Browser', tone: 'client' },
        { x: 580, label: 'Server', tone: 'service', sub: 'shop.com' },
      ],
      headH: 54,
      step: 40,
      msgs: [
        { divider: 'TCP handshake (port 80 for HTTP, 443 for HTTPS)' },
        { from: 0, to: 1, label: 'SYN → SYN-ACK → ACK', color: '#64748b' },
        { divider: 'HTTPS only: TLS handshake, then everything is encrypted' },
        { from: 0, to: 1, label: 'GET /products/42   (request)', color: BLUE },
        { note: 'look up product 42', at: 1 },
        { from: 1, to: 0, label: '200 OK + JSON body   (response)', color: GREEN, dashed: true },
      ],
    });
    const y = s.bottom + 14;
    const card = (x, title, lines, tn) => [
      box(x, y, 345, 150, '', { tone: tn, fill: '#ffffff' }),
      text(x + 16, y + 26, title, { size: 14, weight: 750, fill: T[tn].text, anchor: 'start', middle: false }),
      text(x + 16, y + 52, lines, { size: 12.5, weight: 500, fill: '#1e293b', anchor: 'start', middle: false, mono: true, lh: 1.5 }),
    ];
    return {
      w: 730,
      h: y + 166,
      title: 'An HTTP request and response',
      desc: 'The browser opens a TCP connection (plus TLS for HTTPS), sends GET /products/42 with headers, and the server replies 200 OK with headers and a JSON body.',
      body: [
        s.body,
        card(10, 'Request', 'GET /products/42 HTTP/1.1\nHost: shop.com\nAuthorization: Bearer eyJ…\nAccept: application/json', 'blue'),
        card(375, 'Response', 'HTTP/1.1 200 OK\nContent-Type: application/json\nCache-Control: max-age=60\n\n{"id":42,"name":"Shoes"}', 'green'),
      ],
    };
  },

  'tls-handshake'() {
    const s = seq({
      cols: [
        { x: 165, label: 'Client', tone: 'client', sub: 'browser' },
        { x: 590, label: 'Server', tone: 'service', sub: 'bank.com' },
      ],
      headH: 54,
      step: 40,
      msgs: [
        { from: 0, to: 1, label: '1. ClientHello: TLS versions, ciphers, random', color: BLUE },
        { from: 1, to: 0, label: '2. ServerHello: chosen cipher, random', color: BLUE, dashed: true },
        { from: 1, to: 0, label: '3. Certificate (contains public key)', color: BLUE, dashed: true },
        { note: 'verify certificate with a trusted CA', at: 0 },
        { from: 0, to: 1, label: '4. Pre-master secret, encrypted with public key', color: ORANGE },
        { divider: 'both sides derive the same symmetric session key' },
        { from: 0, to: 1, label: '5. Finished (encrypted)', color: VIOLET },
        { from: 1, to: 0, label: '5. Finished (encrypted)', color: VIOLET, dashed: true },
        { divider: '6. Secure channel open' },
        { from: 0, to: 1, label: 'GET /account  (encrypted)', color: GREEN },
        { from: 1, to: 0, label: '200 OK  (encrypted)', color: GREEN, dashed: true },
      ],
    });
    return {
      w: 730,
      h: s.bottom + 60,
      title: 'TLS handshake',
      desc: 'ClientHello, ServerHello with certificate, certificate verification, encrypted pre-master secret, Finished messages, then all traffic is encrypted with a shared session key.',
      body: [
        s.body,
        note(365, s.bottom + 26, 'Public-key crypto is used only to agree on a key; the data itself uses fast symmetric encryption (AES).\nTLS 1.3 shortens this to a single round trip.', { size: 13 }),
      ],
    };
  },

  /* ───────────── WebSocket ───────────── */
  'websocket-handshake'() {
    const s = seq({
      cols: [
        { x: 150, label: 'Client', tone: 'client', sub: 'browser / app' },
        { x: 580, label: 'Server', tone: 'service', sub: 'chat server' },
      ],
      headH: 54,
      step: 40,
      msgs: [
        { from: 0, to: 1, label: 'GET /chat   Upgrade: websocket', color: BLUE },
        { from: 1, to: 0, label: '101 Switching Protocols', color: BLUE, dashed: true },
        { divider: 'one TCP connection stays open, both sides can talk any time' },
        { from: 0, to: 1, label: 'frame: "Hi Bob!"', color: GREEN },
        { from: 1, to: 0, label: 'push: "Bob is typing…"', color: VIOLET },
        { from: 1, to: 0, label: 'push: new message from Bob', color: VIOLET },
        { from: 0, to: 1, label: 'ping', color: '#64748b' },
        { from: 1, to: 0, label: 'pong (heartbeat keeps it alive)', color: '#64748b', dashed: true },
        { divider: 'either side can close' },
        { from: 0, to: 1, label: 'close frame', color: RED },
        { from: 1, to: 0, label: 'close frame', color: RED, dashed: true },
      ],
    });
    return {
      w: 730,
      h: s.bottom + 10,
      title: 'WebSocket lifecycle',
      desc: 'The client upgrades an HTTP request, the server answers 101 Switching Protocols, then both sides exchange frames over one open connection, use ping and pong as heartbeat, and close with close frames.',
      body: [s.body],
    };
  },

  'polling-vs-websocket'() {
    const X0 = 150;
    const X1 = 740;
    const lane = (y, title, tn) => [
      pill(80, y - 6, title, { size: 13, color: T[tn].text, bg: T[tn].fill, border: T[tn].stroke }),
      text(X0 - 12, y + 26, 'Client', { size: 13, weight: 650, fill: '#334155', anchor: 'end' }),
      text(X0 - 12, y + 96, 'Server', { size: 13, weight: 650, fill: '#334155', anchor: 'end' }),
      `<path d="M${X0},${y + 26} H${X1}" stroke="#94a3b8" stroke-width="2"/>`,
      `<path d="M${X0},${y + 96} H${X1}" stroke="#94a3b8" stroke-width="2"/>`,
    ];
    const down = (x, y, c = BLUE) => arrow([x, y + 28, x + 18, y + 94], { color: c, width: 1.8 });
    const up = (x, y, c = GREEN, d = false) => arrow([x, y + 94, x + 18, y + 28], { color: c, width: 1.8, dashed: d });
    const body = [];
    let y = 20;
    body.push(lane(y, 'Short polling', 'rose'));
    [170, 290, 410, 530].forEach((x, i) => {
      body.push(down(x, y), up(x + 26, y, i === 3 ? GREEN : '#94a3b8', i !== 3));
    });
    body.push(pill(470, y + 122, 'asks every few seconds · mostly empty answers · wasteful', { size: 12.5, color: '#881337', border: '#fda4af' }));
    y = 175;
    body.push(lane(y, 'Long polling', 'amber'));
    body.push(down(170, y), up(390, y), down(420, y), up(660, y));
    body.push(pill(285, y + 61, 'server holds the request…', { size: 12, color: '#78350f', border: '#fcd34d' }));
    body.push(pill(540, y + 61, '…until data is ready', { size: 12, color: '#78350f', border: '#fcd34d' }));
    body.push(pill(470, y + 122, 'fewer empty replies · still one request per message', { size: 12.5, color: '#78350f', border: '#fcd34d' }));
    y = 330;
    body.push(lane(y, 'WebSocket', 'green'));
    body.push(down(170, y, VIOLET), up(196, y, VIOLET, true));
    body.push(pill(244, y + 61, 'upgrade', { size: 12, color: VIOLET, border: '#c4b5fd' }));
    [300, 380, 520, 600, 680].forEach((x) => body.push(up(x, y)));
    [440, 640].forEach((x) => body.push(down(x, y)));
    body.push(pill(470, y + 122, 'one open connection · server pushes instantly · both directions', { size: 12.5, color: '#065f46', border: '#6ee7b7' }));
    return {
      w: 760,
      h: 480,
      title: 'Short polling versus long polling versus WebSocket',
      desc: 'Short polling repeatedly asks and mostly gets empty replies; long polling holds each request open until data arrives; WebSocket keeps one connection open and the server pushes data at any time.',
      body,
    };
  },
};
