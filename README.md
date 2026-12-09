# Tech Preparation Zone

Static, responsive interview-prep site for backend engineers — Java, system design, microservices, DSA, low-level design, and more.

**Live:** [preparationzone.com](https://www.preparationzone.com/)

## Tech stack

| Layer | Choice |
|--------|--------|
| Markup | Semantic HTML5 |
| Styling | Custom CSS (design tokens), Bootstrap 5.3 |
| Behavior | Vanilla JavaScript (SPA-style hash routing) |
| Syntax highlighting | Prism.js |
| Icons | Bootstrap Icons, Font Awesome |
| Hosting | GitHub Pages (static) |
| Offline | Service Worker (`sw.js`) |

## Project structure

```
├── index.html          # Shell: header, sidebar, content area, footer
├── styles.css          # Global design system & layout
├── script.js           # Theme, search, navigation, SEO, UX
├── sw.js               # Offline / cache strategy
├── sitemap.xml         # SEO URLs (hash-based article routes)
├── robots.txt
├── images/             # Diagrams & assets
└── design/
    ├── about_me.html
    └── pages/          # Article fragments (loaded via fetch + hash)
        ├── java/
        ├── dsa/
        ├── system_design_theory/
        ├── low_level_design/
        └── ...
```

## Local development

Any static file server works. Examples:

```bash
# Python
python3 -m http.server 8080

# Node (npx)
npx serve .
```

Open `http://localhost:8080/` (or your Live Server URL). Hash links like `#design/pages/java/basic-java.html` load articles into the main panel.

## Adding or editing content

1. Add or edit HTML under `design/pages/<category>/`.
2. Include `<title>`, `<meta name="description">`, and optional JSON-LD in the fragment head (before body markup).
3. Register the page in the sidebar accordion in `index.html`.
4. Add a `<url>` entry in `sitemap.xml` for discoverability.

## Conventions

- **Interview format:** Question headings + concise answers; use `.custom-container` for manual TOCs when needed.
- **Images:** Place under `images/`, use `class="responsive-image"`, meaningful `alt` text.
- **Security:** User-facing HTML is escaped in search; avoid inline scripts in article fragments.
- **Cache bust:** Bump `CACHE_VERSION` in `sw.js` after major CSS/JS deploys.

## License

© Kishor Bhosale. Content is for personal educational use unless otherwise noted.