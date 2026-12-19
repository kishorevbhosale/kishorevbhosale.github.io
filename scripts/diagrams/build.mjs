// Generates the SVG diagrams into src/images/<set>/ (system-design, java).
// Usage: node scripts/diagrams/build.mjs [--png <dir>] [name-filter]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { svg } from './lib.mjs';
import fundamentals from './fundamentals.mjs';
import networking from './networking.mjs';
import messaging from './messaging.mjs';
import caching from './caching.mjs';
import caseStudies from './case-studies.mjs';
import javaCore from './java-core.mjs';
import javaMemory from './java-memory.mjs';
import javaCollections from './java-collections.mjs';
import javaConcurrency from './java-concurrency.mjs';
import javaModern from './java-modern.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const pngIdx = args.indexOf('--png');
const pngDir = pngIdx >= 0 ? args.splice(pngIdx, 2)[1] : null;
const filter = args[0];

const sets = {
  'system-design': { ...fundamentals, ...networking, ...messaging, ...caching, ...caseStudies },
  java: { ...javaCore, ...javaMemory, ...javaCollections, ...javaConcurrency, ...javaModern },
};

let sharp;
if (pngDir) {
  sharp = (await import('sharp')).default;
  fs.mkdirSync(pngDir, { recursive: true });
}

let written = 0;
for (const [set, all] of Object.entries(sets)) {
  const outDir = path.join(root, 'src/images', set);
  fs.mkdirSync(outDir, { recursive: true });
  for (const [name, make] of Object.entries(all)) {
    if (filter && !name.includes(filter)) continue;
    const doc = svg(make());
    fs.writeFileSync(path.join(outDir, `${name}.svg`), doc);
    if (sharp) await sharp(Buffer.from(doc), { density: 110 }).png().toFile(path.join(pngDir, `${name}.png`));
    written += 1;
  }
}
console.log(`Wrote ${written} diagrams to src/images/{${Object.keys(sets).join(',')}}`);
