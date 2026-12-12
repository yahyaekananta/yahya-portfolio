import { createSimulation, ST, T } from "./simulation";

const POOL = 14;

function run(seed, until) {
  const sim = createSimulation({ seed, maxActive: 12, poolSize: POOL });
  const out = { minDist: Infinity, maxStill: 0, order: true, doubleFail: false, maxActive: 0, ticks: 0 };
  let lastFail = false;
  sim.on("fail", () => {
    if (lastFail) out.doubleFail = true;
    lastFail = true;
  });
  sim.on("pass", () => {
    lastFail = false;
  });

  while (!until(sim) && out.ticks < 2_000_000) {
    sim.tick(T.step);
    out.ticks++;
    const ag = sim.agents;
    let active = 0;
    for (let i = 0; i < ag.length; i++) {
      const a = ag[i];
      if (!a.active) continue;
      active++;
      if (a.still > out.maxStill) out.maxStill = a.still;
      if (a.state === ST.EXIT) continue;
      for (let j = i + 1; j < ag.length; j++) {
        const b = ag[j];
        if (!b.active || b.state === ST.EXIT) continue;
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d < out.minDist) out.minDist = d;
      }
    }
    if (active > out.maxActive) out.maxActive = active;
    if (ag.length !== POOL) throw new Error("pool size changed");
    // single file: the line is strictly ordered front to back, nobody passes anybody
    for (let i = 1; i < sim.line.length; i++) {
      if (sim.agents[sim.line[i]].s > sim.agents[sim.line[i - 1]].s - 1.1) out.order = false;
    }
  }
  return { sim, out };
}

test("10 simulated minutes: single file, no overlaps, nobody stuck, pool constant", () => {
  const { sim, out } = run(11, (s) => s.time >= 600);
  expect(out.order).toBe(true);
  expect(out.minDist).toBeGreaterThanOrEqual(1.0);
  expect(out.maxStill).toBeLessThan(20);
  expect(out.maxActive).toBeLessThanOrEqual(12);
  expect(sim.agents.length).toBe(POOL);
  expect(sim.stats.passed + sim.stats.rejected).toBeGreaterThan(40); // the loop keeps flowing
});

test("fraud ratio is about 25% over 400 agents and never two fails in a row", () => {
  const { sim, out } = run(29, (s) => s.stats.spawned >= 400);
  const ratio = sim.stats.fraud / sim.stats.spawned;
  expect(ratio).toBeGreaterThanOrEqual(0.2);
  expect(ratio).toBeLessThanOrEqual(0.3);
  expect(out.doubleFail).toBe(false);
  expect(out.minDist).toBeGreaterThanOrEqual(1.0);
  expect(out.maxStill).toBeLessThan(20);
});
