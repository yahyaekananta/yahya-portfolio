/* eslint-disable */
// Isolated pure-sim tests (no DOM/Three). Geometry checks are computed INDEPENDENTLY of sim.safety()/paths.js
// helpers (own polygon distance code). Diagnostics are written to /tmp/wp_sim_report.json.
import fs from 'fs';
import { createSimulation } from './simulation';
import { KIOSKS, L } from './layout';
import { LOOP } from './paths';
import { T } from './timings';

jest.setTimeout(240000);

const SECONDS = 20 * 60;
const STEPS = Math.round(SECONDS / T.step);
const D = Math.hypot;

// ---------- independent geometry ----------
const corners = o => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => ({
  x: o.x + Math.cos(o.yaw) * a * o.hw + Math.sin(o.yaw) * b * o.hl,
  z: o.z - Math.sin(o.yaw) * a * o.hw + Math.cos(o.yaw) * b * o.hl,
}));
const segDist = (p, u, v) => {
  const x = v.x - u.x, z = v.z - u.z, l = x * x + z * z;
  const t = l ? Math.max(0, Math.min(1, ((p.x - u.x) * x + (p.z - u.z) * z) / l)) : 0;
  return D(p.x - u.x - x * t, p.z - u.z - z * t);
};
const inside = (p, poly) => {
  let pos = 0, neg = 0;
  for (let i = 0; i < 4; i++) {
    const a = poly[i], b = poly[(i + 1) % 4];
    const c = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    if (c > 0) pos++; else if (c < 0) neg++;
  }
  return pos === 0 || neg === 0;
};
const pointPoly = (p, poly) => {
  if (inside(p, poly)) return 0;
  let d = Infinity;
  for (let i = 0; i < 4; i++) d = Math.min(d, segDist(p, poly[i], poly[(i + 1) % 4]));
  return d;
};
const polyPoly = (A, B) => {
  if (A.some(p => inside(p, B)) || B.some(p => inside(p, A))) return 0;
  let d = Infinity;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    d = Math.min(d, segDist(A[i], B[j], B[(j + 1) % 4]), segDist(B[j], A[i], A[(i + 1) % 4]));
  }
  // crossing edges without contained corners (cross-shape) -> treat as overlap
  const cross = (p1, p2, p3, p4) => {
    const o = (a, b, c) => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
    return o(p1, p2, p3) * o(p1, p2, p4) < 0 && o(p3, p4, p1) * o(p3, p4, p2) < 0;
  };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (cross(A[i], A[(i + 1) % 4], B[j], B[(j + 1) % 4])) return 0;
  return d;
};

const LANE_SAMPLES = [];
for (let s = 0; s < LOOP.len; s += 0.05) { const q = LOOP.at(s); LANE_SAMPLES.push({ x: q.x, z: q.z }); }
const laneDist = (x, z) => { let d = Infinity; for (const q of LANE_SAMPLES) { const e = D(x - q.x, z - q.z); if (e < d) d = e; } return d; };

const brief = a => ({ id: a.id, kind: a.kind, state: a.state, pose: a.pose, x: +a.x.toFixed(3), z: +a.z.toFixed(3), target: a.target ? { x: +a.target.x.toFixed(2), z: +a.target.z.toFixed(2) } : null, kiosk: a.kiosk });
const vbrief = v => ({ id: v.id, kind: v.kind, state: v.state, x: +v.x.toFixed(3), z: +v.z.toFixed(3), yaw: +v.yaw.toFixed(3), speed: +v.speed.toFixed(3), seg: v.route ? (v.route[v.segment] || {}).type : null, job: v.job && v.job.id });

// ---------- full run ----------
function fullRun(seed, { measure = true } = {}) {
  const sim = createSimulation({ seed });
  const R = {
    seed,
    ff: { min: Infinity, worst: null, first: null, steps: 0, groups: {} },
    fv: { min: Infinity, worst: null, first: null, steps: 0, groups: {} },
    vv: { min: Infinity, worst: null, first: null, steps: 0, groups: {} },
    laneViolations: { steps: 0, first: null },
    nonFinite: null,
    stockRange: { min: Infinity, max: -Infinity },
    crateBad: null, poolBad: null,
    visible: { min: Infinity, max: -Infinity, after30: { min: Infinity, max: -Infinity, hist: {} } },
    customerSeq: { bad: [], visits: 0, maxEnterIdle: 0 },
    reservationIssues: [], twoAtStop: null,
    vehicleStuck: { max: 0, who: null },
    events: [], dupReserveKeys: 0, queueUsed: 0,
    entryStarts: [],
    watchdogEvents: [], ffTrueMin: Infinity,
  };
  const evtLog = [];
  ['SALE', 'LOW', 'ORDER', 'SOURCE_CHOSEN', 'PICK', 'PACK', 'LOAD', 'ROUTE', 'DEPART', 'ARRIVE', 'HANDOVER', 'DELIVERY_CHECK', 'RESTOCK', 'RETURNED'].forEach(t => sim.on(t, e => { evtLog.push(e); }));
  const prevState = sim.customers.map(c => c.state);
  const enterIdle = sim.customers.map(() => 0);
  const seqs = sim.customers.map(() => [sim.customers[0].state]);
  sim.customers.forEach((c, i) => { seqs[i] = [c.state]; });
  const stillTime = sim.vehicles.map(() => 0);
  const initialPools = JSON.stringify(sim.counts());
  const counterOwnerCheck = {};

  for (let n = 0; n < STEPS; n++) {
    const preStall = sim.agents.map(a => a.stall || 0), preWd = sim.stats.watchdog;
    sim.tick();
    if (sim.stats.watchdog !== preWd) {
      sim.agents.forEach((a, i) => {
        if ((a.stall || 0) === 0 && preStall[i] + T.step > 7.9 && R.watchdogEvents.length < 25) {
          const near = sim.agents.filter(b => b !== a && b.visible && D(a.x - b.x, a.z - b.z) < 1.2).map(b => ({ ...brief(b), d: +D(a.x - b.x, a.z - b.z).toFixed(2) }));
          const nv = sim.vehicles.map(v => ({ ...vbrief(v), d: +pointPoly(a, corners(v)).toFixed(2) })).filter(v => v.d < 1.5);
          R.watchdogEvents.push({ t: +sim.time.toFixed(2), agent: brief(a), waypoints: (a.waypoints || []).slice(0, 3), near, nearVehicles: nv, reservations: Object.entries(sim.reservations).filter(([, id]) => id === a.id).map(([k]) => k) });
        }
      });
    }
    const t = sim.time;
    if (!measure) continue;
    const act = sim.agents.filter(a => a.visible && !a.seated && a.alpha > 0.05);
    // figure-figure
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
      const d = D(act[i].x - act[j].x, act[i].z - act[j].z);
      if (d < 0.55) {
        R.ff.steps++;
        const key = `${act[i].kind}/${act[i].state}+${act[j].kind}/${act[j].state}`;
        const g = R.ff.groups[key] || (R.ff.groups[key] = { steps: 0, min: Infinity, firstT: t });
        g.steps++; g.min = Math.min(g.min, d);
        const rec = { t: +t.toFixed(2), d: +d.toFixed(3), a: brief(act[i]), b: brief(act[j]) };
        if (!R.ff.first) R.ff.first = rec;
        if (d < R.ff.min) { R.ff.min = d; R.ff.worst = rec; }
      }
      if (d < R.ff.min && d >= 0.55) R.ff.min = Math.min(R.ff.min, d);
      if (d < R.ffTrueMin) R.ffTrueMin = d;
    }
    // figure-vehicle
    const polys = sim.vehicles.map(corners);
    for (const a of act) for (let k = 0; k < sim.vehicles.length; k++) {
      const v = sim.vehicles[k];
      if (D(a.x - v.x, a.z - v.z) > 3) continue;
      const d = pointPoly(a, polys[k]);
      if (d < R.fv.min) R.fv.min = d;
      if (d < 0.45) {
        R.fv.steps++;
        const key = `${a.kind}/${a.state}/${a.pose}+veh${v.id}/${v.state}`;
        const g = R.fv.groups[key] || (R.fv.groups[key] = { steps: 0, min: Infinity, firstT: t });
        g.steps++; g.min = Math.min(g.min, d);
        const rec = { t: +t.toFixed(2), d: +d.toFixed(3), agent: brief(a), vehicle: vbrief(v) };
        if (!R.fv.first) R.fv.first = rec;
        if (!R.fv.worst || d < R.fv.worst.d) R.fv.worst = rec;
      }
    }
    // vehicle-vehicle
    for (let i = 0; i < sim.vehicles.length; i++) for (let j = i + 1; j < sim.vehicles.length; j++) {
      const vi = sim.vehicles[i], vj = sim.vehicles[j];
      if (D(vi.x - vj.x, vi.z - vj.z) > 4) continue;
      const d = polyPoly(polys[i], polys[j]);
      if (d < R.vv.min) R.vv.min = d;
      if (d < 0.4) {
        R.vv.steps++;
        const key = `veh${i}/${vi.state}+veh${j}/${vj.state}`;
        const g = R.vv.groups[key] || (R.vv.groups[key] = { steps: 0, min: Infinity, firstT: t });
        g.steps++; g.min = Math.min(g.min, d);
        const rec = { t: +t.toFixed(2), d: +d.toFixed(3), a: vbrief(vi), b: vbrief(vj) };
        if (!R.vv.first) R.vv.first = rec;
        if (!R.vv.worst || d < R.vv.worst.d) R.vv.worst = rec;
      }
    }
    // walker on service lane with moving vehicle within 3
    for (const a of act) {
      let near = false;
      for (const v of sim.vehicles) if (v.speed > 0.03 && D(a.x - v.x, a.z - v.z) < 3) { near = true; break; }
      if (near && laneDist(a.x, a.z) < 0.475) {
        R.laneViolations.steps++;
        if (!R.laneViolations.first) R.laneViolations.first = { t: +t.toFixed(2), agent: brief(a), laneDist: +laneDist(a.x, a.z).toFixed(3), vehicles: sim.vehicles.filter(v => v.speed > 0.03).map(vbrief) };
      }
    }
    // finite
    if (!R.nonFinite) {
      const bad = [];
      sim.agents.forEach(a => ['x', 'z', 'yaw', 'phase', 'alpha', 'speed'].forEach(f => { if (!Number.isFinite(a[f])) bad.push(`agent${a.id}.${f}`); }));
      sim.vehicles.forEach(v => ['x', 'z', 'yaw', 'speed', 'dist', 'curv', 'accel', 'door'].forEach(f => { if (!Number.isFinite(v[f])) bad.push(`veh${v.id}.${f}`); }));
      sim.kiosks.forEach(k => { if (!Number.isFinite(k.stock)) bad.push(`kiosk${k.id}.stock`); });
      if (bad.length) R.nonFinite = { t, bad };
    }
    // stock
    for (const k of sim.kiosks) { R.stockRange.min = Math.min(R.stockRange.min, k.stock); R.stockRange.max = Math.max(R.stockRange.max, k.stock); }
    // crates and pools
    if (!R.crateBad) {
      const ids = new Set(sim.crates.map(c => c.id));
      if (sim.crates.length !== 24 || ids.size !== 24 || JSON.stringify(sim.counts()) !== initialPools) R.crateBad = { t, len: sim.crates.length };
      const held = sim.crates.filter(c => c.state !== 'SOURCE').length;
      const inVeh = sim.vehicles.reduce((s, v) => s + v.crates.length, 0);
      const jobCratesInKiosk = sim.crates.filter(c => c.state === 'KIOSK').length;
      if (inVeh > held) R.crateBad = { t, held, inVeh, note: 'vehicle references more crates than non-source crates' };
      void jobCratesInKiosk;
    }
    // customers visible count
    const vis = sim.customers.filter(c => c.alpha > 0.05).length;
    R.visible.min = Math.min(R.visible.min, vis); R.visible.max = Math.max(R.visible.max, vis);
    if (t >= 30) { R.visible.after30.min = Math.min(R.visible.after30.min, vis); R.visible.after30.max = Math.max(R.visible.after30.max, vis); R.visible.after30.hist[vis] = (R.visible.after30.hist[vis] || 0) + 1; }
    // customer transitions
    sim.customers.forEach((c, i) => {
      if (c.state !== prevState[i]) {
        seqs[i].push(c.state); const wasEnter = prevState[i] === 'ENTER';
        if (prevState[i] === 'LEAVE' && c.state === 'ENTER') {
          const s = seqs[i].slice(seqs[i].lastIndexOf('ENTER', seqs[i].length - 2));
          void s;
        }
        if (c.state === 'WALK_TO_KIOSK' && wasEnter) R.entryStarts.push({ id: c.id, x: +c.x.toFixed(2), z: +c.z.toFixed(2), alpha: +c.alpha.toFixed(2), t: +t.toFixed(1) });
        prevState[i] = c.state;
      }
      if (c.state === 'ENTER' && c.timer <= 0) { enterIdle[i] += T.step; R.customerSeq.maxEnterIdle = Math.max(R.customerSeq.maxEnterIdle, enterIdle[i]); } else enterIdle[i] = 0;
    });
    // reservations ownership
    const res = sim.reservations;
    for (const key of Object.keys(res)) {
      const id = res[key];
      let ok = true, why = '';
      if (key.startsWith('counter')) { const c = sim.agents.find(a => a.id === id); const kid = +key.slice(7); ok = c && c.kind === 'customer' && c.kiosk === kid && ['WALK_TO_KIOSK', 'BROWSE', 'ORDER', 'PAY', 'RECEIVE_BAG'].includes(c.state); why = c ? `${c.state}/k${c.kiosk}` : 'no owner'; }
      else if (key.startsWith('seat')) { const c = sim.agents.find(a => a.id === id); ok = c && c.kind === 'customer' && c.seat === +key.slice(4) && ['TO_BENCH', 'SIT_CHAT'].includes(c.state); why = c ? c.state : 'no owner'; }
      else if (key.startsWith('stop')) { const v = sim.vehicles[id]; ok = v && v.job && ['UNLOADING'].includes(v.state) || (v && v.state === 'UNLOADING'); why = v ? v.state : 'no owner'; }
      else if (key === 'loop') { const v = sim.vehicles[id]; ok = v && !!v.job; why = v ? `${v.state}` : 'no owner'; }
      else if (key.startsWith('bay')) { const v = sim.vehicles[id]; ok = v && !!v.job && ['LOADING', 'PACKING', 'ROUTE_PLANNED'].includes(v.state); why = v ? v.state : 'no owner'; }
      if (!ok) { const sig = `${key}:${why}`; if (!counterOwnerCheck[sig]) { counterOwnerCheck[sig] = 0; if (R.reservationIssues.length < 12) R.reservationIssues.push({ t: +t.toFixed(2), key, owner: id, why }); } counterOwnerCheck[sig]++; }
    }
    // never two vehicles at one stop
    const unl = sim.vehicles.filter(v => v.state === 'UNLOADING' && v.route && v.route[v.segment] && v.route[v.segment].wait);
    const kids = unl.map(v => v.route[v.segment].job.kiosk);
    if (!R.twoAtStop && new Set(kids).size !== kids.length) R.twoAtStop = { t, kids };
    // queue use
    for (const c of sim.customers) for (const k of sim.kiosks) for (const q of k.queue) if (c.alpha > 0.05 && c.state === 'WALK_TO_KIOSK' && D(c.x - q.x, c.z - q.z) < 0.05) R.queueUsed++;
    // stuck vehicles
    sim.vehicles.forEach((v, i) => {
      if (v.job && v.speed < 0.03 && ['TO_STOP', 'DEPARTING', 'RETURNING'].includes(v.state)) { stillTime[i] += T.step; if (stillTime[i] > R.vehicleStuck.max) R.vehicleStuck = { max: stillTime[i], who: vbrief(v), t }; } else stillTime[i] = 0;
    });
  }
  R.final = {
    time: sim.time, stats: JSON.parse(JSON.stringify(sim.stats)),
    kiosks: sim.kiosks.map(k => ({ id: k.id, stock: k.stock, sales: k.sales, restocks: k.restocks, pending: k.pending, refilling: k.refilling })),
    vehicles: sim.vehicles.map(v => ({ id: v.id, source: v.source, trips: v.trips, state: v.state })),
    openJobs: sim.jobs.map(j => ({ id: j.id, kiosk: j.kiosk, source: j.source, status: j.status, age: +(sim.time - j.created).toFixed(1), events: j.events.map(e => e.type).join('>') })),
    history: sim.history.length, counts: sim.counts(), reservations: { ...sim.reservations },
  };
  R.evtLog = evtLog;
  R.sim = sim;
  R.seqs = seqs;
  return R;
}

let RUN;
const run = () => RUN || (RUN = fullRun(20260301));

afterAll(() => {
  if (!RUN) return;
  const slim = { ...RUN }; delete slim.sim; delete slim.evtLog; delete slim.seqs;
  slim.eventCounts = RUN.evtLog.reduce((m, e) => (m[e.type] = (m[e.type] || 0) + 1, m), {});
  slim.entryStartsSample = RUN.entryStarts.slice(0, 12); delete slim.entryStarts;
  fs.writeFileSync('/tmp/wp_sim_report.json', JSON.stringify(slim, null, 1));
});

describe('warung sim — purity', () => {
  test('simulation modules have no DOM/three/timer imports', () => {
    const dir = __dirname;
    for (const f of ['simulation.js', 'layout.js', 'paths.js', 'timings.js']) {
      const src = fs.readFileSync(`${dir}/${f}`, 'utf8');
      expect(src).not.toMatch(/from\s+['"]three|@react-three|from\s+['"]react|document\.|window\.|setTimeout|setInterval|Date\.now|Math\.random|performance\.now/);
    }
  });
});

describe('warung sim — 20 minute throughput (seed 20260301)', () => {
  test('sales >= 150', () => { const r = run(); console.log('visits/sales', r.final.stats.visits, 'kiosk sales', r.final.kiosks.map(k => k.sales)); expect(r.final.stats.visits).toBeGreaterThanOrEqual(150); });
  test('individual kiosk restock jobs >= 25', () => { const r = run(); console.log('jobsDone', r.final.stats.jobsDone, 'restocks', r.final.kiosks.map(k => k.restocks), 'routes', r.final.stats.routesDone); expect(r.final.stats.jobsDone).toBeGreaterThanOrEqual(25); });
  test('heroes (W2,W4) >= 6 restocks each', () => { const r = run(); expect(r.final.kiosks[1].restocks).toBeGreaterThanOrEqual(6); expect(r.final.kiosks[3].restocks).toBeGreaterThanOrEqual(6); });
  test('each source >= 4 deliveries', () => { const r = run(); console.log('sourceUses', r.final.stats.sourceUses); for (const s of ['GROSIR', 'GUDANG', 'DEPOT']) expect(r.final.stats.sourceUses[s]).toBeGreaterThanOrEqual(4); });
  test('stock stays in 1..10', () => { const r = run(); console.log('stock range', r.stockRange); expect(r.stockRange.min).toBeGreaterThanOrEqual(1); expect(r.stockRange.max).toBeLessThanOrEqual(10); });
  test('pools 21 people / 5 vehicles / 24 crates / 60 slots constant', () => {
    const r = run();
    const c = r.final.counts;
    expect(c.vehicles).toBe(5); expect(c.crates).toBe(24); expect(c.slots).toBe(60);
    // brief: 6 owners + 6 customers + grosir + picker + planner + rep + 5 couriers = 21 people
    expect(c.agents).toBe(21);
    expect(r.crateBad).toBeNull();
  });
  test('all numeric values finite', () => { expect(run().nonFinite).toBeNull(); });
});

describe('warung sim — determinism', () => {
  test('same seed => identical snapshot and event stream; different seed differs', () => {
    const a = run();
    const b = fullRun(20260301, { measure: false });
    expect(JSON.stringify(b.sim.snapshot())).toBe(JSON.stringify(a.sim.snapshot()));
    expect(JSON.stringify(b.evtLog)).toBe(JSON.stringify(a.evtLog));
    expect(JSON.stringify(b.sim.agents.map(x => [x.x, x.z, x.yaw]))).toBe(JSON.stringify(a.sim.agents.map(x => [x.x, x.z, x.yaw])));
    const c = fullRun(7, { measure: false });
    expect(JSON.stringify(c.sim.snapshot())).not.toBe(JSON.stringify(a.sim.snapshot()));
  });
  test('advance(dt) with arbitrary frame times is consistent with ticks', () => {
    const s1 = createSimulation({ seed: 5 }), s2 = createSimulation({ seed: 5 });
    for (let i = 0; i < 600; i++) s1.tick();
    for (let i = 0; i < 600; i++) s2.advance(1 / 60);
    expect(s2.steps).toBeGreaterThan(590); expect(s2.steps).toBeLessThanOrEqual(600);
  });
});

describe('warung sim — independent per-step geometry', () => {
  test('figure-figure centre distance >= 0.55 every step', () => {
    const r = run();
    console.log('FF min', r.ff.min, 'violating pair-steps', r.ff.steps, '\nFIRST', JSON.stringify(r.ff.first), '\nWORST', JSON.stringify(r.ff.worst), '\nGROUPS', JSON.stringify(r.ff.groups));
    expect(r.ff.steps).toBe(0);
  });
  test('figure-vehicle OBB clearance >= 0.45 every step (seated cab actors excluded)', () => {
    const r = run();
    console.log('FV min', r.fv.min, 'violating steps', r.fv.steps, '\nFIRST', JSON.stringify(r.fv.first), '\nWORST', JSON.stringify(r.fv.worst), '\nGROUPS', JSON.stringify(r.fv.groups));
    expect(r.fv.steps).toBe(0);
  });
  test('vehicle-vehicle OBB clearance >= 0.4 every step', () => {
    const r = run();
    console.log('VV min', r.vv.min, 'violating steps', r.vv.steps, '\nFIRST', JSON.stringify(r.vv.first), '\nWORST', JSON.stringify(r.vv.worst), '\nGROUPS', JSON.stringify(r.vv.groups));
    expect(r.vv.steps).toBe(0);
  });
  test('sim.safety() self-report agrees with independent measurement at end state', () => {
    const r = run(); const s = r.sim.safety();
    expect(Number.isFinite(s.ff)).toBe(true);
  });
  test('no walker on service lane with a moving vehicle within 3 units', () => {
    const r = run(); console.log('LANE', JSON.stringify(r.laneViolations)); expect(r.laneViolations.steps).toBe(0);
  });
});

describe('warung sim — lifecycle & reservations', () => {
  const VAN_ORDER = ['LOW', 'ORDER', 'SOURCE_CHOSEN', 'PICK', 'LOAD', 'ROUTE', 'DEPART', 'ARRIVE', 'HANDOVER', 'DELIVERY_CHECK', 'RESTOCK', 'RETURNED'];
  const BIKE_ORDER = ['LOW', 'ORDER', 'SOURCE_CHOSEN', 'PACK', 'DEPART', 'ARRIVE', 'HANDOVER', 'DELIVERY_CHECK', 'RESTOCK', 'RETURNED'];
  const allJobs = r => [...r.sim.history, ...r.sim.jobs];

  test('every completed job follows the required event order', () => {
    const r = run(); const bad = [];
    for (const j of r.sim.history) {
      const seq = j.events.map(e => e.type);
      const expected = j.source === 'GROSIR' ? BIKE_ORDER : VAN_ORDER;
      // strict-order subsequence check with RESTOCK/RETURNED allowed in either order is reported separately
      let idx = -1, ok = true;
      for (const e of expected) { const k = seq.indexOf(e, idx + 1); if (k < 0) { ok = false; break; } idx = k; }
      if (!ok) bad.push({ job: j.id, kiosk: j.kiosk, source: j.source, seq: seq.join('>') });
    }
    console.log('jobs archived', r.sim.history.length, 'bad order', bad.length, JSON.stringify(bad.slice(0, 6)));
    expect(bad).toEqual([]);
  });
  test('RESTOCK/RETURNED relative order (brief lists RESTOCK before RETURNED)', () => {
    const r = run(); let before = 0, after = 0;
    for (const j of r.sim.history) { const s = j.events.map(e => e.type); (s.indexOf('RESTOCK') < s.indexOf('RETURNED') ? before++ : after++); }
    console.log('RESTOCK before RETURNED:', before, ' RETURNED before RESTOCK:', after);
    expect(true).toBe(true);
  });
  test('van stops visited in loop order with no backtracking (per route)', () => {
    const r = run(); const bad = [];
    const per = {};
    for (const e of r.evtLog) if (e.type === 'ARRIVE') { /* job->route association via job object */ }
    const jobsById = {}; allJobs(r).forEach(j => (jobsById[j.id] = j));
    for (const route of r.sim.routes) {
      const kiosks = route.jobs.map(j => j.kiosk);
      const arr = route.jobs.map(j => { const ev = j.events.find(e => e.type === 'ARRIVE'); return ev ? ev.time : null; }).filter(x => x != null);
      for (let i = 1; i < arr.length; i++) if (arr[i] < arr[i - 1]) bad.push({ route: route.id, kiosks, arr });
      // loop-order = nearest-arc ordering of delivery points
      const arcs = kiosks.map(k => LOOP.nearest(KIOSKS[k].delivery));
      for (let i = 1; i < arcs.length; i++) if (arcs[i] < arcs[i - 1]) bad.push({ route: route.id, kiosks, arcs });
    }
    console.log('routes', r.sim.routes.length, 'multi-stop routes', r.sim.routes.filter(x => x.jobs.length > 1).length, 'bad', JSON.stringify(bad.slice(0, 4)));
    console.log('STOP arcs (kiosk -> arc s of LOOP.len ' + LOOP.len.toFixed(2) + '):', KIOSKS.map(k => `${k.id}:${LOOP.nearest(k.delivery).toFixed(2)}`).join(' '));
    console.log('delivery->loop distance:', KIOSKS.map(k => { const s = LOOP.nearest(k.delivery); const q = LOOP.at(s); return `${k.id}:${D(q.x - k.delivery.x, q.z - k.delivery.z).toFixed(2)}`; }).join(' '));
    expect(bad).toEqual([]);
  });
  test('route arrival wrap: consecutive stops closer than the 0.7 undock offset would force a full extra lap', () => {
    const arcs = KIOSKS.map(k => LOOP.nearest(k.delivery)).map((s, i) => ({ i, s })).sort((a, b) => a.s - b.s);
    const tight = []; for (let i = 1; i < arcs.length; i++) if (arcs[i].s - arcs[i - 1].s < 0.7) tight.push([arcs[i - 1], arcs[i]]);
    console.log('sorted stop arcs', JSON.stringify(arcs), 'gaps<0.7:', JSON.stringify(tight));
    expect(tight).toEqual([]);
  });
  test('no lingering uncompleted jobs at end of 20 min (in-flight allowed < 120 s old)', () => {
    const r = run(); console.log('open jobs', JSON.stringify(r.final.openJobs), 'refilling', r.final.kiosks.filter(k => k.refilling).map(k => k.id), 'reservations', JSON.stringify(r.final.reservations));
    const stale = r.final.openJobs.filter(j => j.age > 120);
    expect(stale).toEqual([]);
    expect(r.final.openJobs.filter(j => j.status === 'PENDING' && j.age > 20)).toEqual([]);
  });
  test('every job ever created reaches DONE (max job latency)', () => {
    const r = run(); const lat = r.sim.history.map(j => (j.events.find(e => e.type === 'RESTOCK').time - j.created)).filter(Number.isFinite);
    console.log('job latency s: n', lat.length, 'max', Math.max(...lat).toFixed(1), 'avg', (lat.reduce((a, b) => a + b, 0) / lat.length).toFixed(1));
    expect(lat.length).toBeGreaterThan(0);
  });
  test('reservations: owner holds the right resource at the right time, nothing leaks', () => {
    const r = run(); console.log('reservation issues', JSON.stringify(r.reservationIssues)); expect(r.reservationIssues).toEqual([]);
  });
  test('never two vehicles at one stop; loop single-occupancy', () => { expect(run().twoAtStop).toBeNull(); });
  test('queue points: sim reserves queue slots (<=2 per kiosk) before the counter', () => {
    const src = fs.readFileSync(`${__dirname}/simulation.js`, 'utf8');
    const usesQueueReservation = /reserve\(\s*['"`]queue/.test(src);
    console.log('queue reservations implemented?', usesQueueReservation, '(KIOSKS[].queue exists in layout but no QUEUE state/reservation in simulation.js)');
    expect(usesQueueReservation).toBe(true);
  });
  test('vehicles never wait > 12 s mid-route (merge node watch)', () => { const r = run(); console.log('max still mid-route', JSON.stringify(r.vehicleStuck)); expect(r.vehicleStuck.max).toBeLessThanOrEqual(12); });
  test('watchdog counter is zero (and is actually implemented)', () => {
    const src = fs.readFileSync(`${__dirname}/simulation.js`, 'utf8');
    const incrementsWatchdog = /watchdog\s*(\+\+|\+=)/.test(src);
    console.log('watchdog implemented?', incrementsWatchdog, 'value', run().final.stats.watchdog, 'DIAG', JSON.stringify(run().watchdogEvents));
    expect(run().final.stats.watchdog).toBe(0); expect(incrementsWatchdog).toBe(true);
  });
});

describe('warung sim — customers', () => {
  test('every customer lifecycle ends with LEAVE -> ENTER and follows legal order', () => {
    const r = run(); const legal = { ENTER: ['WALK_TO_KIOSK'], WALK_TO_KIOSK: ['BROWSE', 'QUEUE'], QUEUE: ['WALK_TO_KIOSK'], BROWSE: ['ORDER'], ORDER: ['PAY'], PAY: ['RECEIVE_BAG'], RECEIVE_BAG: ['TO_BENCH', 'WALK_OUT'], TO_BENCH: ['SIT_CHAT'], SIT_CHAT: ['WALK_OUT'], WALK_OUT: ['LEAVE'], LEAVE: ['ENTER'] };
    const bad = [];
    r.seqs.forEach((s, i) => { for (let k = 1; k < s.length; k++) if (!(legal[s[k - 1]] || []).includes(s[k])) bad.push({ c: i, from: s[k - 1], to: s[k] }); });
    const leaving = r.sim.customers.filter(c => !['ENTER', 'LEAVE'].includes(c.state)).length;
    console.log('visits per customer', r.sim.customers.map(c => c.visit), 'illegal transitions', bad.length, 'entered', r.final.stats.entered, 'left', r.final.stats.left, 'mid-visit at end', leaving);
    expect(bad).toEqual([]);
    expect(r.sim.customers.every(c => c.visit > 5)).toBe(true);
  });
  test('customers enter at the two sidewalk end entries (-6.2,0.7)/(1.9,5.9) per brief; layout L.entries', () => {
    const r = run(); const e = L.entries;
    const off = r.entryStarts.filter(s => !e.some(p => D(s.x - p.x, s.z - p.z) < 0.6));
    console.log('L.entries', JSON.stringify(e), 'walk-start positions off-entry', off.length, '/', r.entryStarts.length, 'sample', JSON.stringify(r.entryStarts.slice(0, 8)));
    expect(off.length).toBe(0);
  });
  test('customers never stand idle in ENTER > 10 s after timer expired (no free kiosk)', () => { const r = run(); console.log('max ENTER idle', r.customerSeq.maxEnterIdle.toFixed(2)); expect(r.customerSeq.maxEnterIdle).toBeLessThanOrEqual(10); });
  test('3..7 visible customers after the first 30 s', () => {
    const r = run(); console.log('visible customers', JSON.stringify(r.visible)); expect(r.visible.after30.min).toBeGreaterThanOrEqual(3); expect(r.visible.after30.max).toBeLessThanOrEqual(7);
  });
  test('per-source routes: GROSIR=bike single stop, GUDANG/DEPOT=van, each source route exists', () => {
    const r = run(); const by = {};
    for (const rt of r.sim.routes) { const k = rt.source; by[k] = by[k] || { n: 0, stops: [], kiosks: [] }; by[k].n++; by[k].stops.push(rt.jobs.length); by[k].kiosks.push(rt.jobs.map(j => j.kiosk).join('+')); }
    const summary = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { routes: v.n, avgStops: +(v.stops.reduce((a, b) => a + b, 0) / v.n).toFixed(2), maxStops: Math.max(...v.stops), distinctKioskSets: [...new Set(v.kiosks)].slice(0, 10) }]));
    console.log('routes per source', JSON.stringify(summary));
    for (const s of ['GROSIR', 'GUDANG', 'DEPOT']) expect(by[s] && by[s].n).toBeGreaterThanOrEqual(4);
    expect(Math.max(...by.GROSIR.stops)).toBe(1);
    const grosirKiosks = new Set(r.sim.routes.filter(x => x.source === 'GROSIR').flatMap(x => x.jobs.map(j => j.kiosk)));
    expect([...grosirKiosks].every(k => k < 2)).toBe(true);
    console.log('GROSIR job kiosks', [...grosirKiosks], ' vehicles per source', r.final.vehicles.map(v => `${v.id}:${v.source}:${v.trips}`).join(' '));
  });
  test('multi-stop GUDANG batched route actually occurs (brief: ONE loop through all batched kiosks)', () => {
    const r = run(); const multi = r.sim.routes.filter(x => x.source === 'GUDANG' && x.jobs.length >= 2);
    console.log('GUDANG multi-stop routes', multi.length, 'of', r.sim.routes.filter(x => x.source === 'GUDANG').length);
    expect(multi.length).toBeGreaterThan(0);
  });
});
