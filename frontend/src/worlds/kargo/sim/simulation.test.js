import { createSimulation, JOB_EVENTS } from "./simulation";
import { CARGO_COUNT, FITS } from "./layout";
import { T } from "./timings";

const MINUTES = 20;
const STEPS = Math.round((MINUTES * 60) / T.step);
const ORDER = JOB_EVENTS.join(",");

function run(seed, steps = STEPS) {
  const sim = createSimulation({ seed });
  const out = {
    minPair: Infinity, minFigTruck: Infinity, minTruckTruck: Infinity, worst: {},
    resErrors: 0, dockErrors: 0, orderErrors: [], fitErrors: 0, evErrors: 0, cargoErrors: 0, minYard: Infinity, maxYard: 0,
    poolErrors: 0, maxAway: 0, done: 0, hash: 0, secs: [],
  };
  const counts = { agents: sim.agents.length, trucks: sim.trucks.length, units: sim.units.length };
  sim.on("MATCH", (job) => {
    const t = sim.trucks[job.truck];
    if (!FITS[job.type].includes(t.variant)) out.fitErrors++;
    if (t.variant === "ev" && t.charge <= T.evMinCharge) out.evErrors++;
  });
  sim.on("DONE", (job) => {
    out.done++;
    out.secs.push(sim.time - job.startedAt);
    if (job.events.join(",") !== ORDER) out.orderErrors.push(job.events.join(","));
  });

  for (let n = 0; n < steps; n++) {
    sim.tick();
    const c = sim.clearances();
    if (c.pair < out.minPair) {
      out.minPair = c.pair;
      out.worst.pair = sim.time;
    }
    if (c.figTruck < out.minFigTruck) {
      out.minFigTruck = c.figTruck;
      out.worst.figTruck = `${sim.time.toFixed(1)}s ${sim.trucks.map((t) => t.state).join("/")}`;
    }
    if (c.truckTruck < out.minTruckTruck) {
      out.minTruckTruck = c.truckTruck;
      out.worst.truckTruck = `${sim.time.toFixed(1)}s ${sim.trucks.map((t) => t.state).join("/")}`;
    }

    // one holder per reservation, and never two trucks in one dock or bay
    for (const key of ["A", "B"]) {
      if (sim.trucks.filter((t) => t.dock === key && ["DOCKING", "LOADING", "DEPARTING"].includes(t.state)).length > 1) out.dockErrors++;
    }
    if (sim.trucks.filter((t) => ["DOCKING_RECV", "UNLOADING", "EPOD"].includes(t.state)).length > 1) out.dockErrors++;
    out.resErrors = sim.stats.resConflicts;

    const cargo = sim.cargoCounts();
    if (cargo.YARD + cargo.FORK + cargo.TRUCK + cargo.JACK + cargo.POOL !== CARGO_COUNT) out.cargoErrors++;
    if (sim.time > 5) {
      out.minYard = Math.min(out.minYard, cargo.YARD);
      out.maxYard = Math.max(out.maxYard, cargo.YARD);
    }
    out.maxAway = Math.max(out.maxAway, sim.trucks.filter((t) => !["PARKED", "MATCHED", "CHARGING"].includes(t.state)).length);
    if (sim.agents.length !== counts.agents || sim.trucks.length !== counts.trucks || sim.units.length !== counts.units) out.poolErrors++;
  }
  for (const a of sim.agents) out.hash = (out.hash * 31 + Math.round(a.x * 1000) + Math.round(a.z * 1000) * 7) % 1000000007;
  for (const t of sim.trucks) out.hash = (out.hash * 31 + Math.round(t.x * 1000) + Math.round(t.z * 1000) * 7) % 1000000007;
  return { sim, out };
}

describe("Kargo yard simulation, 20 simulated minutes", () => {
  const { sim, out } = run(20250301);
  // eslint-disable-next-line no-console
  console.log(
    `jobs ${out.done} | trips per truck ${sim.trucks.map((t) => t.trips).join("/")} | job seconds avg ${(out.secs.reduce((a, b) => a + b, 0) / out.secs.length).toFixed(1)} max ${Math.max(...out.secs).toFixed(1)}\n` +
      `min figure-figure ${out.minPair.toFixed(3)} | min figure-truck ${out.minFigTruck.toFixed(3)} (${out.worst.figTruck}) | min truck-truck ${out.minTruckTruck.toFixed(3)} (${out.worst.truckTruck})\n` +
      `yard stock ${out.minYard}..${out.maxYard} | max trucks away ${out.maxAway} | longest hold at a merge ${sim.stats.maxHold.toFixed(1)}s | longest wait for the centre ${sim.stats.maxCenterWait.toFixed(1)}s | watchdog ${sim.stats.watchdog}`
  );

  test("figures keep at least 0.6 between each other", () => expect(out.minPair).toBeGreaterThanOrEqual(0.6));
  test("figures keep at least 0.5 from every truck body", () => expect(out.minFigTruck).toBeGreaterThanOrEqual(0.5));
  test("trucks keep at least 0.4 between their bodies", () => expect(out.minTruckTruck).toBeGreaterThanOrEqual(0.4));
  test("no reservation is ever held twice, never two trucks in one dock", () => {
    expect(out.resErrors).toBe(0);
    expect(out.dockErrors).toBe(0);
  });
  test("every job runs its events in order", () => expect(out.orderErrors).toEqual([]));
  test("matched trucks always fit the cargo; the EV is never matched at 40% charge or less", () => {
    expect(out.fitErrors).toBe(0);
    expect(out.evErrors).toBe(0);
  });
  test("cargo is conserved and the yard stock stays between 4 and 10", () => {
    expect(out.cargoErrors).toBe(0);
    expect(out.minYard).toBeGreaterThanOrEqual(4);
    expect(out.maxYard).toBeLessThanOrEqual(10);
  });
  test("the stuck watchdog never fires and no truck holds more than 15 s at a merge", () => {
    expect(sim.stats.watchdog).toBe(0);
    expect(sim.stats.maxHold).toBeLessThanOrEqual(15);
  });
  test("never more than 3 trucks away from the bays", () => expect(out.maxAway).toBeLessThanOrEqual(3));
  test("pools stay constant and the run is deterministic", () => {
    expect(out.poolErrors).toBe(0);
    expect(run(20250301, 6000).out.hash).toBe(run(20250301, 6000).out.hash);
  });
  test("at least 40 jobs complete and every truck completes at least 4", () => {
    expect(out.done).toBeGreaterThanOrEqual(40);
    sim.trucks.forEach((t) => expect(t.trips).toBeGreaterThanOrEqual(4));
  });
});
