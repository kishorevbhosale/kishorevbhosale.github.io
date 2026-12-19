import { T, actor, arrow, badge, box, cross, cyl, diamond, group, pill, queueShape, seq, text, LINE } from './lib.mjs';

const BLUE = '#2563eb';
const ORANGE = '#ea580c';
const GREEN = '#059669';
const RED = '#e11d48';
const VIOLET = '#7c3aed';

export default {
  'interview-framework'() {
    const steps = [
      ['Clarify requirements', 'Functional: top 3 features. Non-functional: scale, latency, consistency', '5 min', 'blue'],
      ['Core entities', 'The main nouns: User, Tweet, Order… (no full schema yet)', '2 min', 'indigo'],
      ['API design', 'One endpoint per feature, e.g. POST /tweets, GET /feed', '5 min', 'violet'],
      ['Data flow (optional)', 'Only for pipelines: ingest → process → store → serve', '2 min', 'slate'],
      ['High-level design', 'Boxes and arrows that satisfy every functional requirement', '10–15 min', 'teal'],
      ['Deep dives', 'Meet the non-functional goals: bottlenecks, scaling, failures', '10–15 min', 'green'],
    ];
    const body = [];
    body.push(`<path d="M52,40 V${20 + 5 * 84 + 35}" stroke="#cbd5e1" stroke-width="3"/>`);
    steps.forEach(([t, hint, time, tn], i) => {
      const y = 20 + i * 84;
      body.push(box(20, y, 720, 70, '', { tone: tn }));
      body.push(badge(52, y + 35, i + 1, { tone: tn, r: 15 }));
      body.push(text(84, y + 28, t, { size: 17.5, weight: 700, fill: T[tn].text, anchor: 'start', middle: false }));
      body.push(text(84, y + 52, hint, { size: 14, weight: 500, fill: '#475569', anchor: 'start', middle: false }));
      body.push(pill(682, y + 35, time, { size: 13.5, color: T[tn].text, border: T[tn].stroke }));
    });
    return {
      w: 760,
      h: 530,
      title: 'Six-step system design interview framework',
      desc: 'Clarify requirements, core entities, API design, optional data flow, high-level design, then deep dives, with a suggested time budget for each step.',
      body,
    };
  },

  'estimation-cheatsheet'() {
    const card = (x, y, title, tn, rows, leftOnly = false) => {
      const out = [box(x, y, 350, 214, '', { tone: tn }), text(x + 18, y + 32, title, { size: 17, weight: 750, fill: T[tn].text, anchor: 'start', middle: false })];
      out.push(`<path d="M${x + 18},${y + 46} H${x + 332}" stroke="${T[tn].stroke}" stroke-width="1" opacity="0.5"/>`);
      rows.forEach(([l, r], i) => {
        const ry = y + 74 + i * 31;
        out.push(text(x + 18, ry, l, { size: leftOnly ? 14.5 : 15.5, weight: leftOnly ? 550 : 700, fill: '#1e293b', anchor: 'start', middle: false }));
        if (r) out.push(text(x + 332, ry, r, { size: 15, weight: 500, fill: '#334155', anchor: 'end', middle: false }));
      });
      return out;
    };
    return {
      w: 760,
      h: 488,
      title: 'Back-of-the-envelope estimation cheat sheet',
      desc: 'Powers of two, time shortcuts, availability nines and the core capacity formulas.',
      body: [
        card(20, 20, 'Powers of two (data size)', 'amber', [
          ['2¹⁰', '≈ 1 Thousand  ·  1 KB'],
          ['2²⁰', '≈ 1 Million  ·  1 MB'],
          ['2³⁰', '≈ 1 Billion  ·  1 GB'],
          ['2⁴⁰', '≈ 1 Trillion  ·  1 TB'],
          ['2⁵⁰', '≈ 1 Quadrillion  ·  1 PB'],
        ]),
        card(390, 20, 'Time shortcuts', 'blue', [
          ['1 day', '86,400 s  ≈  10⁵ s'],
          ['1 M requests / day', '≈ 12 per second'],
          ['100 M requests / day', '≈ 1,200 per second'],
          ['10 TB / day', '≈ 116 MB/s'],
          ['Peak traffic', '≈ 2–3 × average'],
        ]),
        card(20, 254, 'Availability → downtime per year', 'green', [
          ['99%  (two nines)', '3.65 days'],
          ['99.9%', '8.76 hours'],
          ['99.99%', '52.6 minutes'],
          ['99.999%  (five nines)', '5.26 minutes'],
        ]),
        card(
          390,
          254,
          'Core formulas',
          'violet',
          [
            ['QPS = DAU × requests per user ÷ 86,400'],
            ['Peak QPS = QPS × 2 (or 3)'],
            ['Storage/day = writes/day × object size'],
            ['Total = storage/day × 365 × years'],
            ['Bandwidth = QPS × response size'],
          ],
          true,
        ),
      ],
    };
  },

  'latency-ladder'() {
    const rows = [
      ['L1 cache access', 0.5, '0.5 ns', 'green'],
      ['L2 cache access', 7, '7 ns', 'green'],
      ['RAM access', 100, '100 ns', 'teal'],
      ['Send 1 KB over 1 Gbps', 1e4, '10 µs', 'amber'],
      ['SSD random read', 1.5e5, '150 µs', 'amber'],
      ['Round trip in same DC', 5e5, '500 µs', 'amber'],
      ['Read 1 MB from SSD', 1e6, '1 ms', 'orange'],
      ['HDD random read (seek)', 1e7, '10 ms', 'rose'],
      ['Read 1 MB from HDD', 2e7, '20 ms', 'rose'],
      ['Round trip across continents', 1.5e8, '150 ms', 'rose'],
    ];
    const X0 = 262;
    const W = 470;
    const pos = (ns) => X0 + ((Math.log10(ns) + 0.5) / 9) * W;
    const body = [text(20, 28, 'Log scale: every tick to the right is 1,000× slower', { size: 14, weight: 600, fill: '#475569', anchor: 'start', middle: false })];
    rows.forEach(([label, ns, val, tn], i) => {
      const y = 50 + i * 36;
      const end = pos(ns);
      body.push(text(20, y + 19, label, { size: 15, weight: 600, fill: '#1e293b', anchor: 'start', middle: false }));
      body.push(`<rect x="${X0}" y="${y + 4}" width="${Math.max(10, end - X0).toFixed(1)}" height="22" rx="6" fill="${T[tn].stroke}" opacity="0.9"/>`);
      const inside = end - X0 > 380;
      body.push(text(inside ? end - 8 : Math.max(end, X0 + 10) + 8, y + 20, val, { size: 14, weight: 700, fill: inside ? '#fff' : T[tn].text, anchor: inside ? 'end' : 'start', middle: false }));
    });
    const axisY = 50 + rows.length * 36 + 8;
    body.push(`<path d="M${X0},${axisY} H${X0 + W}" stroke="#94a3b8" stroke-width="1.5"/>`);
    [
      [1, '1 ns'],
      [1e3, '1 µs'],
      [1e6, '1 ms'],
      [1e9 / 10, '100 ms'],
    ].forEach(([ns, l]) => {
      const x = pos(ns);
      body.push(`<path d="M${x},${axisY - 4} V${axisY + 4}" stroke="#94a3b8" stroke-width="1.5"/>`);
      body.push(`<path d="M${x},50 V${axisY}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3 4"/>`);
      body.push(text(x, axisY + 22, l, { size: 13, weight: 600, fill: '#475569', middle: false }));
    });
    body.push(
      text(20, axisY + 58, 'Takeaway: memory ≫ SSD ≫ disk ≫ cross-region network. Keep hot data in memory (cache)\nand keep cross-region calls out of the user’s request path.', {
        size: 14,
        weight: 500,
        fill: '#334155',
        anchor: 'start',
        middle: false,
        lh: 1.45,
      }),
    );
    return { w: 760, h: axisY + 100, title: 'Latency numbers every engineer should know', desc: 'Bar chart on a log scale from L1 cache (0.5 ns) to a cross-continent round trip (150 ms).', body };
  },

  'scale-single-server'() {
    return {
      w: 720,
      h: 360,
      title: 'Single server setup',
      desc: 'The user asks DNS for the IP of api.mysite.com, then sends HTTP requests to one server that runs the web app, database and cache.',
      body: [
        box(30, 212, 160, 100, 'User', { tone: 'client', icon: 'user', sub: 'browser / mobile app' }),
        box(300, 24, 180, 74, 'DNS', { tone: 'dns', icon: 'globe' }),
        group(300, 160, 390, 180, 'One server does everything', { tone: 'indigo' }),
        box(316, 200, 112, 120, 'Web app', { tone: 'service', icon: 'server' }),
        box(440, 200, 112, 120, 'Database', { tone: 'db', icon: 'db' }),
        box(564, 200, 112, 120, 'Cache', { tone: 'cache', icon: 'bolt' }),
        arrow([80, 212, 80, 46, 300, 46], { color: BLUE, label: '1. IP of api.mysite.com?', at: 1 }),
        arrow([300, 80, 140, 80, 140, 212], { color: BLUE, dashed: true, label: '2. 15.125.23.214', at: 0 }),
        arrow([190, 248, 316, 248], { color: '#334155', label: '3. HTTP', ly: 236, lx: 253 }),
        arrow([316, 284, 190, 284], { color: '#334155', dashed: true, label: '4. HTML/JSON', ly: 297, lx: 253 }),
      ],
    };
  },

  'scale-web-db-split'() {
    return {
      w: 720,
      h: 250,
      title: 'Separate web tier and data tier',
      desc: 'Users talk to the web server; the web server reads and writes a database that runs on its own server, so each tier scales independently.',
      body: [
        box(20, 75, 150, 100, 'Users', { tone: 'client', icon: 'user', sub: 'web + mobile' }),
        group(250, 20, 220, 210, 'Web tier', { tone: 'indigo' }),
        box(275, 70, 170, 110, 'Web server', { tone: 'service', icon: 'server', sub: 'business logic' }),
        group(530, 20, 170, 210, 'Data tier', { tone: 'db' }),
        cyl(550, 68, 130, 114, 'Database', { sub: 'own server' }),
        arrow([170, 125, 275, 125], { label: 'HTTP' }),
        arrow([445, 125, 550, 125], { both: true, label: 'SQL' }),
      ],
    };
  },

  'scale-load-balancer'() {
    return {
      w: 720,
      h: 460,
      title: 'Load balancer in front of two web servers',
      desc: 'Users resolve the load balancer public IP through DNS; the load balancer forwards requests to Server 1 and Server 2 over private IPs.',
      body: [
        box(270, 20, 180, 80, 'Users', { tone: 'client', icon: 'user', sub: 'web + mobile' }),
        box(30, 28, 170, 64, 'DNS', { tone: 'dns', sub: 'mysite.com → 88.88.88.1' }),
        arrow([270, 60, 200, 60], { both: true }),
        box(270, 160, 180, 76, 'Load balancer', { tone: 'lb', icon: 'balance', sub: 'public IP 88.88.88.1' }),
        arrow([360, 100, 360, 160], { label: 'HTTPS', lx: 400, ly: 130 }),
        group(130, 280, 460, 136, '', { tone: 'slate' }),
        box(170, 300, 160, 72, 'Server 1', { tone: 'service', sub: '10.0.0.1' }),
        box(390, 300, 160, 72, 'Server 2', { tone: 'service', sub: '10.0.0.2' }),
        text(360, 398, 'Private network (not reachable from the internet)', { size: 13, weight: 700, fill: '#475569' }),
        arrow([330, 236, 260, 300]),
        arrow([390, 236, 460, 300]),
        text(360, 438, 'If Server 1 goes down, the load balancer sends all traffic to Server 2. Need more capacity? Add Server 3.', { size: 13.5, weight: 500, fill: '#475569', middle: false }),
      ],
    };
  },

  'scale-db-replication'() {
    return {
      w: 720,
      h: 350,
      title: 'Master–slave database replication',
      desc: 'Web servers send writes to the master database and reads to the slave replicas; the master copies every change to the slaves.',
      body: [
        box(250, 30, 220, 70, 'Web servers', { tone: 'service', icon: 'server', stack: true }),
        cyl(40, 200, 180, 120, 'Master DB', { sub: 'all writes' }),
        group(320, 180, 380, 150, 'Slave (replica) DBs: reads only', { tone: 'db' }),
        cyl(338, 214, 108, 100, 'Slave 1'),
        cyl(458, 214, 108, 100, 'Slave 2'),
        cyl(578, 214, 108, 100, 'Slave 3'),
        arrow([290, 100, 290, 150, 130, 150, 130, 200], { color: ORANGE, label: 'writes: INSERT / UPDATE / DELETE', at: 1, lx: 196 }),
        arrow([430, 100, 430, 150, 510, 150, 510, 180], { color: BLUE, label: 'reads: SELECT', at: 1, lx: 520, ly: 132 }),
        arrow([220, 262, 320, 262], { color: GREEN, dashed: true, label: 'replicate' }),
      ],
    };
  },

  'scale-db-failover'() {
    return {
      w: 760,
      h: 340,
      title: 'What happens when a database goes offline',
      desc: 'If a slave fails, reads move to another slave and the dead one is replaced. If the master fails, a slave is promoted to become the new master.',
      body: [
        group(10, 10, 360, 320, 'If a SLAVE fails', { tone: 'slate' }),
        cyl(36, 56, 130, 84, 'Master'),
        cyl(214, 48, 130, 76, 'Slave 1', { tone: 'bad' }),
        cross(279, 92, 16),
        cyl(214, 160, 130, 76, 'Slave 2'),
        arrow([166, 112, 214, 190], { color: GREEN, dashed: true }),
        box(36, 196, 130, 60, 'Web server', { tone: 'service' }),
        arrow([166, 226, 196, 226, 196, 206, 214, 206], { color: BLUE }),
        pill(122, 177, 'reads → Slave 2', { color: BLUE, size: 12.5 }),
        pill(190, 296, 'Replace the dead slave with a new one', { size: 13, color: '#334155' }),

        group(390, 10, 360, 320, 'If the MASTER fails', { tone: 'slate' }),
        cyl(416, 48, 130, 76, 'Master', { tone: 'bad' }),
        cross(481, 92, 16),
        cyl(416, 168, 130, 86, 'New master', { sub: 'was Slave 1' }),
        arrow([481, 124, 481, 168], { color: VIOLET, label: 'promote', lx: 437, ly: 146 }),
        cyl(600, 168, 126, 86, 'Slave 2'),
        arrow([546, 216, 600, 216], { color: GREEN, dashed: true }),
        box(600, 52, 126, 60, 'Web server', { tone: 'service' }),
        arrow([663, 112, 663, 140, 520, 140, 520, 168], { color: ORANGE }),
        pill(632, 140, 'writes', { color: ORANGE, size: 12.5 }),
        pill(570, 296, 'Run recovery scripts for missing data', { size: 13, color: '#334155' }),
      ],
    };
  },

  'scale-cache-flow'() {
    return {
      w: 720,
      h: 370,
      title: 'Read-through cache flow (cache-aside)',
      desc: 'A request first checks the cache. On a hit the value is returned fast; on a miss the app reads the database, saves the result in the cache with a TTL, then returns it.',
      body: [
        box(20, 150, 150, 64, 'Request', { tone: 'client', sub: 'get user 42' }),
        diamond(330, 182, 190, 112, 'In cache?'),
        box(500, 40, 200, 70, 'Return from cache', { tone: 'green', sub: 'cache hit (~1 ms)' }),
        box(235, 288, 190, 66, 'Read from DB', { tone: 'db', sub: 'cache miss (~10 ms)' }),
        box(500, 288, 200, 66, 'Save in cache', { tone: 'cache', sub: 'with a TTL' }),
        arrow([170, 182, 235, 182]),
        arrow([330, 126, 330, 75, 500, 75], { color: GREEN, label: 'Yes', at: 1 }),
        arrow([330, 238, 330, 288], { color: RED, label: 'No', lx: 355, ly: 262 }),
        arrow([425, 321, 500, 321]),
        arrow([600, 288, 600, 110], { label: 'return', lx: 600, ly: 200 }),
      ],
    };
  },

  'scale-cdn-flow'() {
    const s = seq({
      cols: [
        { x: 90, label: 'User A', tone: 'client' },
        { x: 260, label: 'User B', tone: 'client' },
        { x: 450, label: 'CDN edge', tone: 'cdn', sub: 'Mumbai' },
        { x: 630, label: 'Origin', tone: 'service', sub: 'web server / S3' },
      ],
      headW: 140,
      headH: 54,
      step: 40,
      msgs: [
        { from: 0, to: 2, label: '1. GET image.png', color: BLUE },
        { note: 'not in cache → miss', at: 2, tone: 'rose' },
        { from: 2, to: 3, label: '2. fetch image.png', color: ORANGE },
        { from: 3, to: 2, label: '3. image + TTL', color: ORANGE, dashed: true },
        { note: 'store a copy at the edge', at: 2, tone: 'amber' },
        { from: 2, to: 0, label: '4. image.png', color: BLUE, dashed: true },
        { divider: 'later, another user nearby' },
        { from: 1, to: 2, label: '5. GET image.png', color: GREEN },
        { note: 'in cache → hit', at: 2, tone: 'green' },
        { from: 2, to: 1, label: '6. image.png (fast, origin untouched)', color: GREEN, dashed: true },
      ],
    });
    return {
      w: 720,
      h: s.bottom + 12,
      title: 'How a CDN serves static files',
      desc: 'User A requests image.png; the edge misses, fetches it from the origin, caches it and returns it. User B later gets it straight from the edge cache.',
      body: [s.body],
    };
  },

  'scale-with-cache-cdn'() {
    return {
      w: 760,
      h: 520,
      title: 'Architecture with load balancer, cache, CDN and replicated database',
      desc: 'Users get static files from the CDN and send dynamic requests through the load balancer to web servers, which use a cache and a master–slave database.',
      body: [
        box(290, 20, 180, 70, 'Users', { tone: 'client', icon: 'user' }),
        box(40, 24, 150, 62, 'DNS', { tone: 'dns', icon: 'globe' }),
        box(570, 20, 170, 70, 'CDN', { tone: 'cdn', sub: 'JS · CSS · images' }),
        arrow([290, 55, 190, 55], { both: true }),
        arrow([470, 55, 570, 55], { color: '#0891b2', label: 'static' }),
        box(290, 140, 180, 60, 'Load balancer', { tone: 'lb' }),
        arrow([380, 90, 380, 140], { label: 'dynamic', lx: 425, ly: 115 }),
        group(200, 238, 360, 94, '', { tone: 'indigo' }),
        text(115, 285, 'Web tier\n(stateless)', { size: 13.5, weight: 700, fill: T.indigo.text }),
        box(224, 266, 146, 50, 'Server 1', { tone: 'service' }),
        box(390, 266, 146, 50, 'Server 2', { tone: 'service' }),
        arrow([350, 200, 297, 266]),
        arrow([410, 200, 463, 266]),
        group(40, 378, 680, 128, 'Data tier', { tone: 'db' }),
        box(64, 414, 160, 70, 'Cache', { tone: 'cache', icon: 'bolt' }),
        cyl(300, 404, 150, 90, 'Master DB', { sub: 'writes' }),
        cyl(540, 404, 150, 90, 'Slave DB', { sub: 'reads' }),
        arrow([280, 332, 144, 414], { color: ORANGE, label: 'cache', lx: 196, ly: 362 }),
        arrow([375, 332, 375, 404], { color: ORANGE, label: 'writes', lx: 375, ly: 362 }),
        arrow([480, 332, 615, 404], { color: BLUE, label: 'reads', lx: 560, ly: 362 }),
        arrow([450, 450, 540, 450], { color: GREEN, dashed: true, label: 'replicate', ly: 466, lx: 495 }),
      ],
    };
  },

  'scale-stateful-vs-stateless'() {
    const users = (x0) => [actor(x0 + 60, 40, 'User A'), actor(x0 + 180, 40, 'User B'), actor(x0 + 300, 40, 'User C')];
    return {
      w: 760,
      h: 420,
      title: 'Stateful versus stateless web tier',
      desc: 'Stateful: each user is pinned to the server holding their session. Stateless: any server can handle any user because sessions live in a shared store.',
      body: [
        group(10, 10, 360, 400, 'Stateful: session lives on one server', { tone: 'rose' }),
        users(10),
        box(25, 200, 100, 96, 'Server 1', { tone: 'service', sub: 'session A' }),
        box(140, 200, 100, 96, 'Server 2', { tone: 'service', sub: 'session B' }),
        box(255, 200, 100, 96, 'Server 3', { tone: 'service', sub: 'session C' }),
        arrow([70, 120, 75, 200], { color: RED }),
        arrow([190, 120, 190, 200], { color: RED }),
        arrow([310, 120, 305, 200], { color: RED }),
        text(190, 336, 'User A must always reach Server 1.\nIf Server 1 dies, User A is logged out.\nHard to add or remove servers.', { size: 13.5, weight: 500, fill: '#881337', lh: 1.45 }),

        group(390, 10, 360, 400, 'Stateless: session in a shared store', { tone: 'green' }),
        users(390),
        box(420, 196, 300, 64, 'Web servers', { tone: 'service', sub: 'any server, any user · autoscaling', stack: true }),
        arrow([450, 120, 500, 196], { color: GREEN }),
        arrow([570, 120, 570, 196], { color: GREEN }),
        arrow([690, 120, 640, 196], { color: GREEN }),
        cyl(480, 296, 180, 86, 'Session store', { sub: 'Redis / NoSQL' }),
        arrow([570, 260, 570, 296], { both: true, color: GREEN }),
      ],
    };
  },

  'scale-multi-dc'() {
    const dc = (x, label, mirror) => {
      const a = mirror ? x + 190 : x + 20;
      const b = mirror ? x + 20 : x + 190;
      return [
        group(x, 240, 330, 196, label, { tone: 'slate' }),
        box(a, 278, 120, 50, 'Load balancer', { tone: 'lb', size: 14.5 }),
        box(b, 278, 120, 50, 'Web servers', { tone: 'service', size: 14.5 }),
        box(a, 356, 120, 60, 'Cache', { tone: 'cache', size: 14.5 }),
        cyl(b, 350, 120, 70, 'Database', { size: 14.5 }),
        arrow(mirror ? [a, 303, b + 120, 303] : [a + 120, 303, b, 303]),
        arrow(mirror ? [b + 60, 328, b + 60, 350] : [b + 60, 328, b + 60, 350]),
        arrow(mirror ? [b + 120, 316, a + 30, 356] : [b, 316, a + 90, 356]),
      ];
    };
    return {
      w: 760,
      h: 480,
      title: 'Two data centers behind GeoDNS',
      desc: 'GeoDNS routes each user to the nearest data center; each data center has its own load balancer, web servers, cache and database, and databases replicate asynchronously.',
      body: [
        box(300, 20, 160, 64, 'Users', { tone: 'client', icon: 'user' }),
        box(290, 124, 180, 62, 'GeoDNS', { tone: 'dns', sub: 'route by user location' }),
        arrow([380, 84, 380, 124]),
        dc(30, 'Data center 1: US-East', false),
        dc(400, 'Data center 2: US-West', true),
        arrow([330, 186, 230, 240], { color: BLUE, label: 'x% of users', lx: 250, ly: 208 }),
        arrow([430, 186, 530, 240], { color: BLUE, label: '(100 − x)%', lx: 512, ly: 208 }),
        arrow([340, 385, 420, 385], { both: true, color: GREEN, dashed: true }),
        pill(380, 458, 'async DB replication between data centers', { color: GREEN, size: 13 }),
      ],
    };
  },

  'scale-message-queue'() {
    return {
      w: 720,
      h: 230,
      title: 'Message queue between producers and consumers',
      desc: 'Producers publish messages to the queue and move on; consumers pull messages when they are ready. Each side scales on its own.',
      body: [
        box(20, 50, 160, 84, 'Producers', { tone: 'service', sub: 'e.g. web servers', stack: true }),
        queueShape(260, 56, 200, 72, { slots: 4, labels: ['m4', 'm3', 'm2', 'm1'], label: 'Message queue' }),
        box(540, 50, 160, 84, 'Consumers', { tone: 'green', sub: 'e.g. workers', stack: true }),
        arrow([180, 92, 260, 92], { color: VIOLET, label: 'publish', ly: 74 }),
        arrow([460, 92, 540, 92], { color: VIOLET, label: 'consume', ly: 74 }),
        text(360, 182, 'The producer does not wait for the consumer. If consumers are slow or down,\nmessages wait safely in the queue. Add consumers when the queue grows.', {
          size: 14,
          weight: 500,
          fill: '#475569',
          lh: 1.45,
        }),
      ],
    };
  },

  'scale-sharding'() {
    const shards = [
      ['Shard 0', 'user_id 0, 4, 8 …'],
      ['Shard 1', 'user_id 1, 5, 9 …'],
      ['Shard 2', 'user_id 2, 6, 10 …'],
      ['Shard 3', 'user_id 3, 7, 11 …'],
    ];
    const body = [box(250, 20, 240, 70, 'Shard = user_id % 4', { tone: 'service', sub: 'sharding key: user_id' })];
    shards.forEach(([l, s], i) => {
      const x = 22 + i * 180;
      body.push(cyl(x, 190, 156, 110, l, { sub: s, tone: i === 2 ? 'amber' : 'db' }));
      body.push(arrow([370, 90, x + 78, 190], { color: i === 2 ? ORANGE : LINE }));
    });
    body.push(pill(370, 140, 'user_id 10 → 10 % 4 = 2 → Shard 2', { size: 13.5, color: ORANGE, border: '#fdba74' }));
    body.push(
      text(370, 340, 'Each shard holds a different slice of the data, so reads and writes spread across servers.\nWatch out for: hot keys (celebrities), resharding when a shard fills up, and cross-shard joins.', {
        size: 13.5,
        weight: 500,
        fill: '#475569',
        lh: 1.5,
      }),
    );
    return { w: 740, h: 380, title: 'Database sharding by user_id', desc: 'A hash function user_id % 4 sends each user to one of four database shards.', body };
  },

  'scale-final-architecture'() {
    return {
      w: 900,
      h: 690,
      title: 'Architecture that scales to millions of users',
      desc: 'Users, DNS and CDN at the top; a load balancer in front of stateless autoscaling web servers; cache, sharded databases, a message queue with workers, and logging, metrics and automation tools; a second data center mirrors the first.',
      body: [
        box(360, 20, 180, 66, 'Users', { tone: 'client', icon: 'user' }),
        box(110, 22, 150, 62, 'DNS', { tone: 'dns', icon: 'globe' }),
        box(640, 20, 170, 66, 'CDN', { tone: 'cdn', sub: 'static assets' }),
        arrow([360, 53, 260, 53], { both: true }),
        arrow([540, 53, 640, 53], { color: '#0891b2' }),
        box(360, 128, 180, 56, 'Load balancer', { tone: 'lb' }),
        arrow([450, 86, 450, 128]),
        group(40, 216, 820, 370, 'Data center 1', { tone: 'slate' }),
        box(330, 252, 240, 66, 'Web servers', { tone: 'service', sub: 'stateless · autoscaling', stack: true }),
        arrow([450, 184, 450, 244]),
        box(70, 254, 170, 64, 'Cache', { tone: 'cache', icon: 'bolt' }),
        arrow([330, 286, 240, 286], { both: true, color: ORANGE }),
        box(650, 246, 180, 170, 'Tools', { tone: 'slate', sub: 'Logging\nMetrics\nMonitoring\nCI/CD automation', subSize: 14 }),
        arrow([570, 286, 650, 286], { dashed: true }),
        group(60, 372, 330, 196, 'Databases: sharded + replicated', { tone: 'db' }),
        cyl(80, 412, 140, 132, 'Shard 1', { sub: 'master + replicas' }),
        cyl(232, 412, 140, 132, 'Shard 2', { sub: 'master + replicas' }),
        arrow([390, 318, 390, 345, 225, 345, 225, 372], { label: 'read / write', at: 1 }),
        queueShape(440, 396, 170, 60, { slots: 3 }),
        text(622, 432, 'Message\nqueue', { size: 14.5, weight: 700, fill: T.violet.text, anchor: 'start' }),
        arrow([525, 318, 525, 396], { color: VIOLET, label: 'publish', lx: 562, ly: 352 }),
        box(450, 500, 150, 60, 'Workers', { tone: 'green', sub: 'async jobs', stack: true }),
        arrow([525, 456, 525, 500], { color: VIOLET }),
        arrow([450, 530, 390, 530], { color: GREEN }),
        group(40, 606, 820, 66, '', { tone: 'slate' }),
        text(450, 639, 'Data center 2: identical copy. GeoDNS sends users to the nearest DC; databases replicate asynchronously.', { size: 14, weight: 600, fill: '#334155' }),
      ],
    };
  },

  'vertical-vs-horizontal'() {
    return {
      w: 760,
      h: 380,
      title: 'Vertical scaling versus horizontal scaling',
      desc: 'Vertical scaling replaces a small server with a bigger one. Horizontal scaling adds more servers behind a load balancer.',
      body: [
        group(10, 10, 360, 360, 'Vertical scaling (scale up)', { tone: 'amber' }),
        box(40, 150, 90, 80, 'Server', { tone: 'service', sub: '4 CPU\n16 GB', size: 15 }),
        box(200, 90, 140, 200, 'Bigger server', { tone: 'service', sub: '32 CPU\n256 GB RAM\nfaster disk', size: 15 }),
        arrow([130, 190, 200, 190], { color: ORANGE, label: 'upgrade', ly: 172 }),
        text(190, 326, '✓ Simple, no code change\n✗ Hard hardware limit · single point of failure', { size: 13.5, weight: 550, fill: '#78350f', lh: 1.5 }),

        group(390, 10, 360, 360, 'Horizontal scaling (scale out)', { tone: 'green' }),
        box(490, 50, 160, 56, 'Load balancer', { tone: 'lb' }),
        box(410, 170, 100, 70, 'Server 1', { tone: 'service', size: 15 }),
        box(520, 170, 100, 70, 'Server 2', { tone: 'service', size: 15 }),
        box(630, 170, 100, 70, 'Server 3', { tone: 'service', size: 15, dashed: true, sub: '+ add more' }),
        arrow([530, 106, 460, 170]),
        arrow([570, 106, 570, 170]),
        arrow([610, 106, 680, 170], { dashed: true }),
        text(570, 326, '✓ Near-unlimited growth · survives server failures\n✗ Needs load balancing, stateless apps, data sync', { size: 13.5, weight: 550, fill: '#065f46', lh: 1.5 }),
      ],
    };
  },

  'performance-vs-scalability'() {
    const X0 = 90;
    const Y0 = 330;
    const W = 560;
    const H = 270;
    const curve = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${X0 + x * W},${Y0 - y * H}`).join(' ');
    return {
      w: 760,
      h: 420,
      title: 'Performance problem versus scalability problem',
      desc: 'Response time against number of users. A performance problem is slow even for one user; a scalability problem is fast for one user but slows down as load grows; a good system stays fast.',
      body: [
        `<path d="M${X0},${Y0 - H - 10} V${Y0} H${X0 + W + 20}" fill="none" stroke="#334155" stroke-width="2"/>`,
        text(X0 + W / 2, Y0 + 36, 'Number of users (load) →', { size: 14.5, weight: 650, fill: '#334155' }),
        `<text x="34" y="${Y0 - H / 2}" font-size="14.5" font-weight="650" fill="#334155" text-anchor="middle" transform="rotate(-90 34 ${Y0 - H / 2})">Response time →</text>`,
        `<path d="${curve([
          [0, 0.72],
          [1, 0.78],
        ])}" fill="none" stroke="${RED}" stroke-width="3.5"/>`,
        `<path d="M${X0},${Y0 - 0.12 * H} C${X0 + 0.45 * W},${Y0 - 0.14 * H} ${X0 + 0.62 * W},${Y0 - 0.2 * H} ${X0 + 0.9 * W},${Y0 - 0.98 * H}" fill="none" stroke="${ORANGE}" stroke-width="3.5"/>`,
        `<path d="${curve([
          [0, 0.1],
          [1, 0.16],
        ])}" fill="none" stroke="${GREEN}" stroke-width="3.5"/>`,
        pill(X0 + 0.25 * W, Y0 - 0.72 * H - 22, 'Performance problem: slow even for 1 user', { color: RED, border: '#fda4af', size: 13 }),
        pill(X0 + 0.42 * W, Y0 - 0.46 * H, 'Scalability problem:\nfast for 1 user, slow under load', { color: ORANGE, border: '#fdba74', size: 13 }),
        pill(X0 + 0.7 * W, Y0 - 0.16 * H + 24, 'Goal: fast AND stays fast as users grow', { color: GREEN, border: '#6ee7b7', size: 13 }),
        text(380, 402, 'Fix performance with better code, queries, indexes and caching. Fix scalability by adding resources.', { size: 13.5, weight: 500, fill: '#475569' }),
      ],
    };
  },

  'building-blocks-map'() {
    return {
      w: 900,
      h: 610,
      title: 'Map of system design building blocks',
      desc: 'Where each building block sits in a typical architecture: DNS, CDN, rate limiter and load balancer at the edge; services; cache, databases, key-value store, blob store and search for data; queues, pub-sub and task scheduler for async work; sequencer, monitoring and logging across everything.',
      body: [
        box(370, 18, 160, 62, 'Clients', { tone: 'client', icon: 'user' }),
        box(110, 18, 160, 62, 'DNS', { tone: 'dns', sub: 'name → IP' }),
        box(630, 18, 160, 62, 'CDN', { tone: 'cdn', sub: 'static content' }),
        arrow([370, 49, 270, 49], { both: true }),
        arrow([530, 49, 630, 49]),
        group(110, 108, 680, 76, 'Edge', { tone: 'teal' }),
        box(200, 124, 210, 48, 'Rate limiter', { tone: 'rose', size: 15 }),
        box(490, 124, 210, 48, 'Load balancer', { tone: 'lb', size: 15 }),
        arrow([450, 80, 450, 108]),
        arrow([410, 148, 490, 148]),
        group(110, 210, 680, 90, 'Application services (stateless)', { tone: 'indigo' }),
        box(140, 236, 190, 50, 'Service A', { tone: 'service', size: 15 }),
        box(355, 236, 190, 50, 'Service B', { tone: 'service', size: 15 }),
        box(570, 236, 190, 50, 'Sequencer', { tone: 'service', size: 15, sub: 'unique IDs', subSize: 12 }),
        arrow([450, 184, 450, 210]),
        group(20, 330, 520, 160, 'Data', { tone: 'db' }),
        box(40, 362, 150, 54, 'Distributed cache', { tone: 'cache', size: 14 }),
        cyl(205, 356, 150, 64, 'Database', { size: 14.5, sub: 'SQL / NoSQL' }),
        box(370, 362, 150, 54, 'Key-value store', { tone: 'db', size: 14 }),
        box(40, 428, 150, 50, 'Blob store', { tone: 'db', size: 14, sub: 'images · video', subSize: 12 }),
        box(205, 428, 150, 50, 'Distributed search', { tone: 'db', size: 14 }),
        arrow([300, 300, 300, 330]),
        group(560, 330, 320, 160, 'Async work', { tone: 'violet' }),
        box(580, 362, 135, 54, 'Message queue', { tone: 'queue', size: 14 }),
        box(728, 362, 135, 54, 'Pub-sub', { tone: 'queue', size: 14 }),
        box(580, 428, 283, 50, 'Distributed task scheduler', { tone: 'queue', size: 14 }),
        arrow([660, 300, 660, 330]),
        group(20, 516, 860, 76, 'Across everything', { tone: 'slate' }),
        box(160, 536, 260, 44, 'Monitoring and alerting', { tone: 'slate', size: 14.5 }),
        box(480, 536, 260, 44, 'Distributed logging', { tone: 'slate', size: 14.5 }),
      ],
    };
  },

  'cap-triangle'() {
    const A = [380, 60];
    const B = [140, 400];
    const C = [620, 400];
    const node = ([x, y], l, s, tn) => [`<circle cx="${x}" cy="${y}" r="46" fill="${T[tn].fill}" stroke="${T[tn].stroke}" stroke-width="2.5"/>`, text(x, y - 7, l, { size: 26, weight: 800, fill: T[tn].text }), text(x, y + 17, s, { size: 12.5, weight: 600, fill: T[tn].text })];
    return {
      w: 760,
      h: 500,
      title: 'CAP theorem triangle',
      desc: 'Consistency, Availability and Partition tolerance at the corners. CP systems: MongoDB, HBase, Spanner. AP systems: Cassandra, DynamoDB, CouchDB. CA only exists without network partitions, such as a single-node relational database.',
      body: [
        `<path d="M${A} L${B} L${C} Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>`,
        node(A, 'C', 'Consistency', 'blue'),
        node(B, 'A', 'Availability', 'green'),
        node(C, 'P', 'Partition', 'amber'),
        text(140, 464, 'every request gets a reply', { size: 12.5, weight: 500, fill: '#475569' }),
        text(440, 40, 'every read sees\nthe latest write', { size: 12.5, weight: 500, fill: '#475569', anchor: 'start' }),
        text(620, 464, 'works despite network splits', { size: 12.5, weight: 500, fill: '#475569' }),
        pill(212, 228, 'CA\nsingle-node SQL DB\n(no partitions)', { size: 13, color: '#475569', bg: '#ffffff', border: '#cbd5e1' }),
        pill(548, 228, 'CP\nMongoDB · HBase\nGoogle Spanner', { size: 13, color: '#1e3a8a', bg: '#eff6ff', border: '#93c5fd' }),
        pill(380, 400, 'AP\nCassandra · DynamoDB · CouchDB', { size: 13, color: '#065f46', bg: '#ecfdf5', border: '#6ee7b7' }),
        text(380, 492, 'Networks always fail eventually, so P is a must. The real choice is C or A during a partition.', { size: 13.5, weight: 600, fill: '#334155', middle: false }),
      ],
    };
  },

  'cap-partition'() {
    return {
      w: 760,
      h: 420,
      title: 'Network partition: choose consistency or availability',
      desc: 'Node n3 is cut off from n1 and n2. A CP system rejects writes until the partition heals; an AP system keeps accepting writes and reconciles later.',
      body: [
        cyl(80, 40, 120, 80, 'n1'),
        cyl(80, 170, 120, 80, 'n2'),
        cyl(520, 100, 120, 80, 'n3', { tone: 'amber' }),
        arrow([140, 120, 140, 170], { both: true, color: GREEN }),
        `<path d="M200,80 L330,115" stroke="${GREEN}" stroke-width="2"/>`,
        `<path d="M390,130 L520,140" stroke="${GREEN}" stroke-width="2"/>`,
        `<path d="M200,210 L330,175" stroke="${GREEN}" stroke-width="2"/>`,
        `<path d="M360,40 L345,95 L375,135 L350,190 L362,240" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
        pill(362, 262, 'network partition', { color: RED, border: '#fda4af', size: 13 }),
        box(30, 290, 340, 110, '', { tone: 'blue' }),
        text(200, 316, 'Choose Consistency (CP)', { size: 16, weight: 750, fill: '#1e3a8a' }),
        text(200, 356, 'Block writes on n1/n2 until n3 is back.\nNo stale data, but users see errors.\nBanking, bookings, inventory.', { size: 13.5, weight: 500, fill: '#334155', lh: 1.4 }),
        box(390, 290, 340, 110, '', { tone: 'green' }),
        text(560, 316, 'Choose Availability (AP)', { size: 16, weight: 750, fill: '#065f46' }),
        text(560, 356, 'Keep accepting reads and writes everywhere.\nSome reads may be stale; sync after healing.\nFeeds, likes, shopping carts.', { size: 13.5, weight: 500, fill: '#334155', lh: 1.4 }),
      ],
    };
  },
};
