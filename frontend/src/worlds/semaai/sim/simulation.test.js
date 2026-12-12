import { createSimulation } from "./simulation";
import { L, CRATE_COUNT } from "./layout";
import { T } from "./timings";

const MINUTES = 20;
const STEPS = Math.round((MINUTES * 60) / T.step);
const MAIN = ["NEED", "NOTICE", "CONSULT", "ORDER", "PICK", "LOAD", "DELIVER", "RESTOCK", "LEDGER", "HAND_OVER", "APPLY", "RECOVER"];
const FULL = MAIN.join(",");
const DIRECT = "NEED,NOTICE,CONSULT,HAND_OVER,APPLY,RECOVER";

function run(seed, steps = STEPS, opts = {}) {
  const sim = createSimulation({ seed, ...opts });
  const out = {
    minPair: Infinity, minTruckWalker: Infinity, maxStall: 0, maxNeedAge: 0, maxActive: 0, maxSick: 0,
    crateErrors: 0, resErrors: 0, poolErrors: 0, typeRepeats: 0, plotRepeats: 0, orderErrors: [], unhealthyEnd: 0,
    done: 0, direct: 0, ordered: 0, hash: 0, boardingWhileMoving: 0, directSecs: [], orderedSecs: [],
  };
  const agentCount = sim.agents.length;
  const still = sim.agents.map(() => 0);
  const last = sim.agents.map((a) => ({ x: a.x, z: a.z }));
  let lastType = -1;
  let lastPlot = -1;
  sim.on("NEED", (need) => {
    if (need.type === lastType) out.typeRepeats++;
    if (need.plot === lastPlot) out.plotRepeats++;
    lastType = need.type;
    lastPlot = need.plot;
  });
  sim.on("DONE", (need) => {
    out.done++;
    (need.direct ? out.directSecs : out.orderedSecs).push(sim.time - need.startedAt);
    const seq = need.events.filter((e) => MAIN.includes(e)).join(",");
    if (need.direct) out.direct++;
    else out.ordered++;
    if (seq !== (need.direct ? DIRECT : FULL)) out.orderErrors.push(seq);
    if (sim.plots[need.plot].state !== "HEALTHY") out.unhealthyEnd++;
  });

  for (let n = 0; n < steps; n++) {
    sim.tick();
    const ag = sim.agents;
    if (ag.length !== agentCount || sim.crates.length !== CRATE_COUNT || sim.plots.length !== 3) out.poolErrors++;
    out.agents = ag.length;

    for (let i = 0; i < ag.length; i++) {
      const a = ag[i];
      for (let j = i + 1; j < ag.length; j++) {
        const d = Math.hypot(a.x - ag[j].x, a.z - ag[j].z);
        if (d < out.minPair) out.minPair = d;
      }
      // a walker on the road versus the truck body
      // (the driver climbing in or out of his own cab is not a pedestrian; the truck must be parked then)
      const boarding = a.kind === "driver" && (a.pose === "STEP_OUT" || a.pose === "STEP_IN");
      if (boarding && sim.truck.speed !== 0) out.boardingWhileMoving++;
      if (!a.seated && !boarding && sim.truck.scale > 0.5 && a.z > L.road.z0 && a.z < L.road.z1) {
        const ex = Math.max(0, Math.abs(a.x - sim.truck.x) - L.truck.len / 2);
        const ez = Math.max(0, Math.abs(a.z - sim.truck.z) - L.truck.w / 2);
        const d = Math.hypot(ex, ez);
        if (d < out.minTruckWalker) out.minTruckWalker = d;
      }
      // stuck = trying to walk but not getting anywhere
      const moved = Math.hypot(a.x - last[i].x, a.z - last[i].z) > 1e-6;
      still[i] = a.moving && !moved ? still[i] + T.step : 0;
      if (still[i] > out.maxStall) out.maxStall = still[i];
      last[i].x = a.x;
      last[i].z = a.z;
    }

    // needs
    if (sim.needs.length > out.maxActive) out.maxActive = sim.needs.length;
    const sick = sim.plots.filter((p) => p.state !== "HEALTHY").length;
    if (sick > out.maxSick) out.maxSick = sick;
    for (const need of sim.needs) out.maxNeedAge = Math.max(out.maxNeedAge, sim.time - need.startedAt);

    // crate conservation: every crate is in exactly one known place, and the places agree
    let total = 0;
    for (const c of sim.crates) {
      const at = c.loc.at;
      if (["wh", "inbound", "shelf"].includes(at)) total++;
      else if (at === "hand") {
        total++;
        const holder = ag[c.loc.agent];
        if (!holder.carry || holder.carry.crate !== c.id) out.crateErrors++;
      } else if (at === "bed") {
        total++;
        if (sim.truck.bed[c.loc.slot] !== c.id) out.crateErrors++;
      }
    }
    if (total !== CRATE_COUNT) out.crateErrors++;
    for (let s = 0; s < 3; s++) if (sim.shelfCount(s) < 0 || sim.shelfCount(s) > 2) out.crateErrors++;
    if (sim.truck.bed.filter((id) => id != null).length > 6) out.crateErrors++;
    if (ag.filter((a) => a.carry && a.carry.crate != null).length !== sim.crates.filter((c) => c.loc.at === "hand").length) out.crateErrors++;

    // reservations: a serve spot is only ever stood on by the agent holding the shop
    for (const spot of L.SERVE) {
      const here = ag.filter((a) => a.kind === "farmer" && Math.hypot(a.x - spot.x, a.z - spot.z) < 0.05);
      if (here.length > 1) out.resErrors++;
      if (here.length === 1 && sim.res.SHOP !== here[0].id) out.resErrors++;
    }
    if (ag.filter((a) => a.kind === "farmer" && a.z > L.road.z0 + 0.05 && a.z < L.road.z1 - 0.05).length > 1) out.resErrors++;

    if (n % 600 === 0) {
      for (const a of ag) out.hash = (out.hash * 31 + Math.round(a.x * 1000) * 7 + Math.round(a.z * 1000)) | 0;
      out.hash = (out.hash * 31 + Math.round(sim.truck.x * 1000)) | 0;
    }
  }
  out.stats = sim.stats;
  out.started = sim.stats.needsStarted;
  out.activeAtEnd = sim.needs.length;
  return out;
}

describe("Semaai simulation", () => {
  const seed = 20250215;
  const r = run(seed);
  // eslint-disable-next-line no-console
  console.log(
    `[semaai sim] ${MINUTES} min, seed ${seed}: loops ${r.done} (ordered ${r.ordered}, from stock ${r.direct}), started ${r.started}, ` +
      `min agent distance ${r.minPair.toFixed(3)}, min truck-walker ${r.minTruckWalker.toFixed(3)}, max stall ${r.maxStall.toFixed(2)} s, ` +
      `longest need ${r.maxNeedAge.toFixed(1)} s, max active needs ${r.maxActive}, max sick plots ${r.maxSick}, ` +
      `watchdog ${r.stats.watchdog}, separations ${r.stats.separations}`
  );
  const stat = (arr) => {
    const v = arr.slice().sort((x, y) => x - y);
    return v.length ? `min ${v[0].toFixed(0)} / median ${v[v.length >> 1].toFixed(0)} / max ${v[v.length - 1].toFixed(0)} s` : "none";
  };
  // eslint-disable-next-line no-console
  console.log(`[semaai sim] loop duration, ordered from the warehouse: ${stat(r.orderedSecs)}; served from stock: ${stat(r.directSecs)}`);

  test("nobody overlaps, and the truck never comes near a walker", () => {
    expect(r.minPair).toBeGreaterThanOrEqual(0.6);
    expect(r.minTruckWalker).toBeGreaterThanOrEqual(1.0);
    expect(r.boardingWhileMoving).toBe(0);
    expect(r.stats.separations).toBe(0);
  });

  test("nobody gets stuck and the watchdog never fires", () => {
    expect(r.maxStall).toBeLessThan(T.stuckRecover);
    expect(r.stats.watchdog).toBe(0);
    expect(r.maxNeedAge).toBeLessThan(200);
  });

  test("every need completes in order and its plot ends healthy", () => {
    expect(r.orderErrors).toEqual([]);
    expect(r.unhealthyEnd).toBe(0);
    expect(r.started - r.done).toBe(r.activeAtEnd);
    expect(r.ordered).toBeGreaterThan(0);
  });

  test("need scheduling rules hold", () => {
    expect(r.maxActive).toBeLessThanOrEqual(2);
    expect(r.maxSick).toBeLessThanOrEqual(2);
    expect(r.typeRepeats).toBe(0);
    expect(r.plotRepeats).toBe(0);
  });

  test("crates are conserved and shelves never go negative", () => {
    expect(r.crateErrors).toBe(0);
  });

  test("reservations are never double-booked", () => {
    expect(r.resErrors).toBe(0);
    expect(r.stats.resConflicts).toBe(0);
  });

  test("pools are constant and the sim is deterministic", () => {
    expect(r.poolErrors).toBe(0);
    const a = run(77, 60 * 60 * 5);
    const b = run(77, 60 * 60 * 5);
    expect(a.hash).toBe(b.hash);
    expect(a.done).toBe(b.done);
  });

  test("at least 12 full loops in 20 minutes", () => {
    expect(r.done).toBeGreaterThanOrEqual(12);
  });

  test("lite mode (LOW tier: 5 figures, 2 plots) keeps every guarantee", () => {
    const l = run(seed, STEPS, { lite: true });
    // eslint-disable-next-line no-console
    console.log(`[semaai sim lite] agents ${l.agents}, loops ${l.done} (ordered ${l.ordered}), min agent distance ${l.minPair.toFixed(3)}, min truck-walker ${l.minTruckWalker.toFixed(3)}, longest need ${l.maxNeedAge.toFixed(1)} s`);
    expect(l.agents).toBe(5);
    expect(l.minPair).toBeGreaterThanOrEqual(0.6);
    expect(l.minTruckWalker).toBeGreaterThanOrEqual(1.0);
    expect(l.stats.separations).toBe(0);
    expect(l.stats.watchdog).toBe(0);
    expect(l.orderErrors).toEqual([]);
    expect(l.crateErrors).toBe(0);
    expect(l.resErrors).toBe(0);
    expect(l.poolErrors).toBe(0);
    expect(l.typeRepeats).toBe(0);
    expect(l.maxActive).toBeLessThanOrEqual(2);
    expect(l.ordered).toBeGreaterThan(0);
    expect(l.done).toBeGreaterThanOrEqual(12);
  });

  test("a visitor's restock trigger runs the asked need, and is refused while a loop is running", () => {
    const sim = createSimulation({ seed: 5 });
    const started = [];
    sim.on("NEED", (need) => started.push(need));
    for (let i = 0; i < 60; i++) sim.tick(); // t = 1 s, before the first scheduled need
    expect(sim.director.trigger("seed", 0)).toBe(true);
    expect(sim.director.trigger("pest", 1)).toBe(false);
    for (let i = 0; i < 30; i++) sim.tick();
    expect(started.length).toBe(1);
    expect(started[0].typeName).toBe("seed");
    expect(started[0].plot).toBe(0);
    expect(sim.director.trigger("pest", 1)).toBe(false);
    let n = 0;
    while (!started[0].done && n++ < 60 * 400) sim.tick();
    expect(started[0].done).toBe(true);
  });
});
