# Portfolio Yahya Ekananta — PRD
## Scope (current): HERO SECTION ONLY (per user request)
- Black hero matching user's desktop/mobile mockups
- Header: serif logo "Yahya", nav Work/Projects/About (placeholder anchors #work/#projects/#about — sections not built yet), Email pill -> mailto:yahyaekananta@gmail.com; mobile hamburger + fullscreen menu
- Avatar: background-removed, cropped, compressed to webp (160/320/480px, 2–12KB) in /frontend/public/images
- Name with per-line white->grey gradient, tagline, SCROLL indicator
- Canvas bg: slow drifting contour lines in two soft light pools (FlowField.jsx)
- Cursor trail (site-wide, fixed canvas in App.js, z-index 40, page coords): Figma pen-path with anchor nodes/bezier handles + drifting design-tool icons (FigmaTrail.jsx)
- Self-hosted fonts: Figtree (sans), Newsreader (serif logo)
## Status: Done, tested (iteration_1: 100%)
## Section 2: Companies I've helped shape (done, iteration_2)
- 2x3 logo grid (VIDA, Semaai, Kargo, Warung Pintar, itemku + "Products I've built" CTA -> #projects)
- Logos = inline SVG (src/assets/logos, traced with potrace where only raster existed); white by default, brand colours on hover (desktop) / tap (touch, one at a time)
- Dark navy/green wordmark parts kept white on hover for readability
- Heading + paragraph + "About me" pill (#about); animated concentric contour rings canvas
- Hero SCROLL -> #companies (smooth scroll)
## Section 3: Products I've built (#projects) (done, iteration_3)
- 2x2 cards: TitipDoa, PlanPenguin, Istiqoma (Live), TumbuhBaik (Beta); data in src/constants/products.js
- Real icons in public/images/products (titipdoa/planpenguin/tumbuhbaik SVG from their sites, istiqoma.webp from user PNG)
- Visit site links live: titipdoa.com, planpenguin.com, istiqoma.com, tumbuh-baik.replit.app (new tab)
- Reachable from Companies CTA card + nav Projects
## Next: About section (#about), Work nav
## Scrolling (iteration_5)
- Lenis smooth scrolling (src/lib/smoothScroll.js), anchors handled by Lenis, stopped while mobile menu open
- Background canvases at 1x, paused while scrolling / offscreen / tab hidden
- Nav: Work -> #companies, Projects -> #projects
