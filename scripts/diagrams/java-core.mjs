// Java basics, OOP and exception-handling diagrams (src/images/java/).
import { T, arrow, box, diamond, group, pill, text } from './lib.mjs';
import { BLUE, GREEN, MUTED, ORANGE, RED, VIOLET, card, cells, code, dot, legend, mono, nope, obj, steps, tick, tree } from './java-lib.mjs';

const slot = (x, y, w, name, o = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="38" rx="7" fill="#ffffff" stroke="${T[o.tone || 'orange'].stroke}" stroke-width="1.8"/>` +
  mono(x + 12, y + 24, name, { size: 14.5, weight: 600 }) +
  dot(x + w - 16, y + 19);

export default {
  'java-execution-flow'() {
    const inner = [
      ['Class loader', 'loads .class'],
      ['Verifier', 'checks safety'],
      ['Interpreter', 'runs bytecode'],
      ['JIT compiler', 'hot code → native'],
      ['CPU', 'machine code'],
    ];
    const body = [
      box(60, 24, 200, 72, 'Hello.java', { tone: 'blue', sub: 'source code you write' }),
      box(460, 24, 200, 72, 'Hello.class', { tone: 'violet', sub: 'bytecode (same file everywhere)', subSize: 12.5 }),
      arrow([260, 60, 458, 60], { color: BLUE, label: 'javac compiles' }),
    ];
    ['Windows', 'Linux', 'macOS'].forEach((os, i) => {
      const x = 30 + i * 230;
      body.push(arrow([560, 96, 560, 124, x + 100, 124, x + 100, 158], { color: VIOLET }));
      body.push(box(x, 160, 200, 70, `JVM for ${os}`, { tone: 'green', sub: 'platform-specific JVM' }));
    });
    body.push(pill(245, 124, 'same bytecode', { size: 12.5, color: VIOLET, border: T.violet.stroke }));
    body.push(group(20, 278, 680, 128, 'What happens inside every JVM', { tone: 'slate', fill: 'tint', dashed: false }));
    body.push(arrow([360, 230, 360, 276], { dashed: true }));
    inner.forEach(([l, s], i) => {
      const x = 36 + i * 136;
      body.push(box(x, 314, 116, 72, l, { tone: i === 4 ? 'dark' : 'indigo', sub: i === 4 ? '' : s, size: 15, subSize: 12.5 }));
      if (i === 4) body.push(text(x + 58, 368, s, { size: 12.5, weight: 500, fill: '#cbd5e1' }));
      if (i) body.push(arrow([x - 20, 350, x - 2, 350]));
    });
    return {
      w: 720,
      h: 420,
      title: 'Java execution flow: write once, run anywhere',
      desc: 'javac compiles Hello.java into Hello.class bytecode. The same bytecode runs on a Windows, Linux or macOS JVM. Inside each JVM the class loader loads it, the verifier checks it, the interpreter runs it and the JIT compiles hot code to machine code.',
      body,
    };
  },

  'jdk-jre-jvm'() {
    const tools = ['javac — compile', 'jar — package', 'jshell — try code', 'jdb — debug', 'jcmd · jstack · jmap', 'jlink — custom runtime'];
    return {
      w: 680,
      h: 330,
      title: 'JDK contains the JRE, which contains the JVM',
      desc: 'JDK = JRE + development tools such as javac, jar, jshell, jdb, jcmd and jlink. JRE = JVM + Java class libraries. JVM = class loader, interpreter, JIT and garbage collector.',
      body: [
        group(20, 16, 640, 298, 'JDK  =  JRE  +  development tools', { tone: 'indigo', fill: 'tint', dashed: false, size: 15 }),
        group(36, 52, 384, 246, 'JRE  =  JVM  +  class libraries', { tone: 'green', fill: '#ffffff', dashed: false, size: 14.5 }),
        box(54, 88, 348, 64, 'Java class libraries', { tone: 'teal', sub: 'java.lang · java.util · java.io · java.net …', subSize: 13 }),
        box(54, 166, 348, 116, 'JVM', { tone: 'amber', size: 20, sub: 'runs bytecode:\nclass loader · interpreter · JIT · GC' }),
        text(440, 70, 'Tools only in the JDK', { size: 13.5, weight: 700, fill: T.indigo.text, anchor: 'start', middle: false }),
        ...tools.map((t, i) => box(440, 84 + i * 36, 204, 30, t, { tone: 'slate', size: 13.5, weight: 600, r: 8 })),
      ],
    };
  },

  'jvm-architecture'() {
    return {
      w: 720,
      h: 480,
      title: 'JVM architecture',
      desc: 'Class files enter the class loader subsystem (loading, linking, initialization). Runtime data areas hold the shared heap and method area plus per-thread stacks, PC registers and native stacks. The execution engine (interpreter, JIT, GC) runs the code and calls native libraries through JNI.',
      body: [
        box(20, 40, 130, 64, '.class files', { tone: 'violet', sub: 'bytecode' }),
        group(180, 16, 520, 112, 'Class loader subsystem', { tone: 'indigo', fill: 'tint', dashed: false }),
        box(196, 46, 150, 66, 'Loading', { tone: 'indigo', sub: 'read bytes', subSize: 12.5 }),
        box(366, 46, 150, 66, 'Linking', { tone: 'indigo', sub: 'verify, prepare,\nresolve', subSize: 12.5 }),
        box(536, 46, 150, 66, 'Initialization', { tone: 'indigo', sub: 'static blocks run', subSize: 12.5, size: 15 }),
        arrow([150, 72, 194, 72]),
        arrow([346, 79, 364, 79]),
        arrow([516, 79, 534, 79]),
        arrow([440, 128, 440, 158]),
        group(20, 160, 680, 160, 'Runtime data areas (memory)', { tone: 'slate', fill: 'tint', dashed: false }),
        group(36, 190, 290, 116, 'Shared by all threads', { tone: 'green', fill: '#ffffff' }),
        box(50, 222, 126, 70, 'Heap', { tone: 'green', sub: 'objects, arrays', subSize: 12.5 }),
        box(188, 222, 126, 70, 'Method area', { tone: 'green', sub: 'class metadata\n(Metaspace)', subSize: 12.5, size: 15 }),
        group(342, 190, 342, 116, 'One per thread', { tone: 'orange', fill: '#ffffff' }),
        box(354, 222, 102, 70, 'JVM stack', { tone: 'orange', sub: 'method\nframes', subSize: 12.5, size: 14 }),
        box(466, 222, 102, 70, 'PC register', { tone: 'orange', sub: 'current\ninstruction', subSize: 12.5, size: 14 }),
        box(578, 222, 102, 70, 'Native stack', { tone: 'orange', sub: 'for JNI\ncalls', subSize: 12.5, size: 14 }),
        arrow([240, 320, 240, 354], { both: true }),
        group(20, 356, 440, 110, 'Execution engine', { tone: 'violet', fill: 'tint', dashed: false }),
        box(36, 388, 128, 64, 'Interpreter', { tone: 'violet', sub: 'runs bytecode', subSize: 12.5, size: 15 }),
        box(176, 388, 128, 64, 'JIT compiler', { tone: 'violet', sub: 'hot code → native', subSize: 12.5, size: 15 }),
        box(316, 388, 128, 64, 'GC', { tone: 'violet', sub: 'garbage collector', subSize: 12.5 }),
        arrow([460, 420, 488, 420], { both: true }),
        box(490, 388, 96, 64, 'JNI', { tone: 'teal', sub: 'native\ninterface', subSize: 12.5 }),
        arrow([586, 420, 604, 420]),
        box(606, 388, 94, 64, 'Native\nlibraries', { tone: 'slate', size: 14 }),
      ],
    };
  },

  'jit-tiered'() {
    return {
      w: 740,
      h: 320,
      title: 'Tiered JIT compilation in HotSpot',
      desc: 'Bytecode starts in the interpreter (level 0), which counts calls and loops. Hot code is compiled quickly by C1 (levels 1 to 3), very hot code is recompiled by C2 (level 4) with full optimization. Compiled code is stored in the code cache. If an assumption breaks, the JVM deoptimizes back to the interpreter.',
      body: [
        box(20, 70, 120, 84, 'Bytecode', { tone: 'violet', sub: '.class' }),
        box(180, 70, 160, 84, 'Interpreter', { tone: 'slate', sub: 'level 0\ncounts calls & loops', subSize: 12.5 }),
        box(390, 70, 150, 84, 'C1 compiler', { tone: 'amber', sub: 'levels 1–3\nquick compile', subSize: 12.5 }),
        box(590, 70, 140, 84, 'C2 compiler', { tone: 'green', sub: 'level 4\nmax optimization', subSize: 12.5 }),
        arrow([140, 112, 178, 112]),
        arrow([340, 112, 388, 112], { color: ORANGE, label: 'hot', lx: 364, ly: 52 }),
        arrow([540, 112, 588, 112], { color: GREEN, label: 'very hot', lx: 564, ly: 52 }),
        arrow([660, 70, 660, 22, 260, 22, 260, 68], { color: RED, dashed: true, label: 'deoptimize if an assumption breaks', at: 1 }),
        `<path d="M400,232 v60 a150,10 0 0 0 300,0 v-60" fill="${T.orange.fill}" stroke="${T.orange.stroke}" stroke-width="2"/>`,
        `<ellipse cx="550" cy="232" rx="150" ry="10" fill="${T.orange.fill}" stroke="${T.orange.stroke}" stroke-width="2"/>`,
        text(550, 262, 'Code cache', { size: 16, weight: 700, fill: T.orange.text }),
        text(550, 284, 'compiled native code (off-heap)', { size: 13, weight: 500, fill: MUTED }),
        arrow([465, 154, 465, 220], { color: ORANGE }),
        arrow([660, 154, 660, 220], { color: GREEN }),
        text(20, 214, '• Cold code stays interpreted (no compile cost)\n• Hot methods and loops get compiled\n• OSR swaps a running loop to compiled code\n• Full code cache → JIT stops (slow app)', {
          size: 13.5,
          weight: 500,
          fill: '#334155',
          anchor: 'start',
          middle: false,
          lh: 1.6,
        }),
      ],
    };
  },

  'classloader-delegation'() {
    const levels = [
      ['Bootstrap class loader', 'java.base: String, Object, List…', 'indigo'],
      ['Platform class loader', 'java.sql, java.xml… (Java 9+)', 'teal'],
      ['Application class loader', 'your classes: classpath / module path', 'green'],
    ];
    const body = [];
    levels.forEach(([l, s, tn], i) => body.push(box(210, 24 + i * 140, 280, 76, l, { tone: tn, sub: s, subSize: 13 })));
    [0, 1].forEach((i) => {
      const top = 100 + i * 140;
      body.push(arrow([300, top + 64, 300, top + 2], { color: BLUE, label: '1. ask parent first', lx: 205, ly: top + 32 }));
      body.push(arrow([400, top, 400, top + 62], { color: GREEN, dashed: true, label: '2. parent failed → try myself', lx: 520, ly: top + 32 }));
    });
    body.push(box(20, 318, 150, 52, 'Load', { tone: 'slate', sub: 'com.app.User', subSize: 13 }));
    body.push(arrow([170, 344, 208, 344]));
    body.push(text(510, 50, 'Native code;\ngetClassLoader()\nreturns null', { size: 12.5, weight: 600, fill: MUTED, anchor: 'start', middle: false, lh: 1.35 }));
    body.push(text(350, 412, 'Nobody finds it → ClassNotFoundException', { size: 14, weight: 700, fill: RED }));
    return {
      w: 700,
      h: 430,
      title: 'Class loader delegation (parent-first)',
      desc: 'A class load request goes to the Application class loader, which first asks the Platform loader, which first asks the Bootstrap loader. Only if a parent cannot find the class does the child try to load it itself. If no loader finds it, ClassNotFoundException is thrown.',
      body,
    };
  },

  'class-loading-phases'() {
    return {
      w: 740,
      h: 236,
      title: 'Class loading phases: loading, linking, initialization',
      desc: 'Loading reads the class bytes and creates a Class object. Linking verifies the bytecode, prepares static fields with default values and resolves symbolic references. Initialization runs static blocks and static field assignments.',
      body: [
        box(12, 70, 132, 110, 'Loading', { tone: 'blue', sub: 'find .class bytes,\ncreate Class\nobject', subSize: 12.5 }),
        group(160, 40, 436, 152, 'Linking', { tone: 'violet', fill: 'tint', dashed: false }),
        box(172, 70, 128, 110, 'Verify', { tone: 'violet', sub: 'is the bytecode\nvalid and safe?', subSize: 12.5 }),
        box(314, 70, 128, 110, 'Prepare', { tone: 'violet', sub: 'static fields get\ndefaults\n(0, false, null)', subSize: 12.5 }),
        box(456, 70, 128, 110, 'Resolve', { tone: 'violet', sub: 'symbolic names\n→ real memory\nreferences', subSize: 12.5 }),
        box(614, 70, 114, 110, 'Initialize', { tone: 'green', sub: 'run static\nblocks and\nassignments', subSize: 12.5 }),
        arrow([144, 125, 158, 125]),
        arrow([300, 125, 312, 125]),
        arrow([442, 125, 454, 125]),
        arrow([596, 125, 612, 125]),
        pill(370, 216, 'Lazy: triggered by the first new, static method call or static field access', { size: 13, color: '#334155' }),
      ],
    };
  },

  'stack-vs-heap'() {
    return {
      w: 720,
      h: 384,
      title: 'Stack vs heap',
      desc: 'Inside main(), the primitive age = 30 is stored directly in the stack frame. The references p and name sit in the frame and point to objects on the heap: a Person object and the "Ravi" string in the string pool.',
      body: [
        code(20, 14, 680, [
          'void main() {',
          ['    int age = 30;                       // value lives in the stack frame', '#0f172a'],
          '    String name = "Ravi";               // reference on stack, text on heap',
          '    Person p = new Person(name, age);   // reference on stack, object on heap',
          '}',
        ], { size: 13.5 }),
        group(20, 172, 270, 196, 'Stack (one per thread)', { tone: 'orange', fill: 'tint', dashed: false }),
        group(330, 172, 370, 196, 'Heap (shared by all threads)', { tone: 'green', fill: 'tint', dashed: false }),
        obj(38, 206, 234, 'main() frame', ['int age     = 30', 'Person p        ', 'String name     '], { tone: 'orange', rh: 32 }),
        dot(252, 268),
        dot(252, 300),
        text(155, 356, 'frame is removed when main() returns', { size: 12.5, weight: 600, fill: MUTED }),
        obj(358, 214, 170, 'Person object', ['name   ', 'age = 30'], { tone: 'blue' }),
        dot(440, 258),
        group(550, 204, 136, 104, 'String pool', { tone: 'violet', fill: '#ffffff' }),
        box(564, 238, 108, 54, '"Ravi"', { tone: 'violet' }),
        arrow([252, 268, 356, 268], { color: '#334155' }),
        arrow([252, 300, 306, 300, 306, 340, 618, 340, 618, 294], { color: '#334155' }),
        arrow([440, 258, 562, 258], { color: '#334155' }),
      ],
    };
  },

  'pass-by-value'() {
    const panel = (px, title, tone, codeLines, reassign) => {
      const out = [
        group(px, 16, 340, 312, title, { tone, fill: 'tint', dashed: false, size: 14 }),
        code(px + 16, 50, 308, codeLines, { size: 13 }),
        text(px + 16, 152, 'main()', { size: 12.5, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        slot(px + 16, 160, 120, 'dog'),
        text(px + 16, 232, 'rename()  — gets a copy', { size: 12.5, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        slot(px + 16, 240, 120, 'd'),
      ];
      if (!reassign) {
        out.push(obj(px + 190, 190, 136, 'Dog', ['name="Rex"'], { tone: 'blue' }));
        out.push(arrow([px + 120, 179, px + 168, 179, px + 168, 205, px + 188, 205], { color: '#334155' }));
        out.push(arrow([px + 120, 259, px + 168, 259, px + 168, 234, px + 188, 234], { color: '#334155' }));
        out.push(pill(px + 170, 308, 'dog.getName() → "Rex"', { size: 13, color: GREEN, border: T.green.stroke }));
      } else {
        out.push(obj(px + 190, 146, 136, 'Dog', ['name="Max"'], { tone: 'blue' }));
        out.push(obj(px + 190, 228, 136, 'new Dog', ['name="Rex"'], { tone: 'amber' }));
        out.push(arrow([px + 120, 179, px + 188, 179], { color: '#334155' }));
        out.push(arrow([px + 120, 259, px + 188, 259], { color: '#334155' }));
        out.push(pill(px + 170, 308, 'dog.getName() → "Max"', { size: 13, color: RED, border: T.rose.stroke }));
      }
      return out;
    };
    return {
      w: 740,
      h: 344,
      title: 'Java is always pass-by-value',
      desc: 'The method receives a copy of the reference. Changing the object through the copy is visible to the caller. Reassigning the copy to a new object is not visible to the caller.',
      body: [
        panel(20, 'Change the object → caller sees it', 'green', ['rename(dog);', '// inside: d.setName("Rex");']),
        panel(380, 'Reassign the copy → caller unaffected', 'rose', ['rename(dog);', '// inside: d = new Dog("Rex");'], true),
      ],
    };
  },

  'string-pool'() {
    const rows = [
      ['s1 == s2', true],
      ['s1 == s3', false],
      ['s1.equals(s3)', true],
      ['s1 == s4', true],
    ];
    const body = [
      code(20, 14, 330, ['String s1 = "Java";', 'String s2 = "Java";', 'String s3 = new String("Java");', 'String s4 = s3.intern();'], { size: 13.5 }),
      `<rect x="370" y="14" width="330" height="116" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>`,
    ];
    rows.forEach(([expr, ok], i) => {
      const y = 40 + i * 25;
      body.push(mono(388, y, expr, { size: 14, weight: 600 }));
      body.push(mono(600, y, ok ? 'true' : 'false', { size: 14, weight: 700, fill: ok ? GREEN : RED, anchor: 'end' }));
      body.push(ok ? tick(660, y - 5) : nope(660, y - 5));
    });
    ['s1', 's2', 's4', 's3'].forEach((n, i) => body.push(slot(20, 162 + i * 48, 120, n)));
    body.push(group(190, 148, 510, 220, 'Heap', { tone: 'green', fill: 'tint', dashed: false }));
    body.push(group(216, 176, 260, 104, 'String pool (inside the heap)', { tone: 'violet', fill: '#ffffff', size: 13 }));
    body.push(box(290, 210, 130, 52, '"Java"', { tone: 'violet' }));
    body.push(box(520, 290, 160, 60, '"Java"', { tone: 'blue', sub: 'separate object', subSize: 12.5 }));
    body.push(arrow([124, 181, 288, 226], { color: VIOLET }));
    body.push(arrow([124, 229, 288, 236], { color: VIOLET }));
    body.push(arrow([124, 277, 288, 248], { color: VIOLET }));
    body.push(arrow([124, 325, 518, 318], { color: BLUE }));
    body.push(text(600, 200, 'literals are shared;\nnew always creates\na fresh object', { size: 12.5, weight: 600, fill: MUTED, lh: 1.35 }));
    return {
      w: 720,
      h: 384,
      title: 'String pool and intern()',
      desc: 's1 and s2 are literals and point to the same pooled "Java". s3 = new String("Java") is a separate heap object, so s1 == s3 is false but s1.equals(s3) is true. s3.intern() returns the pooled instance, so s1 == s4 is true.',
      body,
    };
  },

  'equals-hashcode'() {
    const slots = Array.from({ length: 8 }, (_, i) => ({ label: '', tone: i === 3 ? 'amber' : 'slate' }));
    return {
      w: 740,
      h: 352,
      title: 'How hashCode() and equals() work together',
      desc: 'hashCode() decides the bucket: index = hash & (table length − 1). Inside the bucket, equals() compares keys one by one to find the exact entry. Equal objects must return the same hash code; the same hash code does not mean equal objects.',
      body: [
        box(20, 26, 140, 60, 'key "Ravi"', { tone: 'amber', size: 15 }),
        arrow([160, 56, 208, 56]),
        box(210, 26, 200, 60, '1. hashCode()', { tone: 'blue', sub: 'picks the bucket', subSize: 13 }),
        arrow([410, 56, 458, 56]),
        box(460, 26, 260, 60, 'bucket index = 3', { tone: 'blue', sub: 'hash & (table length − 1)', subSize: 13 }),
        arrow([590, 86, 590, 116, 326, 116, 326, 146], { color: BLUE }),
        text(40, 172, 'table', { size: 13, weight: 700, fill: MUTED, anchor: 'start', middle: false }),
        cells(86, 148, 76, 40, slots, { index: true }),
        arrow([326, 206, 326, 236]),
        box(266, 238, 120, 46, '"Amit" → 25', { tone: 'slate', size: 14 }),
        arrow([386, 261, 436, 261]),
        box(438, 238, 120, 46, '"Ravi" → 30', { tone: 'green', size: 14 }),
        text(326, 306, '2. equals()?', { size: 13.5, weight: 700, fill: MUTED }),
        nope(380, 301),
        text(498, 306, 'equals()?', { size: 13.5, weight: 700, fill: MUTED }),
        tick(548, 301),
        text(498, 326, 'found → 30', { size: 13, weight: 700, fill: GREEN }),
        card(580, 206, 150, 130, 'Contract', 'violet', [['a.equals(b) ⇒', ''], ['same hashCode', ''], ['same hashCode ⇏', ''], ['equal (collision)', '']], { size: 12.5, lh: 17, titleSize: 15 }),
      ],
    };
  },

  'shallow-vs-deep-copy'() {
    const panel = (px, title, tone, shared) => {
      const out = [
        group(px, 16, 340, 276, title, { tone, fill: 'tint', dashed: false, size: 14 }),
        obj(px + 16, 56, 150, 'original', ['name = "Ana"', 'address '], { tone: 'blue' }),
        obj(px + 16, 170, 150, 'copy', ['name = "Ana"', 'address '], { tone: 'blue' }),
        dot(px + 148, 128),
        dot(px + 148, 242),
      ];
      if (shared) {
        out.push(obj(px + 200, 120, 124, 'Address', ['city="Pune"'], { tone: 'amber' }));
        out.push(arrow([px + 148, 128, px + 198, 140], { color: '#334155' }));
        out.push(arrow([px + 148, 242, px + 198, 168], { color: '#334155' }));
        out.push(text(px + 170, 278, 'change copy’s city → original changes too!', { size: 12.5, weight: 700, fill: RED }));
      } else {
        out.push(obj(px + 200, 72, 124, 'Address', ['city="Pune"'], { tone: 'amber' }));
        out.push(obj(px + 200, 186, 124, 'Address', ['city="Pune"'], { tone: 'amber' }));
        out.push(arrow([px + 148, 128, px + 174, 128, px + 174, 100, px + 198, 100], { color: '#334155' }));
        out.push(arrow([px + 148, 242, px + 174, 242, px + 174, 214, px + 198, 214], { color: '#334155' }));
        out.push(text(px + 170, 278, 'each copy owns its own data', { size: 12.5, weight: 700, fill: GREEN }));
      }
      return out;
    };
    return {
      w: 740,
      h: 308,
      title: 'Shallow copy vs deep copy',
      desc: 'A shallow copy copies field values, so the copy and the original share the same Address object. A deep copy also copies nested objects, so each has its own Address.',
      body: [panel(20, 'Shallow copy: inner objects are shared', 'rose', true), panel(380, 'Deep copy: inner objects are copied', 'green', false)],
    };
  },

  'init-order'() {
    const once = steps(20, 46, 680, [
      ['Parent static fields and static blocks', 'top to bottom, parent class first', 'violet'],
      ['Child static fields and static blocks', 'runs once per class, never again', 'violet'],
    ], { row: 68, bh: 58 });
    const every = steps(20, 216, 680, [
      ['Parent instance fields and instance blocks', 'Child() calls super() first, so the parent part is built first', 'blue'],
      ['Parent constructor body', '', 'blue'],
      ['Child instance fields and instance blocks', 'in source order', 'green'],
      ['Child constructor body', '', 'green'],
    ], { row: 68, bh: 58, from: 3 });
    return {
      w: 720,
      h: 490,
      title: 'Initialization order for new Child()',
      desc: 'When the class is first used, parent static initializers run, then child static initializers, once only. On every new Child(): parent instance initializers, parent constructor, child instance initializers, then child constructor.',
      body: [
        text(20, 30, 'ONCE — when the class is first used (class initialization)', { size: 14, weight: 750, fill: T.violet.text, anchor: 'start', middle: false }),
        once.body,
        text(20, 200, 'EVERY TIME — on each  new Child()', { size: 14, weight: 750, fill: T.blue.text, anchor: 'start', middle: false }),
        every.body,
      ],
    };
  },

  serialization() {
    return {
      w: 740,
      h: 270,
      title: 'Serialization and deserialization',
      desc: 'writeObject() turns a Java object into a byte stream that can be saved to a file or sent over the network. readObject() rebuilds a new copy of the object from those bytes. Transient and static fields are skipped and serialVersionUID must match.',
      body: [
        box(20, 40, 140, 90, 'Java object', { tone: 'blue', sub: 'in heap memory', subSize: 12.5 }),
        arrow([160, 85, 278, 85], { color: BLUE, label: 'writeObject()', ly: 70 }),
        group(280, 40, 220, 90, 'byte stream', { tone: 'violet', fill: 'tint', dashed: false }),
        cells(294, 74, 32, 36, ['AC', 'ED', '00', '05', '73', '…'], { tone: 'violet', mono: true, size: 12.5 }),
        arrow([500, 85, 578, 85]),
        box(580, 40, 140, 90, 'File, network\nor cache', { tone: 'slate', size: 15 }),
        arrow([650, 130, 650, 205, 162, 205], { color: GREEN, label: 'readObject()  →  a new object', at: 1 }),
        box(20, 172, 140, 66, 'Java object', { tone: 'green', sub: 'rebuilt copy', subSize: 12.5 }),
        pill(330, 250, 'transient and static fields are skipped', { size: 12.5, color: '#334155' }),
        pill(600, 250, 'serialVersionUID must match', { size: 12.5, color: '#334155' }),
      ],
    };
  },

  'io-streams'() {
    const bytes = tree(20, 56, 330, [
      { label: 'InputStream', kind: 'a' },
      { label: 'FileInputStream', depth: 1, note: 'read a file' },
      { label: 'BufferedInputStream', depth: 1, note: 'adds buffer' },
      { label: 'DataInputStream', depth: 1, note: 'int, long…' },
      { label: 'ObjectInputStream', depth: 1, note: 'objects' },
    ]);
    const chars = tree(390, 56, 330, [
      { label: 'Reader', kind: 'a' },
      { label: 'FileReader', depth: 1, note: 'read text file' },
      { label: 'BufferedReader', depth: 1, note: 'readLine()' },
      { label: 'InputStreamReader', depth: 1, note: 'bytes → chars', tone: 'amber' },
      { label: 'StringReader', depth: 1, note: 'from a String' },
    ]);
    return {
      w: 740,
      h: 316,
      title: 'Byte streams vs character streams',
      desc: 'Byte streams (InputStream and OutputStream) handle raw binary data such as images and zip files. Character streams (Reader and Writer) handle text using a charset. InputStreamReader bridges bytes to characters. Output classes mirror the input classes.',
      body: [
        text(20, 34, 'Byte streams — binary (images, PDF, zip)', { size: 14.5, weight: 750, fill: T.blue.text, anchor: 'start', middle: false }),
        text(390, 34, 'Character streams — text (uses a charset)', { size: 14.5, weight: 750, fill: T.teal.text, anchor: 'start', middle: false }),
        bytes.body,
        chars.body,
        arrow([350, 192, 414, 192], { color: ORANGE, label: 'wraps', lx: 382, ly: 172 }),
        pill(370, 292, 'Output side mirrors this: OutputStream / Writer.  Modern code: Files.readString(path)', { size: 13, color: '#334155' }),
      ],
    };
  },

  'oop-pillars'() {
    return {
      w: 740,
      h: 380,
      title: 'The four pillars of OOP',
      desc: 'Encapsulation hides data behind methods. Abstraction shows what an object does and hides how. Inheritance reuses code through an IS-A relationship. Polymorphism lets one name take many forms through overloading and overriding.',
      body: [
        card(20, 20, 340, 164, 'Encapsulation', 'blue', ['Hide data, expose behaviour', ['How:', 'private fields + public methods'], ['Example:', 'deposit() validates the amount'], ['Why:', 'change internals safely']], { sub: 'data hiding' }),
        card(380, 20, 340, 164, 'Abstraction', 'violet', ['Show what it does, hide how', ['How:', 'interfaces, abstract classes'], ['Example:', 'List<String> l = new ArrayList<>()'], ['Why:', 'code depends on a contract']], { sub: 'hide complexity' }),
        card(20, 200, 340, 164, 'Inheritance', 'green', ['Reuse code from a parent class', ['How:', 'class Dog extends Animal'], ['Example:', 'Dog gets eat() from Animal'], ['Rule:', 'use only for a true IS-A']], { sub: 'IS-A' }),
        card(380, 200, 340, 164, 'Polymorphism', 'orange', ['One name, many forms', ['Compile time:', 'overloading'], ['Runtime:', 'overriding'], ['Example:', 'Animal a = new Dog(); a.sound()']], { sub: 'many forms' }),
      ],
    };
  },

  'inheritance-types'() {
    const bw = 52;
    const node = (cx, y, l, o = {}) => box(cx - bw / 2, y, bw, 34, l, { tone: o.tone || 'blue', size: 15, dashed: o.dashed, r: 8 });
    const up = (x1, y1, x2, y2, c = '#334155') => arrow([x1, y1, x2, y2], { color: c });
    const panels = [
      ['Single', 'green', 'B extends A'],
      ['Multilevel', 'green', 'C extends B,\nB extends A'],
      ['Hierarchical', 'green', 'B and C\nboth extend A'],
      ['Multiple\n(interfaces)', 'green', 'C implements\nI1, I2'],
      ['Multiple\n(classes)', 'rose', 'C extends A, B\n→ not allowed'],
    ];
    const body = [];
    panels.forEach(([t, tone, note], i) => {
      const x = 20 + i * 142;
      const cx = x + 66;
      body.push(group(x, 16, 132, 270, '', { tone, fill: 'tint', dashed: false }));
      body.push(text(cx, 40, t, { size: 14, weight: 750, fill: T[tone].text }));
      body.push(text(cx, 254, note, { size: 12.5, weight: 600, fill: MUTED, lh: 1.3 }));
      if (i === 0) {
        body.push(node(cx, 84, 'A'), node(cx, 170, 'B'), up(cx, 170, cx, 120));
      } else if (i === 1) {
        body.push(node(cx, 70, 'A'), node(cx, 132, 'B'), node(cx, 194, 'C'), up(cx, 132, cx, 106), up(cx, 194, cx, 168));
      } else if (i === 2) {
        body.push(node(cx, 84, 'A'), node(cx - 32, 170, 'B'), node(cx + 32, 170, 'C'), up(cx - 32, 170, cx - 8, 120), up(cx + 32, 170, cx + 8, 120));
      } else {
        const bad = i === 4;
        const top = bad ? ['A', 'B'] : ['I1', 'I2'];
        body.push(node(cx - 32, 84, top[0], { tone: bad ? 'blue' : 'violet', dashed: !bad }), node(cx + 32, 84, top[1], { tone: bad ? 'blue' : 'violet', dashed: !bad }));
        body.push(node(cx, 170, 'C'), up(cx - 8, 170, cx - 30, 120, bad ? RED : '#334155'), up(cx + 8, 170, cx + 30, 120, bad ? RED : '#334155'));
        body.push(bad ? nope(cx, 144) : tick(cx + 46, 186));
      }
    });
    return {
      w: 740,
      h: 300,
      title: 'Types of inheritance in Java',
      desc: 'Java supports single, multilevel and hierarchical inheritance between classes, and multiple inheritance of type through interfaces. A class cannot extend more than one class.',
      body,
    };
  },

  'diamond-problem'() {
    return {
      w: 720,
      h: 330,
      title: 'The diamond problem with default methods',
      desc: 'Interfaces B and C both extend A and both provide a default hello(). Class D implements B and C, so the compiler cannot choose. D must override hello() and can pick one with B.super.hello().',
      body: [
        box(105, 20, 170, 64, 'interface A', { tone: 'violet', dashed: true, sub: 'default hello()', subSize: 13 }),
        box(20, 136, 160, 64, 'interface B', { tone: 'violet', dashed: true, sub: 'hello() → "B"', subSize: 13 }),
        box(200, 136, 160, 64, 'interface C', { tone: 'violet', dashed: true, sub: 'hello() → "C"', subSize: 13 }),
        box(105, 252, 170, 60, 'class D', { tone: 'blue', sub: 'implements B, C', subSize: 13 }),
        arrow([100, 136, 160, 86]),
        arrow([280, 136, 220, 86]),
        arrow([160, 252, 100, 202]),
        arrow([220, 252, 280, 202]),
        text(190, 228, '?', { size: 26, weight: 800, fill: RED }),
        text(400, 44, 'Compile error unless D overrides it:', { size: 14, weight: 700, fill: RED, anchor: 'start', middle: false }),
        code(400, 60, 300, ['class D implements B, C {', '  @Override', '  public void hello() {', '    B.super.hello(); // pick B', '  }', '}'], { size: 13.5 }),
        text(400, 260, 'Rules: class method wins over default;\nmore specific interface wins;\notherwise you must override.', { size: 13, weight: 600, fill: MUTED, anchor: 'start', middle: false, lh: 1.45 }),
      ],
    };
  },

  'overloading-vs-overriding'() {
    const side = (x, title, tone, sub, lines, bullets) => [
      card(x, 16, 340, 316, title, tone, [], { sub }),
      code(x + 14, 58, 312, lines, { size: 13 }),
      ...bullets.map((b, i) => text(x + 16, 254 + i * 24, `• ${b}`, { size: 13.5, weight: 600, fill: '#334155', anchor: 'start', middle: false })),
    ];
    return {
      w: 740,
      h: 348,
      title: 'Method overloading vs method overriding',
      desc: 'Overloading: same method name with different parameters in the same class, resolved at compile time. Overriding: a subclass redefines a parent method with the same signature, resolved at runtime from the actual object type.',
      body: [
        ...side(20, 'Overloading', 'blue', 'compile time', ['class Calc {', '  int    add(int a, int b)', '  double add(double a, double b)', '  int    add(int a, int b, int c)', '}', '', 'calc.add(2.5, 1.5); // double one'], [
          'Same class, same name',
          'Different parameter list',
          'Compiler picks by argument types',
        ]),
        ...side(380, 'Overriding', 'orange', 'runtime', ['class Animal {', '  void sound() { "..." }', '}', 'class Dog extends Animal {', '  @Override void sound() { "Woof" }', '}', 'Animal a = new Dog(); a.sound();'], [
          'Parent and child class',
          'Same name and same parameters',
          'JVM picks by the actual object',
        ]),
      ],
    };
  },

  'association-types'() {
    const rows = [
      ['Association', 'Teacher', 'Student', 'none', 'uses — both live independently', 'blue'],
      ['Aggregation', 'Department', 'Professor', 'hollow', 'HAS-A (weak) — part can exist alone', 'amber'],
      ['Composition', 'House', 'Room', 'filled', 'OWNS (strong) — part dies with whole', 'rose'],
    ];
    const body = [];
    rows.forEach(([t, a, b, kind, desc, tone], i) => {
      const y = 24 + i * 100;
      body.push(box(20, y, 130, 54, a, { tone: 'blue', size: 15 }));
      body.push(box(280, y, 130, 54, b, { tone: 'blue', size: 15 }));
      const my = y + 27;
      body.push(`<path d="M150,${my} H280" stroke="#334155" stroke-width="2"/>`);
      if (kind !== 'none') body.push(`<path d="M150,${my} l14,-8 l14,8 l-14,8 z" fill="${kind === 'filled' ? '#334155' : '#ffffff'}" stroke="#334155" stroke-width="2"/>`);
      body.push(text(440, y + 18, t, { size: 16, weight: 750, fill: T[tone].text, anchor: 'start', middle: false }));
      body.push(text(440, y + 42, desc, { size: 13.5, weight: 500, fill: MUTED, anchor: 'start', middle: false }));
    });
    body.push(text(20, 326, '◇ hollow diamond = aggregation      ◆ filled diamond = composition', { size: 13, weight: 600, fill: MUTED, anchor: 'start', middle: false }));
    return {
      w: 720,
      h: 340,
      title: 'Association, aggregation and composition',
      desc: 'Association: objects use each other and live independently. Aggregation: a weak has-a relationship where the part can exist alone (Department and Professor). Composition: strong ownership where the part is destroyed with the whole (House and Room).',
      body,
    };
  },

  'nested-classes'() {
    const t = tree(20, 20, 680, [
      { label: 'Nested classes (class inside a class)', kind: 'd', note: '' },
      { label: 'Static nested class', depth: 1, kind: 'g', note: 'no outer object needed · new Outer.Nested()' },
      { label: 'Inner class (non-static)', depth: 1, kind: 'c', note: 'holds a hidden reference to the outer object' },
      { label: 'Member inner class', depth: 2, kind: 'c', note: 'declared at class level · outer.new Inner()' },
      { label: 'Local class', depth: 2, kind: 'c', note: 'declared inside a method' },
      { label: 'Anonymous class', depth: 2, kind: 'c', note: 'no name, one-off implementation' },
    ], { row: 46, bh: 36, size: 15, noteSize: 13 });
    return {
      w: 720,
      h: 330,
      title: 'Types of nested classes',
      desc: 'A static nested class needs no outer instance. Inner (non-static) classes hold a reference to the outer object and come in three kinds: member inner, local and anonymous classes.',
      body: [t.body, pill(360, 310, 'Prefer static nested classes: an inner class can leak its outer object', { size: 13, color: '#334155' })],
    };
  },

  solid() {
    const s = steps(20, 16, 680, [
      ['Single Responsibility', 'one class = one job = one reason to change', 'blue', 'S'],
      ['Open / Closed', 'add new behaviour by adding classes, not editing old ones', 'violet', 'O'],
      ['Liskov Substitution', 'a subclass must work anywhere its parent works', 'green', 'L'],
      ['Interface Segregation', 'many small interfaces beat one fat interface', 'amber', 'I'],
      ['Dependency Inversion', 'depend on interfaces, not concrete classes (inject them)', 'rose', 'D'],
    ], { row: 70, bh: 60, spine: false });
    return {
      w: 720,
      h: 366,
      title: 'SOLID principles',
      desc: 'Single responsibility, open/closed, Liskov substitution, interface segregation and dependency inversion, each with a one-line meaning.',
      body: [s.body],
    };
  },

  'exception-hierarchy'() {
    const err = tree(20, 110, 195, [
      { label: 'Error', kind: 'x', note: '' },
      { label: 'OutOfMemoryError', depth: 1, kind: 'x', note: '' },
      { label: 'StackOverflowError', depth: 1, kind: 'x', note: '' },
      { label: 'AssertionError', depth: 1, kind: 'x', note: '' },
    ], { size: 14 });
    const chk = tree(230, 110, 240, [
      { label: 'Exception', kind: 'c', note: '' },
      { label: 'IOException', depth: 1, note: '' },
      { label: 'FileNotFoundException', depth: 2, note: '' },
      { label: 'SQLException', depth: 1, note: '' },
      { label: 'InterruptedException', depth: 1, note: '' },
      { label: 'ClassNotFoundException', depth: 1, note: '' },
    ], { size: 14 });
    const rt = tree(486, 168, 240, [
      { label: 'RuntimeException', kind: 'o', note: '' },
      { label: 'NullPointerException', depth: 1, kind: 'o', note: '' },
      { label: 'ArithmeticException', depth: 1, kind: 'o', note: '' },
      { label: 'IllegalArgumentException', depth: 1, kind: 'o', note: '' },
      { label: 'NumberFormatException', depth: 2, kind: 'o', note: '' },
      { label: 'IndexOutOfBoundsException', depth: 1, kind: 'o', note: '' },
      { label: 'ClassCastException', depth: 1, kind: 'o', note: '' },
    ], { size: 14 });
    return {
      w: 740,
      h: 460,
      title: 'Java exception hierarchy',
      desc: 'Throwable has two children: Error (serious JVM problems such as OutOfMemoryError) and Exception. RuntimeException and its subclasses (NullPointerException, ArithmeticException, IllegalArgumentException…) and Error are unchecked. All other exceptions (IOException, SQLException…) are checked.',
      body: [
        box(270, 18, 200, 50, 'Throwable', { tone: 'dark', sub: '', size: 17 }),
        `<path d="M370,68 V90 M117,90 H350 M117,90 V108 M350,90 V108 M370,90 H350" fill="none" stroke="#94a3b8" stroke-width="1.6"/>`,
        err.body,
        chk.body,
        `<path d="M470,126 H606 V166" fill="none" stroke="#94a3b8" stroke-width="1.6"/>`,
        rt.body,
        card(20, 290, 195, 156, 'Remember', 'slate', [
          ['Error:', 'don’t catch', RED],
          ['Checked:', 'catch or throws', BLUE],
          ['Unchecked:', 'fix the bug', ORANGE],
          'Unchecked = Error +',
          'RuntimeException family',
        ], { size: 13, lh: 20, titleSize: 15 }),
        legend(240, 410, [['blue', 'checked']]),
        legend(240, 436, [['orange', 'unchecked']]),
      ],
    };
  },

  'try-catch-finally'() {
    return {
      w: 720,
      h: 450,
      title: 'try / catch / finally execution flow',
      desc: 'If the try block throws, the JVM looks for a matching catch. Whether or not an exception occurs and whether or not it is caught, finally runs. Afterwards execution continues normally, or the uncaught exception propagates to the caller.',
      body: [
        box(275, 18, 170, 52, 'try { … }', { tone: 'blue', size: 16 }),
        arrow([360, 70, 360, 88]),
        diamond(360, 130, 180, 82, 'Exception\nthrown?', { size: 15 }),
        arrow([450, 130, 503, 130], { color: RED, label: 'Yes', lx: 476, ly: 112 }),
        diamond(590, 130, 170, 82, 'Matching\ncatch?', { size: 15 }),
        arrow([590, 171, 590, 213], { color: GREEN, label: 'Yes', lx: 618, ly: 192 }),
        box(510, 215, 160, 52, 'catch block', { tone: 'green', sub: 'handles it', subSize: 12.5 }),
        arrow([360, 171, 360, 298], { color: GREEN, label: 'No', lx: 384, ly: 232 }),
        arrow([590, 267, 590, 316, 447, 316], { color: GREEN }),
        arrow([675, 130, 704, 130, 704, 340, 447, 340], { color: RED, label: 'No', at: 1 }),
        box(275, 300, 170, 58, 'finally { … }', { tone: 'amber', sub: 'always runs', subSize: 12.5, size: 16 }),
        arrow([320, 358, 210, 392], { color: GREEN, label: 'handled / no error', lx: 220, ly: 366 }),
        arrow([400, 358, 520, 392], { color: RED, label: 'not caught', lx: 506, ly: 366 }),
        box(60, 394, 260, 44, 'next statement runs', { tone: 'green', size: 15 }),
        box(400, 394, 280, 44, 'exception goes to the caller', { tone: 'rose', size: 15 }),
        text(24, 210, 'finally is skipped only if\nSystem.exit() is called or\nthe JVM crashes', { size: 13, weight: 600, fill: MUTED, anchor: 'start', middle: false, lh: 1.4 }),
      ],
    };
  },

  'exception-propagation'() {
    const frames = [
      ['userDao.findById()', 'rose', '① throws SQLException here', RED],
      ['userService.getUser()', 'slate', '② no catch → frame popped', '#475569'],
      ['controller.getUser()', 'green', '③ catch (SQLException e) → handled', GREEN],
      ['main()', 'slate', 'never sees the exception', '#475569'],
    ];
    const body = [text(250, 26, 'Call stack (top = running method)', { size: 13.5, weight: 700, fill: MUTED })];
    frames.forEach(([f, tone, note, c], i) => {
      const y = 40 + i * 62;
      body.push(box(130, y, 240, 56, f, { tone, size: 14.5, r: 8 }));
      body.push(text(420, y + 33, note, { size: 13.5, weight: 700, fill: c, anchor: 'start', middle: false }));
    });
    body.push(arrow([90, 270, 90, 48], { color: BLUE }));
    body.push(text(78, 162, 'calls', { size: 13, weight: 700, fill: BLUE, anchor: 'end' }));
    body.push(arrow([392, 72, 392, 130], { color: RED }));
    body.push(arrow([392, 134, 392, 192], { color: RED }));
    body.push(group(20, 300, 680, 64, '', { tone: 'rose', fill: 'tint', dashed: false }));
    body.push(text(360, 332, 'If no method catches it: the thread stops and the default handler prints the stack trace', { size: 13.5, weight: 600, fill: T.rose.text }));
    return {
      w: 720,
      h: 380,
      title: 'Exception propagation up the call stack',
      desc: 'main calls controller, which calls service, which calls the DAO. The DAO throws SQLException. The service has no catch so its frame is popped; the controller catches it. If nobody catches it the thread terminates and the stack trace is printed.',
      body,
    };
  },

  'try-with-resources'() {
    const s = steps(380, 16, 340, [
      ['open in', '', 'blue'],
      ['open out', '', 'blue'],
      ['body throws E1', '', 'rose'],
      ['out.close() throws E2', '', 'amber'],
      ['in.close()', '', 'amber'],
      ['E1 thrown, E2 suppressed', '', 'rose'],
    ], { row: 46, bh: 38, titleSize: 14.5 });
    return {
      w: 740,
      h: 316,
      title: 'try-with-resources: closing order and suppressed exceptions',
      desc: 'Resources are opened in order and closed automatically in reverse order, even when the body throws. If close() also throws, that exception is attached to the main one as a suppressed exception.',
      body: [
        code(20, 16, 340, ['try (var in  = open("a.txt");', '     var out = create("b.txt")) {', '    copy(in, out);   // throws E1', '}   // closed automatically'], { size: 13 }),
        s.body,
        ...[
          'Closed in reverse order (out, then in)',
          'Closed even when the body throws',
          'close() errors become suppressed:',
        ].map((t, i) => tick(30, 162 + i * 32) + text(48, 167 + i * 32, t, { size: 13.5, weight: 600, fill: '#334155', anchor: 'start', middle: false })),
        code(20, 250, 340, ['e1.getSuppressed()  // [E2]'], { size: 13 }),
      ],
    };
  },
};
