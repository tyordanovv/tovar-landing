# Tovar: landing page

Landing page for **Tovar** (working name), the AI dispatcher for freight
exchanges: TIMOCOM first, enquiries from the customer's own Gmail or Microsoft 365
mailbox, follow-ups, full trip costing and ranking by profit per kilometre.

Static site built with **Astro 7**, **GSAP 3** (ScrollTrigger), **three.js** and **Lenis**.
Every word is in the HTML at build time. JavaScript only adds motion, the 3D map and
the calculator, so search engines and AI crawlers read the full page without running it.

## Quick start

```bash
npm install
npm run dev                                   # http://localhost:4321
SITE_URL=https://your-domain.eu npm run build # production build in dist/
npm run preview                               # serve dist/ locally
```

Node 22.12+ is required (Astro 7).

## Before you launch

1. **Domain**: build with `SITE_URL=https://your-domain` (see `.env.example`).
   Canonical URLs, Open Graph, the sitemap and robots.txt all use it.
   The build prints a warning while it falls back to the placeholder `https://tovar.eu`.
2. **Name, email, copy**: brand settings live in `src/config/site.ts`. Copy that appears
   in several places (FAQ, steps, feature list) lives in `src/content/copy.ts`. It feeds
   both the page and the structured data, so the two never drift apart.
3. **Pilot form**: set `PUBLIC_FORM_ENDPOINT` to any endpoint that accepts a JSON POST
   (Formspree, Web3Forms, your own API). Without it, the form prepares an email to
   `site.email` that the visitor sends themselves. It never claims to have sent anything.
4. **Imprint and privacy policy**: mandatory in Germany and Austria. Add the pages and set
   `site.legal.imprint` / `site.legal.privacy`. The footer links and the form's consent
   line then appear automatically.
5. **Search Console**: verify the domain and submit `/sitemap-index.xml`.
6. **Social image**: `public/og.png` (1200×630). The template is `scripts/og/og.html`,
   rendered by `scripts/og/render.py`.

## SEO, built in

| Area | What is in place |
| --- | --- |
| Rendering | Static HTML, one `h1`, ordered `h2`/`h3` outline, semantic landmarks |
| Meta | Title (55 chars), description (146 chars), canonical, robots, `hreflang` en + x-default |
| Social | Open Graph and Twitter cards with a 1200×630 image and alt text |
| Structured data | One JSON-LD `@graph`: Organization, WebSite, WebPage, SoftwareApplication, FAQPage (built from the visible FAQ) |
| Crawling | `sitemap-index.xml` (@astrojs/sitemap), `robots.txt`, `llms.txt` for AI assistants |
| Speed | Inlined CSS, two preloaded Latin font files, metric-matched fallback fonts (CLS ≈ 0.01), three.js loaded only after first paint and only on devices with a GPU |
| Privacy | Fonts self-hosted, no third-party requests (relevant to Google Fonts rulings in Germany) |
| Accessibility | Skip link, keyboard tabs and menu, labelled form with inline errors, focus styles, `prefers-reduced-motion` respected throughout |

Lighthouse on the production build, served compressed: desktop 100/100/100/100;
mobile 93 performance and 100 for accessibility, best practices and SEO.

**Keywords targeted**: AI dispatcher, freight exchange automation, TIMOCOM automation,
automated freight enquiries, return loads and empty kilometres, freight price per km
calculator, carriers and freight forwarders.

**Next SEO step**: German (and Bulgarian) versions under `/de/` and `/bg/`. Use Astro's
i18n routing and extend the `hreflang` tags in `src/components/Seo.astro`.
DACH searches use terms like *Frachtenbörse*, *Laderaum*, *Rückladung*, *Leerkilometer*
and *Disponent*.

## How the page is put together

```
src/
  config/site.ts          brand, URLs, email, form endpoint, legal links
  content/copy.ts         FAQ, steps, feature list (page + JSON-LD + llms.txt)
  layouts/Base.astro      <head>: fonts, SEO, sprite
  components/
    Journey.astro         hero + five-step story over the sticky 3D map
    EmptyRuns.astro       Eurostat figure, drawn as 100 trucks
    ServiceBoard.astro    features as a motorway service-area sign
    Calculator.astro      profit-per-km calculator with the truck graphic
    Trust, Audience, Faq, Pilot, Header, Footer, Seo, Logo, Sprite
  scripts/
    app.ts                entry: smooth scroll, page-load moment, idle init
    story.ts              scroll → map states, GPU check, lazy map loading
    map/scene.ts          three.js freight map (dots, pins, lanes, trucks, labels)
    map/fallback.ts       static 2D map for devices without GPU WebGL
    calculator.ts, calc-model.ts, form.ts, tabs.ts, header.ts
  data/europe.json        generated map data (see below)
scripts/
  build-map.mjs           Natural Earth land → dot grid, cities, lanes, sample offers (~2 min)
  build-images.mjs        favicons, app icons, poster image
  make-relative.mjs       copy of dist/ with relative URLs, for previews under a sub-path
```

Regenerate the map data and images with `npm run assets`. You only need this when you
change cities, lanes or the frame in `scripts/build-map.mjs`.

## Deploying

Any static host works: Cloudflare Pages, Netlify, Vercel or GitHub Pages. Build command
`npm run build`, output folder `dist`, environment variable `SITE_URL`. `public/_headers`
sets long-term caching for hashed assets and basic security headers on Netlify and
Cloudflare Pages. On other hosts, copy those rules into their config.

## Facts and sample data

- Empty running: 21.8% of distance driven by EU road freight vehicles in 2023 was empty
  (Eurostat, *Road freight transport by journey characteristics*).
- All trucks, offers, prices, tolls and routes in the walkthrough and calculator are sample
  data, and the page labels them as such.
- TIMOCOM is a trademark of TIMOCOM GmbH. The footer states that Tovar is independent.

## Credits and licences

three.js (MIT), GSAP (Standard "no charge" licence, free for commercial use, plugins
included), Lenis (MIT), Astro (MIT), Barlow and Barlow Semi Condensed (SIL OFL 1.1,
`src/assets/fonts/OFL-Barlow.txt`), land outlines from Natural Earth (public domain) via
`world-atlas`.
