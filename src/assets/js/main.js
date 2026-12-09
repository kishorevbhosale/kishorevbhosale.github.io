const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const root = document.documentElement;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/* Theme ------------------------------------------------------------------ */
function initTheme() {
  const btn = $('[data-theme-toggle]');
  if (!btn) return;
  const sync = () => {
    const dark = root.dataset.theme === 'dark';
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    btn.setAttribute('aria-pressed', String(dark));
  };
  sync();
  btn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', root.dataset.theme);
    } catch {}
    sync();
  });
}

/* Drawer (sidebar on mobile, topic menu everywhere on hub-less pages) ------ */
function initDrawer() {
  const drawer = $('[data-drawer]');
  if (!drawer) return;
  const openers = $$('[data-drawer-open]');
  const backdrop = $('.drawer-backdrop');
  let lastFocus = null;

  const scroller = drawer.querySelector('.side-nav');
  const centreCurrent = () => {
    const current = drawer.querySelector('.side-link[aria-current="page"]');
    if (scroller && current) scroller.scrollTop = current.offsetTop - scroller.offsetTop - scroller.clientHeight / 2;
  };

  const setOpen = (open) => {
    drawer.classList.toggle('is-open', open);
    backdrop?.classList.toggle('is-open', open);
    document.body.classList.toggle('has-drawer', open);
    openers.forEach((b) => b.setAttribute('aria-expanded', String(open)));
    if (open) {
      lastFocus = document.activeElement;
      centreCurrent();
      (drawer.querySelector('[aria-current="page"]') || drawer.querySelector('a, button'))?.focus({ preventScroll: true });
    } else {
      lastFocus?.focus?.({ preventScroll: true });
    }
  };

  openers.forEach((b) => b.addEventListener('click', () => setOpen(!drawer.classList.contains('is-open'))));
  $$('[data-drawer-close]').forEach((b) => b.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) setOpen(false);
  });
  matchMedia('(min-width: 1024px)').addEventListener('change', (e) => {
    if (e.matches && !drawer.classList.contains('sidebar--drawer-only')) setOpen(false);
  });

  centreCurrent();
}

/* Mega menu -------------------------------------------------------------- */
function initMegaMenu() {
  const toggle = $('[data-mega-toggle]');
  const menu = $('[data-mega]');
  if (!toggle || !menu) return;
  const setOpen = (open) => {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(menu.hidden);
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
}

/* Search (Pagefind UI loaded on first use) ------------------------------- */
function initSearch() {
  const dialog = $('[data-search-dialog]');
  if (!dialog) return;
  if (isMac) $$('[data-shortcut-hint]').forEach((k) => (k.textContent = '⌘ K'));

  let loaded = null;
  const open = async () => {
    if (!dialog.open) dialog.showModal();
    document.body.classList.add('has-drawer');
    const input = $('[data-search-input]', dialog);
    input.focus();
    input.select();
    loaded ??= import(dialog.dataset.searchModule).then((m) => m.initSearchDialog(dialog));
    try {
      await loaded;
    } catch (err) {
      loaded = null;
      $('[data-search-status]', dialog).textContent = 'Search is unavailable offline. Please try again later.';
      console.error(err);
    }
  };
  const close = () => dialog.open && dialog.close();

  $$('[data-search-open]').forEach((b) => b.addEventListener('click', open));
  $('[data-search-close]', dialog)?.addEventListener('click', close);
  dialog.addEventListener('close', () => document.body.classList.remove('has-drawer'));
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      dialog.open ? close() : open();
    } else if (e.key === '/' && !typing && !dialog.open) {
      e.preventDefault();
      open();
    }
  });
}

/* Code copy -------------------------------------------------------------- */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

function initCodeCopy() {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.code-copy');
    if (!btn) return;
    const code = btn.closest('.code-block-wrap')?.querySelector('pre');
    if (!code) return;
    const label = btn.querySelector('span');
    const ok = await copyText(code.innerText.replace(/\n$/, ''));
    btn.classList.toggle('is-copied', ok);
    if (label) label.textContent = ok ? 'Copied' : 'Failed';
    clearTimeout(btn._t);
    btn._t = setTimeout(() => {
      btn.classList.remove('is-copied');
      if (label) label.textContent = 'Copy';
    }, 1800);
  });
}

/* Article actions -------------------------------------------------------- */
function initArticleActions() {
  const expand = $('[data-expand-all]');
  if (expand) {
    const items = $$('.prose details');
    const label = expand.querySelector('span') || expand;
    expand.addEventListener('click', () => {
      const openAll = items.some((d) => !d.open);
      items.forEach((d) => (d.open = openAll));
      label.textContent = openAll ? 'Collapse all' : 'Expand all';
      expand.setAttribute('aria-pressed', String(openAll));
    });
  }

  const share = $('[data-share]');
  if (share) {
    share.addEventListener('click', async () => {
      const data = { title: document.title, url: location.href.split('#')[0] };
      if (navigator.share) {
        try {
          await navigator.share(data);
        } catch {}
        return;
      }
      const label = share.querySelector('span') || share;
      const prev = label.textContent;
      label.textContent = (await copyText(data.url)) ? 'Link copied' : 'Copy failed';
      setTimeout(() => (label.textContent = prev), 1800);
    });
  }

  // Opening a details element when navigating to an anchor inside it
  const revealHash = () => {
    if (!location.hash) return;
    let el;
    try {
      el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch {
      return;
    }
    for (let d = el?.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    el?.scrollIntoView();
  };
  window.addEventListener('hashchange', revealHash);
  revealHash();
}

/* Scroll: progress bar, TOC spy, back-to-top ------------------------------ */
function initScroll() {
  const progress = $('[data-reading-progress]');
  const prose = $('[data-prose]');
  const backTop = $('[data-back-to-top]');
  const header = $('[data-header]');

  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    header?.classList.toggle('is-scrolled', y > 8);
    if (backTop) backTop.hidden = y < 900;
    if (progress && prose) {
      const start = prose.offsetTop;
      const span = prose.offsetHeight - innerHeight * 0.6;
      progress.style.setProperty('--progress', Math.min(1, Math.max(0, (y - start + 200) / span)).toFixed(4));
    }
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();

  const toTop = () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $$('[data-back-to-top], [data-scroll-top]').forEach((b) => b.addEventListener('click', toTop));

  const spy = $('[data-toc-spy]');
  if (!spy) return;
  const links = new Map();
  $$('a[href^="#"]', spy).forEach((a) => {
    const target = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (target) links.set(target, a);
  });
  if (!links.size) return;
  const targets = [...links.keys()];
  let active = null;
  const setActive = (a) => {
    if (a === active) return;
    active?.classList.remove('is-active');
    active?.removeAttribute('aria-current');
    active = a;
    if (!a) return;
    a.classList.add('is-active');
    a.setAttribute('aria-current', 'location');
    const box = spy.closest('.toc-rail');
    if (box && box.scrollHeight > box.clientHeight) {
      const top = a.offsetTop - box.clientHeight / 2;
      box.scrollTo({ top, behavior: 'auto' });
    }
  };
  const observer = new IntersectionObserver(
    () => {
      const line = parseFloat(getComputedStyle(root).getPropertyValue('--header-h')) + 40 || 100;
      let current = null;
      for (const t of targets) {
        if (t.getBoundingClientRect().top - line <= 0) current = t;
        else break;
      }
      setActive(links.get(current ?? targets[0]));
    },
    { rootMargin: '0px 0px -55% 0px', threshold: [0, 1] }
  );
  targets.forEach((t) => observer.observe(t));
}

/* DSA task-list progress persistence -------------------------------------- */
function initTaskLists() {
  const boxes = $$('.prose input[type="checkbox"]');
  if (!boxes.length) return;
  const key = `progress:${location.pathname}`;
  let state = {};
  try {
    state = JSON.parse(localStorage.getItem(key) || '{}');
  } catch {}
  boxes.forEach((box, i) => {
    box.disabled = false;
    const id = box.id || `t${i}`;
    if (id in state) box.checked = state[id];
    box.closest('li')?.classList.toggle('is-done', box.checked);
    box.addEventListener('change', () => {
      state[id] = box.checked;
      box.closest('li')?.classList.toggle('is-done', box.checked);
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {}
    });
  });
}

/* Mermaid (only on pages that use it) ------------------------------------ */
function initMermaid() {
  const blocks = $$('pre.mermaid, div.mermaid');
  if (!blocks.length) return;
  const run = async () => {
    const { default: mermaid } = await import('https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs');
    mermaid.initialize({ startOnLoad: false, theme: root.dataset.theme === 'dark' ? 'dark' : 'default', securityLevel: 'strict' });
    await mermaid.run({ nodes: blocks });
  };
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      run().catch(console.error);
    }
  }, { rootMargin: '400px' });
  blocks.forEach((b) => io.observe(b));
}

/* Service worker --------------------------------------------------------- */
function initServiceWorker() {
  if (!('serviceWorker' in navigator) || location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

initTheme();
initDrawer();
initMegaMenu();
initSearch();
initCodeCopy();
initArticleActions();
initScroll();
initTaskLists();
initMermaid();
initServiceWorker();
