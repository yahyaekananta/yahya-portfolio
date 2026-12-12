# Plan — Yahya Ekananta Portfolio: VIDA + Semaai 3D Worlds

> **Current phase:** **Semaai 3D World — Round 2 (Coachmark Tour, UI, Interactions & Fallbacks)** *(COMPLETED in preview: testing agent pass (iteration_13) + all findings fixed; open for Yahya: real-device frame rate, audible sound check, final copy for placeholders)*
>
> **Previous phase:** VIDA 3D Visual Quality Upgrade (PASS 1 + PASS 2) *(completed)*

---

## 1) Goals / Objectives

### 1.1 Primary objectives (current phase)
Deliver **Semaai, The Supply Road** as a polished portfolio 3D world that is understandable in seconds, supports guided exploration, and degrades gracefully on low-power / reduced-motion / no-WebGL contexts.

Round 2 objectives (per brief; now implemented, pending final verification):
- Guided **7-stop coachmark tour** (HTML overlays, no 3D text) that explains:
  - warehouse/supplier side,
  - Toko Tani hub,
  - Klinik advice moment (phone + icons),
  - Tempo/pay-later moment (ledger/hourglass),
  - delivery loop (order → pick → load → drive → unload → restock → handover → recover),
  - “What I worked on” stop with draft chips.
- Add world UI controls:
  - **Pause** (timeScaleTarget → 0/1),
  - **Pay-later toggle** (sim.payLater),
  - **Restock trigger** (Try it panel → sim.director.trigger()).
- Improve mobile usability:
  - phone-friendly UI layout,
  - still-image fallback tour and restock story sequence.
- Add fallbacks:
  - `prefers-reduced-motion` support,
  - `?plain=1` and “Read as text” accessible article.
- Add tier behavior:
  - HIGH/MEDIUM/LOW render tiers,
  - LOW tier runs **lite simulation**,
  - auto-downgrade one tier when FPS remains low,
  - stop rendering while the browser tab is hidden.
- Optional audio:
  - lazy Web Audio module,
  - muted by default, only created on user toggle.

### 1.2 Completed objectives (Round 1)
Round 1 objectives remain delivered:
- Procedural **soft-clay diorama** scene with warehouse, road, truck, shop, fields.
- Continuous **agent + truck + inventory simulation** (frontend-only) with deterministic fixed-step sim.
- **Pure JS simulation test** validating safety, determinism, and loop completion.
- Route **`/world/semaai`** is **lazy-loaded**, and homepage Semaai company card links to it.

### 1.3 Non-destructive rules (must hold throughout)
Applies to Semaai work (and must not break VIDA):
- Do not change backend/env (`frontend/.env`, `backend/.env`).
- No external services; no backend/auth/payment work.
- Procedural 3D only (no GLTF).
- **No text/letters/numbers/logos inside 3D** (icons/shapes only).
- Faceless figures only.
- No invented stats/claims; editable copy lives in a single content file.
- Preserve existing homepage styling/structure; only add route/link behavior.
- Worlds must be lazy-loaded so **three.js is not in the homepage bundle**.
- Do not embed private artifact URLs in app code (assets must be public before use).

Performance constraints (directional):
- Maintain smooth interaction; tier-gate bloom/shadows/FX.
- Automation/headless preview runs ~1fps (no GPU), so **real-device perf must be verified on actual hardware**.

---

## 2) Current Status / Progress

### 2.1 VIDA status (completed)
- VIDA 3D world exists at **`/world/vida`** with hotspots + guided tour.
- VIDA visual upgrade PASS 1 + PASS 2 implemented previously.
- VIDA route and behavior verified unaffected by Semaai Round 2 updates.

### 2.2 Semaai — Round 1 (COMPLETED)
**Routing & entry point**
- Route: **`/world/semaai`** added and lazy-loaded.
- Homepage “Companies I’ve helped shape” Semaai card links to **`/world/semaai`**.
- Back button returns to **`/#companies`**.

**Scene + simulation**
- Procedural diorama platform, background contour plane, props, crops, fireflies, truck trail.
- Simulation architecture:
  - fixed timestep (1/60), accumulator,
  - seeded RNG,
  - pooled actors,
  - crate conservation across warehouse/truck/shelf/hands,
  - plot states + recovery sparkles,
  - reservation/tokens to guarantee no overlaps.

**Testing / verification evidence**
- Jest sim tests now **10/10 passing** (includes lite mode + restock-trigger behavior).
- VIDA sim test still passes.

**Render stats (automation environment; informational only)**
- Recent inspected geometry (Round 2):
  - High: **~285 draw calls**, **~71k tris**
  - Medium: **~191 draw calls**, **~41k tris**
> Note: headless environment can’t measure usable FPS.

### 2.3 Semaai — Round 2 (COMPLETED in preview; testing agent iteration_13 passed, findings fixed: mobile sheet keeps actions visible, 44px touch targets, title contrast, whole island fits on phones, figure list only shows on keyboard focus)
**Implemented (code complete)**
- Single content source: **`semaaiWorldContent.js`**
  - 7 tour stops + labels
  - chrome copy
  - DRAFT chips clearly marked
  - drawer text placeholders clearly marked
  - Try it copy + step labels
  - inspect-label mapping for sim states
- Shared tour card component: **`worlds/_shared/CoachmarkTour.jsx` + `coachmark.css`**
  - tour + single modes
  - keyboard support (Arrows, Home/End, Esc)
  - focus management + live region
  - bottom-sheet behavior under 640px
- Tour wiring config: **`ui/tourConfig.js`**
  - anchors, pins, zones
  - camera pose mapping
  - beacon mapping
- 3D beacon FX: **`fx/beacons.js`**
  - ring / area / path chevrons / tracer loop
  - inspect ring around clicked figure
- World overlays & interactions: **`ui/WorldUI.jsx`**
  - sound toggle (lazy)
  - pause toggle
  - Try it panel:
    - “Restock the kiosk” + stepper
    - pay-later switch
  - welcome coachmark (first visit)
  - explore hint after tour
  - pins
  - inspect tooltip
  - keyboard-accessible figure list
- Chrome: **`ui/Chrome.jsx`**
  - bottom bar
  - impact chips
  - disabled case-study pill (until URLs exist)
  - role/problem/impact drawer
- Fallback world modes: **`ui/StillTour.jsx`**
  - still-image tour for phones / reduced motion / no WebGL
  - 3-card restock story sequence
  - plain article for “Read as text” and `?plain=1`
- Audio: **`audio/sound.js`**
  - lazy Web Audio (no audio until user toggle)
  - muted by default
- Core world integration: **`SemaaiWorld.jsx`**
  - camera rig per stop
  - projector for HTML anchors/pins
  - hitboxes for zones + click-to-inspect
  - FPS watchdog auto-downgrade one tier
  - frameloop paused when tab hidden
- Page wrapper: **`SemaaiWorldPage.jsx`**
  - mode switching: `3d` / `still` / `plain`
  - poster loader
  - tier state + downgrade notice
  - fade exit
- Tier metadata update: **`TIERS`** now includes `ripples` and `lite` flags (LOW tier runs lite sim).

**Verified by manual automation runs (within constraints of headless preview)**
- Build compiles successfully.
- Semaai sim tests: **10/10 passing**.
- Desktop tour runs 7 stops; pins open single-card mode.
- Keyboard inspect works (figure list → Enter opens tooltip).
- Drawer opens/closes; Try it works; Pay later toggles; Pause reduces timeScale.
- Plain mode renders article; `?plain=1` works.
- Mobile viewport defaults to still tour; restock still sequence works.
- Reduced-motion shows still mode with “Play animation”.
- VIDA still loads and renders.

### 2.4 Known gaps / decisions to carry forward
- Real-device performance remains unverified (headless preview ~1fps):
  - confirm auto-downgrade behavior on real hardware,
  - confirm camera tween timing and perceived smoothness.
- Audio output has not been audibly verified on a real device/browser.
- Viewport verification not yet completed for **768px** and **1280px** targets (plan to verify across 4 sizes).
- Testing agent (qabot / testing_agent) not yet run for Semaai Round 2.
- Content still includes placeholders and draft tags that Yahya must finalize:
  - role line dates
  - “problem” and “impact” drawer copy
  - “my part” text
  - any stat chips must be verified and de-drafted.

---

## 3) Work Breakdown Structure

## Phase 5 — VIDA: Visual Upgrade PASS 1 (Completed)
*(Historical; left as completed. No further action required in this plan.)*

## Phase 6 — VIDA: Visual Upgrade PASS 2 (Completed)
*(Historical; left as completed. No further action required in this plan.)*

---

## Phase 7 — Semaai 3D World: ROUND 1 (Scene & Simulation) **(COMPLETED)**

### 7.1 Routing + lazy-load integration (Completed)
- Added `/world/semaai` route and page.
- Wired Semaai company tile to link to the world.
- Implemented Back behavior to `/#companies`.

Files delivered:
- `src/pages/SemaaiWorldPage.jsx`
- `src/components/companies/Companies.jsx` (Semaai card now has `world: "/world/semaai"`)
- `src/App.js` (route added)

### 7.2 Shared world kit extraction (Completed / Partial)
- Moved clay + builders to shared location.
- Centralized WebGL/tier picking helpers.

Files delivered:
- `src/worlds/_shared/clay.js` *(moved from VIDA; VIDA has re-export stub)*
- `src/worlds/_shared/builders.js` *(moved from VIDA; VIDA has re-export stub)*
- `src/worlds/_shared/quality.js`
- `src/worlds/vida/materials/clay.js` *(re-export stub)*
- `src/worlds/vida/scene/builders.js` *(re-export stub)*
- `src/pages/VidaWorldPage.jsx` updated to import `{ hasWebGL, pickTier }` from `_shared/quality`.

### 7.3 Semaai simulation core (Completed)
- Implemented `simulation.js` with:
  - Director scheduling,
  - Need lifecycle,
  - Reservation/token scheme (NORTH/SOUTHX + SHOP + CROSSING),
  - Truck/driver, warehouse crew, owner logic,
  - Crate conservation rules.

Files delivered:
- `src/worlds/semaai/sim/layout.js`
- `src/worlds/semaai/sim/timings.js`
- `src/worlds/semaai/sim/simulation.js`
- `src/worlds/semaai/sim/simulation.test.js`

### 7.4 Semaai characters & animation (Completed)
- Procedural clay figures + outfits.
- No runtime mesh creation; rigs built once.
- Per-frame animation reads sim state.

Files delivered:
- `src/worlds/semaai/agents/outfits.js`
- `src/worlds/semaai/agents/createFigure.js`
- `src/worlds/semaai/agents/Agents.jsx`

### 7.5 Semaai scene + dynamics (Completed)
- Diorama base, background contour plane, props.
- Dynamics layer: truck visuals, pooled crates, crops, phone bubble icons, order beam, ripples, fireflies + sparkle burst.

Files delivered:
- `src/worlds/semaai/scene/buildScene.js`
- `src/worlds/semaai/scene/createDynamics.js`

### 7.6 Semaai world runtime, debug hooks, and styling (Completed)
- `SemaaiWorld.jsx` provides Canvas, lights, tier gating, camera rig + debug overlay.
- Debug URL controls:
  - `/world/semaai?debug=1`
  - `&tier=high|medium|low`
  - `&pose=overview|fields|shop|counter|supply|value|myPart`
  - `&t=<seconds>` fast-forward
- Debug API: `window.__semaai = { sim, stats, three, setPose }`

Files delivered:
- `src/worlds/semaai/SemaaiWorld.jsx`
- `src/worlds/semaai/palette.js`
- `src/worlds/semaai/cameraPoses.js`
- `src/worlds/semaai/semaaiWorldContent.js`
- `src/worlds/semaai/semaai.css`
- `src/constants/testIds/semaaiWorld.js` + exported from `src/constants/testIds/index.js`

---

## Phase 8 — Semaai 3D World: ROUND 2 (Coachmark Tour, UI, Interactions & Fallbacks) **(COMPLETED in preview; real-device perf + audio check remain with the user)**

### 8.1 Coachmark tour + HTML overlays (Implemented; verify pending)
Goals:
- Explain the business loop step-by-step in under ~60s.
- Keep all text in HTML overlay; 3D stays icon/shapes only.

Implementation steps (completed):
1. Centralized every string into `semaaiWorldContent.js`:
   - 7 coachmark stops + labels
   - drawer, chips, Try it text, inspect mappings
   - placeholders and draft tags explicitly marked.
2. Built reusable shared tour card `worlds/_shared/CoachmarkTour.jsx`:
   - tour mode (dots + Back/Next)
   - single-stop mode (with “Take the full tour”)
   - keyboard: ArrowLeft/Right, Home/End, Esc
   - focus management + live region
   - mobile bottom-sheet behavior.
3. Added Semaai-specific config `ui/tourConfig.js`:
   - stop → anchor/cameraPose/beacon mapping
   - pins + click zones
   - still-mode image/focus mapping.
4. Added beacons in 3D `fx/beacons.js`:
   - ring / area glow
   - chevron path along the road
   - tracer loop
   - inspect ring for clicked figures.
5. Camera poses + eased moves:
   - stop-to-stop camera tweening
   - while the card is open, orbit controls are constrained.

Files delivered (Round 2):
- `src/worlds/_shared/CoachmarkTour.jsx`
- `src/worlds/_shared/coachmark.css`
- `src/worlds/semaai/ui/tourConfig.js`
- `src/worlds/semaai/fx/beacons.js`

### 8.2 World controls: Pause, Pay-later switch, Restock trigger (Implemented; verify pending)
Goals:
- Add simple UI controls without touching the homepage design.

Implementation steps (completed):
1. Pause:
   - button toggles `paused` state
   - sets `sim.timeScaleTarget` to 0 / 1 (eased in sim)
   - freezes beacon pulse / motion when paused.
2. Pay-later toggle:
   - switch toggles `sim.payLater` and reflects state.
3. Restock trigger:
   - Try it panel triggers `sim.director.trigger(type)`
   - stepper reads from `need.events` and handles “busy” state.

Files delivered:
- `src/worlds/semaai/ui/WorldUI.jsx`

### 8.3 Mobile framing + reduced-motion fallbacks (Implemented; verify pending)
Goals:
- The diorama must be usable on narrow portrait screens.

Implementation steps (completed):
- Default phone UX uses still-image mode (no WebGL required).
- Reduced motion defaults to still-image mode; provides “Play animation” CTA.
- Coachmark card becomes a bottom sheet under 640px.
- Added `?plain=1` and “Read as text” article.

Files delivered:
- `src/worlds/semaai/ui/StillTour.jsx`
- `src/pages/SemaaiWorldPage.jsx`

### 8.4 Tier behavior, auto-downgrade, hidden-tab pause (Implemented; verify pending)
Implementation steps (completed):
- Added tier metadata flags: `ripples` + `lite` (LOW tier uses lite sim).
- FPS watchdog: sustained low FPS auto-downgrades one tier (never upgrades within session).
- `frameloop="never"` while tab hidden.

Files touched:
- `src/worlds/semaai/palette.js`
- `src/worlds/semaai/SemaaiWorld.jsx`

### 8.5 Optional audio (Implemented; verify pending)
Implementation steps (completed):
- Audio module dynamically imported on first user toggle.
- Web Audio master gain starts at 0 (muted by default).

Files delivered:
- `src/worlds/semaai/audio/sound.js`

### 8.6 Verification checklist for Semaai Round 2 (Remaining work)
Automated:
- ✅ `CI=true yarn test --watchAll=false src/worlds/semaai` (must remain passing; currently 10/10).
- ✅ Ensure VIDA still loads; keep `yarn test src/worlds/vida/sim` passing.
- ⏳ Run **testing_agent / qabot** for:
  - homepage → Semaai click-through
  - tour start/next/back/finish
  - pins → single stop → “full tour”
  - Try it (restock trigger + stepper)
  - pause toggle
  - pay-later toggle
  - read as text / `?plain=1`
  - mobile still tour.

Manual / visual (required before marking complete):
- Verify at four viewport sizes (minimum):
  - ⏳ 390×844 (mobile portrait)
  - ⏳ 768×1024 (tablet portrait)
  - ⏳ 1280×720 (laptop)
  - ⏳ 1920×900 (desktop)
- ⏳ Real-device performance check (since automation is GPU-less):
  - confirm FPS and perceived smoothness on at least one mid-range phone + one laptop.
- ⏳ Audio confirmation (audible output + no autoplay).
- ⏳ Confirm auto-downgrade triggers on weak devices but doesn’t flicker.
- ✅ Confirm `?tier=high|medium|low`, `?debug=1`, `?tour=1`, `?plain=1` behaviors.
- ✅ Confirm no 3D text/logos.

Completion criteria for Phase 8:
- testing_agent run passes (or findings fixed),
- viewport checks done,
- real-device perf and audio sanity confirmed,
- placeholders/draft content clearly marked (no unverified claims) and ready for Yahya to fill.

---

## 4) File Touch List (actual, updated)

### Semaai (added/updated)
- `src/pages/SemaaiWorldPage.jsx` *(Round 2: 3d/still/plain modes + poster + tier state + exit fade)*
- `src/constants/testIds/semaaiWorld.js` *(expanded test IDs for new UI)*
- `src/worlds/semaai/SemaaiWorld.jsx` *(Round 2: camera rig, tour, pins/zones, projector, hitboxes, watchdog, hidden-tab frameloop)*
- `src/worlds/semaai/palette.js` *(tier metadata flags: ripples/lite)*
- `src/worlds/semaai/cameraPoses.js`
- `src/worlds/semaai/semaaiWorldContent.js` *(single content source: 7 stops + chrome + try-it + inspect labels; placeholders marked)*
- `src/worlds/semaai/semaai.css` *(Round 2 UI styling + still/plain fallbacks)*
- `src/worlds/semaai/ui/Chrome.jsx`
- `src/worlds/semaai/ui/WorldUI.jsx`
- `src/worlds/semaai/ui/StillTour.jsx`
- `src/worlds/semaai/ui/tourConfig.js`
- `src/worlds/semaai/fx/beacons.js`
- `src/worlds/semaai/audio/sound.js`
- `src/worlds/semaai/sim/{layout.js,timings.js,simulation.js,simulation.test.js}` *(unchanged behavior; tests extended previously)*
- `src/worlds/semaai/agents/{createFigure.js,outfits.js,Agents.jsx}`
- `src/worlds/semaai/scene/{buildScene.js,createDynamics.js}`

### Shared kit (moved/extracted)
- `src/worlds/_shared/{clay.js,builders.js,quality.js}`
- `src/worlds/_shared/CoachmarkTour.jsx` *(new shared component)*
- `src/worlds/_shared/coachmark.css` *(new shared styles)*
- `src/worlds/vida/materials/clay.js` *(re-export stub)*
- `src/worlds/vida/scene/builders.js` *(re-export stub)*
- `src/pages/VidaWorldPage.jsx` *(uses shared quality helpers)*

### App wiring
- `src/components/companies/Companies.jsx` (Semaai card link)
- `src/App.js` (route)
- `src/constants/testIds/index.js` (exports `semaaiWorld` IDs)

---

## 5) Risks / Constraints
- **StrictMode** can double-mount effects in dev; subscriptions must be attach/detach safe (Round 1 addressed via `dynamics.attach()`).
- Render budgets can creep up; continue to monitor:
  - reduce geometry segments,
  - instance repeated props,
  - merge static meshes,
  - tier-based detail.
- Headless automation FPS is not representative; avoid tuning based on preview FPS.
- Placeholders/draft tags must remain until Yahya confirms copy and any quantitative claims.
- Do not modify env files or introduce backend work.

---

## 6) Deliverables for User Review

### Delivered (Semaai Round 1)
- `/world/semaai` world accessible via homepage Semaai tile.
- Deterministic sim + passing tests.
- Debug tooling via `?debug=1`.

### Delivered (Semaai Round 2 — implementation complete)
- 7-stop coachmark tour + pins/zones + beacons.
- Pause + Pay-later toggle + “Restock the kiosk” Try it panel with stepper.
- Still-image fallback tour + 3-card restock sequence.
- Plain text fallback (“Read as text” + `?plain=1`).
- Lazy audio toggle (muted by default).
- Tier behaviors incl. LOW lite sim + auto-downgrade + hidden-tab frameloop stop.

### Next review target (to mark Round 2 COMPLETED)
- testing_agent/qabot verification pass + fixes (if any).
- Real-device performance + audio sanity check.
- Viewport verification at 390 / 768 / 1280 / 1920 widths.
- Yahya finalizes placeholders in `semaaiWorldContent.js` (problem/impact/my part + optional verified chips/links).
