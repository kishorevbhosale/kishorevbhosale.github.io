// Multithreading and concurrency diagrams (src/images/java/).
import { T, arrow, box, cross, diamond, group, iconAt, pill, queueShape, seq, text } from './lib.mjs';
import { BLUE, GREEN, MUTED, ORANGE, RED, VIOLET, card, cells, code, legend, nope, obj, tick } from './java-lib.mjs';

const tbox = (x, y, l, tone, w = 56) => box(x, y, w, 30, l, { tone, size: 13.5, r: 7 });

export default {
  'thread-lifecycle'() {
    const lbl = { size: 12.5 };
    return {
      w: 740,
      h: 400,
      title: 'Java thread lifecycle (Thread.State)',
      desc: 'NEW becomes RUNNABLE after start(). RUNNABLE covers ready and running. A thread goes to BLOCKED while waiting for a monitor lock, WAITING after wait(), join() or park() with no timeout, and TIMED_WAITING after sleep, wait or join with a timeout. It becomes TERMINATED when run() ends.',
      body: [
        box(16, 72, 110, 56, 'NEW', { tone: 'slate', sub: 'created', subSize: 12.5 }),
        group(160, 34, 420, 116, 'RUNNABLE', { tone: 'green', fill: 'tint', dashed: false, size: 15 }),
        box(190, 72, 150, 56, 'Ready', { tone: 'green', sub: 'waiting for CPU', subSize: 12.5 }),
        box(400, 72, 150, 56, 'Running', { tone: 'green', sub: 'on a CPU core', subSize: 12.5 }),
        arrow([340, 90, 398, 90], { color: GREEN }),
        arrow([400, 112, 342, 112], { color: '#64748b' }),
        text(370, 66, 'scheduler', { size: 11.5, weight: 600, fill: MUTED }),
        box(614, 72, 110, 56, 'TERMINATED', { tone: 'dark', size: 14 }),
        arrow([126, 100, 158, 100], { color: BLUE, label: 'start()', lx: 71, ly: 150 }),
        arrow([580, 100, 612, 100], { color: '#334155', label: 'run() ends', lx: 669, ly: 150 }),
        box(40, 310, 200, 70, 'BLOCKED', { tone: 'rose', sub: 'waiting for a monitor lock', subSize: 12.5 }),
        box(270, 310, 200, 70, 'WAITING', { tone: 'amber', sub: 'waits with no timeout', subSize: 12.5 }),
        box(500, 310, 220, 70, 'TIMED_WAITING', { tone: 'orange', sub: 'waits with a timeout', subSize: 12.5 }),
        arrow([190, 150, 110, 308], { color: RED, label: 'enter synchronized,\nlock is taken', lx: 150, ly: 208, labelSize: lbl.size }),
        arrow([170, 310, 230, 152], { color: GREEN, label: 'gets the lock', lx: 214, ly: 268, labelSize: lbl.size }),
        arrow([350, 150, 340, 308], { color: '#b45309', label: 'wait(), join(),\npark()', lx: 336, ly: 208, labelSize: lbl.size }),
        arrow([400, 310, 390, 152], { color: GREEN, label: 'notify(), unpark(),\njoined thread ends', lx: 416, ly: 268, labelSize: lbl.size }),
        arrow([520, 150, 580, 308], { color: ORANGE, label: 'sleep(ms), wait(ms),\njoin(ms)', lx: 538, ly: 208, labelSize: lbl.size }),
        arrow([640, 310, 560, 152], { color: GREEN, label: 'timeout or notify', lx: 640, ly: 268, labelSize: lbl.size }),
      ],
    };
  },

  'race-condition'() {
    const s = seq({
      cols: [
        { x: 110, label: 'Thread A', tone: 'blue' },
        { x: 330, label: 'count (shared)', tone: 'amber', w: 170 },
        { x: 550, label: 'Thread B', tone: 'violet' },
      ],
      msgs: [
        { from: 1, to: 0, label: 'reads 5', dashed: true },
        { from: 1, to: 2, label: 'reads 5', dashed: true },
        { note: 'computes 5 + 1 = 6', at: 0, tone: 'blue' },
        { note: 'computes 5 + 1 = 6', at: 2, tone: 'violet' },
        { from: 0, to: 1, label: 'writes 6', color: BLUE },
        { from: 2, to: 1, label: 'writes 6 (overwrites A)', color: RED },
        { note: 'count = 6, expected 7 → one update lost', at: 1, tone: 'rose' },
      ],
    });
    return {
      w: 660,
      h: s.bottom + 40,
      title: 'Race condition: lost update on count++',
      desc: 'count++ is three steps: read, add, write. Thread A and Thread B both read 5, both compute 6 and both write 6, so one increment is lost.',
      body: [s.body, pill(330, s.bottom + 18, 'count++ = read → add → write: three steps, not atomic', { size: 13, color: '#334155' })],
    };
  },

  monitor() {
    return {
      w: 740,
      h: 320,
      title: 'How a monitor works: entry set, owner and wait set',
      desc: 'Threads trying to enter a synchronized block wait in the entry set (BLOCKED). One thread owns the lock. Calling wait() releases the lock and moves the owner to the wait set (WAITING). notify() moves a waiting thread back to the entry set, where it must re-acquire the lock.',
      body: [
        group(20, 60, 200, 180, 'Entry set (BLOCKED)', { tone: 'rose', fill: 'tint', dashed: false, size: 13.5 }),
        tbox(40, 100, 'T2', 'rose'),
        tbox(110, 100, 'T3', 'rose'),
        tbox(40, 146, 'T4', 'rose'),
        text(120, 214, 'want the lock', { size: 12.5, weight: 600, fill: MUTED }),
        box(270, 90, 200, 120, 'Owner', { tone: 'green', size: 17, sub: 'T1 holds the lock and\nruns the synchronized\ncode', subSize: 13 }),
        group(520, 60, 200, 180, 'Wait set (WAITING)', { tone: 'amber', fill: 'tint', dashed: false, size: 13.5 }),
        tbox(540, 100, 'T5', 'amber'),
        tbox(610, 100, 'T6', 'amber'),
        text(620, 214, 'waiting for notify()', { size: 12.5, weight: 600, fill: MUTED }),
        arrow([220, 150, 268, 150], { color: GREEN, label: 'acquire', ly: 136 }),
        arrow([470, 130, 518, 130], { color: '#b45309', label: 'wait()', ly: 116 }),
        text(494, 176, 'releases\nthe lock', { size: 11.5, weight: 600, fill: MUTED, lh: 1.25 }),
        arrow([620, 240, 620, 290, 120, 290, 120, 242], { color: BLUE, label: 'notify() / notifyAll() → back to the entry set', at: 1 }),
        arrow([370, 90, 370, 30], { color: '#334155', label: 'exit synchronized → lock released', lx: 370, ly: 30 }),
      ],
    };
  },

  'jmm-visibility'() {
    return {
      w: 740,
      h: 360,
      title: 'Visibility problem: CPU caches and volatile',
      desc: 'Each core may keep a variable in its own cache. Thread 1 sets running = false in core 1 cache; Thread 2 keeps reading a stale true from core 2 cache and may loop forever. Declaring the field volatile forces writes to and reads from main memory.',
      body: [
        box(20, 20, 220, 62, 'Thread 1', { tone: 'blue', sub: 'running = false;', subSize: 13 }),
        box(500, 20, 220, 62, 'Thread 2', { tone: 'violet', sub: 'while (running) { … }', subSize: 13 }),
        box(20, 126, 220, 62, 'Core 1 cache', { tone: 'green', sub: 'running = false', subSize: 13 }),
        box(500, 126, 220, 62, 'Core 2 cache', { tone: 'rose', sub: 'running = true  ← stale!', subSize: 13 }),
        box(220, 236, 300, 62, 'Main memory (RAM)', { tone: 'slate', sub: 'running = false', subSize: 13 }),
        arrow([130, 82, 130, 124], { color: BLUE, label: 'write', lx: 160, ly: 104 }),
        arrow([130, 188, 130, 266, 218, 266], { color: GREEN, label: 'flushed later', at: 0, lx: 130, ly: 226 }),
        arrow([522, 266, 610, 266, 610, 192], { color: RED, dashed: true }),
        cross(610, 228, 9),
        text(640, 236, 'never\nre-read', { size: 12, weight: 700, fill: RED, anchor: 'start', lh: 1.25 }),
        arrow([610, 126, 610, 84], { color: VIOLET, label: 'reads its own cache', lx: 610, ly: 104 }),
        pill(370, 332, 'volatile: writes go straight to main memory, reads always come from it', { size: 13.5, color: GREEN, border: T.green.stroke }),
      ],
    };
  },

  'happens-before'() {
    return {
      w: 740,
      h: 330,
      title: 'Happens-before through a volatile write and read',
      desc: 'Thread A writes data = 42 and then writes the volatile flag ready = true. Thread B reads ready and sees true, then reads data. The volatile write happens-before the volatile read, so B is guaranteed to see 42.',
      body: [
        text(190, 30, 'Thread A', { size: 16, weight: 750, fill: T.blue.text }),
        text(550, 30, 'Thread B', { size: 16, weight: 750, fill: T.violet.text }),
        box(40, 50, 300, 50, 'data = 42;', { tone: 'blue', size: 15 }),
        arrow([190, 100, 190, 138], { color: '#64748b', label: 'program order', lx: 250, ly: 120 }),
        box(40, 140, 300, 56, 'ready = true;', { tone: 'violet', size: 15, sub: 'volatile write', subSize: 12.5 }),
        box(400, 140, 300, 56, 'while (!ready) { }', { tone: 'violet', size: 15, sub: 'volatile read sees true', subSize: 12.5 }),
        arrow([340, 168, 398, 168], { color: GREEN, width: 3, label: 'happens-before', ly: 120 }),
        arrow([550, 196, 550, 234], { color: '#64748b', label: 'program order', lx: 610, ly: 216 }),
        box(400, 236, 300, 50, 'print(data);  → 42 ✓', { tone: 'green', size: 15 }),
        text(370, 314, 'Everything A did before the volatile write is visible to B after it reads the flag.', { size: 13.5, weight: 600, fill: '#334155' }),
      ],
    };
  },

  'cas-loop'() {
    return {
      w: 740,
      h: 260,
      title: 'Compare-and-swap (CAS) retry loop',
      desc: 'Read the current value V, compute the new value N, then atomically set N only if memory still holds V. If another thread changed it, retry with the fresh value. No thread is ever blocked.',
      body: [
        box(20, 60, 150, 70, 'Read current', { tone: 'blue', sub: 'V = 5', subSize: 13.5 }),
        arrow([170, 95, 208, 95]),
        box(210, 60, 150, 70, 'Compute new', { tone: 'blue', sub: 'N = V + 1 = 6', subSize: 13.5 }),
        arrow([360, 95, 393, 95]),
        diamond(480, 95, 170, 100, 'memory\nstill 5?', { size: 15 }),
        arrow([565, 95, 598, 95], { color: GREEN, label: 'Yes', ly: 78 }),
        box(600, 60, 120, 70, 'Write 6', { tone: 'green', sub: 'success', subSize: 13 }),
        arrow([480, 145, 480, 196, 95, 196, 95, 132], { color: RED, label: 'No — another thread changed it → retry', at: 1 }),
        text(370, 240, 'Lock-free: done by one CPU instruction (compareAndSet). Used by AtomicInteger, ConcurrentHashMap.', { size: 13, weight: 600, fill: MUTED }),
      ],
    };
  },

  'false-sharing'() {
    const line = Array.from({ length: 8 }, (_, i) => ({ label: i === 0 ? 'a' : i === 1 ? 'b' : '', tone: i === 0 ? 'blue' : i === 1 ? 'violet' : 'slate' }));
    const padded = (l, tone) => [{ label: l, tone }].concat(Array.from({ length: 7 }, () => ({ label: '', tone: 'slate', fill: '#f1f5f9' })));
    return {
      w: 740,
      h: 300,
      title: 'False sharing on a cache line',
      desc: 'Two counters a and b sit in the same 64-byte cache line. Core 1 writes a and core 2 writes b; each write invalidates the whole line in the other core, so the line bounces between cores. Padding or @Contended puts each counter on its own line.',
      body: [
        box(20, 24, 160, 56, 'Core 1', { tone: 'blue', sub: 'writes a', subSize: 13 }),
        box(560, 24, 160, 56, 'Core 2', { tone: 'violet', sub: 'writes b', subSize: 13 }),
        arrow([182, 52, 558, 52], { color: RED, dashed: true, both: true, label: 'invalidate! the line bounces back and forth' }),
        text(370, 108, 'one 64-byte cache line', { size: 13, weight: 700, fill: MUTED }),
        cells(190, 118, 45, 40, line),
        arrow([100, 80, 100, 138, 188, 138], { color: BLUE }),
        arrow([640, 80, 640, 100, 257, 100, 257, 116], { color: VIOLET }),
        text(20, 206, 'Fix: pad the fields or use @Contended, so each counter gets its own line', { size: 14, weight: 700, fill: GREEN, anchor: 'start', middle: false }),
        cells(20, 222, 40, 36, padded('a', 'blue')),
        cells(390, 222, 40, 36, padded('b', 'violet')),
        text(180, 280, 'line 1', { size: 12, weight: 600, fill: MUTED }),
        text(550, 280, 'line 2', { size: 12, weight: 600, fill: MUTED }),
      ],
    };
  },

  deadlock() {
    return {
      w: 740,
      h: 300,
      title: 'Deadlock: circular wait between two threads',
      desc: 'Thread 1 holds Lock A and waits for Lock B. Thread 2 holds Lock B and waits for Lock A. Neither can continue. Prevent it by always taking locks in the same global order, using tryLock with a timeout, or keeping lock scopes small.',
      body: [
        box(160, 24, 140, 52, 'Lock A', { tone: 'amber', size: 15 }),
        box(160, 224, 140, 52, 'Lock B', { tone: 'amber', size: 15 }),
        box(20, 122, 130, 56, 'Thread 1', { tone: 'blue', size: 15 }),
        box(310, 122, 130, 56, 'Thread 2', { tone: 'violet', size: 15 }),
        arrow([160, 50, 85, 50, 85, 120], { color: GREEN, label: 'held by', at: 0 }),
        arrow([85, 178, 85, 250, 158, 250], { color: RED, dashed: true, label: 'waits for', at: 0 }),
        arrow([300, 250, 375, 250, 375, 180], { color: GREEN, label: 'held by', at: 0 }),
        arrow([375, 122, 375, 50, 302, 50], { color: RED, dashed: true, label: 'waits for', at: 0 }),
        text(230, 150, 'circular wait\n→ stuck forever', { size: 14, weight: 750, fill: RED, lh: 1.3 }),
        card(470, 40, 250, 220, 'Prevent it', 'green', [
          ['1.', 'lock in one global order'],
          ['2.', 'tryLock(timeout), back off'],
          ['3.', 'hold one lock at a time'],
          ['4.', 'keep lock scopes small'],
          ['Find:', 'jstack / thread dump'],
        ], { size: 13.5, lh: 30 }),
      ],
    };
  },

  'thread-pool'() {
    return {
      w: 740,
      h: 290,
      title: 'Thread pool: tasks wait in a queue, a few threads are reused',
      desc: 'Your code submits tasks and immediately gets a Future. Tasks wait in a work queue. A fixed set of worker threads take tasks from the queue, run them and then take the next one, so threads are reused instead of created per task.',
      body: [
        box(20, 70, 140, 70, 'Your code', { tone: 'blue', sub: 'submit(task)', subSize: 13 }),
        arrow([160, 105, 208, 105]),
        queueShape(210, 76, 230, 58, { slots: 4, labels: ['T6', 'T5', 'T4', 'T3'], label: 'Work queue' }),
        arrow([440, 105, 484, 105], { label: 'take()', ly: 88 }),
        group(486, 20, 234, 200, 'Worker threads (reused)', { tone: 'green', fill: 'tint', dashed: false }),
        box(502, 52, 202, 44, 'Worker 1 → running T1', { tone: 'green', size: 14 }),
        box(502, 106, 202, 44, 'Worker 2 → running T2', { tone: 'green', size: 14 }),
        box(502, 160, 202, 44, 'Worker 3 → idle, waiting', { tone: 'slate', size: 14 }),
        arrow([90, 140, 90, 196]),
        box(20, 198, 140, 60, 'Future<T>', { tone: 'violet', sub: 'get() the result later', subSize: 12 }),
        text(440, 264, 'Creating a thread is expensive; a pool creates a few and reuses them for every task.', { size: 13, weight: 600, fill: MUTED }),
      ],
    };
  },

  'thread-pool-flow'() {
    const d = (cy, l) => diamond(370, cy, 270, 80, l, { size: 14 });
    const right = (cy, l, tone) => [arrow([505, cy, 553, cy], { color: GREEN, label: 'Yes', ly: cy - 16 }), box(555, cy - 25, 170, 50, l, { tone, size: 14 })];
    return {
      w: 740,
      h: 510,
      title: 'ThreadPoolExecutor: what execute(task) does',
      desc: 'If fewer than corePoolSize threads run, start a new thread. Otherwise queue the task. If the queue is full and fewer than maximumPoolSize threads run, start an extra thread. Otherwise reject the task through the RejectedExecutionHandler.',
      body: [
        box(275, 16, 190, 44, 'execute(task)', { tone: 'blue', size: 15 }),
        arrow([370, 60, 370, 80]),
        d(120, 'threads running\n< corePoolSize?'),
        ...right(120, 'start a core thread', 'green'),
        arrow([370, 158, 370, 192], { color: RED, label: 'No', lx: 392, ly: 175 }),
        d(230, 'work queue\nhas space?'),
        ...right(230, 'add task to the queue', 'blue'),
        arrow([370, 268, 370, 302], { color: RED, label: 'No', lx: 392, ly: 285 }),
        d(340, 'threads running\n< maximumPoolSize?'),
        ...right(340, 'start an extra thread', 'amber'),
        arrow([370, 378, 370, 410], { color: RED, label: 'No', lx: 392, ly: 394 }),
        box(220, 412, 300, 50, 'reject the task', { tone: 'rose', size: 15, sub: 'RejectedExecutionHandler', subSize: 12.5 }),
        text(20, 200, 'Surprise:\nextra threads start\nonly when the queue\nis FULL. With an\nunbounded queue,\nmaximumPoolSize is\nnever used.', { size: 13, weight: 600, fill: T.amber.text, anchor: 'start', middle: false, lh: 1.4 }),
        pill(370, 488, 'Policies: AbortPolicy (default) · CallerRunsPolicy · DiscardPolicy · DiscardOldestPolicy', { size: 12.5, color: '#334155' }),
      ],
    };
  },

  'producer-consumer'() {
    return {
      w: 740,
      h: 250,
      title: 'Producer-consumer with a bounded BlockingQueue',
      desc: 'Producers put items into a bounded queue and consumers take them out. put() blocks when the queue is full and take() blocks when it is empty, so the queue handles all waiting and signalling.',
      body: [
        box(20, 40, 140, 50, 'Producer 1', { tone: 'blue', size: 15 }),
        box(20, 130, 140, 50, 'Producer 2', { tone: 'blue', size: 15 }),
        queueShape(230, 76, 280, 66, { slots: 5, labels: ['', 'T4', 'T3', 'T2', 'T1'], label: 'ArrayBlockingQueue (capacity 5)' }),
        box(580, 40, 140, 50, 'Consumer 1', { tone: 'green', size: 15 }),
        box(580, 130, 140, 50, 'Consumer 2', { tone: 'green', size: 15 }),
        arrow([160, 65, 228, 100], { color: BLUE }),
        arrow([160, 155, 228, 120], { color: BLUE }),
        text(186, 114, 'put()', { size: 13, weight: 700, fill: BLUE }),
        text(554, 114, 'take()', { size: 13, weight: 700, fill: GREEN }),
        arrow([510, 100, 578, 65], { color: GREEN }),
        arrow([510, 120, 578, 155], { color: GREEN }),
        pill(200, 222, 'put(): waits while the queue is full', { size: 13, color: T.blue.text, border: T.blue.stroke }),
        pill(545, 222, 'take(): waits while the queue is empty', { size: 13, color: T.green.text, border: T.green.stroke }),
      ],
    };
  },

  synchronizers() {
    const body = [];
    body.push(card(15, 16, 230, 300, 'CountDownLatch', 'blue', [], { sub: 'one-shot' }));
    ['W1', 'W2', 'W3'].forEach((w, i) => {
      body.push(tbox(32 + i * 68, 72, w, 'blue'));
      body.push(arrow([60 + i * 68, 102, 112 + i * 18, 150 - (i === 1 ? 4 : 0)], { color: BLUE }));
    });
    body.push(pill(130, 124, 'countDown()', { size: 11.5 }));
    body.push(`<circle cx="130" cy="172" r="24" fill="${T.blue.fill}" stroke="${T.blue.stroke}" stroke-width="2"/>`);
    body.push(text(130, 172, '3→0', { size: 14, weight: 750, fill: T.blue.text }));
    body.push(arrow([130, 196, 130, 226], { color: GREEN }));
    body.push(box(45, 228, 170, 40, 'main: await() returns', { tone: 'green', size: 13 }));
    body.push(text(130, 296, 'wait until N events happen', { size: 12.5, weight: 600, fill: MUTED }));

    body.push(card(255, 16, 230, 300, 'CyclicBarrier', 'violet', [], { sub: 'reusable' }));
    body.push(`<path d="M400,60 V250" stroke="${T.violet.stroke}" stroke-width="4" stroke-dasharray="8 6"/>`);
    body.push(text(400, 268, 'barrier', { size: 12, weight: 700, fill: T.violet.text }));
    ['T1', 'T2', 'T3'].forEach((t, i) => {
      const y = 84 + i * 56;
      body.push(tbox(270, y, t, 'violet'));
      body.push(arrow([326, y + 15, 394, y + 15], { color: VIOLET }));
      body.push(arrow([406, y + 15, 470, y + 15], { color: GREEN }));
    });
    body.push(text(370, 296, 'N threads wait for each other,\nthen all go together', { size: 12.5, weight: 600, fill: MUTED, lh: 1.3 }));

    body.push(card(495, 16, 230, 300, 'Semaphore(3)', 'green', [], { sub: 'N permits' }));
    body.push(group(510, 62, 200, 112, 'resource: 3 permits', { tone: 'green', fill: 'tint', dashed: false, size: 12.5 }));
    ['T1', 'T2', 'T3'].forEach((t, i) => body.push(tbox(522 + i * 62, 100, t, 'green')));
    body.push(text(610, 154, 'inside', { size: 12, weight: 600, fill: MUTED }));
    body.push(tbox(540, 210, 'T4', 'rose'));
    body.push(tbox(616, 210, 'T5', 'rose'));
    body.push(text(610, 260, 'acquire() blocks', { size: 12, weight: 700, fill: RED }));
    body.push(text(610, 296, 'limit concurrent access to N', { size: 12.5, weight: 600, fill: MUTED }));
    return {
      w: 740,
      h: 330,
      title: 'CountDownLatch vs CyclicBarrier vs Semaphore',
      desc: 'CountDownLatch: threads count down from N and waiting threads continue at zero; it cannot be reset. CyclicBarrier: N threads wait for each other at a barrier and then all continue; it can be reused. Semaphore: N permits limit how many threads use a resource at once.',
      body,
    };
  },

  'fork-join'() {
    const t = (x, y, w, l, tone = 'blue') => box(x, y, w, 40, l, { tone, size: 13.5, r: 8 });
    return {
      w: 740,
      h: 320,
      title: 'Fork/Join: divide and conquer with work stealing',
      desc: 'A big task is split (fork) into smaller tasks until they are small enough to compute directly, then the results are combined (join). Each worker has its own deque; an idle worker steals the oldest task from the other end of a busy worker’s deque.',
      body: [
        t(110, 20, 160, 'sum(0..8M)'),
        t(20, 100, 160, 'sum(0..4M)'),
        t(200, 100, 160, 'sum(4M..8M)'),
        t(20, 180, 76, '0..2M', 'green'),
        t(104, 180, 76, '2..4M', 'green'),
        t(200, 180, 76, '4..6M', 'green'),
        t(284, 180, 76, '6..8M', 'green'),
        arrow([160, 60, 100, 98], { color: BLUE }),
        arrow([220, 60, 280, 98], { color: BLUE }),
        arrow([70, 140, 58, 178], { color: BLUE }),
        arrow([130, 140, 142, 178], { color: BLUE }),
        arrow([250, 140, 238, 178], { color: BLUE }),
        arrow([310, 140, 322, 178], { color: BLUE }),
        text(300, 76, 'fork()', { size: 12.5, weight: 700, fill: BLUE, anchor: 'start' }),
        text(190, 250, 'small enough → compute directly,\nthen join() the results upward', { size: 13, weight: 600, fill: MUTED, lh: 1.35 }),
        group(400, 20, 320, 280, 'ForkJoinPool', { tone: 'slate', fill: 'tint', dashed: false }),
        box(416, 60, 96, 44, 'Worker 1', { tone: 'green', size: 14 }),
        cells(524, 62, 44, 40, ['T1', 'T2', 'T3', 'T4'].map((l) => ({ label: l, tone: 'blue' })), { size: 13.5 }),
        text(612, 124, 'own end: push / pop (LIFO)', { size: 12, weight: 600, fill: MUTED }),
        box(416, 200, 96, 44, 'Worker 2', { tone: 'amber', size: 14, sub: '', subSize: 12 }),
        cells(524, 202, 44, 40, [{ dashed: true, fill: '#fff' }, { dashed: true, fill: '#fff' }, { dashed: true, fill: '#fff' }, { dashed: true, fill: '#fff' }]),
        text(612, 264, 'idle → steals the oldest task', { size: 12, weight: 600, fill: MUTED }),
        arrow([546, 102, 546, 200], { color: ORANGE, label: 'steal', lx: 580, ly: 160 }),
      ],
    };
  },

  'virtual-threads'() {
    const vt = [
      'run', 'park', 'ready', 'run', 'park', 'park', 'run', 'ready', 'park', 'run', 'park', 'ready',
    ];
    const tones = { run: 'green', park: 'slate', ready: 'blue' };
    const carriers = [0, 3, 6, 9];
    const body = [
      group(20, 16, 700, 92, 'Virtual threads — cheap objects on the heap (you can have millions)', { tone: 'violet', fill: 'tint', dashed: false, size: 13.5 }),
    ];
    vt.forEach((s, i) => {
      const x = 36 + i * 56;
      const c = T[tones[s]];
      body.push(`<rect x="${x}" y="54" width="46" height="36" rx="7" fill="${s === 'ready' ? '#ffffff' : c.fill}" stroke="${c.stroke}" stroke-width="1.8"${s === 'park' ? ' stroke-dasharray="4 3"' : ''}/>`);
      body.push(text(x + 23, 72, 'VT', { size: 13, weight: 700, fill: c.text }));
    });
    body.push(group(20, 152, 700, 84, '', { tone: 'green', fill: 'tint', dashed: false }));
    carriers.forEach((vi, i) => {
      const cx = 110 + i * 170;
      body.push(box(cx - 70, 184, 140, 40, `Carrier ${i + 1}`, { tone: 'green', size: 14 }));
      body.push(arrow([36 + vi * 56 + 23, 90, cx, 182], { color: GREEN }));
      body.push(arrow([cx, 224, cx, 272], { color: '#64748b' }));
      body.push(box(cx - 70, 274, 140, 36, `OS thread ${i + 1}`, { tone: 'slate', size: 13.5 }));
    });
    body.push(pill(370, 160, 'Carrier threads = platform threads (ForkJoinPool, ≈ number of cores)', { size: 13, color: T.green.text, border: T.green.stroke, bg: T.green.fill }));
    body.push(legend(40, 338, [['green', 'mounted (running)'], ['slate', 'parked on I/O, stack saved in heap', true], ['blue', 'ready']]));
    return {
      w: 740,
      h: 356,
      title: 'Virtual threads mounted on a few carrier threads',
      desc: 'Many virtual threads share a small pool of carrier platform threads, each backed by an OS thread. When a virtual thread blocks on I/O it unmounts and its stack is stored in the heap, freeing the carrier to run another virtual thread.',
      body,
    };
  },

  'completablefuture-pipeline'() {
    const b = (x, y, l, s, tone = 'blue') => box(x, y, 128, 64, l, { tone, size: 14, sub: s, subSize: 12 });
    return {
      w: 740,
      h: 290,
      title: 'CompletableFuture pipeline',
      desc: 'supplyAsync starts getUser on a pool thread. thenCompose chains getOrders, which itself returns a future. thenCombine joins it with a parallel getPrices future. thenApply transforms the result, thenAccept consumes it. If any stage fails, exceptionally provides a fallback.',
      body: [
        b(20, 40, 'supplyAsync', 'getUser()'),
        b(166, 40, 'thenCompose', 'getOrders(user)'),
        b(312, 40, 'thenCombine', 'orders + prices'),
        b(458, 40, 'thenApply', 'total(...)'),
        b(604, 40, 'thenAccept', 'send(total)', 'green'),
        arrow([148, 72, 164, 72]),
        arrow([294, 72, 310, 72]),
        arrow([440, 72, 456, 72]),
        arrow([586, 72, 602, 72]),
        b(166, 160, 'supplyAsync', 'getPrices()', 'violet'),
        arrow([294, 192, 376, 192, 376, 106], { color: VIOLET, label: 'runs in parallel', lx: 440, ly: 150 }),
        b(458, 160, 'exceptionally', 'fallback value', 'rose'),
        arrow([522, 106, 522, 158], { color: RED, dashed: true, label: 'any stage fails', lx: 620, ly: 132 }),
        text(370, 262, 'thenApply = map (plain function)   ·   thenCompose = flatMap (function returns a future)', { size: 13, weight: 600, fill: MUTED }),
      ],
    };
  },

  threadlocal() {
    return {
      w: 740,
      h: 290,
      title: 'ThreadLocal: one value per thread',
      desc: 'Each Thread object owns a ThreadLocalMap. The same ThreadLocal key maps to a different value in each thread, so threads never see each other’s value. In thread pools, call remove() in finally or the value leaks into the next task.',
      body: [
        box(260, 16, 220, 52, 'ThreadLocal<User> CTX', { tone: 'violet', size: 15, sub: 'the same key for all threads', subSize: 12 }),
        group(20, 110, 330, 120, 'Thread 1', { tone: 'blue', fill: 'tint', dashed: false }),
        obj(40, 140, 290, 'ThreadLocalMap', ['CTX → User("alice")'], { tone: 'blue' }),
        group(390, 110, 330, 120, 'Thread 2', { tone: 'green', fill: 'tint', dashed: false }),
        obj(410, 140, 290, 'ThreadLocalMap', ['CTX → User("bob")'], { tone: 'green' }),
        arrow([320, 68, 185, 138], { color: VIOLET, dashed: true }),
        arrow([420, 68, 555, 138], { color: VIOLET, dashed: true }),
        text(370, 100, 'CTX.get()', { size: 13, weight: 700, fill: MUTED }),
        pill(370, 264, 'Thread pools reuse threads → always CTX.remove() in finally, or data leaks to the next task', { size: 13, color: RED, border: T.rose.stroke }),
      ],
    };
  },
};
