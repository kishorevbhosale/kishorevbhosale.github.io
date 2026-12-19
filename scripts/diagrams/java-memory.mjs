// JVM memory and garbage-collection diagrams (src/images/java/).
import { T, arrow, box, group, pill, text } from './lib.mjs';
import { GREEN, MUTED, RED, card, cells, legend } from './java-lib.mjs';

const brace = (x1, x2, y, label, color = '#475569') =>
  `<path d="M${x1 + 2},${y + 8} V${y} H${x2 - 2} V${y + 8}" fill="none" stroke="${color}" stroke-width="1.8"/>` +
  text((x1 + x2) / 2, y - 8, label, { size: 13.5, weight: 700, fill: color, middle: false });

export default {
  'jvm-memory-areas'() {
    const thread = (x, n) => {
      const out = [group(x, 214, 326, 110, `Thread ${n}`, { tone: 'orange', fill: '#ffffff', size: 13.5 })];
      out.push(`<rect x="${x + 12}" y="${240}" width="138" height="72" rx="8" fill="${T.orange.fill}" stroke="${T.orange.stroke}" stroke-width="1.6"/>`);
      ['frame: c()', 'frame: b()', 'frame: a()'].forEach((f, i) => {
        out.push(`<rect x="${x + 20}" y="${246 + i * 21}" width="122" height="18" rx="4" fill="#ffffff" stroke="${T.orange.stroke}" stroke-width="1"/>`);
        out.push(text(x + 81, 255 + i * 21, f, { size: 11.5, weight: 600, fill: T.orange.text }));
      });
      out.push(box(x + 160, 240, 74, 72, 'PC', { tone: 'orange', sub: 'current\nline', subSize: 12 }));
      out.push(box(x + 242, 240, 72, 72, 'Native\nstack', { tone: 'orange', size: 13.5 }));
      return out;
    };
    return {
      w: 740,
      h: 372,
      title: 'JVM runtime memory areas',
      desc: 'Shared by all threads: the heap (young generation with Eden and survivor spaces, and old generation) and the method area (Metaspace). Per thread: a JVM stack of frames, a PC register and a native method stack.',
      body: [
        group(20, 16, 700, 160, 'Shared by all threads', { tone: 'green', fill: 'tint', dashed: false }),
        group(36, 46, 444, 116, 'Heap — objects and arrays  (-Xms / -Xmx)', { tone: 'green', fill: '#ffffff', size: 13 }),
        box(50, 78, 120, 70, 'Eden', { tone: 'green', sub: 'new objects', subSize: 12.5 }),
        box(178, 78, 60, 70, 'S0', { tone: 'teal' }),
        box(244, 78, 60, 70, 'S1', { tone: 'teal' }),
        box(318, 78, 148, 70, 'Old gen', { tone: 'amber', sub: 'long-lived objects', subSize: 12.5 }),
        box(494, 46, 212, 116, 'Method area', { tone: 'violet', sub: 'Metaspace (native memory):\nclass metadata, method\nbytecode, constant pool', subSize: 12.5 }),
        group(20, 186, 700, 152, 'One per thread — private, no locking needed  (-Xss)', { tone: 'orange', fill: 'tint', dashed: false }),
        ...thread(36, 1),
        ...thread(380, 2),
        text(370, 358, 'Also off-heap: code cache (JIT output), direct ByteBuffers, GC data structures', { size: 13, weight: 600, fill: MUTED }),
      ],
    };
  },

  'permgen-vs-metaspace'() {
    const row = (y, label, segs) => {
      const out = [text(20, y + 34, label, { size: 17, weight: 750, fill: '#1e293b', anchor: 'start', middle: false })];
      let x = 110;
      segs.forEach(([l, w, tone, sub]) => {
        out.push(box(x, y, w, 60, l, { tone, r: 0, size: w <= 100 ? 13 : 14.5, sub, subSize: 12 }));
        x += w;
      });
      return out;
    };
    return {
      w: 740,
      h: 300,
      title: 'PermGen (Java 7) vs Metaspace (Java 8+)',
      desc: 'In Java 7 class metadata lived in PermGen, a fixed-size part of the heap. Java 8 replaced it with Metaspace in native memory, which grows automatically and can be capped with -XX:MaxMetaspaceSize.',
      body: [
        brace(110, 520, 46, 'Java heap'),
        brace(520, 720, 46, 'Native memory'),
        ...row(64, 'Java 7', [
          ['Young', 120, 'green'],
          ['Old', 150, 'amber'],
          ['PermGen', 140, 'rose', 'fixed max size'],
          ['Thread stacks', 100, 'slate'],
          ['Code cache', 100, 'slate'],
        ]),
        brace(110, 380, 172, 'Java heap'),
        brace(380, 720, 172, 'Native memory'),
        ...row(190, 'Java 8+', [
          ['Young', 120, 'green'],
          ['Old', 150, 'amber'],
          ['Metaspace', 140, 'violet', 'grows as needed'],
          ['Thread stacks', 100, 'slate'],
          ['Code cache', 100, 'slate'],
        ]),
        pill(370, 280, 'No more "OutOfMemoryError: PermGen space"; cap it with -XX:MaxMetaspaceSize', { size: 13, color: '#334155' }),
      ],
    };
  },

  'heap-generations'() {
    return {
      w: 740,
      h: 340,
      title: 'Heap generations and the life of an object',
      desc: 'New objects are allocated in Eden. Objects that survive a minor GC are copied to a survivor space, and copied between S0 and S1 on each minor GC with their age increasing. Objects that reach the tenuring threshold (up to 15) are promoted to the old generation, which is cleaned by major or full GCs.',
      body: [
        group(10, 30, 530, 150, 'Young generation — minor GC (frequent, fast)', { tone: 'green', fill: 'tint', dashed: false }),
        group(550, 30, 180, 150, 'Old gen — major GC', { tone: 'amber', fill: 'tint', dashed: false, size: 13 }),
        box(24, 70, 250, 90, 'Eden', { tone: 'green', size: 18, sub: 'every new object starts here', subSize: 13 }),
        box(290, 70, 110, 90, 'Survivor 0', { tone: 'teal', size: 15, sub: 'S0', subSize: 13 }),
        box(414, 70, 110, 90, 'Survivor 1', { tone: 'teal', size: 15, sub: 'S1', subSize: 13 }),
        box(566, 70, 150, 90, 'Old gen', { tone: 'amber', size: 18, sub: 'long-lived objects', subSize: 13 }),
        arrow([149, 160, 149, 214, 330, 214, 330, 162], { color: GREEN, label: '① survives a minor GC', at: 1 }),
        arrow([370, 162, 370, 192, 454, 192, 454, 162], { color: '#0d9488', both: true }),
        text(412, 186, '② age +1', { size: 12.5, weight: 700, fill: '#0f766e' }),
        arrow([500, 162, 500, 240, 641, 240, 641, 162], { color: '#d97706', label: '③ age ≥ threshold → promoted', at: 1 }),
        text(20, 282, '• Most objects die young, so minor GCs only copy the few survivors (cheap).\n• Very large objects can be allocated straight into the old generation.\n• Old gen fills up → major / full GC, which takes much longer.', {
          size: 13.5,
          weight: 500,
          fill: '#334155',
          anchor: 'start',
          middle: false,
          lh: 1.5,
        }),
      ],
    };
  },

  'gc-roots'() {
    const roots = ['Local variables', 'Static fields', 'Active threads', 'JNI references'];
    const o = (x, y, l, tone = 'green') => box(x, y, 90, 44, l, { tone, size: 15 });
    return {
      w: 740,
      h: 340,
      title: 'GC roots and reachability',
      desc: 'The GC starts from roots such as local variables, static fields, active threads and JNI references and marks every object it can reach. Objects that cannot be reached are garbage, even if they reference each other in a cycle.',
      body: [
        group(20, 20, 176, 300, 'GC roots', { tone: 'indigo', fill: 'tint', dashed: false }),
        ...roots.map((r, i) => box(34, 56 + i * 64, 148, 50, r, { tone: 'indigo', size: 14 })),
        group(220, 20, 500, 196, 'Reachable → kept alive', { tone: 'green', fill: 'tint', dashed: false }),
        o(250, 56, 'A'),
        o(400, 56, 'B'),
        o(400, 150, 'C'),
        o(580, 100, 'D'),
        arrow([182, 81, 248, 78], { color: '#334155' }),
        arrow([182, 145, 398, 168], { color: '#334155' }),
        arrow([340, 78, 398, 78], { color: '#334155' }),
        arrow([490, 78, 578, 114], { color: '#334155' }),
        arrow([490, 172, 578, 132], { color: '#334155' }),
        group(470, 232, 250, 88, 'Unreachable → garbage', { tone: 'rose', fill: 'tint', dashed: true }),
        o(490, 262, 'E', 'rose'),
        o(610, 262, 'F', 'rose'),
        arrow([580, 276, 608, 276], { color: RED }),
        arrow([610, 296, 582, 296], { color: RED }),
        text(334, 268, 'a cycle with no path\nfrom a root is still\ncollected', { size: 13, weight: 600, fill: MUTED, lh: 1.35 }),
      ],
    };
  },

  'gc-algorithms'() {
    const L = (l) => ({ label: l, tone: 'green' });
    const D = { label: '', tone: 'rose' };
    const F = { label: '', tone: 'slate', fill: '#ffffff', dashed: true };
    const rows = [
      ['1. Mark', 'find live objects', [L('A'), D, L('B'), L('C'), D, D, L('D'), D, L('E'), D, D, L('F')]],
      ['2. Sweep', 'free dead objects', [L('A'), F, L('B'), L('C'), F, F, L('D'), F, L('E'), F, F, L('F')]],
      ['3. Compact', 'slide live together', [L('A'), L('B'), L('C'), L('D'), L('E'), L('F'), F, F, F, F, F, F]],
    ];
    const body = [];
    rows.forEach(([t, s, list], i) => {
      const y = 30 + i * 74;
      body.push(text(20, y + 18, t, { size: 15.5, weight: 750, fill: '#1e293b', anchor: 'start', middle: false }));
      body.push(text(20, y + 38, s, { size: 12.5, weight: 500, fill: MUTED, anchor: 'start', middle: false }));
      body.push(cells(190, y, 44, 44, list, { size: 14.5 }));
    });
    body.push(text(718, 166, 'gaps = fragmentation', { size: 12, weight: 700, fill: RED, anchor: 'end', middle: false }));
    const y = 30 + 3 * 74;
    body.push(text(20, y + 18, '4. Copy', { size: 15.5, weight: 750, fill: '#1e293b', anchor: 'start', middle: false }));
    body.push(text(20, y + 38, 'young gen: copy\nsurvivors out', { size: 12.5, weight: 500, fill: MUTED, anchor: 'start', middle: false, lh: 1.3 }));
    body.push(cells(190, y, 40, 44, [L('A'), D, L('B'), D, D, L('C')], { size: 14.5 }));
    body.push(arrow([436, y + 22, 470, y + 22], { color: GREEN }));
    body.push(cells(476, y, 40, 44, [L('A'), L('B'), L('C'), F, F, F], { size: 14.5 }));
    body.push(text(310, y + 64, 'from-space (then wiped)', { size: 12, weight: 600, fill: MUTED }));
    body.push(text(596, y + 64, 'to-space', { size: 12, weight: 600, fill: MUTED }));
    body.push(legend(190, 372, [['green', 'live object'], ['rose', 'garbage'], ['slate', 'free space', true]]));
    return {
      w: 740,
      h: 390,
      title: 'Mark, sweep, compact and copy',
      desc: 'Mark finds live objects. Sweep frees dead objects but leaves fragmented gaps. Compact slides live objects together to make one free block. Copying collectors copy survivors to a fresh space and wipe the old one, which is how young generations are collected.',
      body,
    };
  },

  'g1-regions'() {
    const pattern = ['EEO.OHHO.ESO', 'O.E.EOO..O.E', '.OOE.S.EOO.O', 'E.O.O.EE.OO.'];
    const map = { E: ['green', 'E'], S: ['teal', 'S'], O: ['amber', 'O'], H: ['rose', 'H'], '.': ['slate', ''] };
    const body = [];
    pattern.forEach((r, ri) => {
      [...r].forEach((ch, ci) => {
        const [tone, l] = map[ch];
        const c = T[tone];
        const x = 37 + ci * 56;
        const y = 20 + ri * 50;
        body.push(`<rect x="${x}" y="${y}" width="50" height="44" rx="6" fill="${ch === '.' ? '#ffffff' : c.fill}" stroke="${c.stroke}" stroke-width="1.6"${ch === '.' ? ' stroke-dasharray="4 3"' : ''}/>`);
        if (l) body.push(text(x + 25, y + 22, l, { size: 15, weight: 700, fill: c.text }));
      });
    });
    body.push(legend(60, 244, [['green', 'Eden'], ['teal', 'Survivor'], ['amber', 'Old'], ['rose', 'Humongous (big object)'], ['slate', 'Free', true]]));
    body.push(pill(370, 278, 'Mixed GC = all young regions + the old regions with the most garbage first', { size: 13, color: '#334155' }));
    return {
      w: 740,
      h: 300,
      title: 'G1 heap divided into regions',
      desc: 'G1 splits the heap into many equal regions. Each region is Eden, Survivor, Old, Humongous or free at any moment. Mixed collections clean young regions plus the old regions with the most garbage, which is where the name Garbage-First comes from.',
      body,
    };
  },

  'reference-types'() {
    const cards = [
      ['Strong', 'blue', ['Never collected', 'while reachable', ['Use:', 'normal code']], 'Person p = …'],
      ['Soft', 'green', ['Cleared only when', 'memory runs low', ['Use:', 'memory caches']], 'SoftReference'],
      ['Weak', 'amber', ['Cleared at the', 'next GC', ['Use:', 'WeakHashMap']], 'WeakReference'],
      ['Phantom', 'rose', ['Enqueued after the', 'object is collected', ['Use:', 'Cleaner']], 'PhantomReference'],
    ];
    return {
      w: 740,
      h: 250,
      title: 'Strong, soft, weak and phantom references',
      desc: 'Strong references keep objects alive. Soft references are cleared when memory is low, weak references at the next GC, and phantom references are enqueued after collection for cleanup.',
      body: [
        ...cards.map(([t, tone, lines, sub], i) => card(16 + i * 180, 16, 168, 160, t, tone, lines, { size: 13.5, lh: 22, titleSize: 16 }) + text(100 + i * 180, 164, sub, { size: 12, weight: 600, fill: MUTED })),
        arrow([40, 210, 700, 210], { color: '#64748b', label: 'weaker reference  →  collected sooner' }),
      ],
    };
  },
};
