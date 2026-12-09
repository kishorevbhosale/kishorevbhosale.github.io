// Regenerates favicons, app icons and the default Open Graph image from SVG sources.
// Usage: node scripts/brand-assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve(import.meta.dirname, '../src/static');
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

const mark = (size, radius = 9) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>
  <rect width="32" height="32" rx="${radius}" fill="url(#g)"/>
  <path d="M12.2 10.5 7 16l5.2 5.5M19.8 10.5 25 16l-5.2 5.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m17.6 9.5-3.2 13" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
</svg>`;

fs.writeFileSync(path.join(OUT, 'favicon.svg'), mark(32).trim() + '\n');
await sharp(Buffer.from(mark(32))).resize(32, 32).png().toFile(path.join(OUT, 'favicon-32.png'));
await sharp(Buffer.from(mark(180, 0))).resize(180, 180).png().toFile(path.join(OUT, 'apple-touch-icon.png'));
await sharp(Buffer.from(mark(192))).resize(192, 192).png().toFile(path.join(OUT, 'icon-192.png'));
await sharp(Buffer.from(mark(512, 0))).resize(512, 512).png().toFile(path.join(OUT, 'icon-512.png'));

const topics = ['Java', 'Spring Boot', 'Microservices', 'System Design', 'LLD', 'DSA', 'Kafka'];
let x = 80;
const chips = topics
  .map((t) => {
    const w = 40 + t.length * 12;
    const chip = `<g transform="translate(${x} 470)"><rect width="${w}" height="48" rx="24" fill="#ffffff" fill-opacity=".08" stroke="#ffffff" stroke-opacity=".18"/><text x="${w / 2}" y="31" text-anchor="middle" font-size="22" font-weight="600" fill="#e2e8f0">${t}</text></g>`;
    x += w + 14;
    return chip;
  })
  .join('');

const og = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="Inter, 'Helvetica Neue', Arial, sans-serif">
  <defs>
    <radialGradient id="glow1" cx="0.85" cy="0.1" r="0.7"><stop offset="0" stop-color="#6366f1" stop-opacity=".55"/><stop offset="1" stop-color="#6366f1" stop-opacity="0"/></radialGradient>
    <radialGradient id="glow2" cx="0.05" cy="1" r="0.6"><stop offset="0" stop-color="#0ea5e9" stop-opacity=".35"/><stop offset="1" stop-color="#0ea5e9" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0b1020"/>
  <rect width="1200" height="630" fill="url(#glow1)"/>
  <rect width="1200" height="630" fill="url(#glow2)"/>
  <g transform="translate(80 78) scale(2.2)">${mark(32).replace(/<\/?svg[^>]*>/g, '').replace('id="g"', 'id="g2"').replace('url(#g)', 'url(#g2)')}</g>
  <text x="168" y="125" font-size="34" font-weight="700" fill="#ffffff">Tech Preparation Zone</text>
  <text x="80" y="275" font-size="66" font-weight="800" fill="#ffffff" letter-spacing="-1.5">Crack backend interviews</text>
  <text x="80" y="355" font-size="66" font-weight="800" fill="#a5b4fc" letter-spacing="-1.5">with notes built for revision.</text>
  <text x="80" y="420" font-size="26" fill="#94a3b8">Guides · 1,000+ interview questions · DSA ladders · System &amp; low-level design</text>
  ${chips}
  <text x="1120" y="585" font-size="22" font-weight="600" fill="#64748b" text-anchor="end">preparationzone.com</text>
</svg>`;
await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'assets/og-default.png'));
console.log('Brand assets written to', OUT);
