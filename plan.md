# Plan — Yahya Ekananta Portfolio: VIDA + Semaai + Kargo + Warung Pintar 3D Worlds

> **Current phase:** **Warung Pintar 3D World — Round 1 (Scene, High‑Craft Visuals, Characters & Simulation)** *(IN PROGRESS — **simulation foundation + safety/throughput gate PASS**; now building the procedural scene + routing/UI integration)*
>
> **Previous phase:** **Kargo Tech 3D World — Round 1 (Scene, High‑Craft Visuals, Characters & Simulation)** *(COMPLETED in preview: testing agent pass (iteration_14) + mobile camera-fit tweak; remaining for Yahya: real-device perf)*
>
> **Previously completed:** **Semaai 3D World — Round 2 (Coachmark Tour, UI, Interactions & Fallbacks)** *(COMPLETED in preview: testing agent pass (iteration_13) + findings fixed; remaining for Yahya: real‑device frame rate, audible sound check, finalize placeholder copy)*

---

## 1) Goals / Objectives

### 1.1 Primary objectives (current phase)
Deliver **Warung Pintar, Warung Street** as a high‑craft soft‑clay diorama world that explains Warung Pintar’s distribution story in seconds:
- A night kampung street on a floating round platform.
- 6 warung kiosks sell goods; stock drops visibly.
- Owners order via phone when stock is low; a hologram shows 3 supply sources.
- Sources (Grosir, Warung Pintar warehouse, brand depot) prepare crates.
- A glowing yellow route ribbon draws and vehicles complete deliveries.
- Shelves refill slot-by-slot; gauge rises; digital label strip brightens.

**Round 1 scope ONLY (per Warung Pintar brief at `/tmp/warungpintar-brief.md`):**
- Add route **`/world/warungpintar`** and wire homepage Warung Pintar company container to open it.
- **Lazy-load** the world (three.js must not ship in homepage bundle).
- Build full procedural 3D diorama (no GLTF) with soft-clay materials + high-craft lighting.
- Build deterministic, pure-JS simulation (fixed timestep, seeded RNG) with event bus and state machines.
- Implement pooled cast/vehicles/crates/stock slots and animate from simulation state (no per-frame React state).
- Provide named camera poses (Round 2 readiness): `overview`, `street`, `order`, `sources`, `route`, `delivery`, `myPart`.
- Minimal chrome: **Back** + **Pause** (keyboard Space optional), plus **`?debug=1`** tooling via `window.__warung`.
- Provide **poster-based loading overlay** and **safe WebGL-failure fallback** using the (public) reference images.
- Reduced-motion: safe opt-in or automatic slow-down/hold (per shared `prefers-reduced-motion`), without adding the full Round 2 still-tour system.

**Updated objective based on current status:**
- Simulation is no longer a risk item; it is **implemented + gated by tests**. Remaining Round 1 work is now primarily **visual/scene craftsmanship + routing/UI wiring + full regression verification**.

**Explicitly out of scope for Warung Pintar Round 1 (kept for later Round 2 / future brief):**
- Coachmark tour / pins-zones UI.
- Full “still-image tour” mode and `?plain=1` article mode.
- Web Audio.
- Any case-study metrics/claims beyond placeholders.

### 1.2 Completed objectives (prior phases)
**VIDA**
- VIDA world remains at `/world/vida`.
- Lighting tuned brighter in `src/worlds/vida/VidaWorld.jsx`.

**Semaai — Round 1 + Round 2 (delivered previously)**
- `/world/semaai` implemented and wired from homepage.
- Tour + interactions + fallbacks + tiering complete in preview.

**Kargo — implemented in repo / preview**
- `/world/kargo` implemented and wired from homepage.
- Deterministic simulation + tiers + poster loader + fallbacks present in repo.

### 1.3 Non-destructive rules (must hold throughout)
Applies to Warung Pintar work (and must not break VIDA/Semaai/Kargo):
- Do not change backend/env (`frontend/.env`, `backend/.env`).
- No external services; no backend/auth/payment work.
- Procedural 3D only (no GLTF).
- **No text/letters/numbers/logos inside 3D** (including signs, shelves, phone screens, gauge, holograms). Only shapes + icon glyphs.
- Faceless stylized clay people only.
- No invented stats/claims; editable copy lives in ONE content file.
- Preserve homepage styling/structure; only add route/link behavior.
- Worlds must be lazy-loaded so **three.js is not in the homepage bundle**.
- Do not embed private artifact URLs in app code.
  - Warung Pintar reference images have been made public and may be used via their public URLs.
  - Never copy uploaded images into app folders.

Performance constraints (directional):
- Maintain smooth interaction; tier-gate bloom/shadows/FX.
- Headless automation FPS is not representative; real-device perf must be checked by a human.

---

## 2) Current Status / Progress

### 2.1 VIDA status (completed)
- `/world/vida` exists with hotspots + guided tour.
- Lighting tuned brighter (`src/worlds/vida/VidaWorld.jsx`).

### 2.2 Semaai — Round 1 (COMPLETED)
- Route `/world/semaai` added and lazy-loaded.
- Homepage Semaai card links to `/world/semaai`.
- Back returns to `/#companies`.

### 2.3 Semaai — Round 2 (COMPLETED in preview)
- 7-stop tour, pins/zones, click-to-inspect.
- Controls and fallbacks: still, reduced-motion, plain article; tiers + watchdog + hidden-tab pause.

### 2.4 Kargo — Round 1 (COMPLETED in preview)
- Route `/world/kargo` added and lazy-loaded; homepage link wired.
- Deterministic simulation + debug tools + tiers + camera poses.
- Testing agent pass iteration_14.

> **Note (plan hygiene):** Kargo and Semaai have expanded beyond “Round 1 only” in the current repo (post-Round-1 features exist). This Warung Pintar plan must not change those worlds; treat them as stable references.

### 2.5 Warung Pintar — Round 1 (IN PROGRESS)

**Done (pre-implementation groundwork):**
- Warung Pintar Round 1 brief fully ingested from `/tmp/warungpintar-brief.md`.
- Warung Pintar visual references made public (allowed for use in app):
  - `warungpintar-1.png` (overview): `https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts/7af6bbc48203045f_warungpintar-1.png`
  - `warungpintar-2.png` (order moment): `https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts/2f0acc2a9480870b_warungpintar-2.png`
  - `warungpintar-3.png` (delivery moment): `https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts/2832db5cd35b5a88_warungpintar-3.png`
- Drafted feature design guidance in `/app/design_guidelines.md` (working doc; brief is authoritative).

**Done (major progress since the plan was written): Simulation foundation + tests**
- Implemented Warung Pintar sim foundations and supporting modules:
  - `src/worlds/warungpintar/palette.js`
  - `src/worlds/warungpintar/sim/layout.js` *(tuned from the draft; platform radius now **7.8** for clearance)*
  - `src/worlds/warungpintar/sim/timings.js`
  - `src/worlds/warungpintar/sim/paths.js`
  - `src/worlds/warungpintar/sim/simulation.js`
- Added pure-sim Jest test suite:
  - `src/worlds/warungpintar/sim/simulation.test.js` (authored by testing agent; produces `/tmp/wp_sim_report.json`).
- Ran multiple iterations to resolve failures:
  - Fixed **vehicle bay/loop collisions** by moving bays off the loop, increasing platform radius, and improving entry/return routing.
  - Fixed **pedestrian gridlock** by:
    - directional walkway offsets,
    - “keep-right” steering around oncoming pedestrians,
    - larger intermediate waypoint tolerance,
    - separating queue targets from pass-through nodes.
  - Implemented real customer **entries/exits**, **queue reservations**, and a real **watchdog** counter (stays 0 in normal runs).
  - Adjusted scheduling so sources can prep in parallel while **the driving loop remains single-reserved** (conservative + safe).
  - Adjusted kiosk selection to keep both hero kiosks active.

**Simulation acceptance status (current): PASS (measured gate)**
- Latest measured run: **30/30 pass** for the non-determinism gate (determinism tests skipped on the last fast run; determinism passed on prior full runs).
- Verified by tests:
  - Deterministic pure JS pools: **21 agents, 5 vehicles, 24 crates, 60 stock slots**.
  - Independent geometry thresholds pass: **FF min ≈ 0.56**, **FV min ≥ 0.53**, **VV min ≥ 0.78**.
  - **watchdog = 0**, no merge waiting > 12 s, no two vehicles at one stop.
  - Throughput targets satisfied in the gate run: **≥150 sales**, **≥25 restock jobs**, **heroes ≥6 restocks each**, **each source ≥4 uses**.

**Not done yet (remaining Round 1):**
- No `/world/warungpintar` route/page/world runtime exists yet.
- Warung Pintar tile in `Companies.jsx` not yet wired (currently has no `world` field).
- No 3D scene / characters / vehicles / FX implemented yet.
- No browser screenshots for the actual Warung Pintar 3D scene (only baseline “before” screenshot for the Companies section).

---

## 3) Work Breakdown Structure

## Phase 5 — VIDA: Visual Upgrade PASS 1 (Completed)
*(Historical; left as completed.)*

## Phase 6 — VIDA: Visual Upgrade PASS 2 (Completed)
*(Historical; left as completed.)*

---

## Phase 7 — Semaai 3D World: ROUND 1 (Scene & Simulation) **(COMPLETED)**
*(Delivered previously; unchanged.)*

---

## Phase 8 — Semaai 3D World: ROUND 2 (Coachmark Tour, UI, Interactions & Fallbacks) **(COMPLETED in preview)**
*(Delivered previously; unchanged.)*

---

## Phase 9 — Kargo Tech 3D World: ROUND 1 (Scene, High‑Craft Visuals, Characters & Simulation) **(COMPLETED in preview)**
*(Delivered previously; unchanged, but note repo now contains additional features beyond Round 1.)*

---

## Phase 10 — Warung Pintar 3D World: ROUND 1 (Scene, High‑Craft Visuals, Characters & Simulation) **(IN PROGRESS)**

### 10.1 Routing + lazy-load integration (Next)
Goals:
- Add **`/world/warungpintar`** route and lazy-load it.
- Wire homepage “Companies I’ve helped shape” Warung Pintar container to open the world.
- Back button returns to `/#companies`.

Implementation steps:
1. Create `src/pages/WarungPintarWorldPage.jsx` (mode handling + poster loader + Back/Pause chrome).
2. Add lazy route to `src/App.js` (matching VIDA/Semaai/Kargo conventions).
3. Update `src/components/companies/Companies.jsx` to set Warung Pintar `world: "/world/warungpintar"`.
4. Add test IDs: `src/constants/testIds/warungPintarWorld.js` + export from `src/constants/testIds/index.js`.

### 10.2 Single content source (Next)
Goals:
- Keep all copy in one editable file with placeholders; no claims/metrics.

Implementation steps:
- Create `src/worlds/warungpintar/warungPintarWorldContent.js` containing:
  - page title, label, loader text,
  - short “what this world shows” copy,
  - `[PLACEHOLDER ...]` fields for Yahya to edit,
  - image poster URLs (public artifacts above) for loader/fallback.

### 10.3 Palette + tiers + camera poses (Partially done; extend)
Goals:
- Match the three reference images closely in mood, palette, and composition.
- Provide named camera poses (Round 2 readiness).

Implementation steps:
1. `src/worlds/warungpintar/palette.js` **exists** (tokens + tiers). Confirm tier gates align with the Warung brief (bloom/shadows/point lights).
2. Create `src/worlds/warungpintar/cameraPoses.js` containing:
   - `overview`, `street`, `order`, `sources`, `route`, `delivery`, `myPart`.
3. Implement OrbitControls limits per brief (no pan; constrained azimuth/polar; gentle idle drift).

### 10.4 Simulation architecture (Completed + gated)
Goals:
- Deterministic, pure JS simulation (no three imports).
- Fixed timestep 1/60 with accumulator; seeded RNG (mulberry32).
- Event bus (`sim.on(event, cb)`), Director scheduling customers + restock jobs.
- Reservations + separation guarantees (figure/vehicle clearances, merge nodes).

Implementation status:
- Implemented in `src/worlds/warungpintar/sim/*` + `simulation.js`.
- Validated via `simulation.test.js` including independent geometry checks and throughput targets.

Remaining follow-ups:
- Integrate simulation with renderer (no React state per-frame, update refs in `useFrame`).
- Ensure all sim constants that affect visuals (e.g., platform radius 7.8, queue/counter points, bays) are reflected in the scene’s geometry.

### 10.5 High‑craft procedural scene + dynamics (Now in progress)
Goals:
- Soft-clay, beveled architecture and props; scalloped striped awnings; warm shelves.
- Selective glow only for digital elements and warm windows/lamps.
- Pool everything up front and only toggle visibility / update transforms per frame.

Implementation steps:
1. Scene build (create new):
   - `src/worlds/warungpintar/scene/kit.js` (parts/merge helpers, glyphs, jitter).
   - `src/worlds/warungpintar/scene/architecture.js` (platform, kiosks, grosir, warehouses, phone signs, gauge, bench, lamps, bicycle, lane recess, route ribbon mesh).
   - `src/worlds/warungpintar/scene/vehicles.js` (van + motorbike kits; reuse patterns from Kargo vehicles but recolor and simplify).
   - `src/worlds/warungpintar/scene/buildScene.js` returning `{ root, staticMeshes, placeholders, ribbon, stockSlots, lights }`.
2. Dynamics:
   - `src/worlds/warungpintar/scene/createDynamics.js` that:
     - updates vehicle transforms (yaw/roll/pitch/wheels; doors open/close),
     - updates figures (poses + walk cycles driven by sim),
     - toggles stock-slot visibility + restock pop animation,
     - animates FX: sale glyphs, low-stock blip, order arcs, hologram card, route draw, delivery check.
3. Lighting/FX:
   - Environment Lightformers once (`frames={1}`), plus directional moon + low hemi.
   - Tier-gate shadows/bloom/point lights; blob shadows on mid/low.
   - Ensure tone-mapping is applied once (composer vs renderer).

### 10.6 Characters + outfits + animation (To do)
Goals:
- Vinyl-toy clay figures matching references: peci, hijabs, helmets, sarongs, aprons, backpacks.
- Deterministic procedural poses and walk cycle (distance-driven phase).

Implementation steps:
1. Create `src/worlds/warungpintar/agents/createFigure.js`:
   - build rigged figure from primitives (no model files),
   - outfit variants per brief’s cast list,
   - animation targets for action poses (browse/pay/hand_over/tap_phone/tap_tablet/scan/restock/ride/sit_drive, etc.).
2. Ensure every moving agent has a blob/contact shadow when tier requires it.

### 10.7 Core world runtime + debug (To do)
Goals:
- World component with Canvas, camera rig, tiering, paused state.
- Debug mode `?debug=1` exposing `window.__warung`.
- Minimal chrome: Back + Pause, plus loader + fallback.

Implementation steps:
1. Create `src/worlds/warungpintar/WarungPintarWorld.jsx`:
   - canvas + fog + environment,
   - simulation driver + scene dynamics,
   - named pose tweening like Kargo,
   - stop frameloop on hidden tab.
2. Create `src/worlds/warungpintar/warungpintar.css` (loader + chrome styles consistent with existing worlds).
3. Create `src/pages/WarungPintarWorldPage.jsx`:
   - poster loader (LCP),
   - safe fallback on no WebGL,
   - reduced-motion behavior consistent with existing quality hooks,
   - back navigation to `/#companies`.

### 10.8 Verification checklist for Warung Pintar Round 1 (Updated)
Automated:
- `CI=true yarn test --watchAll=false src/worlds` includes Warung Pintar tests and passes.
- `simulation.test.js` passes determinism + safety + throughput requirements (**already passing; must stay green**).

Manual / visual:
- Verify homepage Warung Pintar link → `/world/warungpintar`.
- Verify loader poster cross-fade to live scene.
- Verify tiers: `?tier=high|medium|low`.
- Verify `?pose=<name>` frames each pose.
- Verify Back button and `Esc` return to `/#companies`.
- Verify visuals resemble `warungpintar-1/2/3` as closely as feasible (kiosk shapes, awnings, warehouses, route ribbon, character silhouettes).
- Regression check: `/world/vida`, `/world/semaai`, `/world/kargo` still load.

---

## 4) File Touch List (updated)

### Warung Pintar (new / in progress)
- `src/worlds/warungpintar/palette.js` *(exists)*
- `src/worlds/warungpintar/sim/{layout.js,timings.js,paths.js,simulation.js,simulation.test.js}` *(exists; gated)*
- `src/pages/WarungPintarWorldPage.jsx` *(to add)*
- `src/worlds/warungpintar/WarungPintarWorld.jsx` *(to add)*
- `src/worlds/warungpintar/warungPintarWorldContent.js` *(to add)*
- `src/worlds/warungpintar/warungpintar.css` *(to add)*
- `src/worlds/warungpintar/cameraPoses.js` *(to add)*
- `src/worlds/warungpintar/scene/{kit.js,architecture.js,vehicles.js,buildScene.js,createDynamics.js}` *(to add)*
- `src/worlds/warungpintar/agents/createFigure.js` *(to add)*
- `src/constants/testIds/warungPintarWorld.js` *(to add)*

### App wiring (Warung Pintar)
- `src/App.js` *(add `/world/warungpintar` lazy route)*
- `src/components/companies/Companies.jsx` *(Warung Pintar card `world: "/world/warungpintar"`)*
- `src/constants/testIds/index.js` *(export Warung Pintar test IDs)*

### Existing (must not be broken)
- `src/worlds/vida/*`
- `src/worlds/semaai/*`
- `src/worlds/kargo/*`
- `src/worlds/_shared/*` *(reuse; avoid behavior changes)*

---

## 5) Risks / Constraints (updated)
- **Biggest technical risk (sim determinism + safety + throughput) is mitigated** by the passing Jest suite; do not regress.
- Visual/perf risks remain:
  - render budgets can creep up,
  - bloom can wash out if tone-mapping is applied twice,
  - too many dynamic meshes can cause GC spikes if not pooled.
- StrictMode can double-mount effects in dev; all subscriptions/RAF loops must detach cleanly.
- Headless automation is GPU-less; do not tune lighting/perf by headless FPS.
- Must keep **no text** inside any 3D mesh.
- Must not embed private artifact URLs; only use the three public reference URLs.

---

## 6) Deliverables for User Review

### Delivered
- VIDA lighting tuned brighter.
- Semaai Round 1 + Round 2 complete in preview.
- Kargo world complete in preview with simulation tests passing and testing-agent verification.
- Warung Pintar:
  - brief ingested,
  - reference images made public,
  - design guidelines drafted,
  - **pure-JS deterministic simulation implemented + gated by Jest**.

### In progress (next review target)
- Warung Pintar Round 1 world implementation:
  - `/world/warungpintar` route + homepage entry.
  - Procedural diorama matching refs.
  - Simulation-driven animation + FX.
  - Minimal chrome + poster loader/fallback.
  - Screenshots/pose checks and regression verification.

### Not verified by us (explicitly left to Yahya / future pass)
- Real-device FPS and feel for Warung Pintar (and other worlds). Headless automation is not representative.
