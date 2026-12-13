// Kargo yard simulation: pure JS, no three.js. Fixed timestep, seeded RNG, a Director that
// schedules jobs, state machines for the five trucks, the forklift and the cast, and an
// event bus. The renderer only reads this state.
import { L, CARGO_COUNT, CARGO_TYPES, FITS } from "./layout";
import { T } from "./timings";
import { buildPlan, pointBoxDist, boxGap } from "./paths";

export const FIGURE_RADIUS = 0.35;
export const JOB_EVENTS = ["ORDER", "BID", "MATCH", "ASSIGN", "LOAD", "DEPART", "GEOFENCE", "UNLOAD", "EPOD", "INVOICE", "PARKED"];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const H = Math.PI / 2;
const yawTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TYPE_CYCLE = ["pallet", "container_load", "chilled", "container_load", "pallet"];

export function createSimulation({ seed = 20250301 } = {}) {
  const rnd = mulberry32(seed);
  const PLAN = buildPlan();
  const P = PLAN.paths;
  const listeners = {};
  const tmp = { x: 0, z: 0, yaw: 0, curv: 0 };

  const sim = {
    time: 0,
    timeScale: 1,
    timeScaleTarget: 1,
    acc: 0,
    paths: P,
    res: { LONG: null, RECV: null, DOCK_A: null, DOCK_B: null },
    stats: { jobsDone: 0, watchdog: 0, resConflicts: 0, maxHold: 0, maxCenterWait: 0 },
    jobs: [], // active jobs
    jobSeq: 0,
    nextJobAt: T.firstJob,
    nextReplenishAt: 1,
    door: 0, // receiver roll-up door, 0 closed .. 1 open
    doorTarget: 0,
    jack: { k: 0, unit: null }, // 0 out at the truck, 1 inside the warehouse
    charging: 0, // 0..1 pulse strength of the EV charger ring
    on(name, cb) {
      (listeners[name] = listeners[name] || []).push(cb);
      return () => {
        listeners[name] = listeners[name].filter((f) => f !== cb);
      };
    },
  };
  const emit = (name, payload) => {
    const list = listeners[name];
    if (list) for (let i = 0; i < list.length; i++) list[i](payload);
  };
  const jobEvent = (job, name) => {
    job.events.push(name);
    emit(name, job);
  };

  const acquire = (key, id) => {
    if (sim.res[key] != null && sim.res[key] !== id) {
      sim.stats.resConflicts++;
      return false;
    }
    sim.res[key] = id;
    return true;
  };
  const release = (key, id) => {
    if (sim.res[key] === id) sim.res[key] = null;
  };

  // ---------------------------------------------------------------- trucks
  sim.trucks = L.trucks.map((spec, i) => {
    const bay = L.bays[i];
    return {
      id: i,
      variant: spec.variant,
      len: spec.len,
      hl: spec.len / 2,
      hw: L.truckW / 2,
      bay: i,
      dock: bay.dock,
      x: bay.x,
      z: bay.z,
      yaw: -H,
      speed: 0,
      accel: 0,
      curv: 0,
      dist: 0, // total distance rolled (wheel rotation)
      s: 0,
      path: null,
      reverse: false,
      state: "PARKED",
      want: null,
      wantSince: 0,
      job: null,
      charge: 100,
      trips: 0,
      cargo: [],
      lights: false,
      brakeAt: -9,
      pause: 0,
      hold: 0,
      progress: 0, // 0..1 along the delivery leg (drives the pin on the tower screen)
      driverReady: true,
      unloaded: false,
      stall: 0,
      man: null, // the manoeuvre in progress, and how far along its footprint the truck is
      manSeg: 0,
      manIdx: 0,
    };
  });

  const cabPoint = (t, out) => {
    out.x = t.x + Math.sin(t.yaw) * (t.hl - 0.5);
    out.z = t.z + Math.cos(t.yaw) * (t.hl - 0.5);
    return out;
  };
  // a point beside the truck: f along the body (+ toward the nose), on the given z side
  const sidePoint = (t, f, side) => ({ x: t.x + Math.sin(t.yaw) * f, z: t.z + Math.cos(t.yaw) * f + side * (t.hw + 0.575) });

  // ---------------------------------------------------------------- cargo
  sim.units = Array.from({ length: CARGO_COUNT }, (_, id) => ({ id, type: "pallet", state: "POOL", prev: "POOL", t0: -9, slot: -1, job: null, truck: -1 }));
  sim.slots = L.slots.map(() => null);
  const setUnit = (u, state) => {
    u.prev = u.state;
    u.state = state;
    u.t0 = sim.time;
  };
  const yardCount = (type) => sim.units.reduce((n, u) => n + (u.state === "YARD" && u.job == null && (!type || u.type === type) ? 1 : 0), 0);
  const stock = (type, slot) => {
    const u = sim.units.find((q) => q.state === "POOL");
    if (!u || sim.slots[slot] != null) return null;
    u.type = type;
    u.slot = slot;
    u.job = null;
    u.truck = -1;
    sim.slots[slot] = u.id;
    setUnit(u, "YARD");
    return u;
  };
  // opening stock: seven units, mixed
  ["pallet", "container_load", "pallet", "chilled", "container_load", "pallet", "chilled"].forEach((type, i) => {
    stock(type, i).t0 = -9;
  });

  // ---------------------------------------------------------------- forklift
  sim.forklift = { x: L.forkLaneX, z: L.forkPark, yaw: 0, lift: 0, speed: 0, dist: 0, state: "IDLE", t: 0, task: null, queue: [], unit: null };

  // ---------------------------------------------------------------- cast
  const S = L.spots;
  const mk = (kind, name, spot, yaw, extra = {}) => ({
    id: 0, kind, name, x: spot.x, z: spot.z, yaw, yawT: yaw, pose: "IDLE", poseT: 0, speed: 0, phase: 0, seed: rnd() * 10, pace: 0.92 + rnd() * 0.16,
    wp: null, script: [], idleAt: 2 + rnd() * 4, seated: false, boarding: false, truck: -1, carry: null, glyph: null, stall: 0, lastX: spot.x, lastZ: spot.z, home: spot, ...extra,
  });
  sim.agents = [
    mk("dispatcher", "Dispatcher", S.dispatcher, 0.5),
    mk("admin", "Shipper admin", S.adminKiosk, H),
    mk("loaderA", "Loader A", S.loaderA, H),
    mk("loaderB", "Loader B", { x: L.forkLaneX, z: L.forkPark }, 0, { seated: true, riding: true }),
    mk("receiver", "Receiver", S.receiver, 0.6),
    mk("owner", "Fleet owner", S.owner, -H),
    mk("checker", "Yard checker", S.checker, H),
    ...sim.trucks.map((t) => mk("driver", `Driver ${t.id + 1}`, { x: t.x, z: t.z }, t.yaw, { seated: true, truck: t.id })),
  ];
  sim.agents.forEach((a, i) => {
    a.id = i;
  });
  const [dispatcher, admin, loaderA, loaderB, receiver, owner, checker] = sim.agents;
  const driverOf = (t) => sim.agents[7 + t.id];

  const setPose = (a, pose) => {
    if (a.pose !== pose) {
      a.pose = pose;
      a.poseT = 0;
    }
  };
  const face = (a, x, z) => {
    a.yawT = yawTo(a.x, a.z, x, z);
  };

  // A script is a list of steps run in order: walk, pose (timed or until a condition),
  // move (a timed slide used for stepping in and out of a cab) and call.
  function runScript(a, dt) {
    const st = a.script[0];
    if (!st) return false;
    if (st.walk) {
      if (!st.init) {
        st.init = true;
        a.wp = { x: st.walk[0], z: st.walk[1] };
        setPose(a, "WALK");
      }
      if (!a.wp) a.script.shift();
    } else if (st.move) {
      if (!st.init) {
        st.init = true;
        st.t = 0;
        st.x0 = a.x;
        st.z0 = a.z;
        setPose(a, st.pose);
        if (st.start) st.start();
      }
      st.t += dt;
      const to = st.move();
      const k = Math.min(1, st.t / st.dur);
      const e = k * k * (3 - 2 * k);
      a.x = st.x0 + (to.x - st.x0) * e;
      a.z = st.z0 + (to.z - st.z0) * e;
      if (k >= 1) {
        if (st.end) st.end();
        a.script.shift();
      }
    } else if (st.pose) {
      if (!st.init) {
        st.init = true;
        st.t = 0;
        setPose(a, st.pose);
        if (st.face) face(a, st.face[0], st.face[1]);
        if (st.start) st.start();
      }
      st.t += dt;
      if (st.at && !st.fired && st.t >= st.at[0]) {
        st.fired = true;
        st.at[1]();
      }
      if (st.until ? st.until() : st.t >= st.dur) {
        if (st.end) st.end();
        a.script.shift();
      }
    } else if (st.call) {
      st.call();
      a.script.shift();
    }
    return true;
  }

  function moveAgent(a, dt) {
    a.poseT += dt;
    let target = 0;
    if (a.wp) {
      const dx = a.wp.x - a.x;
      const dz = a.wp.z - a.z;
      const d = Math.hypot(dx, dz);
      a.yawT = Math.atan2(dx, dz);
      const v = T.walk * a.pace;
      target = Math.min(v, Math.max(0.25, d / 0.25)); // ease out over the last quarter second
      const step = Math.min(d, a.speed * dt);
      if (d < 0.02) {
        a.x = a.wp.x;
        a.z = a.wp.z;
        a.wp = null;
        target = 0;
      } else {
        a.x += (dx / d) * step;
        a.z += (dz / d) * step;
        a.phase += step * 5.5; // the walk cycle follows the distance travelled (no foot sliding)
      }
    }
    a.speed += Math.max(-4 * dt, Math.min(4 * dt, target - a.speed));
    if (!a.wp && target === 0 && a.speed < 0.05) a.speed = 0;
    const dy = wrap(a.yawT - a.yaw);
    a.yaw += Math.max(-T.turn * dt, Math.min(T.turn * dt, dy));
  }

  // ---------------------------------------------------------------- matching
  const fits = (type, t) => FITS[type].includes(t.variant);
  const eligible = (type, t) => fits(type, t) && t.state === "PARKED" && t.job == null && (t.variant !== "ev" || t.charge > T.evMinCharge);
  const outDistance = (t) => P.toDock[t.id].len;
  // lower is better: lane distance, plus a penalty for trucks that already ran more trips
  const rank = (type, t) => {
    const least = Math.min(...sim.trucks.filter((q) => fits(type, q)).map((q) => q.trips));
    return outDistance(t) + (t.trips - least) * 4;
  };
  sim.getEligibleTrucks = (jobId) => {
    const job = sim.jobs.find((j) => j.id === jobId);
    return job ? job.eligible.slice() : [];
  };
  sim.scoreTruck = (jobId, truckId) => {
    const job = sim.jobs.find((j) => j.id === jobId);
    if (!job || !job.eligible.includes(truckId)) return "no_fit";
    return job.truck === truckId ? "best" : "good";
  };

  // Fit of every truck for one cargo type, as words (never a score): "best", "good" or "no"
  // with the reason. Used by "Match the cargo"; `taken` are trucks already picked.
  sim.fitFor = (type, taken = []) => {
    const ok = sim.trucks.filter((t) => eligible(type, t) && !taken.includes(t.id) && !sim.requests.some((r) => r.truck === t.id));
    let best = null;
    for (const t of ok) if (!best || rank(type, t) < rank(type, best) - 1e-6) best = t;
    return sim.trucks.map((t) => {
      if (ok.includes(t)) return { fit: t === best ? "best" : "good", reason: null };
      return { fit: "no", reason: !fits(type, t) ? "type" : t.variant === "ev" && t.job == null && t.charge <= T.evMinCharge ? "charge" : "busy" };
    });
  };

  // ---------------------------------------------------------------- director
  // Round 2 hooks. None of them runs unless the UI calls it, so the default loop is unchanged.
  sim.requests = []; // visitor jobs waiting for a free dock: { type, unit, truck, status, job }
  sim.director = {
    hold: false, // true while "Try it" is open: no random jobs are raised
    fast: false, // the next job reaches MATCH quickly (tour stop "The match")
    request({ type, unit = -1, truck }) {
      const r = { type, unit, truck, status: "queued", job: null };
      sim.requests.push(r);
      return r;
    },
    hint(id) {
      const pre = sim.jobs.some((j) => j.stage < 3);
      const road = sim.trucks.some((t) => ["TO_SHIPPER", "DOCKING", "LOADING", "DEPARTING", "ON_ROUTE", "GEOFENCE"].includes(t.state));
      const want = id === "match" || id === "fleet" ? !pre : id === "route" || id === "receiver" ? !pre && !road : false;
      if (!want) return;
      if (id === "match") sim.director.fast = true;
      sim.nextJobAt = Math.min(sim.nextJobAt, sim.time + 0.4);
    },
  };

  function tryCreateJob(req = null) {
    // one more order may be raised while three trucks are out; its truck leaves once one is back
    if (sim.jobs.length > T.maxActiveJobs || sim.jobs.some((j) => j.stage < 3 || sim.trucks[j.truck].want === "TO_SHIPPER")) return false;
    if (admin.script.length && admin.script[0].walk) return false;
    for (let k = 0; k < (req ? 1 : TYPE_CYCLE.length); k++) {
      const type = req ? req.type : TYPE_CYCLE[(sim.jobSeq + k) % TYPE_CYCLE.length];
      const units = sim.units.filter((u) => u.state === "YARD" && u.job == null && u.type === type && sim.time - u.t0 > 1.2);
      if (!units.length) continue;
      if (req) units.sort((a, b) => (b.id === req.unit) - (a.id === req.unit)); // the load the visitor picked goes first
      const all = sim.trucks.filter((t) => eligible(type, t));
      const free = all.filter((t) => sim.res[`DOCK_${t.dock}`] == null);
      if (!free.length) continue;
      let best = free[0];
      if (req) {
        best = free.find((t) => t.id === req.truck);
        if (!best) continue;
      } else {
        for (const t of free) {
          const d = rank(type, t) - rank(type, best);
          if (d < -1e-6 || (Math.abs(d) < 1e-6 && rnd() < 0.5)) best = t;
        }
      }
      const count = req ? 1 : Math.min(units.length, 1 + Math.floor(rnd() * 3));
      const job = {
        id: ++sim.jobSeq, type, units: units.slice(0, count).map((u) => u.id), truck: best.id, dock: best.dock, eligible: all.map((t) => t.id),
        events: [], t0: sim.time, stage: 0, boxDone: false, bulk: sim.jobSeq % 3 === 2, extra: [], startedAt: sim.time,
      };
      if (job.bulk) job.extra = sim.units.filter((u) => u.state === "YARD" && u.job == null && !job.units.includes(u.id)).slice(0, 2).map((u) => u.id);
      job.units.forEach((id) => {
        sim.units[id].job = job.id;
      });
      // a visitor's job, or the tour's match stop, skips most of the bidding wait
      if (req) job.t0 = sim.time - (T.matchAt - 0.9);
      else if (sim.director.fast) job.t0 = sim.time - (T.matchAt - 1.8);
      sim.director.fast = false;
      best.job = job;
      acquire(`DOCK_${best.dock}`, best.id);
      sim.jobs.push(job);
      jobEvent(job, "ORDER");
      admin.script.unshift({ pose: "TAP_TABLET", dur: T.tapTablet });
      return true;
    }
    return false;
  }

  function updateJobs() {
    for (const job of sim.jobs) {
      const age = sim.time - job.t0;
      const t = sim.trucks[job.truck];
      if (job.stage === 0 && age >= T.bidAt) {
        job.stage = 1;
        jobEvent(job, "BID");
        owner.script.unshift({ pose: "TAP_PHONE", dur: 2.2 });
        dispatcher.script = [{ pose: "TAP_TABLET", face: [L.tower.x, L.tower.z], until: () => job.stage >= 2 }];
      } else if (job.stage === 1 && age >= T.matchAt) {
        job.stage = 2;
        t.state = "MATCHED";
        t.lights = true;
        jobEvent(job, "MATCH");
        dispatcher.script = [{ pose: "POINT", face: [t.x, t.z], dur: 1.8 }, { pose: "NOD", dur: 0.7 }];
      } else if (job.stage === 2 && age >= T.assignAt) {
        job.stage = 3;
        jobEvent(job, "ASSIGN");
        owner.script.unshift({ pose: "THUMBS_UP", face: [t.x, t.z], dur: 0.9 });
        t.want = "TO_SHIPPER";
        t.wantSince = sim.time;
      }
    }
  }

  // ---------------------------------------------------------------- truck driving
  function startPath(t, path, reverse) {
    t.path = path;
    t.s = 0;
    t.reverse = reverse;
    t.pause = reverse ? T.pauseBeforeReverse : 0;
  }
  // Follows the path by arc length; returns true once the truck has stopped at stopS.
  function drive(t, dt, stopS) {
    if (t.pause > 0) {
      t.pause -= dt;
      t.speed = 0;
      t.accel = 0;
      return false;
    }
    const left = stopS - t.s;
    const before = t.speed;
    if (left <= 0.004) {
      if (t.speed > 0) t.brakeAt = sim.time;
      t.speed = 0;
      t.accel = 0;
      t.s = Math.max(t.s, Math.min(stopS, t.path.len));
      placeTruck(t);
      return true;
    }
    const k = t.path.maxCurv(t.s, 0.9);
    const cruise = t.reverse ? T.vReverse : T.vStraight - (T.vStraight - T.vCurve) * Math.min(1, k / 0.85);
    const target = Math.min(cruise, Math.max(0.18, Math.sqrt(2 * T.brake * 0.8 * left)));
    t.speed += Math.max(-T.brake * dt, Math.min(T.accel * dt, target - t.speed));
    const step = Math.min(left, t.speed * dt);
    t.s += step;
    t.dist += t.reverse ? -step : step;
    t.accel = (t.speed - before) / dt;
    placeTruck(t);
    return false;
  }
  function placeTruck(t) {
    t.path.at(t.s, tmp);
    t.x = tmp.x;
    t.z = tmp.z;
    t.yaw = t.reverse ? tmp.yaw + Math.PI : tmp.yaw;
    t.curv = t.reverse ? -tmp.curv : tmp.curv;
  }

  // Waiting trucks start as soon as their manoeuvre is clear of every running one. Most urgent
  // first: leaving the receiver (it blocks the long lane), then leaving a dock, then a bay.
  const PRIORITY = { RETURN: 0, DEPART: 1, TO_SHIPPER: 2 };
  const trucksAway = () => sim.trucks.reduce((n, t) => n + (t.state === "PARKED" || t.state === "MATCHED" || t.state === "CHARGING" ? 0 : 1), 0);
  function grantManeuvers() {
    const waiting = sim.trucks.filter((t) => t.want).sort((a, b) => PRIORITY[a.want] - PRIORITY[b.want] || a.wantSince - b.wantSince);
    for (const t of waiting) {
      if (t.want === "DEPART" && sim.res.LONG != null) continue;
      if (t.want === "TO_SHIPPER" && trucksAway() >= T.maxActiveJobs) continue;
      const m = PLAN.byTruck[t.id][t.want];
      let clear = true;
      for (const o of sim.trucks) {
        if (o !== t && o.man && o.manIdx <= PLAN.last[o.man.id][m.id]) clear = false;
      }
      if (!clear) continue;
      const job = t.job;
      t.man = m;
      t.manSeg = 0;
      t.manIdx = 0;
      sim.stats.maxCenterWait = Math.max(sim.stats.maxCenterWait, sim.time - t.wantSince);
      if (t.want === "TO_SHIPPER") {
        t.state = "TO_SHIPPER";
        startPath(t, P.toDock[t.id], false);
      } else if (t.want === "DEPART") {
        acquire("LONG", t.id);
        t.state = "DEPARTING";
        t.progress = 0;
        jobEvent(job, "DEPART");
        startPath(t, P.fromDock[t.dock][t.len], false);
      } else {
        t.state = "RETURNING";
        startPath(t, P.toBay[t.id], false);
      }
      t.want = null;
    }
  }

  const driverSteps = (t, side, rearF, body) => {
    const d = driverOf(t);
    const door = () => sidePoint(t, t.hl - 0.55, side);
    const rear = sidePoint(t, rearF, side);
    t.driverReady = false;
    d.script = [
      { move: door, dur: T.stepOut, pose: "STEP_OUT", start: () => { d.seated = false; d.boarding = true; }, end: () => { d.boarding = false; } },
      { walk: [rear.x, rear.z] },
      ...body(d, rear),
      { walk: [door().x, door().z] },
      { move: () => cabPoint(t, {}), dur: T.stepIn, pose: "STEP_IN", start: () => { d.boarding = true; }, end: () => { d.boarding = false; d.seated = true; t.driverReady = true; } },
    ];
  };

  function updateTruck(t, dt) {
    const job = t.job;
    switch (t.state) {
      case "TO_SHIPPER":
        if (drive(t, dt, t.path.len)) {
          t.state = "DOCKING";
          t.manSeg = 1;
          startPath(t, P.dockRev[t.dock][t.len], true);
          emit("REVERSE", { truck: t, where: "DOCK" });
          loaderA.script.unshift({ pose: "WAVE_IN", face: [0.2, L.docks[t.dock].z], until: () => t.state !== "DOCKING" });
        }
        break;
      case "DOCKING":
        if (drive(t, dt, t.path.len)) {
          t.state = "LOADING";
          t.man = null;
          jobEvent(job, "LOAD");
          job.units.forEach((id) => sim.forklift.queue.push({ unit: id, truck: t.id }));
          const dock = L.docks[t.dock];
          driverSteps(t, dock.side, -0.25, (d) => [
            { pose: "TAP_PHONE", face: [t.x - t.hl, t.z], dur: T.tapPhone, start: () => { d.glyph = "list"; }, end: () => { d.glyph = null; } },
            { pose: "NOD", dur: 0.6 },
          ]);
          loaderA.script.push(
            { pose: "LIFT", face: [loaderA.x - 0.4, loaderA.z], dur: T.boxLift, end: () => { loaderA.carry = "box"; } },
            { pose: "PLACE", face: [t.x - t.hl, t.z], dur: T.boxPlace, start: () => { loaderA.carry = null; emit("BOX", { truck: t, from: loaderA }); }, end: () => { job.boxDone = true; } }
          );
        }
        break;
      case "LOADING":
        if (!t.want && t.driverReady && job.boxDone && job.units.every((id) => sim.units[id].state === "TRUCK")) {
          t.want = "DEPART";
          t.wantSince = sim.time;
        }
        break;
      case "DEPARTING":
      case "ON_ROUTE":
      case "GEOFENCE": {
        const path = t.path;
        if (t.s >= path.holdS - 2.2 && sim.res.RECV == null) acquire("RECV", t.id);
        const mine = sim.res.RECV === t.id;
        const arrived = drive(t, dt, mine ? path.len : path.holdS);
        t.progress = Math.max(0, Math.min(1, (t.s - path.longS) / (path.len - path.longS)));
        if (t.state === "DEPARTING" && t.s >= path.holdS - 0.05) {
          t.state = "ON_ROUTE";
          t.man = null;
        }
        if (t.s >= path.longS) release(`DOCK_${t.dock}`, t.id); // the dock is free once the truck is on the spine
        if (!mine && t.speed === 0 && t.state === "ON_ROUTE") {
          t.hold += dt;
          sim.stats.maxHold = Math.max(sim.stats.maxHold, t.hold);
        }
        if (mine && t.state === "ON_ROUTE" && t.s >= path.geoS) {
          t.state = "GEOFENCE";
          t.hold = 0;
          jobEvent(job, "GEOFENCE");
          sim.doorTarget = 1;
        }
        if (arrived && mine) {
          t.state = "DOCKING_RECV";
          startPath(t, P.recvRev[t.id], true);
          emit("REVERSE", { truck: t, where: "RECV" });
          receiver.script = [{ pose: "WAVE_IN", face: [L.recv.colX, L.recv.z], until: () => t.state !== "DOCKING_RECV" }];
        }
        break;
      }
      case "DOCKING_RECV":
        if (drive(t, dt, t.path.len)) {
          t.state = "UNLOADING";
          t.unloaded = false;
          t.unloadT = 0;
          jobEvent(job, "UNLOAD");
          receiver.script = [{ pose: "PUSH_JACK", face: [L.jack.outX, L.jack.z], until: () => t.unloaded }, { pose: "SIGN", dur: 2.4 }];
          driverSteps(t, L.recv.side, -0.5, (d) => [
            { pose: "IDLE", face: [L.jack.outX, L.jack.z], until: () => t.unloaded },
            {
              pose: "TAP_PHONE", face: [receiver.x, receiver.z], dur: T.tapPhone,
              start: () => { t.state = "EPOD"; d.glyph = "check"; },
              at: [0.9, () => { jobEvent(job, "EPOD"); }],
              end: () => { d.glyph = null; jobEvent(job, "INVOICE"); owner.script.unshift({ pose: "TAP_PHONE", dur: 2.0, start: () => { owner.glyph = "coin"; }, end: () => { owner.glyph = null; } }); },
            },
          ]);
        }
        break;
      case "UNLOADING":
      case "EPOD":
        if (!t.unloaded) {
          // one unit at a time: onto the pallet jack, into the warehouse, back to the pool
          t.unloadT += dt;
          const jack = sim.jack;
          if (jack.unit == null && t.cargo.length) {
            jack.unit = t.cargo.shift();
            setUnit(sim.units[jack.unit], "JACK");
            t.unloadT = 0;
          }
          if (jack.unit != null) {
            jack.k = Math.max(0, Math.min(1, (t.unloadT - 0.6) / 0.6));
            if (t.unloadT >= T.unloadUnit) {
              const u = sim.units[jack.unit];
              setUnit(u, "POOL");
              u.job = null;
              u.truck = -1;
              jack.unit = null;
              t.unloadT = 0;
            }
          } else {
            jack.k = Math.max(0, jack.k - dt / 0.5);
            if (jack.k === 0) {
              t.unloaded = true;
              release("LONG", t.id); // the next truck may leave its dock now
            }
          }
        }
        if (t.state === "EPOD" && t.driverReady && !t.want && job.events.includes("INVOICE")) {
          t.want = "RETURN";
          t.wantSince = sim.time;
        }
        break;
      case "RETURNING":
        if (sim.res.RECV === t.id && t.s >= t.path.recvClearS) {
          release("RECV", t.id);
          sim.doorTarget = 0;
        }
        if (drive(t, dt, t.path.len)) {
          t.state = "PARKING";
          t.manSeg = 1;
          startPath(t, P.bayRev[t.id], true);
          emit("REVERSE", { truck: t, where: "BAY" });
        }
        break;
      case "PARKING":
        if (drive(t, dt, t.path.len)) {
          t.man = null;
          t.trips++;
          t.lights = false;
          t.job = null;
          jobEvent(job, "PARKED");
          sim.jobs.splice(sim.jobs.indexOf(job), 1);
          sim.stats.jobsDone++;
          emit("DONE", job);
          if (t.variant === "ev") {
            t.charge = Math.max(0, t.charge - T.evTripCharge);
            t.state = "CHARGING";
            const d = driverOf(t);
            driverSteps(t, -1, 0.2, () => [
              { pose: "PLUG", face: [L.charger.x, L.charger.z], dur: 1.0, end: () => { t.plugged = true; emit("CHARGE", t); } },
              { pose: "IDLE", until: () => t.charge >= 100 },
              { pose: "PLUG", dur: 0.7, end: () => { t.plugged = false; } },
            ]);
            d.script.push({ call: () => { t.state = "PARKED"; } });
          } else {
            t.state = "PARKED";
          }
        }
        break;
      case "CHARGING":
        if (t.plugged) t.charge = Math.min(100, t.charge + ((100 - (100 - T.evTripCharge)) / T.evChargeSecs) * dt);
        break;
      default:
        break;
    }
    if (t.man) t.manIdx = t.man.offs[t.manSeg] + Math.floor(t.s / PLAN.SAMPLE) - 1;
    // watchdog: a truck that should be rolling but is not
    const rolling = ["TO_SHIPPER", "DOCKING", "DEPARTING", "GEOFENCE", "DOCKING_RECV", "RETURNING", "PARKING"].includes(t.state);
    t.stall = rolling && t.speed === 0 && t.pause <= 0 ? t.stall + dt : 0;
    if (t.stall > T.watchdogReplan) {
      sim.stats.watchdog++;
      t.stall = 0;
    }
  }

  // ---------------------------------------------------------------- forklift
  function updateForklift(dt) {
    const f = sim.forklift;
    const turnTo = (yaw) => {
      const d = wrap(yaw - f.yaw);
      f.yaw += Math.max(-T.forkTurn * dt, Math.min(T.forkTurn * dt, d));
      return Math.abs(d) < 0.02;
    };
    const rollTo = (z) => {
      const d = z - f.z;
      if (Math.abs(d) < 0.01) {
        f.z = z;
        f.speed = 0;
        return true;
      }
      if (!turnTo(d > 0 ? 0 : Math.PI)) return false;
      const target = Math.min(T.forkSpeed, Math.max(0.2, Math.abs(d) * 3));
      f.speed += Math.max(-3 * dt, Math.min(2 * dt, target - f.speed));
      const step = Math.min(Math.abs(d), f.speed * dt);
      f.z += Math.sign(d) * step;
      f.dist += step;
      return false;
    };
    f.t += dt;
    switch (f.state) {
      case "IDLE":
        if (f.queue.length) {
          f.task = f.queue.shift();
          f.state = "TO_SLOT";
        } else if (rollTo(L.forkPark)) turnTo(0);
        break;
      case "TO_SLOT": {
        const u = sim.units[f.task.unit];
        if (rollTo(L.slots[u.slot].z) && turnTo(-H)) {
          f.state = "LIFT";
          f.t = 0;
          sim.slots[u.slot] = null;
          f.unit = u.id;
          setUnit(u, "FORK");
        }
        break;
      }
      case "LIFT":
        f.lift = Math.min(1, f.t / T.forkLift);
        if (f.t >= T.forkLift) f.state = "TO_DOCK";
        break;
      case "TO_DOCK": {
        const t = sim.trucks[f.task.truck];
        if (rollTo(L.docks[t.dock].z) && turnTo(H)) {
          f.state = "PLACE";
          f.t = 0;
          const u = sim.units[f.unit];
          setUnit(u, "TRUCK");
          u.truck = t.id;
          t.cargo.push(u.id);
          f.unit = null;
          emit("THUD", t);
        }
        break;
      }
      case "PLACE":
        f.lift = Math.max(0, 1 - f.t / T.forkPlace);
        if (f.t >= T.forkPlace) {
          f.state = "IDLE";
          f.task = null;
        }
        break;
      default:
        break;
    }
    loaderB.x = f.x;
    loaderB.z = f.z;
    loaderB.yaw = f.yaw;
    setPose(loaderB, "SIT_DRIVE");
  }

  // ---------------------------------------------------------------- cast idling
  function idle(a) {
    if (sim.time < a.idleAt) {
      if (!a.wp && a.pose === "WALK") setPose(a, "IDLE");
      return;
    }
    a.idleAt = sim.time + 5 + rnd() * 6;
    switch (a.kind) {
      case "dispatcher": {
        const away = sim.trucks.find((t) => t.state === "ON_ROUTE" || t.state === "GEOFENCE" || t.state === "DEPARTING");
        a.script = away
          ? [{ pose: "IDLE", face: [away.x, away.z], dur: 1.6 }, { pose: "TAP_TABLET", face: [L.tower.x, L.tower.z], dur: 2.0 }]
          : [{ pose: "TALK_HEADSET", face: [1.2, 0.5], dur: 2.6 + rnd() * 1.5 }];
        break;
      }
      case "admin":
        if (rnd() < 0.5) {
          const at = Math.hypot(a.x - S.adminKiosk.x, a.z - S.adminKiosk.z) < 0.1;
          const to = at ? S.adminWork : S.adminKiosk;
          a.script = [{ walk: [to.x, to.z] }, { pose: "TAP_TABLET", face: at ? [L.forkLaneX, 0] : [L.kiosk.x, L.kiosk.z], dur: 2.0 }];
        } else a.script = [{ pose: "TAP_TABLET", dur: 1.8 }];
        break;
      case "owner": {
        const quiet = true; // the inspection spot keeps 0.6 from both neighbouring lanes
        if (quiet && rnd() < 0.6) {
          a.script = [
            { walk: [S.ownerInspect.x, S.ownerInspect.z] },
            { pose: "LEAN", face: [L.bays[4].x, L.bays[4].z], dur: 2.4 },
            { walk: [S.owner.x, S.owner.z] },
            { pose: "IDLE", face: [0, S.owner.z], dur: 0.6 },
          ];
        } else a.script = [{ pose: "TAP_PHONE", face: [0, a.z], dur: 1.8 }];
        break;
      }
      case "checker": {
        const at = Math.hypot(a.x - S.checker.x, a.z - S.checker.z) < 0.1;
        const to = at ? S.checkerB : S.checker;
        a.script = rnd() < 0.5 ? [{ walk: [to.x, to.z] }, { pose: "SIGN", face: [L.slots[4].x, L.slots[4].z], dur: 2.6 }] : [{ pose: "SIGN", face: [L.slots[7].x, L.slots[7].z], dur: 2.4 }];
        break;
      }
      case "loaderA":
        a.script = [{ pose: rnd() < 0.5 ? "IDLE" : "POINT", face: [sim.forklift.x, sim.forklift.z], dur: 1.4 }];
        break;
      case "receiver":
        a.script = [{ pose: "SIGN", face: [L.jack.outX, L.jack.z], dur: 2.2 }];
        break;
      default:
        break;
    }
  }

  // ---------------------------------------------------------------- one fixed step
  sim.tick = () => {
    const dt = T.step;
    sim.time += dt;

    if (sim.requests.length) {
      // a visitor's job goes first; it waits here until its dock is free
      const r = sim.requests[0];
      if (!eligible(r.type, sim.trucks[r.truck])) {
        r.status = "failed";
        sim.requests.shift();
      } else if (tryCreateJob(r)) {
        r.status = "running";
        r.job = sim.jobs[sim.jobs.length - 1];
        sim.requests.shift();
      }
    } else if (!sim.director.hold && sim.time >= sim.nextJobAt) {
      if (tryCreateJob()) sim.nextJobAt = sim.time + T.jobEvery + (rnd() * 2 - 1) * T.jobJitter;
      else sim.nextJobAt = sim.time + 0.5;
    }
    updateJobs();

    // yard replenishment: keep the stock up, lowest type first
    if (sim.time >= sim.nextReplenishAt) {
      sim.nextReplenishAt = sim.time + T.replenishEvery;
      const slot = sim.slots.indexOf(null);
      const used = sim.slots.filter((v) => v != null).length;
      if (slot >= 0 && used < sim.slots.length) {
        let type = CARGO_TYPES[0];
        for (const c of CARGO_TYPES) if (yardCount(c) < yardCount(type)) type = c;
        const u = stock(type, slot);
        if (u) emit("REPLENISH", u);
      }
    }

    grantManeuvers();
    for (const t of sim.trucks) updateTruck(t, dt);
    updateForklift(dt);

    sim.door += Math.max(-dt / 0.9, Math.min(dt / 0.9, sim.doorTarget - sim.door));
    const ev = sim.trucks.find((t) => t.variant === "ev");
    sim.charging += ((ev.plugged ? 1 : 0) - sim.charging) * Math.min(1, dt * 4);

    for (const a of sim.agents) {
      if (a === loaderB) continue;
      if (a.kind === "driver" && a.seated) {
        const t = sim.trucks[a.truck];
        cabPoint(t, a);
        a.yaw = a.yawT = t.yaw;
        setPose(a, "SIT_DRIVE");
        a.speed = 0;
        a.poseT += dt;
        if (a.script.length && !a.script[0].walk) runScript(a, dt);
        continue;
      }
      if (!runScript(a, dt)) idle(a);
      moveAgent(a, dt);
      // watchdog: walking without getting anywhere
      const moved = Math.hypot(a.x - a.lastX, a.z - a.lastZ) > 1e-4;
      a.lastX = a.x;
      a.lastZ = a.z;
      a.stall = a.wp && !moved ? a.stall + dt : 0;
      if (a.stall > T.watchdogReplan) {
        sim.stats.watchdog++;
        a.stall = 0;
      }
    }
  };

  // variable-rate entry point for the renderer (pause eases over about 0.3 s)
  sim.advance = (dt) => {
    const d = Math.min(dt, 0.1);
    sim.timeScale += (sim.timeScaleTarget - sim.timeScale) * Math.min(1, d / (T.pauseEase / 3));
    if (Math.abs(sim.timeScaleTarget - sim.timeScale) < 0.002) sim.timeScale = sim.timeScaleTarget;
    sim.acc += d * sim.timeScale;
    let n = 0;
    while (sim.acc >= T.step && n < 12) {
      sim.tick();
      sim.acc -= T.step;
      n++;
    }
    if (n === 12) sim.acc = 0;
  };

  // ---------------------------------------------------------------- safety read-outs (test + debug)
  sim.truckBox = (t) => ({ x: t.x, z: t.z, yaw: t.yaw, hl: t.hl, hw: t.hw });
  sim.clearances = () => {
    let pair = Infinity;
    let figTruck = Infinity;
    let truckTruck = Infinity;
    const A = sim.agents;
    for (let i = 0; i < A.length; i++) {
      const a = A[i];
      const inCab = a.kind === "driver" && a.seated;
      if (inCab) continue;
      for (let j = i + 1; j < A.length; j++) {
        const b = A[j];
        if (b.kind === "driver" && b.seated) continue;
        pair = Math.min(pair, Math.hypot(a.x - b.x, a.z - b.z));
      }
      for (const t of sim.trucks) {
        if (a.truck === t.id && a.boarding) continue; // stepping in or out of the own cab
        figTruck = Math.min(figTruck, pointBoxDist(a.x, a.z, sim.truckBox(t)));
      }
    }
    for (let i = 0; i < sim.trucks.length; i++) {
      for (let j = i + 1; j < sim.trucks.length; j++) truckTruck = Math.min(truckTruck, boxGap(sim.truckBox(sim.trucks[i]), sim.truckBox(sim.trucks[j])));
    }
    return { pair, figTruck, truckTruck };
  };
  sim.cargoCounts = () => {
    const c = { YARD: 0, FORK: 0, TRUCK: 0, JACK: 0, POOL: 0 };
    for (const u of sim.units) c[u.state]++;
    return c;
  };

  return sim;
}
