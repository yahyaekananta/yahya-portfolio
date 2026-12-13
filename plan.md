# Plan — Yahya Ekananta Portfolio: VIDA + Semaai + Kargo 3D Worlds

> **Current phase:** **Kargo Tech 3D World — Round 1 (Scene, High‑Craft Visuals, Characters & Simulation)** *(COMPLETED in preview: testing agent pass (iteration_14) + mobile camera-fit tweak; remaining for Yahya: real-device perf + any Round 2 brief)*
>
> **Previous phase:** **Semaai 3D World — Round 2 (Coachmark Tour, UI, Interactions & Fallbacks)** *(COMPLETED in preview: testing agent pass (iteration_13) + findings fixed; remaining for Yahya: real‑device frame rate, audible sound check, finalize placeholder copy)*

---

## 1) Goals / Objectives

### 1.1 Primary objectives (current phase)
Deliver **Kargo, The Yard** as a high‑craft soft‑clay diorama world that explains Kargo Tech in seconds:
- Cargo appears at the shipper yard.
- Orders are created and matched in **Kargo Nexus** (dispatch tower).
- Transporter trucks bid / get assigned.
- Trips are tracked (GPS pings + map screen pin movement + geofence).
- Delivery is confirmed (ePOD) and invoice is issued.

**Round 1 scope ONLY (per Kargo brief):**
- Add route **`/world/kargo`** and wire homepage Kargo company card to open it.
- Build the full procedural 3D diorama + continuous simulation loop + passing simulation test.
- Provide debug tooling (`?debug=1` with `window.__kargo`).
- Provide named camera poses (Round 2 readiness).
- Minimal controls allowed for testing: **Back** + **Space pause**.

**Explicitly out of scope for Kargo Round 1 (kept for later Round 2):**
- Coachmark tour / full UI overlays / drawer.
- Audio.
- Mobile still-image fallback / reduced-motion still tour / `?plain=1` article.
- Poster/reference images embedded in-app (requires asset visibility process first).

### 1.2 Completed objectives (prior phases)
**Semaai — Round 1 + Round 2**
- `/world/semaai` implemented; tour + controls + fallbacks complete in preview.
- Simulation tests passing.

**VIDA**
- VIDA world remains at `/world/vida`.
- **Lighting brightened** (in `src/worlds/vida/VidaWorld.jsx`: updated `LIGHT` constants).

### 1.3 Non-destructive rules (must hold throughout)
Applies to Kargo work (and must not break VIDA or Semaai):
- Do not change backend/env (`frontend/.env`, `backend/.env`).
- No external services; no backend/auth/payment work.
- Procedural 3D only (no GLTF).
- **No text/letters/numbers/logos inside 3D** (icons/shapes only).
- Faceless stylized clay people only.
- No invented stats/claims; editable copy lives in a single content file.
- Preserve existing homepage styling/structure; only add route/link behavior.
- Worlds must be lazy-loaded so **three.js is not in the homepage bundle**.
- Do not embed private artifact URLs in app code. If an uploaded artifact must be used in code, first set it public and use the returned URL.

Performance constraints (directional):
- Maintain smooth interaction; tier-gate bloom/shadows/FX.
- Headless automation FPS is not representative; real-device perf must be checked by a human.

---

## 2) Current Status / Progress

### 2.1 VIDA status (completed)
- VIDA 3D world exists at **`/world/vida`** with hotspots + guided tour.
- VIDA visual upgrade PASS 1 + PASS 2 implemented previously.
- **Lighting tuned brighter**:
  - `src/worlds/vida/VidaWorld.jsx`: `LIGHT` increased.

### 2.2 Semaai — Round 1 (COMPLETED)
**Routing & entry point**
- Route: **`/world/semaai`** added and lazy-loaded.
- Homepage “Companies I’ve helped shape” Semaai card links to **`/world/semaai`**.
- Back button returns to **`/#companies`**.

**Testing / verification evidence**
- Jest sim tests passing.

### 2.3 Semaai — Round 2 (COMPLETED in preview)
- 7-stop coachmark tour, pins/zones, click-to-inspect labels.
- Controls: pause, pay-later toggle, restock trigger, lazy Web Audio (muted by default).
- Fallback modes: still-image tour, reduced-motion mode, plain article (`?plain=1`).
- Tier behavior: HIGH/MEDIUM/LOW, lite sim on LOW, fps watchdog auto-downgrade, hidden-tab frameloop stop.
- Testing agent **iteration_13** passed; findings fixed:
  - bottom-sheet actions always visible,
  - touch targets sized for coarse pointer,
  - improved coachmark title contrast,
  - full island fits on phones,
  - figure list only appears via keyboard focus.

### 2.4 Kargo — Round 1 (COMPLETED in preview)
**Implemented and live in preview**
- Route **`/world/kargo`** is added and **lazy-loaded**.
- Homepage Kargo company card links to **`/world/kargo`**.
- Back button returns to `/#companies`.
- Minimal Round 1 control: **Space** pauses/unpauses.
- Debug:
  - `?debug=1` enables debug overlay + `window.__kargo`.
  - `?pose=<name>` selects named camera poses.
  - `?t=<seconds>` fast-forwards sim before first frame.
  - `?tier=high|medium|low` forces tier.

**Scene delivered (matches kargo-1/2/3 mood and composition closely)**
- Round navy platform + contour universe lines.
- Shipper terrace with pallets/boxes/crates/stacked containers, office kiosk, and two shipper docks.
- Dispatch tower: beacon + live canvas “map” screen (shapes-only) with moving pins.
- Fleet side: 5 sculpted trucks (2 box, 2 container, 1 EV) with charging post.
- Receiver warehouse with roll-up door slats.
- Amber route piping with active “flow” highlight.
- Characters: clay figures with role outfits (dispatcher/admin/loaders/receiver/owner/checker + drivers), forklift, pallet jack.
- FX: bid pins, match hologram + beam, order beam, GPS pings, geofence ring, ePOD document glyph, invoice coin glyph.

**Round-1-only UX present (as intended)**
- Only minimal chrome: Back button, label, Space hint, paused pill.
- No coachmark tour/audio/mobile still fallback yet (intentionally deferred to Round 2).

**Simulation delivered (deterministic + tested)**
- Deterministic pure-JS sim with seeded RNG and fixed timestep.
- Passing sim tests:
  - `simulation.test.js`: **11/11 passed**.
  - Evidence (seed 20250301, 20 simulated minutes):
    - jobs complete: **43**
    - trips per truck: **11/11/5/8/8**
    - min clearances: figure-figure **0.80**, figure-truck **0.575**, truck-truck **0.429**
    - watchdog: **0**
- All world tests passing: **23/23**.

**Performance / complexity (snapshot @ 1280×720)**
- High tier: ~**317 draw calls** / ~**127k triangles** (includes shadow pass).
- Low tier: ~**253 draw calls** / ~**82k triangles**.

**Verification (testing agent)**
- Testing agent **iteration_14** passed all requested checks (frontend-only):
  - homepage Kargo link → `/world/kargo`,
  - world load and sim counts,
  - Space pause/resume,
  - `?t=60` fast-forward with watchdog 0 and resConflicts 0,
  - pose switching (overview/tower/match),
  - tiers high/medium/low render,
  - Back button + Escape return to `/#companies`,
  - mobile 390×844 renders and doesn’t overflow horizontally,
  - regressions: VIDA + Semaai worlds still load.
- One observation (not treated as a defect for Round 1): the diorama looked small on phones; addressed by tightening the narrow-screen camera-fit constant (overviewDistance “fit” factor adjusted).

**Final visual pass adjustments (completed)**
- Foot “sole tile” removed/softened (rounded sole back).
- Over-lit dispatcher face corrected by repositioning/rebalancing the signal-blue local light.
- Hair coverage tweaked.
- Truck glass darkened/adjusted so seated drivers read better.
- Hologram arc intensity reduced to keep it blue (avoid wash-out).
- Universe plane darkened to better match background.

**Known deviations from the brief (documented; optional for later improvement)**
- Layout re-planned around one central spine lane because the brief’s draft coordinates overlapped.
- Uses blob shadows + directional shadows (not drei `ContactShadows`).
- Trucks are above the brief’s ~1.5k triangle target.
- Kargo reference images are **not embedded** in the app yet (no poster/fallback in Round 1).

**Not verified by us (explicitly left to Yahya / future pass)**
- Real-device frame rate and overall feel (headless automation is software GL and extremely slow).
- Medium-tier visuals were checked by the testing agent, not via our own screenshots.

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

## Phase 8 — Semaai 3D World: ROUND 2 (Coachmark Tour, UI, Interactions & Fallbacks) **(COMPLETED in preview; real-device perf + audio check remain with the user)**

### 8.1 Coachmark tour + HTML overlays (Completed)
- Implemented shared coachmark component and Semaai tour wiring.

### 8.2 Controls and interactions (Completed)
- Pause, pay-later, restock trigger, pins, inspect tooltip.

### 8.3 Fallbacks and tiers (Completed)
- Still-image mode, reduced motion, plain mode, auto-downgrade, hidden-tab pause.

### 8.4 Remaining validation (owned by Yahya)
- Real-device FPS + smoothness check.
- Audible sound check (Web Audio only starts after toggle).
- Final content edits for placeholders in `semaaiWorldContent.js`.

---

## Phase 9 — Kargo Tech 3D World: ROUND 1 (Scene, High‑Craft Visuals, Characters & Simulation) **(COMPLETED in preview)**

### 9.1 Routing + lazy-load integration (Completed)
Goals:
- Add **`/world/kargo`** route and lazy-load it (no three.js in homepage bundle).
- Wire homepage Kargo card to open the world.
- Back button returns to `/#companies`.

Implementation steps (done):
1. Created `src/pages/KargoWorldPage.jsx` modeled after `SemaaiWorldPage.jsx` / `VidaWorldPage.jsx`.
2. Added lazy route to `src/App.js`.
3. Updated `src/components/companies/Companies.jsx` so the Kargo entry includes `world: "/world/kargo"`.
4. Added test IDs: `src/constants/testIds/kargoWorld.js` + export from `src/constants/testIds/index.js`.

### 9.2 Single content source (Completed)
Goals:
- Keep **all copy** in one editable file with placeholders; no claims/metrics.

Implementation steps (done):
- `src/worlds/kargo/kargoWorldContent.js`:
  - world label/title,
  - loader label,
  - `[PLACEHOLDER]` fields for future case-study copy.

### 9.3 Palette + tiers + camera poses (Completed)
Goals:
- Match Kargo reference images in mood and palette.
- Provide named camera poses (Round 2 readiness).

Implementation steps (done):
1. `src/worlds/kargo/palette.js`:
   - palette tokens per brief (navy platform, steel blue, signal blue, amber, teal check, EV green).
   - tier config: `high|medium|low` with gates (dpr, shadows, bloom, pointLights, dust).
2. `src/worlds/kargo/cameraPoses.js`:
   - `overview`, `shipper`, `tower`, `match`, `fleet`, `route`, `receiver`, `myPart`.

### 9.4 Simulation architecture (Completed)
Goals:
- Deterministic, pure JS simulation (no three imports).
- Jobs lifecycle reads as “control tower” and stays safe (no collisions/reservation conflicts).

Key decisions (from brief + updated layout):
- Fixed step sim (1/60), seeded RNG (mulberry32).
- Event bus: `sim.on(event, cb)`.
- Job event order:
  - `ORDER → BID → MATCH → ASSIGN → LOAD → DEPART → GEOFENCE → UNLOAD → EPOD → INVOICE → PARKED`.
- Matching rule:
  - cargo type ↔ truck body type compatibility,
  - EV match requires charge > 40%.
- Pooling:
  - 24 cargo units,
  - 5 trucks,
  - full cast + forklift + jack.
- Reservations:
  - `LONG`, `RECV`, `DOCK_A`, `DOCK_B`.
  - plus manoeuvre footprints to prevent mid-lane conflicts.

Files (done):
- `src/worlds/kargo/sim/layout.js`
- `src/worlds/kargo/sim/timings.js`
- `src/worlds/kargo/sim/paths.js`
- `src/worlds/kargo/sim/simulation.js`
- `src/worlds/kargo/sim/simulation.test.js`

### 9.5 High‑craft procedural scene + dynamics (Completed)
Goals:
- Soft clay, bevelled architecture, toy-like vehicles and readable silhouettes matching references.
- No runtime mesh allocations; prebuild everything and toggle visibility.

Implementation steps (done):
1. Static diorama:
   - `src/worlds/kargo/scene/buildScene.js`:
     - platform + rim,
     - shipper terrace + docks + props,
     - dispatch tower with canvas map texture,
     - receiver dock + door slats,
     - bays and charger post,
     - lane recess + amber piping and flow overlay,
     - universe contour plane + dust.
2. Dynamics:
   - `src/worlds/kargo/scene/createDynamics.js`:
     - trucks follow sim state (position/yaw/roll/pitch/wheels),
     - forklift and pallet jack animations,
     - GPS pings, match hologram + beam, bid pins, geofence ring,
     - ePOD doc arc and invoice coin arc,
     - tower screen redraw throttled (<=10 Hz).

Support modules (done):
- `src/worlds/kargo/scene/kit.js` (glyph textures, merged-part builder, jitter)
- `src/worlds/kargo/scene/vehicles.js` (trucks + forklift + pallet jack)

### 9.6 Characters + outfits + animation (Completed)
Goals:
- Vinyl-toy clay figures, faceless, with role-specific accessories.
- Deterministic procedural animation driven by sim.

Files (done):
- `src/worlds/kargo/agents/createFigure.js` (outfits + rig + animation)

### 9.7 Core world runtime + debug (Completed)
Goals:
- Lazy chunk, quality tiers, camera rig, and debug overlay.
- Minimal controls for Round 1:
  - Back
  - Pause via **Space**

Files (done):
- `src/worlds/kargo/KargoWorld.jsx`
- `src/worlds/kargo/kargo.css`

Debug requirements (done):
- `?debug=1` exposes `window.__kargo = { sim, stats, three, setPose, setPaused }`.
- Debug overlay shows:
  - tier, fps, draw calls, triangles,
  - job summary + cargo counts,
  - trucks table + key agent poses.

### 9.8 Verification checklist for Kargo Round 1 (COMPLETED)
Automated (done):
- `CI=true yarn test --watchAll=false src/worlds` → **23/23 passing**.
- Determinism + safety assertions in `simulation.test.js` → **11/11 passing**.

Manual / visual (done):
- Verified:
  - `?tier=high|low` behavior,
  - `?pose=...` camera frames,
  - 1280×720 screenshots captured during implementation.

Testing agent (done):
- Testing agent pass **iteration_14** completed.
- One observation (scene small on phones) addressed with narrow-screen camera-fit tweak.

---

## 4) File Touch List (actual, updated)

### VIDA (updated)
- `src/worlds/vida/VidaWorld.jsx` *(lighting brighter)*

### Semaai (already delivered)
- `src/pages/SemaaiWorldPage.jsx`
- `src/constants/testIds/semaaiWorld.js`
- `src/worlds/semaai/SemaaiWorld.jsx`
- `src/worlds/semaai/palette.js`
- `src/worlds/semaai/cameraPoses.js`
- `src/worlds/semaai/semaaiWorldContent.js`
- `src/worlds/semaai/semaai.css`
- `src/worlds/semaai/ui/{Chrome.jsx,WorldUI.jsx,StillTour.jsx,tourConfig.js}`
- `src/worlds/semaai/fx/beacons.js`
- `src/worlds/semaai/audio/sound.js`

### Shared kit (existing; reused by Kargo)
- `src/worlds/_shared/{clay.js,builders.js,quality.js}`
- `src/worlds/_shared/{CoachmarkTour.jsx,coachmark.css}` *(Round 2 reuse candidate)*

### Kargo (added — Round 1)
- `src/pages/KargoWorldPage.jsx`
- `src/worlds/kargo/KargoWorld.jsx`
- `src/worlds/kargo/kargoWorldContent.js`
- `src/worlds/kargo/kargo.css`
- `src/worlds/kargo/palette.js`
- `src/worlds/kargo/cameraPoses.js`
- `src/worlds/kargo/sim/{layout.js,timings.js,paths.js,simulation.js,simulation.test.js}`
- `src/worlds/kargo/scene/{kit.js,buildScene.js,vehicles.js,createDynamics.js}`
- `src/worlds/kargo/agents/createFigure.js`
- `src/constants/testIds/kargoWorld.js`

### App wiring (Kargo)
- `src/App.js` *(add `/world/kargo` route; lazy import)*
- `src/components/companies/Companies.jsx` *(Kargo card `world: "/world/kargo"`)*
- `src/constants/testIds/index.js` *(export kargo test IDs)*

---

## 5) Risks / Constraints
- StrictMode can double-mount effects in dev; all subscriptions must detach cleanly (Kargo dynamics attach returns a detach fn and cleans up on unmount).
- Render budgets can creep up; follow tier-gating and pooling:
  - limit shadowed lights,
  - keep trucks and figures under reasonable tri counts,
  - bake static geometry where possible.
- Headless automation is GPU-less; do not tune lighting/perf by headless FPS.
- Must keep **no text** inside 3D meshes (including screens and icons).
- Must not break existing worlds/routes.
- Kargo Round 1 intentionally does **not** embed reference images as posters/fallbacks; if Round 2 needs them, they must be publicized via the asset visibility tool before use.

---

## 6) Deliverables for User Review

### Delivered
- Semaai Round 1 + Round 2 complete in preview (tour, controls, fallbacks).
- VIDA lighting brightened.
- Kargo Round 1 complete in preview:
  - `/world/kargo` route and homepage entry.
  - Full diorama + deterministic simulation loop.
  - Debug overlay + `window.__kargo`.
  - Tiers + camera poses + Space pause.
  - Simulation test passing (11/11) and full worlds tests passing (23/23).
  - Testing agent pass iteration_14.

### In progress (next review target)
- Real-device performance check by Yahya (headless automation is not representative).
- Optional: re-check medium tier visually on a real GPU and adjust if needed.

### Next phase (not started)
- Kargo Round 2 (only after user provides the Round 2 brief):
  - coachmark tour and richer UI overlays,
  - interactions,
  - audio toggle,
  - mobile/reduced-motion still fallback,
  - poster images (requires asset visibility tool: make artifacts public and use returned URLs),
  - fill in placeholders in `kargoWorldContent.js`.
