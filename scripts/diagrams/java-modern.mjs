// Java 8 and Java 17–25 feature diagrams (src/images/java/).
import { T, arrow, box, cross, group, pill, text } from './lib.mjs';
import { BLUE, GREEN, MUTED, RED, VIOLET, card, cells, code, mono, tree } from './java-lib.mjs';

export default {
  'stream-pipeline'() {
    const ops = [
      ['filter', 'x > 2', '[5, 3, 4]'],
      ['map', 'x * 10', '[50, 30, 40]'],
      ['sorted', 'natural order', '[30, 40, 50]'],
    ];
    const body = [
      box(20, 80, 130, 76, 'Source', { tone: 'blue', sub: 'list.stream()', subSize: 12.5 }),
      mono(85, 196, '[1, 5, 3, 4]', { size: 13, anchor: 'middle', fill: T.blue.text, weight: 600 }),
      group(176, 40, 390, 176, 'Intermediate operations — lazy, return a Stream', { tone: 'violet', fill: 'tint', dashed: false, size: 13 }),
      text(653, 62, 'Terminal operation', { size: 13, weight: 700, fill: T.green.text }),
      box(590, 80, 130, 76, 'collect', { tone: 'green', sub: 'toList()\nstarts the work', subSize: 12.5 }),
      mono(655, 196, '[30, 40, 50]', { size: 13, anchor: 'middle', fill: T.green.text, weight: 700 }),
      arrow([150, 118, 190, 118], { color: BLUE }),
    ];
    ops.forEach(([l, s, out], i) => {
      const x = 192 + i * 124;
      body.push(box(x, 80, 110, 76, l, { tone: 'violet', sub: s, subSize: 12.5 }));
      body.push(mono(x + 55, 196, out, { size: 12.5, anchor: 'middle', fill: T.violet.text, weight: 600 }));
      body.push(arrow([x + 110, 118, x + 122, 118], { color: VIOLET }));
    });
    body.push(arrow([564, 118, 588, 118], { color: GREEN }));
    body.push(pill(370, 248, 'No terminal operation → nothing runs. Elements flow one by one through the whole chain.', { size: 13, color: '#334155' }));
    return {
      w: 740,
      h: 270,
      title: 'Stream pipeline: source, intermediate and terminal operations',
      desc: 'A stream starts from a source, passes through lazy intermediate operations such as filter, map and sorted, and only runs when a terminal operation such as collect is called. Example: [1, 5, 3, 4] filtered to x > 2, multiplied by 10 and sorted gives [30, 40, 50].',
      body,
    };
  },

  'map-vs-flatmap'() {
    const row = (y, title, sub, opLabel, outs, outW, outLabel, tone) => [
      text(20, y + 18, title, { size: 16, weight: 750, fill: T[tone].text, anchor: 'start', middle: false }),
      text(20, y + 40, sub, { size: 12.5, weight: 500, fill: MUTED, anchor: 'start', middle: false }),
      cells(176, y, 104, 44, ['"hi there"', '"java"'], { mono: true, size: 13, tone: 'blue' }),
      arrow([386, y + 22, 452, y + 22], { color: T[tone].stroke, label: opLabel, ly: y - 20 }),
      cells(456, y, outW, 44, outs, { mono: true, size: 13, tone }),
      text(456 + (outs.length * outW) / 2, y + 66, outLabel, { size: 12.5, weight: 700, fill: MUTED }),
    ];
    return {
      w: 740,
      h: 280,
      title: 'map vs flatMap',
      desc: 'map turns each element into exactly one result, so splitting two strings gives a stream of two arrays. flatMap turns each element into a stream and flattens them, giving one stream of three words.',
      body: [
        ...row(40, 'map', '1 in → 1 out', 'map(split)', ['[hi, there]', '[java]'], 120, 'Stream<String[]> — 2 arrays', 'amber'),
        ...row(170, 'flatMap', '1 in → many, flattened', 'flatMap(split)', ['hi', 'there', 'java'], 84, 'Stream<String> — 3 words', 'green'),
      ],
    };
  },

  'functional-interfaces'() {
    const items = [
      ['Supplier<T>', 'T get()', 'blue', 'gives a value, takes nothing', '() -> new ArrayList<>()'],
      ['Consumer<T>', 'void accept(T t)', 'violet', 'takes a value, returns nothing', 's -> System.out.println(s)'],
      ['Function<T, R>', 'R apply(T t)', 'green', 'turns a T into an R', 's -> s.length()'],
      ['Predicate<T>', 'boolean test(T t)', 'amber', 'answers yes or no', 's -> s.isEmpty()'],
    ];
    const body = [];
    items.forEach(([n, m, tone, d, ex], i) => {
      const x = 20 + (i % 2) * 360;
      const y = 16 + Math.floor(i / 2) * 138;
      body.push(card(x, y, 340, 124, n, tone, [d], { sub: m, size: 14 }));
      body.push(mono(x + 14, y + 104, ex, { size: 13.5, fill: T[tone].text, weight: 600 }));
    });
    body.push(text(20, 316, 'Also: BiFunction<T,U,R> · UnaryOperator<T> (T → T) · BinaryOperator<T> ((T,T) → T) · Runnable (() → void)', { size: 13, weight: 600, fill: MUTED, anchor: 'start', middle: false }));
    return {
      w: 740,
      h: 334,
      title: 'The four core functional interfaces',
      desc: 'Supplier gives a value and takes nothing. Consumer takes a value and returns nothing. Function turns a T into an R. Predicate takes a value and returns true or false.',
      body,
    };
  },

  'collectors-grouping'() {
    const emps = [
      ['Ana', 'IT', 'blue'],
      ['Raj', 'HR', 'green'],
      ['Bo', 'IT', 'blue'],
      ['Mia', 'Sales', 'amber'],
      ['Li', 'HR', 'green'],
    ];
    const groups = [
      ['IT', ['Ana', 'Bo'], 'blue'],
      ['HR', ['Raj', 'Li'], 'green'],
      ['Sales', ['Mia'], 'amber'],
    ];
    const body = [text(95, 30, 'List<Employee>', { size: 13.5, weight: 700, fill: MUTED })];
    emps.forEach(([n, d, tone], i) => body.push(box(20, 42 + i * 44, 150, 36, `${n} · ${d}`, { tone, size: 14, r: 8 })));
    body.push(arrow([176, 140, 330, 140], { color: VIOLET, width: 2.5 }));
    body.push(text(253, 122, 'groupingBy(', { size: 13, weight: 700, fill: VIOLET }));
    body.push(text(253, 164, 'Employee::dept)', { size: 13, weight: 700, fill: VIOLET }));
    body.push(group(340, 20, 380, 236, 'Map<String, List<Employee>>', { tone: 'violet', fill: 'tint', dashed: false, size: 13.5 }));
    groups.forEach(([k, vs, tone], i) => {
      const y = 58 + i * 62;
      body.push(box(356, y, 90, 44, `"${k}"`, { tone, size: 14 }));
      body.push(arrow([446, y + 22, 470, y + 22], { color: '#64748b' }));
      body.push(cells(472, y + 2, 70, 40, vs.map((v) => ({ label: v, tone })), { size: 14 }));
    });
    body.push(text(370, 284, 'Downstream: groupingBy(dept, counting()) → {IT=2, HR=2, Sales=1}.  partitioningBy(p) → only true / false keys.', { size: 12.5, weight: 600, fill: MUTED }));
    return {
      w: 740,
      h: 300,
      title: 'Collectors.groupingBy',
      desc: 'groupingBy(Employee::dept) turns a list of employees into a map from department to the list of employees in it: IT has Ana and Bo, HR has Raj and Li, Sales has Mia.',
      body,
    };
  },

  'parallel-stream'() {
    const parts = [
      ['1, 2', '3'],
      ['3, 4', '7'],
      ['5, 6', '11'],
      ['7, 8', '15'],
    ];
    const body = [
      text(370, 22, 'IntStream.rangeClosed(1, 8).parallel().sum()', { size: 14, weight: 700, fill: '#334155' }),
      cells(170, 34, 50, 40, ['1', '2', '3', '4', '5', '6', '7', '8'].map((l) => ({ label: l, tone: 'blue' }))),
    ];
    parts.forEach(([v, s], i) => {
      const cx = 110 + i * 173;
      body.push(arrow([195 + i * 100 + 25, 74, cx, 108], { color: BLUE }));
      body.push(box(cx - 70, 110, 140, 54, v, { tone: 'violet', size: 15, sub: `worker ${i + 1}`, subSize: 12 }));
      body.push(arrow([cx, 164, cx, 186], { color: VIOLET }));
      body.push(box(cx - 40, 188, 80, 36, s, { tone: 'amber', size: 15 }));
      body.push(arrow([cx, 224, 370, 256], { color: GREEN }));
    });
    body.push(box(310, 258, 120, 40, '36', { tone: 'green', size: 17 }));
    body.push(text(20, 92, 'split', { size: 12.5, weight: 700, fill: BLUE, anchor: 'start' }));
    body.push(text(20, 206, 'partial', { size: 12.5, weight: 700, fill: '#b45309', anchor: 'start' }));
    body.push(text(470, 282, 'combine', { size: 12.5, weight: 700, fill: GREEN, anchor: 'start' }));
    return {
      w: 740,
      h: 312,
      title: 'How a parallel stream works',
      desc: 'The source is split into chunks by its Spliterator. Each chunk is processed by a worker of the shared ForkJoinPool common pool, producing partial results, which are then combined into the final result.',
      body,
    };
  },

  'lts-timeline'() {
    const rel = [
      ['8', 'Mar 2014', 'blue', ['Lambdas', 'Stream API', 'Optional', 'java.time', 'Default methods']],
      ['11', 'Sep 2018', 'teal', ['var (10)', 'List.of / Map.of', 'HttpClient', 'String.isBlank()', 'java Main.java']],
      ['17', 'Sep 2021', 'violet', ['Records', 'Sealed classes', 'Text blocks', 'Switch expressions', 'instanceof pattern']],
      ['21', 'Sep 2023', 'green', ['Virtual threads', 'Switch patterns', 'Record patterns', 'Sequenced colls', 'Generational ZGC']],
      ['25', 'Sep 2025', 'orange', ['Scoped values', 'Stream gatherers', 'Compact source', 'Flexible ctors', 'Module imports']],
    ];
    const body = [`<path d="M40,52 H700" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/>`];
    rel.forEach(([v, d, tone, feats], i) => {
      const cx = 82 + i * 144;
      const c = T[tone];
      body.push(`<circle cx="${cx}" cy="52" r="26" fill="${c.stroke}"/>`);
      body.push(text(cx, 52, v, { size: 19, weight: 800, fill: '#ffffff' }));
      body.push(text(cx, 98, d, { size: 12.5, weight: 700, fill: MUTED }));
      body.push(`<rect x="${cx - 66}" y="110" width="132" height="146" rx="10" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.6"/>`);
      feats.forEach((f, j) => body.push(text(cx, 134 + j * 26, f, { size: 13, weight: 600, fill: c.text })));
    });
    body.push(text(370, 284, 'LTS = long-term support. Since 17, a new LTS ships every 2 years (next: 29).', { size: 13, weight: 600, fill: MUTED }));
    return {
      w: 740,
      h: 300,
      title: 'Java LTS releases and their headline features',
      desc: 'Java 8 (2014): lambdas, streams, Optional, java.time. Java 11 (2018): var, List.of, HttpClient, new String methods. Java 17 (2021): records, sealed classes, text blocks, switch expressions. Java 21 (2023): virtual threads, pattern matching for switch, record patterns. Java 25 (2025): scoped values, stream gatherers, compact source files, flexible constructors, module imports.',
      body,
    };
  },

  'sealed-hierarchy'() {
    return {
      w: 740,
      h: 400,
      title: 'Sealed interface with permitted subclasses',
      desc: 'sealed interface Shape permits Circle, Square and Rect. Circle is final, Square is a record (implicitly final), Rect is non-sealed so any class may extend it. A switch over Shape covers every case without a default.',
      body: [
        box(240, 16, 260, 60, 'sealed interface Shape', { tone: 'violet', size: 15.5, sub: 'permits Circle, Square, Rect', subSize: 12.5 }),
        box(20, 128, 210, 60, 'final class Circle', { tone: 'green', size: 15, sub: 'nobody can extend it', subSize: 12.5 }),
        box(265, 128, 210, 60, 'record Square', { tone: 'green', size: 15, sub: 'records are final', subSize: 12.5 }),
        box(510, 128, 210, 60, 'non-sealed class Rect', { tone: 'amber', size: 15, sub: 'opens the hierarchy again', subSize: 12.5 }),
        arrow([125, 128, 300, 78]),
        arrow([370, 128, 370, 78]),
        arrow([615, 128, 440, 78]),
        box(510, 240, 210, 52, 'class Fancy extends Rect', { tone: 'slate', size: 14 }),
        arrow([615, 240, 615, 190]),
        text(615, 316, 'any subclass is allowed\nbelow a non-sealed class', { size: 12.5, weight: 600, fill: MUTED, lh: 1.3 }),
        code(20, 218, 470, ['double area(Shape s) {', '  return switch (s) {', '    case Circle c -> Math.PI * c.r() * c.r();', '    case Square q -> q.side() * q.side();', '    case Rect r   -> r.w() * r.h();', '  };  // exhaustive: no default needed', '}'], { size: 12.5, lh: 21 }),
      ],
    };
  },

  'record-anatomy'() {
    const t = tree(330, 16, 390, [
      { label: 'final class Point extends Record', kind: 'g', note: '' },
      { label: 'private final int x, y', kind: 'g', note: 'fields' },
      { label: 'Point(int x, int y)', kind: 'g', note: 'canonical constructor' },
      { label: 'x()  and  y()', kind: 'g', note: 'accessors (not getX)' },
      { label: 'equals()  +  hashCode()', kind: 'g', note: 'use all fields' },
      { label: 'toString()', kind: 'g', note: 'Point[x=1, y=2]' },
    ], { row: 44, bh: 36, size: 14.5 });
    return {
      w: 740,
      h: 300,
      title: 'What the compiler generates for a record',
      desc: 'From record Point(int x, int y) the compiler generates a final class extending Record with private final fields, a canonical constructor, accessors x() and y(), equals and hashCode over all fields, and toString.',
      body: [
        text(20, 96, 'You write one line:', { size: 13.5, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        code(20, 108, 270, ['record Point(int x, int y) { }'], { size: 13.5 }),
        arrow([290, 130, 326, 130], { color: GREEN, width: 2.5 }),
        text(308, 116, 'javac', { size: 12, weight: 700, fill: GREEN }),
        text(20, 190, 'Immutable data carrier.\nCan add methods, static fields\nand validation in a compact\nconstructor; cannot extend a class.', { size: 12.5, weight: 600, fill: MUTED, anchor: 'start', middle: false, lh: 1.4 }),
        t.body,
      ],
    };
  },

  'structured-concurrency'() {
    return {
      w: 740,
      h: 290,
      title: 'Structured concurrency: subtasks live inside a scope',
      desc: 'handle() opens a StructuredTaskScope, forks findUser and fetchOrders in parallel and joins. Both must finish before the scope closes. If one fails, the other is cancelled automatically, so no thread outlives the method.',
      body: [
        box(20, 100, 120, 64, 'handle()', { tone: 'blue', size: 15, sub: 'request', subSize: 12.5 }),
        group(170, 30, 400, 210, 'try (var scope = StructuredTaskScope.open())', { tone: 'violet', fill: 'tint', dashed: false, size: 13 }),
        box(190, 66, 180, 56, 'fork(findUser)', { tone: 'violet', size: 14, sub: 'virtual thread', subSize: 12 }),
        box(190, 150, 180, 56, 'fork(fetchOrders)', { tone: 'violet', size: 14, sub: 'virtual thread', subSize: 12 }),
        box(420, 100, 130, 64, 'join()', { tone: 'amber', size: 15, sub: 'wait for both', subSize: 12.5 }),
        arrow([140, 132, 170, 132, 170, 94, 188, 94], { color: BLUE }),
        arrow([170, 132, 170, 178, 188, 178], { color: BLUE }),
        arrow([370, 94, 395, 94, 395, 120, 418, 120], { color: VIOLET }),
        arrow([370, 178, 395, 178, 395, 144, 418, 144], { color: VIOLET }),
        cross(352, 178, 8),
        arrow([550, 132, 598, 132], { color: GREEN }),
        box(600, 100, 120, 64, 'Response', { tone: 'green', size: 15, sub: 'user + orders', subSize: 12.5 }),
        text(370, 266, 'One subtask fails → the other is cancelled and the error is thrown from join(). Preview in JDK 25.', { size: 13, weight: 600, fill: RED }),
      ],
    };
  },

  'java-time-types'() {
    const t = tree(20, 16, 700, [
      { label: 'Human time, no time zone', kind: 'd', note: '' },
      { label: 'LocalDate', depth: 1, note: '2025-03-14  ·  birthday, holiday' },
      { label: 'LocalTime', depth: 1, note: '10:15:30  ·  shop opening time' },
      { label: 'LocalDateTime', depth: 1, note: '2025-03-14T10:15  ·  local meeting time' },
      { label: 'With a zone or offset', kind: 'd', note: '' },
      { label: 'ZonedDateTime', depth: 1, kind: 'g', note: '…T10:15+05:30[Asia/Kolkata]  ·  scheduling, DST-aware' },
      { label: 'Instant', depth: 1, kind: 'g', note: '2025-03-14T04:45:30Z  ·  timestamps in logs and DB' },
      { label: 'Amounts of time', kind: 'd', note: '' },
      { label: 'Duration', depth: 1, kind: 'o', note: 'PT2H30M  ·  seconds / nanos (machine time)' },
      { label: 'Period', depth: 1, kind: 'o', note: 'P1Y2M3D  ·  years, months, days (calendar)' },
    ], { row: 40, bh: 32, size: 14.5, noteSize: 13 });
    return {
      w: 740,
      h: t.h + 56,
      title: 'java.time types and when to use each',
      desc: 'LocalDate, LocalTime and LocalDateTime have no time zone. ZonedDateTime includes a zone and Instant is a UTC timestamp. Duration measures time-based amounts and Period date-based amounts. All are immutable and thread-safe.',
      body: [t.body, text(370, t.h + 40, 'All java.time types are immutable and thread-safe (unlike Date and SimpleDateFormat).', { size: 13, weight: 600, fill: GREEN })],
    };
  },
};
