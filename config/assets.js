import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { bundle as bundleCss, browserslistToTargets } from 'lightningcss';

const targets = browserslistToTargets(['chrome >= 100', 'firefox >= 100', 'safari >= 15.4', 'edge >= 100']);
const manifest = new Map();

const hash = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);

function write(outDir, logical, ext, code) {
  const name = `${logical}.${hash(code)}.${ext}`;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, name), code);
  manifest.set(`${logical}.${ext}`, `/assets/${name}`);
}

/** Bundle + minify CSS and JS into _site/assets with content-hashed names. */
export async function buildAssets({ srcDir, outDir, dev }) {
  const assetsOut = path.join(outDir, 'assets');
  fs.mkdirSync(assetsOut, { recursive: true });
  for (const f of fs.readdirSync(assetsOut)) {
    if (/^(main|search)\.[0-9a-f]{10}\.(css|js)$/.test(f)) fs.rmSync(path.join(assetsOut, f));
  }

  const css = bundleCss({
    filename: path.join(srcDir, 'assets/css/main.css'),
    minify: !dev,
    sourceMap: false,
    targets,
  });
  write(assetsOut, 'main', 'css', css.code);

  for (const entry of ['main', 'search']) {
    const result = await esbuild.build({
      entryPoints: [path.join(srcDir, `assets/js/${entry}.js`)],
      bundle: true,
      format: 'esm',
      minify: !dev,
      target: ['es2020'],
      write: false,
      legalComments: 'none',
      external: ['/pagefind/*', 'https://*'],
    });
    write(assetsOut, entry, 'js', result.outputFiles[0].contents);
  }
}

/** {{ 'main.css' | asset }} -> hashed public URL. */
export function asset(name) {
  const url = manifest.get(name);
  if (!url) throw new Error(`Asset "${name}" was not built`);
  return url;
}
