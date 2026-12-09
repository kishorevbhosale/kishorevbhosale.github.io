# Tech Preparation Zone

Free, interview-first notes for backend engineers — Java, Spring Boot, microservices, databases, system design, low-level design, DDIA and pattern-based DSA ladders.

**Live:** [www.preparationzone.com](https://www.preparationzone.com/)

## Tech stack

| Concern | Choice |
| --- | --- |
| Static site generator | [Eleventy 3](https://www.11ty.dev/) (Nunjucks layouts, HTML content) |
| Styling | Hand-written CSS with design tokens, bundled + minified by Lightning CSS |
| Scripts | Vanilla ES modules bundled by esbuild (~8 KB) |
| Search | [Pagefind](https://pagefind.app/) static full-text index |
| Code highlighting | Prism, applied at build time (zero client JS) |
| Images | `@11ty/eleventy-img` → responsive WebP + fallback, lazy-loaded |
| Fonts / icons | Self-hosted Inter + JetBrains Mono variable fonts, inline Lucide SVGs |
| Hosting | GitHub Pages via GitHub Actions |

## Getting started

Requires Node.js 20+ (see `.nvmrc`).

```bash
npm install
npm run dev       # http://localhost:8080 with live reload
npm run build     # production build + search index into _site/
npm run preview   # serve the production build locally
```

Search only works after `npm run build` because the Pagefind index is generated from the built HTML.

## Project structure

```
├── eleventy.config.js        # Collections, filters, transforms, plugins
├── config/
│   ├── assets.js             # CSS/JS bundling with content-hashed filenames
│   ├── enhance.js            # Build-time HTML pass: TOC, heading anchors, Prism, tables, links
│   ├── icons.js              # {% icon %} shortcode (Lucide)
│   └── structured-data.js    # JSON-LD per page type
├── scripts/brand-assets.mjs  # Regenerates favicons + Open Graph image (npm run brand)
├── drafts/                   # Unpublished notes (not built)
└── src/
    ├── _data/
    │   ├── site.js           # Site name, URL, author, analytics IDs
    │   ├── sections.js       # Topic sections, groups and article order (drives all navigation)
    │   └── legacyRedirects.json
    ├── _includes/
    │   ├── layouts/          # base.njk (SEO head) and article.njk (docs layout)
    │   └── partials/         # header, sidebar, footer, search dialog, structured data
    ├── assets/
    │   ├── css/              # tokens → base → layout → components → home → prose → code → print
    │   └── js/               # main.js (UI) and search.js (lazy-loaded Pagefind UI)
    ├── content/<section>/    # One HTML file per article → /<section>/<slug>/
    ├── images/               # Article images (optimised at build time)
    ├── papers/               # PDFs
    ├── static/               # Copied verbatim to the site root (CNAME, favicons)
    ├── index.njk             # Home page
    ├── section.njk           # Generates one hub page per section
    ├── about.njk, 404.njk
    └── sitemap.xml.njk, robots.txt.njk, sw.js.njk, redirects.njk
```

## Writing content

1. Create `src/content/<section>/<slug>.html` with front matter:

   ```yaml
   ---
   title: "SEO title shown in search results (50–60 chars)"
   description: "Meta description (140–160 chars)."
   heading: "On-page H1"
   nav: "Short sidebar label"
   ---
   ```

2. Write the body in plain HTML starting at `<h2>`. The build adds heading anchors, the table of contents, syntax highlighting (`<pre><code class="language-java">`), copy buttons, responsive tables and image optimisation automatically.
3. Add the page URL to the right group in `src/_data/sections.js` — the build fails if a listed URL does not exist, and the order there drives the sidebar, hub pages and previous/next links.

Reusable content components:

| Markup | Renders as |
| --- | --- |
| `<details class="qa-item"><summary>…</summary><div class="qa-answer">…</div></details>` | Collapsible interview question |
| `<div class="qa-tip">` / `.tip-box` / `.note-box` / `.warn-box` | Callouts |
| `<details class="qa hint\|solution\|pattern">` | DSA hint / solution disclosures |
| `<div class="cols">` | Responsive multi-column cards |
| `<ul class="key-points">` | Highlighted key-point list |

## SEO

- Clean, permanent URLs (`/java/collections/`) with canonical links.
- Unique title, description, Open Graph and Twitter tags on every page.
- JSON-LD: `WebSite`, `TechArticle`, `BreadcrumbList`, `CollectionPage`, `ProfilePage`.
- Auto-generated `sitemap.xml` with git-based `lastmod`, plus `robots.txt`.
- Old `/#design/pages/...` and `/design/pages/*.html` URLs redirect to their new pages.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes `_site/` to GitHub Pages.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
