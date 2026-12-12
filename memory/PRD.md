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
## About page /about (iteration_6, Phase 1 MVP done)
- React Router: / (LandingPage) and /about (AboutPage); ScrollManager handles top / #hash on page change; shared Header (Work/Projects -> /#companies, /#projects; About -> /about)
- Sections: intro + bio + contacts card (WhatsApp wa.me/628997941041, email, LinkedIn, Dribbble yahyaeka), career timeline w/ logos, Tools (Figma, Mixpanel, Claude, Grok, ChatGPT, Gemini, Replit, Emergent, Vercel in public/images/tools), motto, hobbies, testimonials carousel (embla, photos in public/images/testimonials from old webflow page), Let's talk
- Content in src/constants/about.js
## Next (Phase 2): page fade transition, share link previews (OG tags), active nav highlight; Phase 3: CV download, easy content updates

## VIDA 3D world, "The Trust Gate" (Round 1 of the brief: DONE)
Source brief: `prompt-emergent-vida-3d.md` (user upload). User chose to build in stages; poster image = `vida-2`.
- Route `/world/vida` (lazy chunk; three.js is not in the homepage bundle). The VIDA tile in "Companies I've helped shape" is the link. Back button + Esc return to `/#companies`.
- Stack: three + @react-three/fiber v9 + drei v10 + @react-three/postprocessing (React 19). Frontend only, fully procedural, no model/texture files.
- Code: `frontend/src/worlds/vida/` -> `sim/` (pure simulation, paths, rng, jest test), `agents/` (createFigure, outfits, Agents), `scene/` (builders, Platform + Universe, Props), `fx/FaceScanFX`, `VidaWorld.jsx`, `palette.js`, `vida.css`; page `pages/VidaWorldPage.jsx`.
- Built: single-file queue from the scanner curtain to the gate, face scan (mesh, liveness ring, ID hologram, beam), pass (check ring, barrier lifts, pass lane, dissolve) and fail (coral crack, cross ring, staff raises hand then points, reject lane, side door). Fraud = 1 in 4, never twice in a row; "Mask spoof" and "Fake ID" variants. 14 pooled rigs, 10 outfits, walk cycle, contour-line ground with ripples, quality tiers (`?tier=high|medium|low`), `?debug=1` overlay + `window.__vida`.
- Deviations from the brief's numbers (for readability from the default camera): figures drawn at 1.45x; gate at x=4.9; kiosk on a bracket at (3.95,1.47,1.3); hologram at (3.25,1.08,1.95); staff at (0.45,3.1); reject lane/door extended to z=9.5/10.0 (platform edge); spawn point inside the booth at x=-8.
- Test: `yarn test --watchAll=false src/worlds/vida/sim` (single file, min distance >= 1.0, fraud ratio, no stuck agent, constant pool).

### Round 2, part 1: hotspots + tour (DONE)
- `worlds/vida/vidaWorldContent.js` = all case-study text (5 hotspot cards, tour labels, world label). `ui/hotspotPoses.js` = pin positions, camera poses, timings. `ui/Hotspots.jsx` = PinProjector (in Canvas) + HotspotLayer (HTML pins, card, tour button).
- 5 pins (What, Who, How it works, Value, My part) -> card + eased camera move (0.9 s; 2 s in the tour; instant with reduced motion). Pins hide while the camera moves and while another card is open. Orbit is locked while a card is open.
- Tour: 5 stops x 12 s, auto-advance, Prev/Next, arrow keys, Esc stops; sim keeps running. Esc closes card/tour first, then (nothing open) goes back to the homepage.
- Card traps Tab and restores focus. "My part" draft note shows only with `?debug=1`.

### Round 2 backlog (from the brief, not built yet)
Rest of the UI chrome (role line, case-study pill, impact chips, Role/Problem/Impact drawer with placeholders), "Hold the gate", "Join the queue", FLIP entry/exit transition with poster (`vida-2`), poster loading state, auto tier downgrade, mobile still + chips fallback, reduced-motion opt-in, "Read as text" / `?plain=1`, Pause/Play, Web Audio sound. Round 3 = polish pass.
