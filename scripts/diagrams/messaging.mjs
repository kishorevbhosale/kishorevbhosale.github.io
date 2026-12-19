import { T, actor, arrow, badge, box, group, measure, pill, queueShape, text } from './lib.mjs';

const GREEN = '#059669';
const RED = '#e11d48';
const VIOLET = '#7c3aed';
const ORANGE = '#ea580c';
const note = (x, y, s, o = {}) => text(x, y, s, { size: 13.5, weight: 500, fill: '#475569', lh: 1.45, ...o });

export default {
  'mq-p2p-vs-pubsub'() {
    return {
      w: 760,
      h: 400,
      title: 'Point-to-point queue versus publish-subscribe topic',
      desc: 'In a point-to-point queue each message goes to exactly one of the competing workers. In publish-subscribe every subscriber receives its own copy of every message.',
      body: [
        group(10, 10, 360, 380, 'Point-to-point (queue)', { tone: 'violet' }),
        box(24, 156, 84, 60, 'Producer', { tone: 'service', size: 14 }),
        queueShape(118, 160, 128, 52, { slots: 3, labels: ['C', 'B', 'A'] }),
        box(268, 60, 92, 58, 'Worker 1', { tone: 'green', sub: 'gets A', size: 14 }),
        box(268, 157, 92, 58, 'Worker 2', { tone: 'green', sub: 'gets B', size: 14 }),
        box(268, 254, 92, 58, 'Worker 3', { tone: 'green', sub: 'gets C', size: 14 }),
        arrow([108, 186, 118, 186], { color: VIOLET }),
        arrow([246, 176, 268, 89], { color: VIOLET }),
        arrow([246, 186, 268, 186], { color: VIOLET }),
        arrow([246, 196, 268, 283], { color: VIOLET }),
        note(190, 352, 'Each message → exactly ONE worker.\nUse for jobs: orders, emails, image resize.', { size: 13 }),

        group(390, 10, 360, 380, 'Publish-subscribe (topic)', { tone: 'amber' }),
        box(404, 156, 84, 60, 'Publisher', { tone: 'service', size: 14 }),
        box(504, 150, 104, 72, 'Topic', { tone: 'amber', sub: 'order-placed', size: 15, subSize: 12 }),
        box(628, 60, 112, 58, 'Email', { tone: 'green', sub: 'gets A, B, C', size: 14 }),
        box(628, 157, 112, 58, 'Inventory', { tone: 'green', sub: 'gets A, B, C', size: 14 }),
        box(628, 254, 112, 58, 'Analytics', { tone: 'green', sub: 'gets A, B, C', size: 14 }),
        arrow([488, 186, 504, 186], { color: ORANGE }),
        arrow([608, 176, 628, 89], { color: ORANGE }),
        arrow([608, 186, 628, 186], { color: ORANGE }),
        arrow([608, 196, 628, 283], { color: ORANGE }),
        note(570, 352, 'Each message → EVERY subscriber.\nUse for events many services care about.', { size: 13 }),
      ],
    };
  },

  'mq-pizza'() {
    const nodes = [
      [10, 'Customers', 'place orders', 'client'],
      [320, 'Chefs', 'pull next order\nwhen free', 'green'],
      [630, 'Drivers', 'pick up when\navailable', 'green'],
    ];
    return {
      w: 760,
      h: 228,
      title: 'Pizza shop with queues',
      desc: 'Orders go into an order queue; chefs pull orders when free; finished pizzas go into a delivery queue; drivers pull deliveries when available.',
      body: [
        ...nodes.map(([x, l, s, tn]) => box(x, 60, 120, 84, l, { tone: tn, sub: s, stack: true, size: 15.5 })),
        queueShape(160, 74, 130, 56, { slots: 3, label: 'Order queue' }),
        queueShape(470, 74, 130, 56, { slots: 3, label: 'Delivery queue' }),
        arrow([130, 102, 160, 102], { color: VIOLET }),
        arrow([290, 102, 320, 102], { color: VIOLET }),
        arrow([440, 102, 470, 102], { color: VIOLET }),
        arrow([600, 102, 630, 102], { color: VIOLET }),
        note(380, 194, 'Friday-night rush? Orders wait in the queue instead of crashing the kitchen.\nEach team works at its own speed, and nothing is lost if a step is slow.'),
      ],
    };
  },

  'mq-dead-letter'() {
    return {
      w: 760,
      h: 310,
      title: 'Retries and a dead-letter queue',
      desc: 'A consumer that fails puts the message back for a retry. After the maximum retries the message moves to a dead-letter queue, where engineers inspect it, fix the bug and replay it.',
      body: [
        box(20, 50, 130, 64, 'Producer', { tone: 'service' }),
        queueShape(200, 54, 180, 56, { slots: 4, label: 'Main queue' }),
        box(440, 48, 160, 68, 'Consumer', { tone: 'green', sub: 'processes message' }),
        box(630, 48, 110, 68, 'Done ✓', { tone: 'green', sub: 'ack', size: 15 }),
        arrow([150, 82, 200, 82], { color: VIOLET }),
        arrow([380, 82, 440, 82], { color: VIOLET }),
        arrow([600, 82, 630, 82], { color: GREEN }),
        arrow([500, 116, 500, 150, 290, 150, 290, 110], { color: ORANGE, dashed: true, label: 'failed → retry (max 3)', at: 1 }),
        arrow([560, 116, 560, 236, 380, 236], { color: RED, label: 'still failing\nafter 3 tries', at: 0, lx: 640, ly: 186 }),
        queueShape(200, 208, 180, 56, { slots: 4, tone: 'rose' }),
        text(290, 284, 'Dead-letter queue (DLQ)', { size: 14.5, weight: 700, fill: T.rose.text }),
        box(20, 202, 140, 68, 'Engineer', { tone: 'slate', sub: 'alert · inspect\nfix · replay', size: 15 }),
        arrow([200, 236, 160, 236], { color: RED }),
      ],
    };
  },

  'rabbitmq-architecture'() {
    return {
      w: 760,
      h: 392,
      title: 'RabbitMQ: producer, exchange, bindings, queues, consumers',
      desc: 'The producer publishes to an exchange; the exchange uses bindings to copy the message into matching queues; consumers read from queues and acknowledge.',
      body: [
        box(14, 146, 126, 74, 'Producer', { tone: 'service', sub: 'publishes with\nrouting key', subSize: 12.5 }),
        group(180, 20, 410, 330, 'RabbitMQ broker', { tone: 'orange', fill: 'tint' }),
        box(206, 143, 120, 80, 'Exchange', { tone: 'amber', sub: 'routes', size: 15.5 }),
        queueShape(412, 84, 160, 52, { slots: 4, label: 'Queue: pdf' }),
        queueShape(412, 244, 160, 52, { slots: 4, label: 'Queue: email' }),
        box(620, 76, 126, 68, 'PDF worker', { tone: 'green', sub: 'consumer', size: 15 }),
        box(620, 236, 126, 68, 'Email worker', { tone: 'green', sub: 'consumer', size: 15 }),
        arrow([140, 183, 206, 183], { color: VIOLET }),
        arrow([326, 170, 360, 170, 360, 110, 412, 110], { color: ORANGE, label: 'binding\nkey = pdf', lx: 362, ly: 140, labelSize: 12 }),
        arrow([326, 196, 360, 196, 360, 270, 412, 270], { color: ORANGE, label: 'binding\nkey = email', lx: 362, ly: 232, labelSize: 12 }),
        arrow([572, 110, 620, 110], { color: GREEN }),
        arrow([572, 270, 620, 270], { color: GREEN }),
        badge(173, 166, 1),
        badge(266, 236, 2),
        badge(392, 186, 3),
        badge(492, 164, 4),
        badge(683, 160, 5),
        text(380, 376, '1 publish · 2 exchange routes · 3 bindings decide · 4 queue stores · 5 consumer reads + acks', { size: 12.5, weight: 600, fill: '#7c2d12' }),
      ],
    };
  },

  'rabbitmq-pdf-example'() {
    return {
      w: 760,
      h: 210,
      title: 'RabbitMQ example: PDF generation',
      desc: 'The user asks the web app for a PDF; the web app publishes a message; the exchange routes it to the PDF queue; a PDF worker consumes it and builds the PDF.',
      body: [
        actor(50, 50, 'User'),
        box(110, 56, 130, 74, 'Web app', { tone: 'service', sub: 'producer' }),
        box(290, 56, 110, 74, 'Exchange', { tone: 'amber', size: 15 }),
        queueShape(450, 65, 140, 56, { slots: 3, label: 'pdf_queue' }),
        box(630, 56, 120, 74, 'PDF worker', { tone: 'green', sub: 'consumer', size: 15 }),
        arrow([76, 93, 110, 93]),
        arrow([240, 93, 290, 93], { color: VIOLET }),
        arrow([400, 93, 450, 93], { color: VIOLET }),
        arrow([590, 93, 630, 93], { color: GREEN }),
        badge(93, 72, 1),
        badge(265, 72, 2),
        badge(425, 72, 3),
        badge(610, 72, 4),
        note(380, 178, 'The web app replies “your PDF is on its way” at once; the slow PDF work happens in the background.', { size: 13 }),
      ],
    };
  },

  'rabbitmq-exchange-types'() {
    const panel = (x, y, title, type, msg, queues) => {
      const out = [group(x, y, 360, 240, title, { tone: 'amber' })];
      out.push(pill(x + 16 + measure(msg, 12, 600) / 2 + 7, y + 54, msg, { size: 12, color: '#1e293b', bg: '#f1f5f9', border: '#cbd5e1' }));
      out.push(box(x + 20, y + 100, 100, 64, 'Exchange', { tone: 'amber', sub: type, size: 14, subSize: 12 }));
      out.push(arrow([x + 70, y + 66, x + 70, y + 100], { color: VIOLET }));
      queues.forEach(([name, bind, ok], i) => {
        const qy = y + 46 + i * 62;
        out.push(box(x + 186, qy, 160, 50, name, { tone: ok ? 'green' : 'slate', sub: bind, size: 13.5, subSize: 11.5 }));
        out.push(arrow([x + 120, y + 132, x + 186, qy + 25], { color: ok ? GREEN : '#cbd5e1', dashed: !ok, head: ok }));
      });
      return out;
    };
    return {
      w: 760,
      h: 520,
      title: 'RabbitMQ exchange types',
      desc: 'Direct routes on an exact key match; fanout copies to every bound queue; topic matches key patterns with wildcards; headers matches on message header values.',
      body: [
        panel(10, 10, 'Direct: exact key match', 'direct', 'key = "pdf"', [
          ['pdf queue', 'binding: pdf', true],
          ['email queue', 'binding: email', false],
          ['sms queue', 'binding: sms', false],
        ]),
        panel(390, 10, 'Fanout: copy to everyone', 'fanout', 'key ignored', [
          ['feed queue', 'bound', true],
          ['email queue', 'bound', true],
          ['analytics queue', 'bound', true],
        ]),
        panel(10, 270, 'Topic: wildcard patterns', 'topic', 'key = "order.india.paid"', [
          ['India orders', 'order.india.*', true],
          ['Paid orders', 'order.*.paid', true],
          ['US orders', 'order.us.*', false],
        ]),
        panel(390, 270, 'Headers: match header values', 'headers', 'format=pdf, type=report', [
          ['PDF queue', 'format=pdf', true],
          ['Logs queue', 'type=log', false],
          ['PDF reports', 'format=pdf & type=report', true],
        ]),
      ],
    };
  },

  'rabbitmq-order-fanout'() {
    const row = (y, q, svc, sub) => [
      queueShape(380, y + 4, 160, 52, { slots: 3 }),
      text(460, y + 74, q, { size: 13.5, weight: 700, fill: T.violet.text, mono: true }),
      box(590, y, 156, 60, svc, { tone: 'green', sub, size: 15 }),
      arrow([540, y + 30, 590, y + 30], { color: GREEN }),
      arrow([330, 252, 356, 252, 356, y + 30, 380, y + 30], { color: ORANGE }),
    ];
    return {
      w: 760,
      h: 470,
      title: 'Online shopping with a fanout exchange',
      desc: 'The order service publishes order.placed to a fanout exchange, which copies it into separate payment, inventory and email queues. Failed payments go to a dead-letter queue.',
      body: [
        box(14, 218, 140, 68, 'Order service', { tone: 'service', sub: 'replies to user\nimmediately', subSize: 12 }),
        box(190, 212, 140, 80, 'Exchange', { tone: 'amber', sub: '“orders” · fanout', size: 15 }),
        arrow([154, 252, 190, 252], { color: VIOLET, label: 'order.placed', ly: 200, lx: 172 }),
        row(90, 'payment_q', 'Payment', 'charges card'),
        row(220, 'inventory_q', 'Inventory', 'reserves stock'),
        row(350, 'email_q', 'Email', 'sends receipt'),
        box(590, 8, 156, 46, 'payment_dlq', { tone: 'bad', size: 14 }),
        arrow([668, 90, 668, 54], { color: RED, dashed: true, label: 'payment fails', lx: 610, ly: 72, labelSize: 12 }),
        note(190, 330, 'One queue per service.\nIf Email is down, its queue\nsimply waits; others continue.', { size: 13 }),
      ],
    };
  },
};
