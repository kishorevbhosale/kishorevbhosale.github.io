import { T, actor, arrow, badge, box, cyl, diamond, group, pill, queueShape, seq, text } from './lib.mjs';

const GREEN = '#059669';
const RED = '#e11d48';
const VIOLET = '#7c3aed';
const ORANGE = '#ea580c';
const BLUE = '#2563eb';
const CYAN = '#0891b2';
const note = (x, y, s, o = {}) => text(x, y, s, { size: 13.5, weight: 500, fill: '#475569', lh: 1.45, ...o });
const left = (x, y, s, o = {}) => text(x, y, s, { size: 13, weight: 500, fill: '#334155', anchor: 'start', middle: false, lh: 1.5, ...o });

export default {
  'url-shortener-hld'() {
    return {
      w: 860,
      h: 410,
      title: 'URL shortener high-level design',
      desc: 'Clients go through a load balancer to stateless application servers. Servers check a Redis cache, fall back to a key-value database, and send click events asynchronously to an analytics service.',
      body: [
        box(20, 165, 120, 84, 'Client', { tone: 'client', icon: 'user' }),
        box(175, 182, 130, 50, 'Load balancer', { tone: 'lb', size: 14.5 }),
        box(355, 167, 175, 80, 'App servers', { tone: 'service', sub: 'stateless · shorten\n+ redirect', stack: true, subSize: 12.5 }),
        box(620, 34, 220, 64, 'Cache (Redis)', { tone: 'cache', sub: 'popular short codes' }),
        cyl(630, 165, 200, 86, 'Key-value DB', { sub: 'DynamoDB / Cassandra' }),
        box(620, 316, 220, 64, 'Analytics service', { tone: 'queue', sub: 'clicks via Kafka (async)' }),
        arrow([140, 207, 175, 207]),
        arrow([305, 207, 355, 207]),
        arrow([470, 167, 470, 66, 620, 66], { color: ORANGE, label: '1 lookup', lx: 550, ly: 66 }),
        arrow([530, 208, 630, 208], { color: GREEN, label: '2 miss / write', lx: 578, ly: 186 }),
        arrow([530, 232, 598, 232, 598, 348, 620, 348], { color: VIOLET, dashed: true, label: 'click event', lx: 598, ly: 296 }),
        left(20, 312, 'Shorten:', { weight: 750, fill: BLUE }),
        left(90, 312, 'POST /api/v1/shorten → hash + base62 → save'),
        left(20, 340, 'Redirect:', { weight: 750, fill: GREEN }),
        left(90, 340, 'GET /{code} → cache → DB on miss → HTTP 302'),
        left(20, 368, 'Reads ≫ writes (≈100:1), so the cache does most of the work.', { fill: '#64748b' }),
      ],
    };
  },

  'url-shortener-encoding'() {
    const steps = [
      ['Long URL', 'example.com/some/\nvery/long/url', 'client'],
      ['SHA-256', '64 hex chars\nb7e23e62ec2a…', 'service'],
      ['Keep 8 hex', 'b7e23e62', 'service'],
      ['To base 10', '3,085,057,634', 'service'],
      ['To base 62', '3MmaQ6\n[0-9 A-Z a-z]', 'amber'],
      ['Save + check', 'code exists?\nre-hash with salt', 'db'],
    ];
    const body = [];
    steps.forEach(([l, s, tn], i) => {
      const x = 14 + i * 142;
      body.push(box(x, 30, 120, 96, l, { tone: tn, sub: s, size: 14.5, subSize: 12 }));
      body.push(badge(x + 14, 30, i + 1, { r: 11 }));
      if (i < steps.length - 1) body.push(arrow([x + 120, 78, x + 142, 78]));
    });
    body.push(note(430, 162, '62⁶ ≈ 56.8 billion and 62⁷ ≈ 3.5 trillion codes: 7 characters is plenty for years of links.', { size: 13 }));
    return { w: 860, h: 184, title: 'Generating a short code with hashing and base62', desc: 'Hash the long URL with SHA-256, keep the first 8 hex characters, convert to a decimal number and then to base 62, then store it after checking for collisions.', body };
  },

  'snowflake-id'() {
    const segs = [
      [56, '0', '1 bit', 'sign: always 0', 'slate'],
      [360, 'Timestamp', '41 bits', 'milliseconds since a custom\nepoch → ~69 years', 'blue'],
      [120, 'Datacenter', '5 bits', '32 datacenters', 'green'],
      [120, 'Machine', '5 bits', '32 machines\nper datacenter', 'teal'],
      [164, 'Sequence', '12 bits', '4,096 IDs per ms\nper machine', 'amber'],
    ];
    const body = [text(430, 22, '64-bit Snowflake ID', { size: 15, weight: 750, fill: '#1e293b', middle: false })];
    let x = 20;
    segs.forEach(([w, l, bits, d, tn]) => {
      body.push(`<rect x="${x}" y="40" width="${w}" height="70" fill="${T[tn].fill}" stroke="${T[tn].stroke}" stroke-width="2"/>`);
      body.push(text(x + w / 2, 66, l, { size: w < 80 ? 17 : 16, weight: 750, fill: T[tn].text }));
      body.push(text(x + w / 2, 90, bits, { size: 12.5, weight: 600, fill: '#475569' }));
      body.push(text(x + w / 2, 140, d, { size: 12.5, weight: 500, fill: '#334155', middle: false }));
      x += w;
    });
    body.push(note(430, 208, 'Every server makes IDs on its own (no coordination), and IDs sort roughly by time.\nNeeds synced clocks (NTP); if the clock moves backwards, wait instead of reusing IDs.', { size: 13 }));
    return { w: 860, h: 240, title: 'Snowflake ID bit layout', desc: 'A 64-bit ID made of 1 sign bit, a 41-bit millisecond timestamp, a 5-bit datacenter ID, a 5-bit machine ID and a 12-bit sequence number.', body };
  },

  'id-generator-approaches'() {
    const svcs = (x) => ['Service A', 'Service B', 'Service C'].map((s, i) => box(x, 54 + i * 70, 116, 48, s, { tone: 'service', size: 14 }));
    return {
      w: 860,
      h: 340,
      title: 'Centralized versus distributed (range-based) sequencer',
      desc: 'A centralized sequencer hands out every ID from one counter and is a single point of failure. A distributed sequencer hands each server a range of IDs that it uses from memory.',
      body: [
        group(10, 10, 410, 320, 'Centralized sequencer', { tone: 'rose' }),
        ...svcs(30),
        box(270, 108, 134, 80, 'Sequencer', { tone: 'amber', sub: 'one counter\n1, 2, 3, …', subSize: 12.5 }),
        arrow([146, 78, 270, 130]),
        arrow([146, 148, 270, 148]),
        arrow([146, 218, 270, 166]),
        note(215, 286, '✓ Simple, strictly increasing IDs\n✗ Single point of failure · bottleneck', { size: 13 }),

        group(440, 10, 410, 320, 'Distributed sequencer (ranges)', { tone: 'green' }),
        box(458, 108, 130, 80, 'Range allocator', { tone: 'amber', sub: 'DB / ZooKeeper', size: 14.5, subSize: 12 }),
        box(680, 50, 154, 54, 'Server A', { tone: 'service', sub: 'IDs 1 – 1,000', size: 14, subSize: 12 }),
        box(680, 121, 154, 54, 'Server B', { tone: 'service', sub: 'IDs 1,001 – 2,000', size: 14, subSize: 12 }),
        box(680, 192, 154, 54, 'Server C', { tone: 'service', sub: 'IDs 2,001 – 3,000', size: 14, subSize: 12 }),
        arrow([588, 130, 680, 77], { color: GREEN }),
        arrow([588, 148, 680, 148], { color: GREEN }),
        arrow([588, 166, 680, 219], { color: GREEN }),
        note(645, 286, '✓ No network call per ID · scales out\n✗ A crash wastes the unused range', { size: 13 }),
      ],
    };
  },

  'notification-hld'() {
    const ch = [
      ['email', 'Email worker', 'SES / SendGrid'],
      ['sms', 'SMS worker', 'Twilio'],
      ['push', 'Push worker', 'FCM / APNs'],
      ['in-app', 'In-app worker', 'WebSocket'],
    ];
    const body = [
      box(20, 222, 140, 86, 'Client services', { tone: 'client', sub: 'orders, payments,\nmarketing …', stack: true, size: 14.5, subSize: 12 }),
      box(200, 214, 170, 100, 'Notification\nservice', { tone: 'service', sub: 'validate · dedupe\nrate-limit · template', size: 15, subSize: 12 }),
      box(200, 60, 170, 70, 'Preference service', { tone: 'teal', sub: 'opt-in, channels,\nquiet hours', size: 14, subSize: 12 }),
      box(200, 400, 170, 70, 'Scheduler service', { tone: 'amber', sub: 'send later / recurring', size: 14, subSize: 12 }),
      cyl(30, 60, 130, 70, 'User prefs', { sub: 'DB + cache', size: 14 }),
      cyl(30, 400, 130, 70, 'Jobs DB', { size: 14 }),
      arrow([160, 265, 200, 265]),
      arrow([285, 214, 285, 130], { both: true }),
      arrow([285, 314, 285, 400], { both: true }),
      arrow([200, 95, 160, 95]),
      arrow([200, 435, 160, 435]),
      group(400, 34, 170, 470, 'Kafka topics', { tone: 'violet', align: 'middle' }),
    ];
    ch.forEach(([t, w, p], i) => {
      const y = 92 + i * 104;
      body.push(queueShape(418, y, 134, 44, { slots: 3 }));
      body.push(text(485, y - 12, t, { size: 13.5, weight: 700, fill: T.violet.text, mono: true }));
      body.push(arrow([370, 264, 388, 264, 388, y + 22, 418, y + 22], { color: VIOLET }));
      body.push(box(600, y - 4, 130, 52, w, { tone: 'green', size: 14 }));
      body.push(box(764, y - 4, 120, 52, p, { tone: 'slate', size: 13 }));
      body.push(arrow([552, y + 22, 600, y + 22], { color: GREEN }));
      body.push(arrow([730, y + 22, 764, y + 22]));
    });
    body.push(cyl(600, 512, 284, 60, 'Delivery log DB', { sub: 'sent · delivered · failed (retries with backoff)', size: 14 }));
    body.push(arrow([665, 452, 665, 512], { dashed: true }));
    return { w: 900, h: 588, title: 'Notification system high-level design', desc: 'Client services call the notification service, which checks user preferences and schedules, then publishes to per-channel Kafka topics. Channel workers send through providers such as SES, Twilio, FCM/APNs and WebSockets, and log delivery status.', body };
  },

  'whatsapp-hld'() {
    return {
      w: 900,
      h: 620,
      title: 'WhatsApp high-level design',
      desc: 'Users keep WebSocket connections to WebSocket servers. A WebSocket manager backed by Redis maps users to servers. The message service stores undelivered messages in MySQL. Group messages go through Kafka to a group message handler that asks the group service for members. Media goes through the asset service to blob storage and a CDN.',
      body: [
        actor(55, 62, 'User A'),
        actor(55, 392, 'User B'),
        box(140, 60, 170, 70, 'WebSocket server 1', { tone: 'lb', sub: 'A is connected', size: 14.5, subSize: 12.5 }),
        box(140, 390, 170, 70, 'WebSocket server 2', { tone: 'lb', sub: 'B is connected', size: 14.5, subSize: 12.5 }),
        box(140, 225, 170, 70, 'WebSocket manager', { tone: 'service', sub: 'which user is on\nwhich server', size: 14.5, subSize: 12 }),
        cyl(380, 390, 170, 76, 'Redis', { tone: 'cache', sub: 'user → server map', size: 14.5 }),
        box(380, 60, 170, 70, 'Message service', { tone: 'service', sub: 'store + forward', size: 14.5, subSize: 12.5 }),
        cyl(610, 56, 180, 78, 'MySQL', { sub: 'undelivered msgs (FIFO)', size: 14.5 }),
        queueShape(380, 236, 170, 48, { slots: 3, label: 'Kafka (group msgs)', labelPos: 'below' }),
        box(610, 225, 180, 70, 'Group message handler', { tone: 'green', sub: 'fan-out to members', size: 13.5, subSize: 12 }),
        box(610, 390, 180, 70, 'Group service', { tone: 'indigo', sub: 'members: MySQL + Redis', size: 14.5, subSize: 12 }),
        box(140, 530, 170, 64, 'Asset service', { tone: 'amber', sub: 'dedupe by file hash', size: 14.5, subSize: 12 }),
        cyl(380, 524, 170, 76, 'Blob storage', { tone: 'slate', sub: 'encrypted media', size: 14.5 }),
        box(610, 530, 180, 64, 'CDN', { tone: 'cdn', sub: 'popular media', size: 15 }),
        arrow([82, 95, 140, 95], { both: true, color: BLUE }),
        arrow([82, 425, 140, 425], { both: true, color: BLUE }),
        arrow([310, 95, 380, 95], { color: VIOLET, label: 'send', lx: 345, ly: 76 }),
        arrow([550, 95, 610, 95], { color: GREEN, label: 'store', lx: 580, ly: 76 }),
        arrow([225, 130, 225, 225], { both: true, label: 'where is B?', lx: 225, ly: 178 }),
        arrow([225, 295, 225, 390], { both: true }),
        arrow([310, 275, 345, 275, 345, 428, 380, 428], { both: true, color: ORANGE }),
        arrow([140, 112, 118, 112, 118, 410, 140, 410], { color: GREEN, label: 'deliver', lx: 118, ly: 330 }),
        arrow([465, 130, 465, 236], { color: VIOLET, label: 'group', lx: 465, ly: 180 }),
        arrow([550, 260, 610, 260], { color: VIOLET }),
        arrow([700, 295, 700, 390], { both: true, label: 'get members', lx: 700, ly: 342 }),
        arrow([55, 470, 55, 562, 140, 562], { dashed: true, color: ORANGE, label: 'media', lx: 55, ly: 505 }),
        arrow([310, 562, 380, 562], { color: ORANGE }),
        arrow([550, 562, 610, 562], { color: CYAN }),
      ],
    };
  },

  'whatsapp-message-flow'() {
    const cols = [
      { x: 80, label: 'User A', tone: 'client' },
      { x: 235, label: 'WS server 1', tone: 'lb' },
      { x: 390, label: 'WS manager', tone: 'service' },
      { x: 545, label: 'Message svc', tone: 'db', sub: 'MySQL' },
      { x: 700, label: 'WS server 2', tone: 'lb' },
      { x: 845, label: 'User B', tone: 'client' },
    ];
    const s = seq({
      cols,
      headW: 128,
      headH: 54,
      step: 44,
      size: 13,
      msgs: [
        { from: 0, to: 1, label: 'send "hi"', color: BLUE, badge: 1 },
        { from: 1, to: 2, label: 'where is B?', badge: 2 },
        { from: 2, to: 1, label: 'server 2', dashed: true },
        { from: 1, to: 3, label: 'store (FIFO)', color: GREEN, badge: 3 },
        { from: 1, to: 4, label: 'forward to server 2', color: VIOLET, badge: 4 },
        { from: 4, to: 5, label: 'deliver ✓✓', color: GREEN },
        { from: 3, to: 3, divider: 'If B is offline' },
        { note: 'kept up to 30 days', at: 3 },
        { from: 5, to: 4, label: 'B comes online', color: BLUE },
        { from: 4, to: 3, label: 'pending?' },
        { from: 3, to: 4, label: 'messages', dashed: true, color: GREEN },
        { from: 4, to: 5, label: 'deliver + push', color: GREEN },
        { note: 'delete after delivery', at: 3, tone: 'green' },
      ],
    });
    return { w: 920, h: s.bottom + 14, title: 'WhatsApp one-to-one message flow', desc: 'User A sends to WebSocket server 1, which asks the WebSocket manager where B is, stores the message and forwards it to WebSocket server 2 for delivery. If B is offline the message waits in MySQL until B reconnects.', body: [s.body] };
  },

  'youtube-hld'() {
    return {
      w: 860,
      h: 330,
      title: 'YouTube high-level design',
      desc: 'A creator uploads to the application server, which stores metadata and sends the raw video to the encoder. Encoded chunks go to blob storage, are pushed to the CDN, and viewers stream from the nearest CDN edge.',
      body: [
        actor(48, 40, 'Creator'),
        box(110, 46, 150, 72, 'App server', { tone: 'service', sub: 'auth · validate', size: 15 }),
        box(330, 46, 170, 72, 'Encoder', { tone: 'amber', sub: '240p – 4K\nHLS / DASH chunks', subSize: 12 }),
        cyl(580, 40, 180, 84, 'Blob storage', { tone: 'slate', sub: 'S3: video chunks' }),
        cyl(110, 200, 150, 80, 'Metadata DB', { sub: 'title, tags, thumbs', size: 15 }),
        box(580, 214, 180, 70, 'CDN', { tone: 'cdn', sub: 'edge caches near viewers' }),
        actor(812, 220, 'Viewer'),
        arrow([74, 82, 110, 82]),
        arrow([260, 82, 330, 82], { color: ORANGE }),
        arrow([500, 82, 580, 82], { color: ORANGE }),
        arrow([185, 118, 185, 200], { color: GREEN }),
        arrow([670, 124, 670, 214], { color: CYAN, label: 'push popular\nchunks', lx: 600, ly: 168, labelSize: 12 }),
        arrow([790, 249, 760, 249], { color: CYAN, both: true }),
        badge(92, 64, 1),
        badge(295, 64, 2),
        badge(540, 64, 3),
        badge(208, 160, 4),
        badge(692, 168, 5),
        left(300, 216, '1 upload · 2 encode · 3 store chunks', { weight: 600 }),
        left(300, 242, '4 save metadata · 5 push to CDN', { weight: 600 }),
        left(300, 268, 'Viewer streams from the nearest edge;', { fill: '#64748b' }),
        left(300, 290, 'a cache miss is fetched from blob storage.', { fill: '#64748b' }),
      ],
    };
  },

  'youtube-aws'() {
    return {
      w: 900,
      h: 520,
      title: 'YouTube-like design on AWS',
      desc: 'Viewers stream through CloudFront from S3. API calls go through an ALB to web and application servers, which use DynamoDB and RDS. Uploads go straight to an S3 upload bucket with a pre-signed URL; an event triggers MediaConvert, which writes transcoded videos to S3 blob storage.',
      body: [
        actor(52, 220, 'User'),
        box(130, 50, 160, 70, 'CloudFront', { tone: 'cdn', sub: 'CDN edge cache', size: 15 }),
        cyl(560, 44, 150, 82, 'S3 blob storage', { tone: 'slate', sub: 'transcoded videos', size: 14 }),
        box(130, 240, 160, 60, 'ALB', { tone: 'lb', sub: 'routing · TLS', size: 15 }),
        box(330, 236, 150, 68, 'Web servers', { tone: 'service', sub: 'UI, sessions', size: 14.5 }),
        box(560, 236, 150, 68, 'App servers', { tone: 'service', sub: 'logic · signed URLs', size: 14.5, subSize: 12 }),
        cyl(750, 176, 136, 74, 'DynamoDB', { sub: 'video metadata', size: 14 }),
        cyl(750, 290, 136, 74, 'RDS', { sub: 'users, history', size: 14 }),
        cyl(130, 404, 160, 80, 'S3 upload bucket', { tone: 'slate', sub: 'raw uploads', size: 14 }),
        box(330, 416, 150, 56, 'SQS / EventBridge', { tone: 'queue', size: 13.5 }),
        box(560, 410, 150, 68, 'MediaConvert', { tone: 'amber', sub: 'many bitrates', size: 14.5 }),
        arrow([78, 226, 130, 92], { color: CYAN, label: 'watch', lx: 92, ly: 150 }),
        arrow([78, 262, 130, 270], { label: 'API' }),
        arrow([78, 292, 130, 440], { color: ORANGE, dashed: true, label: 'upload\n(pre-signed)', lx: 82, ly: 360, labelSize: 12 }),
        arrow([290, 85, 560, 85], { color: CYAN, label: 'cache miss → origin' }),
        arrow([290, 270, 330, 270]),
        arrow([480, 270, 560, 270]),
        arrow([710, 254, 750, 220], { color: GREEN }),
        arrow([710, 286, 750, 322], { color: GREEN }),
        arrow([290, 444, 330, 444], { color: VIOLET, label: 'new file', lx: 310, ly: 404, labelSize: 12 }),
        arrow([480, 444, 560, 444], { color: VIOLET }),
        arrow([710, 444, 730, 444, 730, 100, 710, 100], { color: ORANGE, label: 'store', at: 1, lx: 730, ly: 160 }),
      ],
    };
  },

  'ecommerce-hld'() {
    return {
      w: 900,
      h: 590,
      title: 'E-commerce browse and search design',
      desc: 'Inbound services publish supplier items to Kafka; the item service stores them in MongoDB and a search consumer indexes them in Elasticsearch. Users reach search, wishlist and cart services through a load balancer. User events feed Spark streaming, Hadoop and a recommendation service.',
      body: [
        group(10, 10, 880, 222, 'Catalogue onboarding', { tone: 'slate' }),
        box(24, 56, 120, 60, 'Suppliers', { tone: 'slate', stack: true, size: 15 }),
        box(176, 56, 140, 60, 'Inbound service', { tone: 'service', size: 14 }),
        queueShape(350, 62, 130, 48, { slots: 3, label: 'Kafka' }),
        box(520, 56, 140, 60, 'Item service', { tone: 'service', size: 14.5 }),
        cyl(700, 50, 170, 72, 'MongoDB', { sub: 'flexible item details', size: 14.5 }),
        box(350, 150, 130, 56, 'Search consumer', { tone: 'green', size: 13.5 }),
        cyl(520, 144, 140, 72, 'Elasticsearch', { tone: 'cache', sub: 'fuzzy text search', size: 14 }),
        arrow([144, 86, 176, 86]),
        arrow([316, 86, 350, 86], { color: VIOLET }),
        arrow([480, 86, 520, 86], { color: VIOLET }),
        arrow([660, 86, 700, 86], { color: GREEN }),
        arrow([415, 110, 415, 150], { color: VIOLET }),
        arrow([480, 178, 520, 178], { color: GREEN }),

        group(10, 242, 880, 218, 'Browsing and search', { tone: 'blue' }),
        box(24, 306, 110, 74, 'User', { tone: 'client', icon: 'user', size: 15 }),
        box(160, 318, 110, 50, 'Load balancer', { tone: 'lb', size: 13 }),
        box(310, 258, 150, 52, 'Search service', { tone: 'service', size: 14 }),
        box(310, 326, 150, 52, 'Wishlist service', { tone: 'service', size: 14 }),
        box(310, 394, 150, 52, 'Cart service', { tone: 'service', size: 14 }),
        box(700, 258, 170, 52, 'Serviceability + TAT', { tone: 'teal', sub: 'deliverable? ETA', size: 13, subSize: 11.5 }),
        cyl(700, 322, 170, 60, 'MySQL: wishlists', { size: 14 }),
        cyl(700, 390, 170, 60, 'MySQL: carts', { size: 14 }),
        arrow([134, 343, 160, 343]),
        arrow([270, 343, 290, 343, 290, 284, 310, 284]),
        arrow([270, 343, 290, 343, 290, 352, 310, 352]),
        arrow([270, 343, 290, 343, 290, 420, 310, 420]),
        arrow([440, 258, 440, 236, 590, 236, 590, 216], { color: ORANGE, label: 'query', lx: 515, ly: 236, labelSize: 12 }),
        arrow([460, 284, 700, 284], { color: '#0d9488' }),
        arrow([460, 352, 700, 352], { color: GREEN }),
        arrow([460, 420, 700, 420], { color: GREEN }),

        group(10, 470, 880, 110, 'Analytics and recommendations', { tone: 'violet' }),
        queueShape(310, 512, 150, 44, { slots: 3 }),
        text(385, 572, 'Kafka: user events', { size: 12.5, weight: 700, fill: T.violet.text }),
        box(500, 506, 130, 56, 'Spark streaming', { tone: 'amber', size: 13.5 }),
        cyl(660, 502, 100, 64, 'Hadoop', { tone: 'slate', size: 14 }),
        box(780, 506, 100, 56, 'Recommend\nservice', { tone: 'green', size: 13 }),
        arrow([385, 446, 385, 512], { color: VIOLET, dashed: true }),
        arrow([460, 534, 500, 534], { color: VIOLET }),
        arrow([630, 534, 660, 534]),
        arrow([760, 534, 780, 534]),
      ],
    };
  },

  'ecommerce-order-flow'() {
    return {
      w: 880,
      h: 560,
      title: 'E-commerce order placement flow',
      desc: 'The order taking service saves the order in MySQL and Redis with an expiry, reduces inventory, then calls the payment service. Success marks it placed; failure or no response cancels it and restores stock. Every outcome is published to Kafka for processing, notification and archival.',
      body: [
        actor(38, 46, 'User'),
        box(84, 40, 150, 70, 'Order taking', { tone: 'service', sub: 'order management', size: 15, subSize: 12 }),
        box(276, 40, 160, 70, 'Redis record', { tone: 'cache', sub: 'status = created\nexpires in 5 min', size: 14.5, subSize: 12 }),
        box(478, 40, 150, 70, 'Inventory', { tone: 'teal', sub: 'stock 5 → 4\n(reserve first)', size: 15, subSize: 12 }),
        box(670, 40, 190, 70, 'Payment service', { tone: 'indigo', sub: 'payment gateway', size: 15, subSize: 12 }),
        cyl(84, 150, 150, 70, 'MySQL', { sub: 'ACID orders', size: 14.5 }),
        arrow([62, 75, 84, 75]),
        arrow([234, 75, 276, 75]),
        arrow([436, 75, 478, 75]),
        arrow([628, 75, 670, 75]),
        arrow([159, 110, 159, 150], { color: GREEN }),
        badge(255, 58, 1),
        badge(457, 58, 2),
        badge(649, 58, 3),
        diamond(765, 196, 170, 76, 'Payment result?', { size: 14 }),
        arrow([765, 110, 765, 158]),
        box(650, 300, 230, 64, 'Success', { tone: 'green', sub: 'status = placed', size: 15 }),
        box(390, 300, 230, 64, 'No response', { tone: 'amber', sub: 'Redis key expires →\ncancel + restore stock', size: 15, subSize: 12 }),
        box(130, 300, 230, 64, 'Failed', { tone: 'bad', sub: 'status = cancelled\n+ restore stock', size: 15, subSize: 12 }),
        arrow([765, 234, 765, 300], { color: GREEN, label: 'paid', lx: 795, ly: 264 }),
        arrow([680, 196, 505, 196, 505, 300], { color: ORANGE, label: 'timeout', at: 0 }),
        arrow([505, 196, 245, 196, 245, 300], { color: RED, label: 'declined', at: 0 }),
        queueShape(300, 404, 280, 48, { slots: 5 }),
        text(440, 474, 'Kafka: order events', { size: 13.5, weight: 700, fill: T.violet.text }),
        arrow([245, 364, 245, 428, 300, 428], { color: VIOLET }),
        arrow([505, 364, 505, 404], { color: VIOLET }),
        arrow([765, 364, 765, 428, 580, 428], { color: VIOLET }),
        box(20, 496, 180, 50, 'Order processing', { tone: 'service', size: 14 }),
        box(680, 496, 180, 50, 'Notification', { tone: 'service', size: 14 }),
        box(220, 496, 160, 50, '', { tone: 'service' }),
        text(300, 521, 'Archival → Cassandra', { size: 13, weight: 650, fill: T.indigo.text }),
        arrow([300, 440, 110, 440, 110, 496], { color: VIOLET, dashed: true }),
        arrow([580, 440, 770, 440, 770, 496], { color: VIOLET, dashed: true }),
        arrow([340, 452, 300, 496], { color: VIOLET, dashed: true }),
      ],
    };
  },

  'hotel-booking-hld'() {
    return {
      w: 900,
      h: 530,
      title: 'Hotel booking high-level design',
      desc: 'Hotel managers use the hotel service and customers use search and booking services through load balancers. Hotel and booking changes are published to Kafka. Consumers update Elasticsearch, archive bookings to Cassandra, send notifications and feed Spark and Hadoop analytics.',
      body: [
        box(20, 58, 130, 70, 'Hotel manager', { tone: 'client', icon: 'user', size: 14 }),
        box(20, 330, 130, 70, 'Customer', { tone: 'client', icon: 'user', size: 14 }),
        box(178, 68, 110, 50, 'Load balancer', { tone: 'lb', size: 13 }),
        box(178, 340, 110, 50, 'Load balancer', { tone: 'lb', size: 13 }),
        box(320, 50, 170, 86, 'Hotel service', { tone: 'service', sub: 'MySQL master + replicas\nimages on CDN', size: 15, subSize: 12 }),
        cyl(320, 160, 170, 72, 'Elasticsearch', { tone: 'cache', sub: 'fuzzy hotel search', size: 14.5 }),
        box(320, 258, 170, 56, 'Search service', { tone: 'service', size: 14.5 }),
        box(320, 400, 170, 90, 'Booking service', { tone: 'service', sub: 'MySQL (own DB)\nRedis · Payment svc', size: 15, subSize: 12 }),
        box(540, 50, 100, 440, 'Kafka', { tone: 'queue', sub: 'hotel +\nbooking\nevents', size: 17, subSize: 12 }),
        box(690, 40, 190, 52, 'Archival consumer', { tone: 'green', size: 14 }),
        cyl(690, 110, 190, 64, 'Cassandra', { sub: 'old bookings', size: 14.5 }),
        box(690, 196, 190, 52, 'Booking mgmt service', { tone: 'service', size: 13.5 }),
        box(690, 290, 190, 56, 'Notification consumer', { tone: 'green', sub: 'email · SMS · push', size: 13.5, subSize: 12 }),
        box(690, 380, 190, 50, 'Spark streaming', { tone: 'amber', size: 14 }),
        cyl(690, 448, 190, 62, 'Hadoop', { tone: 'slate', sub: 'analytics', size: 14 }),
        arrow([150, 93, 178, 93]),
        arrow([288, 93, 320, 93]),
        arrow([150, 365, 178, 365]),
        arrow([288, 365, 304, 365, 304, 286, 320, 286]),
        arrow([288, 365, 304, 365, 304, 445, 320, 445]),
        arrow([405, 258, 405, 232], { color: ORANGE }),
        arrow([490, 93, 540, 93], { color: VIOLET }),
        arrow([490, 445, 540, 445], { color: VIOLET }),
        arrow([540, 196, 490, 196], { color: GREEN, label: 'search\nconsumer', lx: 515, ly: 150, labelSize: 11.5 }),
        arrow([640, 66, 690, 66], { color: VIOLET }),
        arrow([640, 318, 690, 318], { color: VIOLET }),
        arrow([640, 405, 690, 405], { color: VIOLET }),
        arrow([785, 92, 785, 110], { color: GREEN }),
        arrow([785, 196, 785, 174]),
        arrow([785, 430, 785, 448]),
      ],
    };
  },
};
