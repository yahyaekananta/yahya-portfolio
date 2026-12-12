# Plan — Yahya Ekananta Portfolio: VIDA + Semaai 3D Worlds

> **Current phase:** **Semaai 3D World — Round 2 (Coachmarks & UI)** *(not started; Round 1 is completed)*
>
> **Previous phase:** VIDA 3D Visual Quality Upgrade (PASS 1 + PASS 2) *(completed)*

---

## 1) Goals / Objectives

### 1.1 Primary objectives (current phase)
Deliver **Semaai, The Supply Road** as a polished portfolio 3D world that is understandable in seconds and navigable via the homepage.

Round 2 objectives (per brief; pending):
- Guided **coachmark tour** (HTML overlays, no 3D text) that explains:
  - warehouse/supplier side,
  - Toko Tani hub,
  - Klinik advice moment (phone + icons),
  - Tempo/pay-later moment (ledger/hourglass),
  - delivery loop (order → pick → load → drive → unload → restock → handover → recover).
- Add basic world UI controls (Pause, Pay-later switch, Restock trigger) without changing homepage styling.
- Improve mobile framing / fallbacks so the platform fits on narrow portrait screens.

### 1.2 Completed objectives (Round 1)
Round 1 objectives have been delivered:
- A procedural **soft-clay diorama** scene with warehouse, road, truck, shop, fields.
- A continuous **agent + truck + inventory simulation** (frontend-only) with deterministic, fixed-step sim.
- **Pure JS simulation test** validating safety, determinism, and loop completion.
- A new route **`/world/semaai`** that is **lazy-loaded**, and the homepage Semaai company card links to it.

### 1.3 Non-destructive rules (must hold throughout)
Applies to Semaai work (and must not break VIDA):
- Do not change backend/env (`frontend/.env`, `backend/.env`).
- No external assets/CDNs; all 3D is procedural. No GLTF.
- **No text/letters/numbers/logos inside 3D** (icons/shapes only).
- Faceless figures only.
- No invented stats/claims; editable copy lives in a single content file.
- Preserve existing homepage styling/structure; only add route/link behavior.
- Worlds must be lazy-loaded so **three.js is not in the homepage bundle**.

Performance constraints (directional):
- Maintain smooth interaction; tier-gate bloom/shadows/FX.
- Current observed render stats in automation (GPU-less) are high; real-device perf must be checked.

---

## 2) Current Status / Progress

### 2.1 VIDA status (completed)
- VIDA 3D world exists at **`/world/vida`** with hotspots + guided tour.
- VIDA visual upgrade PASS 1 + PASS 2 were implemented previously.
- Simulation tests still pass after recent shared-kit refactor.

### 2.2 Semaai — Round 1 (COMPLETED)
**Routing & entry point**
- Route: **`/world/semaai`** added and lazy-loaded.
- Homepage “Companies I’ve helped shape” Semaai card now links to **`/world/semaai`**.
- Back button returns to **`/#companies`**.

**Scene + simulation**
- Procedural diorama platform, background contour plane, props, crops, fireflies, truck trail.
- Simulation architecture:
  - fixed timestep (1/60), accumulator,
  - seeded RNG,
  - pooled actors (4 farmers, owner, 2 pickers, driver+truck),
  - crate conservation across warehouse/truck/shelf/hands,
  - plot states + recovery sparkles,
  - reservation/tokens to guarantee no overlaps.

**Testing / verification evidence**
- Jest sim test: **8/8 passing** over 20 simulated minutes, seed 20250215:
  - loops completed: **22**
  - min agent distance: **0.95**
  - min truck-walker distance: **4.37** (driver boarding excluded; truck must be stationary then)
  - watchdog: **0**
  - separations: **0**
  - crates conserved, deterministic run hash.
- VIDA sim test still passes.
- Click-through verified by browser automation:
  - homepage → Semaai world → Back.

**Current render stats (from `?debug=1` in automation environment)**
- High: ~**308 draw calls**, ~**234k tris**
- Medium: ~**173 draw calls**, ~**126k tris**
- Low: ~**172 draw calls**, ~**126k tris**
> Note: automation environment renders at ~1fps (no GPU), so **real FPS must be verified on actual hardware**.

### 2.3 Known gaps / decisions to carry forward
- Loop duration is slower than the brief target (~70s):
  - ordered-from-warehouse: **min 112 / median 115 / max 152 s**
  - served-from-stock: **median ~64 s**
  - causes: walking distances at current speeds + two driver crate trips + single-lane farmer movement (NORTH/SOUTHX tokens).
  - tunable via `sim/timings.js`; bigger cuts may need more concurrency (second lane) or faster walking.
- Mobile framing: on narrow portrait screens, the platform can crop at the sides.
- Round 2 UI not built yet: coachmarks/tour, Pause control, Pay-later switch, Restock trigger.
- Shared kit extraction is partial:
  - Done: clay/builders/quality helpers.
  - Not yet extracted: camera rig, controls chrome, audio toggle, info drawer, poster loader.
- Content gap: `semaaiWorldContent.js` has `[PLACEHOLDER]` for “my part”.
- `testing_agent` was not run for Semaai.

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

## Phase 8 — Semaai 3D World: ROUND 2 (Coachmarks & UI) **(Not Started)**

### 8.1 Coachmark tour + HTML overlays
Goals:
- Explain the business loop step-by-step in under ~60s.
- Keep all text in HTML overlay; 3D stays icon/shapes only.

Implementation steps:
1. Add a `semaaiWorldContent.js` extension with hotspot/tour steps (IDs + copy + button labels).
2. Create UI layer similar in structure to VIDA’s hotspots (but Semaai-specific):
   - pins/hotspots anchored to world points of interest,
   - tour controls: Start tour, Next/Prev, Close.
3. Camera poses:
   - use `cameraPoses.js` as source of truth,
   - add eased moves matching VIDA’s feel.
4. Director “hint” hooks:
   - ensure a consult happens at the counter during the relevant stop,
   - ensure a delivery is underway for the delivery stop.

Expected new files (Round 2):
- `src/worlds/semaai/ui/Hotspots.jsx` (or equivalent)
- `src/worlds/semaai/ui/hotspotPoses.js` *(optional if split out)*
- `src/worlds/semaai/ui/semaaiUi.css` *(or extend semaai.css carefully)*

### 8.2 World controls: Pause, Pay-later switch, Restock trigger
Goals:
- Add simple UI controls without touching the homepage design.

Implementation steps:
1. Pause:
   - button sets `sim.timeScaleTarget` to 0 / 1 with easing.
2. Pay-later toggle:
   - UI toggles `sim.payLater` and reflects state.
3. Restock trigger:
   - UI button calls `sim.director.trigger(type, plotIndex)` to demonstrate the loop.

### 8.3 Mobile framing + reduced-motion fallbacks
Goals:
- The diorama must frame well on narrow portrait screens.

Implementation steps:
- Adjust overview framing logic to fit the platform inside the viewport on tall/narrow aspect ratios.
- Reduce motion when `prefers-reduced-motion`:
  - freeze shader drift/ripples where appropriate,
  - disable or soften camera idle drift.

### 8.4 Shared kit extraction (optional / later)
If beneficial and low-risk:
- Extract additional shared components from VIDA into `src/worlds/_shared/` without changing VIDA behavior:
  - camera rig
  - controls chrome
  - info drawer
  - audio toggle
  - poster/loader pattern

### 8.5 Verification checklist for Semaai Round 2
Automated:
- `yarn test src/worlds/semaai/sim` (must remain 8/8 passing)
- `yarn test src/worlds/vida/sim` (must remain passing)

Manual / visual:
- Verify homepage click-through to `/world/semaai`.
- Check coachmark tour progression and camera framing.
- Validate no 3D text/logos.
- Record `?debug=1` draw calls/tris for all tiers.
- Real-device performance check (automation environment cannot measure FPS reliably).

---

## 4) File Touch List (actual, updated)

### Semaai (added)
- `src/pages/SemaaiWorldPage.jsx`
- `src/constants/testIds/semaaiWorld.js`
- `src/worlds/semaai/SemaaiWorld.jsx`
- `src/worlds/semaai/palette.js`
- `src/worlds/semaai/cameraPoses.js`
- `src/worlds/semaai/semaaiWorldContent.js`
- `src/worlds/semaai/semaai.css`
- `src/worlds/semaai/sim/{layout.js,timings.js,simulation.js,simulation.test.js}`
- `src/worlds/semaai/agents/{createFigure.js,outfits.js,Agents.jsx}`
- `src/worlds/semaai/scene/{buildScene.js,createDynamics.js}`

### Shared kit (moved/extracted)
- `src/worlds/_shared/{clay.js,builders.js,quality.js}`
- `src/worlds/vida/materials/clay.js` *(re-export stub)*
- `src/worlds/vida/scene/builders.js` *(re-export stub)*
- `src/pages/VidaWorldPage.jsx` *(uses shared quality helpers)*

### App wiring
- `src/components/companies/Companies.jsx` (Semaai card link)
- `src/App.js` (route)

---

## 5) Risks / Constraints
- **StrictMode** can double-mount effects in dev; event subscriptions must be attach/detach safe (Round 1 addressed via `dynamics.attach()`).
- Render budgets can creep up (current triangles are high on high tier); further optimization may be required:
  - reduce geometry segments,
  - instance repeated props,
  - merge static meshes,
  - consider LOD or tier-based detail.
- Loop timing requirements: changing durations can break the intended narrative pacing; tune carefully and keep simulation test constraints intact.
- Mobile framing: camera logic must be robust across aspect ratios.

---

## 6) Deliverables for User Review

### Delivered (Semaai Round 1)
- `/world/semaai` world accessible via homepage Semaai tile.
- Deterministic sim + passing tests.
- Debug tooling via `?debug=1`.

### Next review target (Semaai Round 2)
- Coachmark tour + overlay UI.
- Pause + Pay-later toggle + Restock trigger UI.
- Improved mobile framing.
- Updated `semaaiWorldContent.js` (Yahya fills the `[PLACEHOLDER]` content).
