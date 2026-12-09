const MAX_RESULTS = 12;
const MAX_SUBS = 3;

const escapeHtml = (s = '') => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function renderResult(data, i) {
  const title = escapeHtml(data.meta?.title || data.url);
  const section = data.meta?.section ? `<span>${escapeHtml(data.meta.section)}</span>` : '';
  const subs = (data.sub_results || [])
    .filter((s) => s.url !== data.url && s.title && s.title !== data.meta?.title)
    .slice(0, MAX_SUBS)
    .map((s) => `<a class="search-result-sub" href="${escapeHtml(s.url)}" tabindex="-1"># ${escapeHtml(s.title)}</a>`)
    .join('');
  return `<li class="search-result" role="option" id="sr-${i}" aria-selected="false">
    <a href="${escapeHtml(data.url)}" tabindex="-1">
      <div class="search-result-meta">${section}</div>
      <div class="search-result-title">${title}</div>
      <p class="search-result-excerpt">${data.excerpt}</p>
    </a>${subs ? `<div class="search-result-subs">${subs}</div>` : ''}
  </li>`;
}

export async function initSearchDialog(dialog) {
  const input = dialog.querySelector('[data-search-input]');
  const list = dialog.querySelector('[data-search-results]');
  const empty = dialog.querySelector('[data-search-empty]');
  const status = dialog.querySelector('[data-search-status]');

  const pagefindPath = '/pagefind/pagefind.js';
  const pagefind = await import(pagefindPath);
  await pagefind.options({ excerptLength: 22 });
  pagefind.init();

  let selected = -1;
  const items = () => [...list.querySelectorAll('.search-result')];

  const select = (index) => {
    const all = items();
    if (!all.length) return;
    selected = (index + all.length) % all.length;
    all.forEach((el, i) => el.setAttribute('aria-selected', String(i === selected)));
    input.setAttribute('aria-activedescendant', all[selected].id);
    all[selected].scrollIntoView({ block: 'nearest' });
  };

  const reset = () => {
    list.innerHTML = '';
    selected = -1;
    input.removeAttribute('aria-activedescendant');
  };

  const run = async () => {
    const query = input.value.trim();
    if (!query) {
      reset();
      empty.hidden = false;
      status.textContent = '';
      return;
    }
    empty.hidden = true;
    const search = await pagefind.debouncedSearch(query, {}, 180);
    if (search === null) return;
    const data = await Promise.all(search.results.slice(0, MAX_RESULTS).map((r) => r.data()));
    if (input.value.trim() !== query) return;
    reset();
    list.innerHTML = data.map(renderResult).join('');
    const n = search.results.length;
    status.textContent = n ? (n > MAX_RESULTS ? `Showing top ${MAX_RESULTS} of ${n} results` : '') : `No results for “${query}”. Try a broader term.`;
    if (data.length) select(0);
  };

  input.addEventListener('input', () => run().catch(console.error));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      select(selected + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      select(selected - 1);
    } else if (e.key === 'Enter') {
      const link = items()[selected]?.querySelector('a');
      if (link) {
        e.preventDefault();
        location.href = link.href;
      }
    }
  });
  list.addEventListener('click', (e) => {
    if (e.target.closest('a')) dialog.close();
  });
  list.addEventListener('mousemove', (e) => {
    const item = e.target.closest('.search-result');
    if (item) {
      const i = items().indexOf(item);
      if (i !== selected) select(i);
    }
  });

  if (input.value.trim()) run().catch(console.error);
}
