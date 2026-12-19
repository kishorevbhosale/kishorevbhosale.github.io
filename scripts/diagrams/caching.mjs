import { T, arrow, box, cross, cyl, group, markerId, pill, text, LINE } from './lib.mjs';

const GREEN = '#059669';
const RED = '#e11d48';
const ORANGE = '#ea580c';
const BLUE = '#2563eb';
const note = (x, y, s, o = {}) => text(x, y, s, { size: 13.5, weight: 500, fill: '#475569', lh: 1.45, ...o });

export default {
  'cache-layers'() {
    const rows = [
      ['Browser / app cache', 'HTTP cache headers, local storage', '0 ms: on the device', 'client'],
      ['CDN edge', 'static files near the user', '~10–30 ms', 'cdn'],
      ['App in-memory cache', 'per-server (e.g. Caffeine, Guava)', '< 0.1 ms, not shared', 'service'],
      ['Distributed cache', 'Redis / Memcached cluster, shared', '~0.5–1 ms', 'cache'],
      ['Database', 'buffer pool in RAM, then disk', '~5–20 ms', 'db'],
    ];
    const body = [];
    rows.forEach(([l, s, lat, tn], i) => {
      const y = 20 + i * 84;
      body.push(box(20, y, 460, 64, '', { tone: tn }));
      body.push(text(40, y + 27, l, { size: 16, weight: 700, fill: T[{ client: 'blue', cdn: 'cyan', service: 'indigo', cache: 'orange', db: 'green' }[tn]].text, anchor: 'start', middle: false }));
      body.push(text(40, y + 49, s, { size: 13.5, weight: 500, fill: '#475569', anchor: 'start', middle: false }));
      body.push(pill(590, y + 32, lat, { size: 13, color: '#334155' }));
      if (i < rows.length - 1) body.push(arrow([250, y + 64, 250, y + 84], { color: LINE }));
    });
    body.push(text(350, 448, 'A request stops at the first layer that has the data (a hit); misses fall through to the next layer.', { size: 13, weight: 500, fill: '#475569', middle: false }));
    return { w: 700, h: 462, title: 'Caching at every layer', desc: 'Browser cache, CDN, application in-memory cache, distributed cache and database buffer pool, from fastest to slowest.', body };
  },

  'cache-write-policies'() {
    const panel = (x, title, tn, parts, pros) => [group(x, 10, 240, 380, title, { tone: tn, align: 'middle', size: 15 }), ...parts, note(x + 120, 330, pros, { size: 12.5 })];
    const app = (x) => box(x + 70, 50, 100, 48, 'App', { tone: 'service', size: 15 });
    const cache = (x) => box(x + 16, 170, 96, 60, 'Cache', { tone: 'cache', size: 15 });
    const db = (x) => cyl(x + 128, 164, 96, 72, 'DB', { size: 15 });
    return {
      w: 760,
      h: 400,
      title: 'Cache write policies: write-through, write-around, write-back',
      desc: 'Write-through writes cache and database together. Write-around writes only the database and fills the cache on a later read. Write-back writes the cache first and flushes to the database later.',
      body: [
        panel(10, 'Write-through', 'green', [
          app(10),
          cache(10),
          db(10),
          arrow([90, 98, 70, 170], { color: BLUE, label: '1 write', lx: 58, ly: 132, labelSize: 12 }),
          arrow([122, 200, 138, 200], { color: BLUE }),
          pill(130, 262, '2 same request writes DB', { size: 11.5, color: BLUE }),
        ], '✓ Cache always fresh\n✗ Slower writes (two stores)\nGood for: profiles, balances'),
        panel(263, 'Write-around', 'blue', [
          app(263),
          cache(263),
          db(263),
          arrow([363, 98, 439, 164], { color: BLUE, label: '1 write DB only', lx: 420, ly: 126, labelSize: 12 }),
          arrow([391, 216, 375, 216], { color: ORANGE, dashed: true }),
          pill(383, 262, 'filled later on a read miss', { size: 11.5, color: ORANGE }),
        ], '✓ Cache not flooded with\nwrite-once data\n✗ First read is a miss'),
        panel(516, 'Write-back', 'amber', [
          app(516),
          cache(516),
          db(516),
          arrow([596, 98, 576, 170], { color: BLUE, label: '1 write + ack', lx: 562, ly: 132, labelSize: 12 }),
          arrow([628, 200, 644, 200], { color: ORANGE, dashed: true }),
          pill(636, 262, '2 flushed later in batches', { size: 11.5, color: ORANGE }),
        ], '✓ Fastest writes\n✗ Data lost if cache dies\nGood for: counters, analytics'),
      ],
    };
  },

  'lru-eviction'() {
    const steps = [
      ['put A', ['A', '', ''], null],
      ['put B', ['B', 'A', ''], null],
      ['put C', ['C', 'B', 'A'], null],
      ['get A', ['A', 'C', 'B'], 'A used → moves to front'],
      ['put D', ['D', 'A', 'C'], 'full → B evicted (least recent)'],
    ];
    const body = [
      text(190, 24, 'most recent', { size: 13, weight: 700, fill: GREEN, middle: false }),
      text(430, 24, 'least recent', { size: 13, weight: 700, fill: RED, middle: false }),
      arrow([250, 20, 370, 20], { color: '#94a3b8' }),
    ];
    steps.forEach(([op, slots, msg], i) => {
      const y = 44 + i * 60;
      body.push(pill(60, y + 22, op, { size: 14, color: '#1e293b', bg: '#f1f5f9', border: '#cbd5e1' }));
      slots.forEach((s, j) => {
        const x = 130 + j * 120;
        const fresh = j === 0 && s;
        body.push(box(x, y, 100, 44, s || '·', { tone: s ? (fresh ? 'green' : 'cache') : 'slate', size: 17 }));
      });
      if (op === 'put D') {
        body.push(box(500, y, 60, 44, 'B', { tone: 'bad', size: 17, dashed: true }));
      }
      if (msg) body.push(text(op === 'put D' ? 580 : 500, y + 22, msg, { size: 13, weight: 600, fill: op === 'put D' ? RED : '#475569', anchor: 'start' }));
    });
    body.push(note(380, 362, 'Cache capacity = 3. Every read or write moves the key to the front; the back item is evicted when full.', { size: 13 }));
    return { w: 780, h: 380, title: 'LRU eviction step by step', desc: 'A cache of size three: after put A, B, C and get A, adding D evicts B because it is the least recently used.', body };
  },

  'lru-internals'() {
    const rows = [
      ['k2', 'node @ v2'],
      ['k4', 'node @ v4'],
      ['k1', 'node @ v1'],
      ['k3', 'node @ v3'],
    ];
    const nodeX = { k3: 200, k1: 340, k4: 480, k2: 620 };
    const body = [text(105, 30, 'Hash map: key → node', { size: 14, weight: 700, fill: '#1e293b', middle: false })];
    body.push(`<rect x="20" y="42" width="170" height="168" rx="10" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/>`);
    rows.forEach(([k, p], i) => {
      const y = 42 + i * 42;
      if (i) body.push(`<path d="M20,${y} H190" stroke="#e2e8f0"/>`);
      body.push(text(48, y + 21, k, { size: 15, weight: 700, fill: T.indigo.text }));
      body.push(text(130, y + 21, p, { size: 12.5, weight: 500, fill: '#475569', mono: true }));
      const cx = nodeX[k] + 55;
      body.push(arrow([190, y + 21, cx, y + 21, cx, 262], { color: '#94a3b8', width: 1.6 }));
    });
    ['k3', 'k1', 'k4', 'k2'].forEach((k, i) => {
      const x = nodeX[k];
      body.push(box(x, 262, 110, 52, `${k} : v${k[1]}`, { tone: i === 0 ? 'green' : i === 3 ? 'bad' : 'cache', size: 15 }));
      if (i < 3) body.push(arrow([x + 110, 288, x + 140, 288], { both: true, color: '#475569', width: 1.6 }));
    });
    body.push(arrow([255, 350, 255, 318], { color: GREEN }));
    body.push(text(255, 368, 'Head: most recently used', { size: 13, weight: 700, fill: GREEN, middle: false }));
    body.push(arrow([675, 350, 675, 318], { color: RED }));
    body.push(text(675, 368, 'Tail: evict from here', { size: 13, weight: 700, fill: RED, middle: false }));
    body.push(note(395, 410, 'get: find the node via the map, move it to the head · put: insert at the head\nfull: remove the tail node and its map entry → every operation is O(1)', { size: 13 }));
    return { w: 790, h: 440, title: 'LRU cache internals: hash map plus doubly linked list', desc: 'A hash map points each key to a node in a doubly linked list ordered from most recently used at the head to least recently used at the tail.', body };
  },

  'consistent-hashing'() {
    const cx = 230;
    const cy = 220;
    const r = 160;
    const pt = (deg, rr = r) => [cx + rr * Math.sin((deg * Math.PI) / 180), cy - rr * Math.cos((deg * Math.PI) / 180)];
    const servers = [
      [30, 'A', 'blue'],
      [150, 'B', 'green'],
      [270, 'C', 'violet'],
    ];
    const keys = [
      [0, 'k1', 'blue'],
      [80, 'k2', 'green'],
      [120, 'k3', 'green'],
      [195, 'k4', 'violet'],
      [240, 'k5', 'violet'],
      [320, 'k6', 'blue'],
    ];
    const body = [`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#cbd5e1" stroke-width="10"/>`];
    body.push(`<path d="M${cx + 40},${cy - r - 26} A${r + 26},${r + 26} 0 0 1 ${pt(40, r + 26).join(',')}" fill="none" stroke="#94a3b8" stroke-width="1.8" marker-end="url(#${markerId('#94a3b8')})"/>`);
    body.push(text(cx + 70, 22, 'clockwise', { size: 12, weight: 600, fill: '#64748b', middle: false }));
    keys.forEach(([d, k, tn]) => {
      const [x, y] = pt(d);
      const [lx, ly] = pt(d, r - 30);
      body.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="${T[tn].fill}" stroke="${T[tn].stroke}" stroke-width="2"${k === 'k4' ? ' stroke-dasharray="3 2"' : ''}/>`);
      body.push(text(lx, ly, k, { size: 13, weight: 700, fill: T[tn].text }));
    });
    servers.forEach(([d, l, tn]) => {
      const [x, y] = pt(d);
      body.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="24" fill="${T[tn].stroke}"/>`);
      body.push(text(x, y, l, { size: 18, weight: 800, fill: '#fff' }));
    });
    const [dx, dy] = pt(215);
    body.push(`<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="24" fill="#fff" stroke="${ORANGE}" stroke-width="2.5" stroke-dasharray="5 4"/>`);
    body.push(text(dx, dy, 'D', { size: 18, weight: 800, fill: ORANGE }));
    body.push(pill(dx - 10, dy + 42, 'new server D', { size: 12, color: ORANGE, border: '#fdba74' }));
    body.push(text(cx, cy - 8, 'hash ring', { size: 15, weight: 700, fill: '#334155' }));
    body.push(text(cx, cy + 14, '0 … 2³² − 1', { size: 12.5, weight: 500, fill: '#64748b' }));
    const bx = 440;
    body.push(box(bx, 20, 310, 400, '', { tone: 'slate', fill: '#fff' }));
    body.push(
      text(
        bx + 18,
        60,
        'How it works',
        { size: 15, weight: 750, fill: '#1e293b', anchor: 'start', middle: false },
      ),
    );
    body.push(
      text(
        bx + 18,
        88,
        '1. Hash servers onto a ring.\n2. Hash each key onto the same ring.\n3. Walk clockwise: the first server\n    you meet owns the key.\n\n    k1, k6 → A\n    k2, k3 → B\n    k4, k5 → C',
        { size: 13, weight: 500, fill: '#334155', anchor: 'start', middle: false, lh: 1.5 },
      ),
    );
    body.push(text(bx + 18, 262, 'Add server D', { size: 15, weight: 750, fill: ORANGE, anchor: 'start', middle: false }));
    body.push(
      text(bx + 18, 290, 'Only k4 (between B and D) moves to D.\nEvery other key stays put.\n\nWith hash(key) % N, adding one server\nreshuffles almost every key.\nVirtual nodes spread load evenly.', {
        size: 13,
        weight: 500,
        fill: '#334155',
        anchor: 'start',
        middle: false,
        lh: 1.5,
      }),
    );
    return { w: 770, h: 430, title: 'Consistent hashing ring', desc: 'Servers A, B and C and keys k1 to k6 sit on a hash ring; each key belongs to the next server clockwise. Adding server D only moves key k4.', body };
  },

  'distributed-cache-hld'() {
    const app = (x) => box(x, 214, 180, 60, 'App server', { tone: 'service', sub: 'cache client (hash ring)', subSize: 12.5 });
    const shard = (x, n) => [
      box(x, 372, 190, 96, '', { tone: 'cache' }),
      text(x + 95, 392, `Shard ${n}`, { size: 14.5, weight: 700, fill: T.orange.text }),
      box(x + 12, 410, 76, 44, 'Primary', { tone: 'orange', size: 12.5, fill: '#ffedd5' }),
      box(x + 102, 410, 76, 44, '2 replicas', { tone: 'orange', size: 12.5, stack: false }),
    ];
    return {
      w: 860,
      h: 600,
      title: 'High-level design of a distributed cache',
      desc: 'Clients go through a load balancer to application servers; each has a cache client that uses consistent hashing to pick a cache shard; each shard has a primary and replicas; a configuration service tracks healthy servers; misses go to the database.',
      body: [
        box(330, 16, 200, 56, 'Clients', { tone: 'client', icon: 'user', size: 15 }),
        box(330, 104, 200, 50, 'Load balancer', { tone: 'lb', size: 15 }),
        arrow([430, 72, 430, 104]),
        group(110, 184, 620, 106, '', { tone: 'indigo' }),
        app(130),
        app(330),
        app(530),
        arrow([430, 154, 430, 214]),
        group(40, 334, 640, 150, 'Cache cluster (sharded)', { tone: 'orange' }),
        ...shard(60, 1),
        ...shard(265, 2),
        ...shard(470, 3),
        arrow([220, 274, 155, 372], { color: ORANGE }),
        arrow([420, 274, 360, 372], { color: ORANGE }),
        arrow([620, 274, 565, 372], { color: ORANGE }),
        box(710, 330, 130, 86, 'Config service', { tone: 'slate', sub: 'ZooKeeper / etcd', size: 14.5, subSize: 12 }),
        arrow([775, 330, 775, 250, 730, 250], { dashed: true, label: 'live server list', lx: 790, ly: 300, labelSize: 12 }),
        arrow([710, 400, 680, 400], { dashed: true }),
        pill(775, 440, 'health checks', { size: 12 }),
        box(710, 480, 130, 56, 'Monitoring', { tone: 'slate', sub: 'hit ratio · latency', size: 14, subSize: 11.5 }),
        cyl(260, 516, 200, 70, 'Database', { sub: 'source of truth' }),
        arrow([360, 484, 360, 516], { color: BLUE, label: 'miss → read DB', lx: 445, ly: 500, labelSize: 12 }),
      ],
    };
  },
};
