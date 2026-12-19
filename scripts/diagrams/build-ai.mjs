// Generates per-section SVG diagrams into src/images/<set>/ from every module in scripts/diagrams/<set>/.
// Usage: node scripts/diagrams/build-ai.mjs [--set ai|databricks|kafka] [--png <dir>] [name-filter]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { svg } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const takeOpt = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const set = takeOpt('--set') || 'ai';
const pngDir = takeOpt('--png');
const filter = args[0];
const srcDir = path.join(here, set);
const outDir = path.join(root, 'src/images', set);

const all = {};
for (const file of fs.readdirSync(srcDir).filter((f) => f.endsWith('.mjs')).sort()) {
  const mod = (await import(pathToFileURL(path.join(srcDir, file)).href)).default;
  for (const name of Object.keys(mod)) {
    if (all[name]) throw new Error(`Duplicate diagram name "${name}" in ${file}`);
    all[name] = mod[name];
  }
}

fs.mkdirSync(outDir, { recursive: true });
let sharp;
if (pngDir) {
  sharp = (await import('sharp')).default;
  fs.mkdirSync(pngDir, { recursive: true });
}

let count = 0;
for (const [name, make] of Object.entries(all)) {
  if (filter && !name.includes(filter)) continue;
  const spec = make();
  if (spec.w > 760) console.warn(`! ${name}: width ${spec.w} > 760, will be hard to read on phones`);
  const doc = svg(spec);
  fs.writeFileSync(path.join(outDir, `${name}.svg`), doc);
  if (sharp) await sharp(Buffer.from(doc), { density: 96 }).png().toFile(path.join(pngDir, `${name}.png`));
  count += 1;
}
console.log(`Wrote ${count} diagrams to ${path.relative(root, outDir)}`);
