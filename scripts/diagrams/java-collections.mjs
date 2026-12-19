// Java collections diagrams (src/images/java/).
import { T, arrow, box, group, iconAt, pill, text } from './lib.mjs';
import { BLUE, GREEN, MUTED, RED, cells, code, legend, mono, nope, obj, steps, tick, tree } from './java-lib.mjs';

const branch = (fromX, fromY, midY, xs, toY) =>
  `<path d="M${fromX},${fromY} V${midY} M${Math.min(...xs)},${midY} H${Math.max(...xs)} ${xs.map((x) => `M${x},${midY} V${toY}`).join(' ')}" fill="none" stroke="#94a3b8" stroke-width="1.6"/>`;

export default {
  'collection-hierarchy'() {
    const opt = { tags: false, size: 14.5 };
    const list = tree(20, 140, 220, [
      { label: 'List', kind: 'i', note: 'ordered, index' },
      { label: 'ArrayList', depth: 1 },
      { label: 'LinkedList', depth: 1 },
      { label: 'Vector', depth: 1, kind: 'l', note: 'legacy' },
      { label: 'Stack', depth: 2, kind: 'l', note: 'legacy' },
    ], opt);
    const set = tree(260, 140, 220, [
      { label: 'Set', kind: 'i', note: 'unique' },
      { label: 'HashSet', depth: 1 },
      { label: 'LinkedHashSet', depth: 2 },
      { label: 'SortedSet', depth: 1, kind: 'i' },
      { label: 'NavigableSet', depth: 2, kind: 'i' },
      { label: 'TreeSet', depth: 3 },
    ], opt);
    const queue = tree(500, 140, 220, [
      { label: 'Queue', kind: 'i', note: 'FIFO / priority' },
      { label: 'PriorityQueue', depth: 1 },
      { label: 'Deque', depth: 1, kind: 'i', note: 'both ends' },
      { label: 'ArrayDeque', depth: 2 },
      { label: 'LinkedList', depth: 2, note: 'also a List' },
      { label: 'BlockingQueue', depth: 1, kind: 'i' },
    ], opt);
    return {
      w: 740,
      h: 444,
      title: 'Java Collection framework hierarchy',
      desc: 'Iterable is the root, Collection extends it. List (ArrayList, LinkedList, legacy Vector and Stack), Set (HashSet, LinkedHashSet, SortedSet, NavigableSet, TreeSet) and Queue (PriorityQueue, Deque with ArrayDeque and LinkedList, BlockingQueue) extend Collection. Map is a separate hierarchy.',
      body: [
        box(300, 16, 140, 36, 'Iterable', { tone: 'violet', dashed: true, size: 15, r: 8 }),
        `<path d="M370,52 V72" stroke="#94a3b8" stroke-width="1.6"/>`,
        box(300, 72, 140, 36, 'Collection', { tone: 'violet', dashed: true, size: 15, r: 8 }),
        branch(370, 108, 124, [130, 370, 610], 140),
        list.body,
        set.body,
        queue.body,
        legend(20, 406, [['violet', 'interface', true], ['blue', 'class'], ['slate', 'legacy (avoid)']]),
        pill(560, 400, 'Map is NOT a Collection', { size: 13, color: RED, border: T.rose.stroke }),
      ],
    };
  },

  'map-hierarchy'() {
    const opt = { tags: false, size: 14.5 };
    const c1 = tree(20, 92, 220, [
      { label: 'HashMap', note: 'no order' },
      { label: 'LinkedHashMap', depth: 1, note: 'ordered' },
      { label: 'Hashtable', kind: 'l', note: 'legacy' },
      { label: 'Properties', depth: 1, kind: 'l' },
    ], opt);
    const c2 = tree(260, 92, 220, [
      { label: 'SortedMap', kind: 'i' },
      { label: 'NavigableMap', depth: 1, kind: 'i' },
      { label: 'TreeMap', depth: 2, note: 'sorted keys' },
    ], opt);
    const c3 = tree(500, 92, 220, [
      { label: 'ConcurrentMap', kind: 'i' },
      { label: 'ConcurrentHashMap', depth: 1 },
      { label: 'ConcurrentSkipListMap', depth: 1, tone: 'blue' },
    ], opt);
    const special = [
      ['EnumMap', 'enum keys, array inside'],
      ['WeakHashMap', 'entry goes when key is unused'],
      ['IdentityHashMap', 'compares keys with =='],
    ];
    return {
      w: 740,
      h: 350,
      title: 'Java Map hierarchy',
      desc: 'Map is the root interface. HashMap and LinkedHashMap, legacy Hashtable and Properties; SortedMap and NavigableMap implemented by TreeMap; ConcurrentMap implemented by ConcurrentHashMap and ConcurrentSkipListMap; plus special-purpose EnumMap, WeakHashMap and IdentityHashMap.',
      body: [
        box(300, 16, 140, 38, 'Map<K, V>', { tone: 'violet', dashed: true, size: 15, r: 8 }),
        branch(370, 54, 74, [130, 370, 610], 92),
        c1.body,
        c2.body,
        c3.body,
        text(20, 266, 'Special-purpose maps', { size: 13.5, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        ...special.map(([l, s], i) => box(20 + i * 240, 278, 220, 56, l, { tone: 'blue', size: 15, sub: s, subSize: 12.5 })),
      ],
    };
  },

  'hashmap-internals'() {
    const slots = Array.from({ length: 16 }, (_, i) => ({ label: '', tone: [2, 6, 12].includes(i) ? 'amber' : 'slate' }));
    const cx = (i) => 30 + i * 42 + 21;
    const node = (x, y, l, tone = 'blue') => box(x, y, 92, 34, l, { tone, size: 13.5, r: 7 });
    const rb = (x, y, black) =>
      `<circle cx="${x}" cy="${y}" r="15" fill="${black ? '#1e293b' : '#fff1f2'}" stroke="${black ? '#0f172a' : '#e11d48'}" stroke-width="2"/>`;
    const tn = [
      [555, 140, 1],
      [505, 196, 0],
      [605, 196, 0],
      [478, 252, 1],
      [532, 252, 1],
      [578, 252, 1],
      [632, 252, 1],
    ];
    const edges = [
      [0, 1],
      [0, 2],
      [1, 3],
      [1, 4],
      [2, 5],
      [2, 6],
    ];
    return {
      w: 740,
      h: 400,
      title: 'HashMap internal structure',
      desc: 'HashMap keeps an array of 16 buckets by default. A key goes to bucket (n − 1) & hash. A bucket can be empty, hold one node, hold a linked list of colliding nodes, or, once a bin has 8 or more nodes and the table has at least 64 buckets, a red-black tree.',
      body: [
        text(30, 34, 'table: Node[16]  (always a power of 2)', { size: 13.5, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        cells(30, 46, 42, 40, slots, { index: true }),
        arrow([cx(2), 86, cx(2), 126]),
        node(cx(2) - 46, 128, 'k1 = v1'),
        text(cx(2), 184, 'one entry', { size: 12.5, weight: 600, fill: MUTED }),
        arrow([cx(6), 86, cx(6), 126]),
        node(cx(6) - 46, 128, 'k2 = v2'),
        arrow([cx(6), 162, cx(6), 182]),
        node(cx(6) - 46, 184, 'k3 = v3'),
        arrow([cx(6), 218, cx(6), 238]),
        node(cx(6) - 46, 240, 'k4 = v4'),
        text(cx(6), 296, 'collision →\nlinked list', { size: 12.5, weight: 600, fill: MUTED, lh: 1.3 }),
        arrow([cx(12), 86, cx(12), 123]),
        ...edges.map(([a, b]) => `<path d="M${tn[a][0]},${tn[a][1]} L${tn[b][0]},${tn[b][1]}" stroke="#94a3b8" stroke-width="1.6"/>`),
        ...tn.map(([x, y, b]) => rb(x, y, b)),
        text(555, 296, '8+ nodes and table ≥ 64\n→ red-black tree, O(log n)', { size: 12.5, weight: 600, fill: MUTED, lh: 1.3 }),
        obj(30, 222, 150, 'Node', ['int  hash', 'K    key', 'V    value', 'Node next'], { tone: 'slate', rh: 22, hh: 26, size: 13 }),
        pill(200, 374, 'index = (n − 1) & hash', { size: 13.5, color: BLUE, border: T.blue.stroke }),
        pill(510, 374, 'resize ×2 when size > capacity × 0.75', { size: 13.5, color: '#b45309', border: T.amber.stroke }),
      ],
    };
  },

  'hashmap-put-flow'() {
    const s = steps(20, 16, 700, [
      ['Compute the hash', 'h = key.hashCode();  hash = h ^ (h >>> 16)   (mixes high bits in)', 'blue'],
      ['Find the bucket', 'index = (table.length − 1) & hash', 'blue'],
      ['Bucket empty?', 'yes → place a new Node there; done', 'green'],
      ['Same key already there?', 'hash equal and key.equals(k) → replace the value, return the old one', 'green'],
      ['Otherwise add to the bin', 'append to the linked list (or insert into the tree)', 'amber'],
      ['Bin now has 8+ nodes?', 'treeify into a red-black tree (if table < 64, resize instead)', 'amber'],
      ['Map too full?', '++size > capacity × load factor (0.75) → resize to 2× and split buckets', 'rose'],
    ], { row: 66, bh: 58 });
    return {
      w: 740,
      h: s.h + 32,
      title: 'HashMap put() step by step',
      desc: 'put computes a spread hash, finds the bucket with (n − 1) & hash, inserts into an empty bucket or replaces an equal key, otherwise appends to the bin, treeifies at 8 nodes, and resizes when size exceeds capacity × 0.75.',
      body: [s.body],
    };
  },

  'arraylist-vs-linkedlist'() {
    const note = (x, y, ok, t) => (ok ? tick(x + 6, y - 5) : nope(x + 6, y - 5)) + text(x + 24, y, t, { size: 13.5, weight: 600, fill: '#334155', anchor: 'start', middle: false });
    const lnode = (x, y, l) => {
      const c = T.green;
      return (
        `<rect x="${x}" y="${y}" width="96" height="44" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8"/>` +
        `<path d="M${x + 24},${y} V${y + 44} M${x + 72},${y} V${y + 44}" stroke="${c.stroke}" stroke-width="1.2"/>` +
        text(x + 12, y + 22, '◂', { size: 12, weight: 700, fill: MUTED }) +
        text(x + 48, y + 22, l, { size: 16, weight: 700, fill: c.text }) +
        text(x + 84, y + 22, '▸', { size: 12, weight: 700, fill: MUTED })
      );
    };
    const body = [
      group(20, 16, 700, 148, 'ArrayList — one continuous array', { tone: 'blue', fill: 'tint', dashed: false }),
      cells(40, 56, 52, 44, [...'ABCDE'].map((l) => ({ label: l, tone: 'blue' })).concat([{ dashed: true, fill: '#fff' }, { dashed: true, fill: '#fff' }, { dashed: true, fill: '#fff' }]), { index: true }),
      text(352, 140, 'spare capacity', { size: 12, weight: 600, fill: MUTED }),
      note(486, 74, true, 'get(i) → O(1), jumps to the slot'),
      note(486, 100, false, 'insert in middle → O(n), shifts'),
      note(486, 126, true, 'cache-friendly, low memory'),
      group(20, 180, 700, 148, 'LinkedList — nodes linked both ways', { tone: 'green', fill: 'tint', dashed: false }),
      text(88, 226, 'head', { size: 12.5, weight: 700, fill: MUTED }),
      text(388, 226, 'tail', { size: 12.5, weight: 700, fill: MUTED }),
    ];
    ['A', 'B', 'C'].forEach((l, i) => {
      const x = 40 + i * 150;
      body.push(lnode(x, 236, l));
      if (i < 2) {
        body.push(arrow([x + 96, 250, x + 148, 250], { color: GREEN }));
        body.push(arrow([x + 150, 266, x + 98, 266], { color: '#64748b' }));
      }
    });
    body.push(note(486, 238, false, 'get(i) → O(n), walks the nodes'));
    body.push(note(486, 264, true, 'add/remove at ends → O(1)'));
    body.push(note(486, 290, false, 'extra memory per node'));
    body.push(text(370, 316, 'Default choice: ArrayList. For a queue/stack use ArrayDeque.', { size: 12.5, weight: 600, fill: MUTED }));
    return {
      w: 740,
      h: 344,
      title: 'ArrayList vs LinkedList memory layout',
      desc: 'ArrayList stores elements in one continuous array with spare capacity: O(1) index access, O(n) insert in the middle. LinkedList stores separate nodes linked with prev and next pointers: O(n) index access, O(1) add or remove at the ends, more memory per element.',
      body,
    };
  },

  'arraylist-growth'() {
    const full = Array.from({ length: 10 }, (_, i) => ({ label: String.fromCharCode(65 + i), tone: 'blue' }));
    const grown = full.concat([{ label: 'K', tone: 'green' }], Array.from({ length: 4 }, () => ({ dashed: true, fill: '#fff' })));
    return {
      w: 740,
      h: 236,
      title: 'How ArrayList grows',
      desc: 'When the internal array is full, add() creates a new array 1.5 times larger (10 becomes 15), copies the old elements with Arrays.copyOf and then adds the new element.',
      body: [
        text(40, 30, 'capacity 10 — full', { size: 14, weight: 700, fill: T.blue.text, anchor: 'start', middle: false }),
        cells(40, 42, 40, 40, full),
        pill(545, 62, 'add("K") → no room', { size: 13, color: RED, border: T.rose.stroke }),
        arrow([240, 84, 240, 130], { color: BLUE, label: 'new array, size = old + old/2, copy elements', lx: 400, ly: 108 }),
        text(40, 128, 'capacity 15', { size: 14, weight: 700, fill: T.green.text, anchor: 'start', middle: false }),
        cells(40, 140, 40, 40, grown),
        text(40, 214, 'Copying is O(n), but it happens rarely, so add() is O(1) amortized. Pre-size with new ArrayList<>(n) if you know n.', { size: 13, weight: 600, fill: MUTED, anchor: 'start', middle: false }),
      ],
    };
  },

  'fail-fast-vs-fail-safe'() {
    return {
      w: 740,
      h: 320,
      title: 'Fail-fast vs fail-safe iterators',
      desc: 'A fail-fast iterator (ArrayList, HashMap) remembers modCount; if the collection is changed during iteration it throws ConcurrentModificationException. A fail-safe iterator (CopyOnWriteArrayList, concurrent collections) works on a snapshot or weakly consistent view and never throws.',
      body: [
        group(20, 16, 340, 290, 'Fail-fast (ArrayList, HashMap)', { tone: 'rose', fill: 'tint', dashed: false, size: 14 }),
        code(36, 48, 308, ['for (String s : list)', '    if (s.isEmpty())', '        list.remove(s); // modCount++'], { size: 13 }),
        box(36, 140, 146, 50, 'iterator expects', { tone: 'slate', size: 13, sub: 'modCount = 3', subSize: 13 }),
        box(198, 140, 146, 50, 'list now has', { tone: 'slate', size: 13, sub: 'modCount = 4', subSize: 13 }),
        arrow([190, 190, 190, 210], { color: RED }),
        box(36, 212, 308, 42, 'ConcurrentModificationException', { tone: 'rose', size: 14.5 }),
        text(190, 284, 'Fix: iterator.remove() or list.removeIf(…)', { size: 13, weight: 700, fill: GREEN }),
        group(380, 16, 340, 290, 'Fail-safe (CopyOnWriteArrayList)', { tone: 'green', fill: 'tint', dashed: false, size: 14 }),
        text(396, 66, 'iterator reads the old snapshot', { size: 13, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        cells(396, 76, 52, 40, ['A', 'B', 'C'].map((l) => ({ label: l, tone: 'green' }))),
        text(396, 156, 'list.add("D") makes a new copy', { size: 13, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        cells(396, 166, 52, 40, ['A', 'B', 'C', 'D'].map((l, i) => ({ label: l, tone: i === 3 ? 'amber' : 'green' }))),
        text(550, 248, 'No exception, but the iterator\nnever sees "D". Writes copy the\nwhole array → read-mostly lists only', { size: 12.5, weight: 600, fill: '#334155', lh: 1.35 }),
      ],
    };
  },

  'linkedhashmap-lru'() {
    const row = (y, label, keys, o = {}) => {
      const out = [text(20, y + 26, label, { size: 13.5, weight: 700, fill: '#1e293b', anchor: 'start', middle: false })];
      keys.forEach((k, i) => {
        const x = 200 + i * 104;
        const hl = o.hl === k;
        out.push(box(x, y, 70, 40, k, { tone: o.evict === k ? 'rose' : hl ? 'amber' : 'blue', size: 16, dashed: o.evict === k }));
        if (o.evict === k) out.push(nope(x + 35, y + 20));
        if (i < keys.length - 1) out.push(arrow([x + 70, y + 20, x + 102, y + 20], { both: true, color: '#94a3b8', width: 1.6 }));
      });
      return out;
    };
    return {
      w: 740,
      h: 320,
      title: 'LRU cache with LinkedHashMap in access order',
      desc: 'LinkedHashMap keeps a doubly linked list over its entries. In access-order mode get(B) moves B to the tail (newest). When a new entry exceeds the capacity, removeEldestEntry evicts the head (least recently used).',
      body: [
        text(235, 26, 'head = least recent', { size: 12.5, weight: 700, fill: MUTED }),
        text(547, 26, 'tail = most recent', { size: 12.5, weight: 700, fill: MUTED }),
        ...row(40, 'Start (capacity 4)', ['A', 'B', 'C', 'D']),
        ...row(110, 'get(B)', ['A', 'C', 'D', 'B'], { hl: 'B' }),
        ...row(180, 'put(E) → evict A', ['A', 'C', 'D', 'B', 'E'], { evict: 'A', hl: 'E' }),
        code(20, 240, 700, ['new LinkedHashMap<>(16, 0.75f, true)   // true = access order', '+ override removeEldestEntry() → return size() > capacity'], { size: 13 }),
      ],
    };
  },

  'priorityqueue-heap'() {
    const nodes = [
      [180, 50, '2'],
      [100, 130, '4'],
      [260, 130, '3'],
      [60, 210, '9'],
      [140, 210, '7'],
      [220, 210, '8'],
      [300, 210, '5'],
    ];
    const edges = [
      [0, 1],
      [0, 2],
      [1, 3],
      [1, 4],
      [2, 5],
      [2, 6],
    ];
    return {
      w: 740,
      h: 270,
      title: 'PriorityQueue is a binary min-heap stored in an array',
      desc: 'The smallest element is always at the root (index 0). Each parent is smaller than its children. The tree is stored in an array where the parent of i is (i − 1) / 2 and the children are 2i + 1 and 2i + 2.',
      body: [
        ...edges.map(([a, b]) => `<path d="M${nodes[a][0]},${nodes[a][1]} L${nodes[b][0]},${nodes[b][1]}" stroke="#94a3b8" stroke-width="2"/>`),
        ...nodes.map(([x, y, v], i) => `<circle cx="${x}" cy="${y}" r="22" fill="${i ? T.blue.fill : T.green.fill}" stroke="${i ? T.blue.stroke : T.green.stroke}" stroke-width="2"/>` + text(x, y, v, { size: 17, weight: 750, fill: i ? T.blue.text : T.green.text }) + text(x + 28, y - 16, String(i), { size: 11.5, weight: 700, fill: MUTED })),
        text(180, 252, 'min at the root → peek() is O(1)', { size: 13, weight: 700, fill: GREEN }),
        text(380, 60, 'Stored as an array', { size: 14, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        cells(380, 72, 46, 44, nodes.map(([, , v], i) => ({ label: v, tone: i ? 'blue' : 'green' })), { index: true }),
        text(380, 170, 'parent(i)   = (i − 1) / 2\nchildren(i) = 2i + 1, 2i + 2\noffer / poll → O(log n) (sift up / down)\nNot sorted! Iteration order is not priority order', {
          size: 13.5,
          weight: 600,
          fill: '#334155',
          anchor: 'start',
          middle: false,
          lh: 1.55,
        }),
      ],
    };
  },

  'concurrenthashmap'() {
    const bucketRow = (x, y, hl = []) => cells(x, y, 36, 40, Array.from({ length: 8 }, (_, i) => ({ label: '', tone: hl.includes(i) ? 'green' : 'slate' })));
    const th = (x, y, l, tone, sub) => box(x, y, 92, 46, l, { tone, size: 14, sub, subSize: 11.5 });
    return {
      w: 740,
      h: 320,
      title: 'Hashtable vs ConcurrentHashMap locking',
      desc: 'Hashtable and Collections.synchronizedMap use one lock for the whole map, so only one thread works at a time. ConcurrentHashMap (Java 8+) uses CAS for empty buckets and locks only the head node of one bucket, so threads on different buckets run in parallel and reads never block.',
      body: [
        group(20, 16, 340, 290, 'Hashtable / synchronizedMap', { tone: 'rose', fill: 'tint', dashed: false, size: 14 }),
        th(36, 46, 'T1', 'green', 'has the lock'),
        th(144, 46, 'T2', 'rose', 'BLOCKED'),
        th(252, 46, 'T3', 'rose', 'BLOCKED'),
        iconAt('lock', 190, 140, 30, '#e11d48'),
        text(214, 145, 'one lock', { size: 13, weight: 700, fill: RED, anchor: 'start', middle: false }),
        arrow([82, 92, 82, 120, 172, 132], { color: GREEN }),
        `<rect x="44" y="164" width="296" height="52" rx="8" fill="none" stroke="#e11d48" stroke-width="2" stroke-dasharray="6 4"/>`,
        bucketRow(46, 170),
        text(190, 254, 'One thread at a time —\neven for reads', { size: 13.5, weight: 700, fill: T.rose.text, lh: 1.35 }),
        group(380, 16, 340, 290, 'ConcurrentHashMap (Java 8+)', { tone: 'green', fill: 'tint', dashed: false, size: 14 }),
        th(396, 46, 'T1', 'green', 'CAS'),
        th(504, 46, 'T2', 'green', 'locks 1 bin'),
        th(612, 46, 'T3', 'green', 'read, no lock'),
        bucketRow(406, 170, [1, 4, 7]),
        arrow([442, 92, 442, 120, 460, 120, 460, 168], { color: GREEN }),
        arrow([550, 92, 550, 120, 568, 120, 568, 168], { color: GREEN }),
        arrow([658, 92, 658, 120, 676, 120, 676, 168], { color: GREEN }),
        text(550, 254, 'Different buckets run in parallel;\nget() never blocks', { size: 13.5, weight: 700, fill: T.green.text, lh: 1.35 }),
      ],
    };
  },
};
