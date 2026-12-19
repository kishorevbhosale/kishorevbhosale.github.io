import { eleventyImageTransformPlugin } from '@11ty/eleventy-img';
import { asset, buildAssets } from './config/assets.js';
import { enhanceHtml } from './config/enhance.js';
import { icon } from './config/icons.js';
import { structuredData } from './config/structured-data.js';
import legacyRedirects from './src/_data/legacyRedirects.json' with { type: 'json' };
import sections from './src/_data/sections.js';

const SRC = 'src';
const OUT = '_site';

export default function (eleventyConfig) {
  const dev = process.env.ELEVENTY_RUN_MODE === 'serve' || process.env.ELEVENTY_RUN_MODE === 'watch';

  eleventyConfig.setInputDirectory(SRC);
  eleventyConfig.setIncludesDirectory('_includes');
  eleventyConfig.setDataDirectory('_data');
  eleventyConfig.setOutputDirectory(OUT);
  eleventyConfig.setQuietMode(true);

  // ── Assets ──────────────────────────────────────────────
  eleventyConfig.on('eleventy.before', () => buildAssets({ srcDir: SRC, outDir: OUT, dev }));
  eleventyConfig.addWatchTarget(`${SRC}/assets/css/`);
  eleventyConfig.addWatchTarget(`${SRC}/assets/js/`);
  eleventyConfig.addPassthroughCopy({
    [`${SRC}/papers`]: 'papers',
    [`${SRC}/static`]: '/',
    'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2': 'assets/fonts/inter-latin-wght-normal.woff2',
    'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2':
      'assets/fonts/jetbrains-mono-latin-wght-normal.woff2',
  });

  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    formats: ['webp', 'auto'],
    widths: [720, 1440, 'auto'],
    failOnError: false,
    svgShortCircuit: true,
    htmlOptions: {
      imgAttributes: { alt: '', loading: 'lazy', decoding: 'async', sizes: '(min-width: 1024px) calc(100vw - 340px), 100vw' },
      pictureAttributes: {},
    },
    sharpOptions: { animated: true },
  });

  // ── Collections ─────────────────────────────────────────
  eleventyConfig.addCollection('nav', (api) => {
    const byUrl = new Map(api.getFilteredByTag('article').map((p) => [p.url, p]));
    return sections.map((s) => {
      let index = 0;
      const groups = s.groups.map((g) => ({
        title: g.title,
        items: g.items.map((url) => {
          const p = byUrl.get(url);
          if (!p) throw new Error(`sections.js references missing page ${url}`);
          index += 1;
          return { url, index, label: p.data.nav || p.data.title, title: p.data.heading || p.data.title, description: p.data.description };
        }),
      }));
      return { ...s, url: `/${s.id}/`, groups, count: groups.reduce((n, g) => n + g.items.length, 0) };
    });
  });

  eleventyConfig.addCollection('stats', (api) => {
    const articles = api.getFilteredByTag('article').filter((p) => p.data.sectionId);
    const count = (re) => articles.reduce((n, p) => n + (p.rawInput.match(re) || []).length, 0);
    const round = (n) => (n >= 100 ? Math.floor(n / 50) * 50 : n);
    return {
      articles: articles.length,
      sections: sections.length,
      questions: round(count(/<details class="qa-item"/g)),
      problems: round(count(/<h4[^>]*>P\d+\./g)),
      lld: sections.find((s) => s.id === 'low-level-design').groups.flatMap((g) => g.items).length,
      caseStudies: sections.find((s) => s.id === 'system-design').groups.find((g) => g.title === 'Case studies').items.length,
    };
  });

  eleventyConfig.addCollection('legacyRedirects', (api) => [
    ...legacyRedirects,
    ...api.getFilteredByTag('article').flatMap((p) => (p.data.redirectFrom || []).map((from) => ({ from, to: p.url }))),
  ]);

  // ── Filters & shortcodes ────────────────────────────────
  eleventyConfig.addShortcode('icon', icon);
  eleventyConfig.addFilter('asset', asset);
  eleventyConfig.addFilter('absoluteUrl', (url, base) => new URL(url, base).href);
  eleventyConfig.addFilter('isoDate', (d) => new Date(d).toISOString());
  eleventyConfig.addFilter('shortDate', (d) => new Date(d).toISOString().slice(0, 10));
  eleventyConfig.addFilter('readableDate', (d) =>
    new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }),
  );
  eleventyConfig.addFilter('json', (v) => JSON.stringify(v).replace(/</g, '\\u003c'));
  eleventyConfig.addFilter('section', (nav, id) => nav.find((s) => s.id === id));
  /** Flattened reading order of a section, used for prev/next and position. */
  eleventyConfig.addFilter('neighbours', (section, url) => {
    if (!section) return {};
    const flat = section.groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
    const i = flat.findIndex((x) => x.url === url);
    if (i < 0) return {};
    return { prev: flat[i - 1], next: flat[i + 1], current: flat[i], index: i + 1, total: flat.length };
  });
  eleventyConfig.addFilter('limit', (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter('pad', (n, width = 2) => String(n).padStart(width, '0'));
  eleventyConfig.addFilter('structuredData', structuredData);

  // ── Transforms ──────────────────────────────────────────
  eleventyConfig.addTransform('enhance', function (content) {
    if (!(this.page.outputPath || '').endsWith('.html')) return content;
    return enhanceHtml(content);
  });

  eleventyConfig.setServerOptions({ showAllHosts: false, domDiff: false });

  return {
    templateFormats: ['njk', 'html', '11ty.js'],
    htmlTemplateEngine: false,
    markdownTemplateEngine: 'njk',
  };
}
