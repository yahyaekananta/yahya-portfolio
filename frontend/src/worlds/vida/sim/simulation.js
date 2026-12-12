// Pure queue simulation for the VIDA world (no three.js, no React).
// Fixed timestep, seeded RNG, pooled agents. The renderer only reads this state.
import { mulberry32, makeBag } from "./rng";
import { L, S_STOP, S_END, S_BARRIER_CLOSE, MAIN_YAW, KIOSK_YAW, REJECT_LEN, sampleReject } from "./paths";

export const ST = {
  POOLED: "POOLED",
  SPAWN: "SPAWN",
  QUEUE: "QUEUE",
  APPROACH: "APPROACH",
  SCAN: "SCAN",
  DECISION: "DECISION",
  PASS: "PASS_THROUGH",
  REJECT: "REJECTED_WALK",
  EXIT: "EXIT",
};

export const T = {
  step: 1 / 60,
  spawnGrow: 0.4,
  spawnEvery: 3.6,
  spawnJitter: 0.8,
  turn: 0.35,
  scan: 2.4,
  passHold: 0.9,
  failHold: 1.6,
  exit: 0.6,
  fxPass: 1.4,
  fxFail: 3.0,
};

export const OUTFIT_COUNT = 10;
const WALK = 0.9;
const REJECT_SPEED = 1.0;

export function createSimulation({ seed = 7, maxActive = 12, poolSize = 14 } = {}) {
  const rng = mulberry32(seed);
  const drawOutcome = makeBag(rng, [0, 0, 0, 1], (v) => v === 1); // 1 in 4 fails, never two in a row
  const drawOutfit = makeBag(rng, Array.from({ length: OUTFIT_COUNT }, (_, i) => i));
  const listeners = {};

  const agents = [];
  for (let i = 0; i < poolSize; i++) {
    agents.push({
      id: i, active: false, gen: 0, state: ST.POOLED, path: "main",
      s: 0, speed: 0, vMax: WALK, phase: 0, yaw: MAIN_YAW, yawTarget: MAIN_YAW,
      x: L.startX, z: 0, scale: 0, t: 0, fraud: null, outfit: 0, seed: 0,
      maskRaise: 0, still: 0, arrived: false, closedBarrier: false,
    });
  }

  const sim = {
    time: 0,
    timeScale: 1,
    timeScaleTarget: 1,
    maxActive,
    agents,
    line: [], // ids on the main lane, front first
    station: { holder: -1 },
    barrier: { open: 0, target: 0, closeT: -1, alarm: -1 },
    door: { open: 0, target: 0 },
    staff: { mode: "idle", t: 0 },
    scan: { id: -1, phase: null, t: 0, fraud: null },
    stats: { spawned: 0, fraud: 0, passed: 0, rejected: 0 },
    on(type, fn) {
      (listeners[type] = listeners[type] || []).push(fn);
      return () => {
        listeners[type] = listeners[type].filter((f) => f !== fn);
      };
    },
  };

  const emit = (type, payload) => {
    const ls = listeners[type];
    if (ls) for (let i = 0; i < ls.length; i++) ls[i](payload);
  };
  const setState = (a, state) => {
    a.state = state;
    a.t = 0;
  };

  let spawnT = 0.2;
  let acc = 0;

  function trySpawn() {
    let active = 0;
    let free = null;
    for (let i = 0; i < agents.length; i++) {
      if (agents[i].active) active++;
      else if (!free) free = agents[i];
    }
    if (!free || active >= sim.maxActive) return false;
    let waiting = 0;
    for (let i = 0; i < sim.line.length; i++) {
      const st = agents[sim.line[i]].state;
      if (st === ST.SPAWN || st === ST.QUEUE) waiting++;
    }
    if (waiting >= 6) return false;
    const last = sim.line.length ? agents[sim.line[sim.line.length - 1]] : null;
    if (last && last.s < L.gap + 0.2) return false;

    const a = free;
    const fail = drawOutcome() === 1;
    a.active = true;
    a.gen++;
    a.path = "main";
    a.s = 0;
    a.speed = 0;
    a.vMax = WALK * (1 + (rng() * 2 - 1) * 0.08);
    a.phase = rng() * Math.PI * 2;
    a.yaw = a.yawTarget = MAIN_YAW;
    a.x = L.startX;
    a.z = 0;
    a.scale = 0.01;
    a.fraud = fail ? (rng() < 0.6 ? "masker" : "faker") : null;
    a.outfit = fail ? -1 : drawOutfit();
    a.seed = rng() * 100;
    a.maskRaise = 0;
    a.still = 0;
    a.arrived = false;
    a.closedBarrier = false;
    setState(a, ST.SPAWN);
    sim.line.push(a.id);
    sim.stats.spawned++;
    if (fail) sim.stats.fraud++;
    emit("spawn", a);
    return true;
  }

  function move(a, limit, dt) {
    const vT = Math.max(0, Math.min(a.vMax, (limit - a.s) * 3));
    a.speed += (vT - a.speed) * Math.min(1, dt / 0.1);
    const next = a.s + a.speed * dt;
    if (next >= limit) {
      // hard guarantee: never closer than the allowed slot
      if (a.s < limit) a.s = limit;
      a.speed = 0;
    } else {
      a.s = next;
    }
  }

  function tick(dt) {
    sim.time += dt;

    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = trySpawn() ? T.spawnEvery + (rng() * 2 - 1) * T.spawnJitter : 0.25;
    }

    // ---- main lane, processed front to back (single file) ----
    let prev = null;
    let preSeen = false;
    let leaving = false;
    for (let i = 0; i < sim.line.length; i++) {
      const a = agents[sim.line[i]];
      a.t += dt;

      if (a.state === ST.SPAWN) {
        a.scale = Math.min(1, a.t / T.spawnGrow);
        if (a.t >= T.spawnGrow) setState(a, ST.QUEUE);
      }
      if (a.state === ST.QUEUE && !preSeen && sim.station.holder === -1) {
        sim.station.holder = a.id;
        setState(a, ST.APPROACH);
      }

      const pre = a.state === ST.SPAWN || a.state === ST.QUEUE;
      let limit = a.state === ST.PASS ? S_END : S_STOP;
      if (pre) {
        preSeen = true;
        limit = S_STOP - L.gap;
      }
      if (prev) limit = Math.min(limit, prev.s - L.gap);

      if (a.state === ST.SCAN || a.state === ST.DECISION) a.speed = 0;
      else move(a, limit, dt);

      a.x = L.startX + a.s;
      a.z = 0;
      a.yawTarget = MAIN_YAW;

      if (a.state === ST.APPROACH) {
        if (!a.arrived && S_STOP - a.s < 0.02) {
          a.s = S_STOP;
          a.x = L.stopX;
          a.speed = 0;
          a.arrived = true;
          a.t = 0;
        }
        if (a.arrived) {
          a.yawTarget = KIOSK_YAW;
          if (a.t >= T.turn && sim.barrier.open < 0.02) {
            setState(a, ST.SCAN);
            sim.scan.id = a.id;
            sim.scan.phase = "scan";
            sim.scan.t = 0;
            sim.scan.fraud = a.fraud;
            emit("scanStart", a);
          }
        }
      } else if (a.state === ST.SCAN) {
        a.yawTarget = KIOSK_YAW;
        if (a.fraud) a.maskRaise = Math.min(1, a.t / 0.4);
        if (a.t >= T.scan) {
          setState(a, ST.DECISION);
          sim.scan.t = 0;
          if (a.fraud) {
            sim.scan.phase = "fail";
            sim.staff.mode = "raise";
            sim.staff.t = 0;
            sim.barrier.alarm = 0;
            sim.stats.rejected++;
            emit("fail", a);
          } else {
            sim.scan.phase = "pass";
            sim.barrier.target = 1;
            sim.barrier.closeT = -1;
            sim.stats.passed++;
            emit("pass", a);
          }
        }
      } else if (a.state === ST.DECISION) {
        if (a.fraud) {
          a.yawTarget = KIOSK_YAW;
          if (a.t >= T.failHold) {
            setState(a, ST.REJECT);
            a.path = "reject";
            a.s = 0;
            a.speed = 0;
            leaving = true;
          }
        } else if (a.t >= T.passHold) {
          setState(a, ST.PASS);
        }
      } else if (a.state === ST.PASS) {
        if (sim.station.holder === a.id && a.s > S_STOP + L.gap) sim.station.holder = -1;
        if (!a.closedBarrier && a.s > S_BARRIER_CLOSE) {
          a.closedBarrier = true;
          sim.barrier.closeT = 0.6;
          emit("gatePassed", a);
        }
        if (a.s >= S_END - 0.02) {
          setState(a, ST.EXIT);
          leaving = true;
          emit("exit", a);
        }
      }

      if (a.path === "main" && a.state !== ST.EXIT) prev = a;
    }
    if (leaving) {
      sim.line = sim.line.filter((id) => {
        const a = agents[id];
        return a.path === "main" && a.state !== ST.EXIT;
      });
    }

    // ---- reject lane + dissolving agents ----
    sim.door.target = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (!a.active) continue;
      if (a.state === ST.REJECT) {
        a.t += dt;
        a.speed += (REJECT_SPEED - a.speed) * Math.min(1, dt / 0.15);
        a.s = Math.min(REJECT_LEN, a.s + a.speed * dt);
        sampleReject(a.s, a);
        a.maskRaise = Math.max(0, a.maskRaise - dt * 1.2);
        if (sim.station.holder === a.id && a.s > 1.2) sim.station.holder = -1;
        if (REJECT_LEN - a.s < 2.6) sim.door.target = 1;
        if (a.s >= REJECT_LEN) {
          setState(a, ST.EXIT);
          emit("exit", a);
        }
      } else if (a.state === ST.EXIT) {
        a.t += dt; // dissolving agents are no longer in the line, so they are timed here
        if (a.path === "reject") sim.door.target = 1;
        a.speed = 0;
        a.scale = Math.max(0.01, 1 - a.t / T.exit);
        if (a.t >= T.exit) {
          if (a.path === "reject") sim.staff.mode = "idle";
          a.active = false;
          a.state = ST.POOLED;
          a.scale = 0;
          continue;
        }
      }

      // shared per-agent upkeep
      let d = a.yawTarget - a.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const maxTurn = 6 * dt;
      a.yaw += Math.max(-maxTurn, Math.min(maxTurn, d));
      a.phase += dt * a.speed * 5.5;
      a.still = a.speed < 0.02 ? a.still + dt : 0;
    }

    // ---- station props ----
    const b = sim.barrier;
    if (b.closeT >= 0) {
      b.closeT -= dt;
      if (b.closeT < 0) b.target = 0;
    }
    const bd = b.target - b.open;
    b.open += Math.max(-dt / 0.4, Math.min(dt / 0.4, bd));
    if (b.alarm >= 0) {
      b.alarm += dt;
      if (b.alarm > 1.5) b.alarm = -1;
    }
    const dd = sim.door.target - sim.door.open;
    sim.door.open += Math.max(-dt / 0.5, Math.min(dt / 0.5, dd));

    sim.staff.t += dt;
    if (sim.staff.mode === "raise" && sim.staff.t > 1.5) {
      sim.staff.mode = "point";
      sim.staff.t = 0;
    }

    const sc = sim.scan;
    if (sc.phase) {
      sc.t += dt;
      if ((sc.phase === "pass" && sc.t > T.fxPass) || (sc.phase === "fail" && sc.t > T.fxFail)) {
        sc.phase = null;
        sc.id = -1;
      }
    }
  }

  sim.tick = tick;
  // Advance by real time; fixed-step accumulator with an eased global time scale.
  sim.step = (dtReal) => {
    const dt = Math.min(0.1, Math.max(0, dtReal));
    sim.timeScale += (sim.timeScaleTarget - sim.timeScale) * Math.min(1, dt * 6);
    if (Math.abs(sim.timeScaleTarget - sim.timeScale) < 0.002) sim.timeScale = sim.timeScaleTarget;
    acc += dt * sim.timeScale;
    let n = 0;
    while (acc >= T.step && n < 8) {
      tick(T.step);
      acc -= T.step;
      n++;
    }
    if (n === 8) acc = 0;
  };

  return sim;
}
