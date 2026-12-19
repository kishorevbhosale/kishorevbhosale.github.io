import * as cheerio from 'cheerio';
import Prism from 'prismjs';
import loadLanguages from 'prismjs/components/index.js';
import { icon } from './icons.js';

loadLanguages(['java', 'yaml', 'markup', 'properties', 'docker', 'bash', 'json', 'sql', 'python', 'javascript', 'typescript', 'go', 'kotlin', 'groovy', 'hcl']);
Prism.manual = true;

const LANG_ALIASES = { xml: 'markup', html: 'markup', dockerfile: 'docker', shell: 'bash', sh: 'bash', yml: 'yaml', js: 'javascript', ts: 'typescript', terraform: 'hcl', jenkinsfile: 'groovy' };
const LANG_LABELS = {
  java: 'Java', yaml: 'YAML', markup: 'XML', properties: 'Properties', docker: 'Dockerfile', bash: 'Shell', json: 'JSON',
  sql: 'SQL', python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript', go: 'Go', kotlin: 'Kotlin', groovy: 'Groovy', hcl: 'Terraform', text: 'Text',
};
const WORDS_PER_MINUTE = 220;

function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'section';
}

/** Best-effort language detection for legacy <pre> blocks that carry no language class. */
function detectLanguage(code) {
  const t = code.trim();
  if (!t || /[─│┌┐└┘├┤┬┴┼═║╔╗╚╝▶►→↓↑]/.test(t.slice(0, 400)) && !/;\s*$/m.test(t)) return 'text';
  if (/^<(\?xml|[a-z][\w:-]*)[\s>]/i.test(t) && /<\/[a-z][\w:-]*>/i.test(t)) return 'markup';
  if (/^\s*FROM\s+\S+/m.test(t) && /^\s*(RUN|COPY|CMD|ENTRYPOINT|WORKDIR)\b/m.test(t)) return 'docker';
  if (/^[{[]/.test(t) && /"[^"]+"\s*:/.test(t) && !/;\s*$/m.test(t)) return 'json';
  if (/^\s*(\$ |sudo |docker |docker-compose |git |kubectl |npm |npx |mvn |gradle |curl |aws |redis-cli|helm |cd |ls |mkdir |export |java -)/m.test(t) && !/[;{]\s*$/m.test(t)) return 'bash';
  if (/\b(SELECT\s+.+\s+FROM|INSERT INTO|CREATE TABLE|UPDATE\s+\w+\s+SET|ALTER TABLE)\b/i.test(t) && !/\bclass\b/.test(t)) return 'sql';
  if (/\b(public|private|protected|static|final|class|interface|enum|record|void|import java|package \w|@Override|@\w+\(|new \w+[<(]|System\.out|String\[\])\b/.test(t) || /;\s*$/m.test(t)) return 'java';
  if (/^\s*def \w+\(|^\s*import \w+$|^\s*from \w+ import|print\(/m.test(t)) return 'python';
  if (/^[\w.-]+\s*=\s*\S/m.test(t) && !/[{};]/.test(t)) return 'properties';
  if (/^\s*[\w.-]+:(\s|$)/m.test(t) && !/[;{}]/.test(t)) return 'yaml';
  return 'text';
}

function languageFromClass(cls = '') {
  const m = cls.match(/(?:language|lang)-([\w-]+)/) || cls.match(/sourceCode\s+(\w+)/);
  if (!m) return null;
  const lang = m[1].toLowerCase();
  return LANG_ALIASES[lang] || lang;
}

function enhanceCode($, scope) {
  scope.find('pre').each((_, pre) => {
    const $pre = $(pre);
    if ($pre.closest('.code-block-wrap, .diagram-box').length) return;
    if ($pre.hasClass('mermaid')) return;

    // Legacy "code-block" wrapper with its own label.
    let title = '';
    const legacyBlock = $pre.parent('.code-block');
    if (legacyBlock.length) {
      title = legacyBlock.children('.code-label').text().trim();
      legacyBlock.children('.code-label').remove();
    }

    let $code = $pre.children('code').first();
    if (!$code.length) {
      $pre.wrapInner('<code></code>');
      $code = $pre.children('code').first();
    }

    const pandoc = $pre.hasClass('sourceCode');
    let lang = languageFromClass($code.attr('class')) || languageFromClass($pre.attr('class'));
    const text = $code.text().replace(/^\n+|\s+$/g, '');

    if (!pandoc) {
      if (!lang || !Prism.languages[lang]) lang = lang && LANG_LABELS[lang] ? lang : detectLanguage(text);
      if (lang !== 'text' && Prism.languages[lang]) {
        $code.html(Prism.highlight(text, Prism.languages[lang], lang));
      } else {
        $code.text(text);
      }
      $code.attr('class', `language-${lang}`);
      $pre.attr('class', `language-${lang}`);
    }
    $pre.attr('tabindex', '0');

    const label = title || LANG_LABELS[lang] || (lang ? lang.toUpperCase() : 'Code');
    const host = pandoc && $pre.parent('div.sourceCode').length ? $pre.parent('div.sourceCode') : legacyBlock.length ? legacyBlock : $pre;
    host.wrap(`<div class="code-block-wrap" data-lang="${lang || 'text'}"></div>`);
    host.before(
      `<div class="code-head"><span class="code-lang">${label}</span>` +
        `<button type="button" class="code-copy" data-copy aria-label="Copy code to clipboard">${icon('copy')}<span>Copy</span></button></div>`,
    );
  });
}

function enhanceTables($, scope) {
  scope.find('table').each((_, t) => {
    const $t = $(t);
    if ($t.parent().hasClass('table-wrap')) return;
    $t.wrap('<div class="table-wrap" tabindex="0" role="region" aria-label="Scrollable table"></div>');
  });
}

function enhanceLinks($, scope) {
  scope.find('a[href^="http"]').each((_, a) => {
    const $a = $(a);
    if ($a.attr('href').startsWith('https://www.preparationzone.com')) return;
    $a.attr('target', '_blank').attr('rel', 'noopener noreferrer');
  });
}

function enhanceMedia($, scope) {
  scope.find('img').each((_, img) => {
    const $img = $(img);
    if (!$img.attr('alt')) $img.attr('alt', '');
    if (!$img.attr('loading')) $img.attr('loading', 'lazy');
    $img.attr('decoding', 'async');
  });
  scope.find('iframe').attr('loading', 'lazy');
}

/** Assign ids + anchor links; returns TOC entries. */
function buildOutline($, scope) {
  const used = new Set();
  $('[id]').each((_, el) => used.add(el.attribs.id));
  const unique = (base) => {
    let id = base;
    let i = 2;
    while (used.has(id)) id = `${base}-${i++}`;
    used.add(id);
    return id;
  };

  scope.find('h2, h3, h4, h5, h6').each((_, h) => {
    const last = $(h).contents().last()[0];
    if (last?.type === 'text') last.data = last.data.replace(/\s*:\s*$/, '');
    else if (last) $(last).contents().last().each((_, t) => {
      if (t.type === 'text') t.data = t.data.replace(/\s*:\s*$/, '');
    });
  });

  const outerHeadings = scope.find('h2, h3, h4').filter((_, h) => !$(h).closest('details, .qa-answer, .code-block-wrap').length);
  const byLevel = (lv) => outerHeadings.filter((_, h) => h.tagName === `h${lv}`).length;
  const [top, sub] = byLevel(2) >= 2 ? [2, 3] : byLevel(3) >= 2 ? [3, 4] : [2, 3];

  const entries = [];
  outerHeadings.each((_, h) => {
    const $h = $(h);
    const level = Number(h.tagName[1]);
    const text = $h.text().replace(/\s+/g, ' ').trim();
    if (!text) return;

    let target = $h.attr('id');
    if (!target) {
      const parent = $h.parent('div[id], section[id]');
      if (parent.length && parent.children().first()[0] === h) target = parent.attr('id');
    }
    if (!target) {
      target = unique(slugify(text));
      $h.attr('id', target);
    }
    $h.append(`<a class="heading-anchor" data-pagefind-ignore href="#${target}" aria-label="Link to section: ${text.replace(/"/g, '&quot;')}">#</a>`);
    if (level === top || level === sub) entries.push({ level: level === top ? 1 : 2, id: target, text });
  });
  return entries;
}

function renderToc(entries) {
  let html = '<ol class="toc-list">';
  let open = false;
  for (const e of entries) {
    const link = `<a href="#${e.id}">${e.text}</a>`;
    if (e.level === 1) {
      if (open) html += '</ol></li>';
      html += `<li>${link}<ol class="toc-sub">`;
      open = true;
    } else {
      html += `<li>${link}</li>`;
    }
  }
  if (open) html += '</ol></li>';
  return html.replace(/<ol class="toc-sub"><\/ol>/g, '') + '</ol>';
}

function escapeText(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function enhanceHtml(html) {
  if (!html.includes('data-prose')) return html;
  const $ = cheerio.load(html);
  const prose = $('[data-prose]');

  enhanceCode($, prose);
  enhanceTables($, prose);
  enhanceLinks($, prose);
  enhanceMedia($, prose);
  const entries = buildOutline($, prose);

  // Long Q&A banks: list only top-level sections in the TOC.
  const tocEntries = entries.length > 60 ? entries.filter((e) => e.level === 1) : entries;
  if (tocEntries.length >= 3) {
    const short = (t) => (t.length > 80 ? t.slice(0, 77) + '…' : t);
    const list = renderToc(tocEntries.map((e) => ({ ...e, text: escapeText(short(e.text)) })));
    $('[data-toc]').each((_, slot) => $(slot).html(list));
  } else {
    $('[data-toc-container]').remove();
  }

  const words = prose.text().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));
  $('[data-reading-time]').text(`${minutes} min read`);
  const questions = prose.find('details.qa-item').length;
  const counter = $('[data-question-count]');
  if (questions > 0) counter.text(`${questions} questions`).closest('.meta-item').removeAttr('hidden');
  else counter.closest('.meta-item').remove();
  if (!prose.find('details').length) $('[data-expand-all]').remove();

  return $.html();
}
