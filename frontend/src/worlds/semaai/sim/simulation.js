// Semaai, The Supply Road: pure simulation. No three.js, no DOM.
// Fixed timestep (1/60 s) with an accumulator, seeded RNG, a Director that schedules needs,
// and one small state machine per actor (written as generator scripts, advanced once per
// step). Rendering only reads this state.
//
// Collision guarantees come from the layout, not from luck:
//  - the owner never leaves the shop, the runner (W1) owns the stack lane, the loader (W2)
//    owns the dock apron, the driver owns the stretch of sidewalk between truck and shop;
//  - farmers share the sidewalk lanes, so walking is serialised per side (NORTH / SOUTHX tokens), and
//    every standing spot (serve, chat, work) is a single-occupancy reservation taken before
//    the walk starts. Nobody ever holds the token while waiting for something else.
//  - the crossing is a lock shared with the truck (see crossingSafe / drive).
import { L, NEED_TYPES, CRATE_COUNT } from "./layout";
import { T } from "./timings";

const DT = T.step;
const TAU = Math.PI * 2;
export const AGENT_RADIUS = 0.35;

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

const P = (x, z) => ({ x, z });
const yawTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
const NORTH = Math.PI; // figures face +Z at yaw 0
const SOUTH = 0;

// lite = the LOW quality tier: 2 farmers, the owner, 1 picker and the driver, 2 active plots.
export function createSimulation({ seed = 20250215, lite = false } = {}) {
  const rng = mulberry32(seed);
  const rand = (a, b) => a + (b - a) * rng();
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const listeners = new Map();

  const sim = {
    time: 0,
    steps: 0,
    timeScale: 1,
    timeScaleTarget: 1,
    acc: 0,
    payLater: true,
    agents: [],
    crates: [],
    plots: L.plots.map((p, i) => ({ id: i, state: "HEALTHY", t: 0, need: null })),
    needs: [], // active needs
    history: [], // finished needs (kept small)
    orders: [],
    res: {}, // reservation name -> agent id
    phone: { mode: "idle", type: 0, t: 0 },
    ledger: { pulse: -10, hourglass: -10 },
    slotGlow: [-10, -10, -10],
    truck: {
      x: L.DOCK_STOP, z: L.road.laneZ, speed: 0, dir: 1, state: "IDLE", scale: 1, dist: 0,
      loaded: false, unloaded: false, lights: false, blink: false, bed: [null, null, null, null, null, null],
    },
    stats: { needsStarted: 0, loops: 0, watchdog: 0, separations: 0, resConflicts: 0, minPair: Infinity, minTruckWalker: Infinity },
    director: {},
    on(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
      return () => listeners.get(type).delete(fn);
    },
  };

  const emit = (type, need, extra) => {
    if (need) need.events.push(type);
    const set = listeners.get(type);
    if (set) set.forEach((fn) => fn(need, extra));
    const all = listeners.get("*");
    if (all) all.forEach((fn) => fn(type, need, extra));
  };

  // ---------- reservations ----------
  const free = (name) => sim.res[name] == null;
  const take = (name, a) => {
    if (sim.res[name] != null && sim.res[name] !== a.id) sim.stats.resConflicts++;
    sim.res[name] = a.id;
  };
  const release = (name, a) => {
    if (sim.res[name] === a.id) sim.res[name] = null;
  };

  // ---------- crates (12 pooled, 4 per colour, never created or destroyed) ----------
  // loc.at: "wh" (warehouse stack) | "inbound" (supplier pile) | "hand" | "bed" | "shelf"
  for (let i = 0; i < CRATE_COUNT; i++) sim.crates.push({ id: i, color: i % 3, loc: { at: "wh" } });
  const cratesAt = (at, color) => sim.crates.filter((c) => c.loc.at === at && (color == null || c.color === color));
  const shelfCount = (color) => cratesAt("shelf", color).length;
  sim.shelfCount = shelfCount;
  sim.count = (at, color) => cratesAt(at, color).length;

  // ---------- agents ----------
  const makeAgent = (kind, name, x, z, vmax, yaw = 0) => {
    const a = {
      id: sim.agents.length, kind, name, x, z, yaw, yawT: yaw,
      speed: 0, vmax: vmax * (1 + (rng() * 2 - 1) * T.speedJitter), phase: rng() * TAU,
      pose: "IDLE", poseT: 0, state: "IDLE", carry: null, seated: false, ring: -10,
      moving: false, stall: 0, seed: rng() * 100, script: null,
    };
    sim.agents.push(a);
    return a;
  };
  const farmers = (lite ? L.FARMERS.slice(0, 2).map((f) => ({ ...f, startChat: undefined })) : L.FARMERS).map((f, i) => {
    const a = makeAgent("farmer", `F${i + 1}`, f.x, f.z, T.farmerSpeed, SOUTH);
    a.home = P(f.x, f.z);
    a.plot = f.plot;
    a.atHome = f.startChat == null;
    a.errand = null;
    a.startChat = f.startChat;
    if (f.startChat != null) {
      a.x = L.CHAT[f.startChat].x;
      a.z = L.CHAT[f.startChat].z;
    }
    return a;
  });
  const owner = makeAgent("owner", "OWNER", L.OWNER_COUNTER.x, L.OWNER_COUNTER.z, T.ownerSpeed, SOUTH);
  owner.jobs = [];
  const w1 = lite ? null : makeAgent("picker", "W1", L.W1_HOME.x, L.W1_HOME.z, T.workerSpeed, Math.PI / 2);
  const w2 = makeAgent("picker", "W2", L.W2_HOME.x, L.W2_HOME.z, T.workerSpeed, SOUTH);
  const driver = makeAgent("driver", "DRIVER", L.DOCK_STOP + L.truck.cabX, L.road.laneZ, T.driverSpeed, Math.PI / 2);
  driver.seated = true;
  driver.pose = "SIT_DRIVE";
  const truck = sim.truck;

  // ---------- script helpers (generators; one `yield` = one fixed step) ----------
  const setPose = (a, pose) => {
    if (a.pose !== pose) {
      a.pose = pose;
      a.poseT = 0;
    }
  };
  function* wait(a, secs, pose) {
    if (pose) setPose(a, pose);
    let t = 0;
    while (t < secs) {
      yield;
      t += DT;
    }
  }
  // waits, but returns early (true) as soon as `stop()` says so
  function* waitUnless(a, secs, pose, stop) {
    setPose(a, pose);
    let t = 0;
    while (t < secs) {
      if (stop()) return true;
      yield;
      t += DT;
    }
    return false;
  }
  function* until(a, cond, pose) {
    if (pose) setPose(a, pose);
    while (!cond()) yield;
  }
  // walk along a polyline; arc-length position, speed eased in and out, no foot sliding
  function* walk(a, pts, vmax = a.vmax) {
    const line = [P(a.x, a.z), ...pts];
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
    const total = cum[cum.length - 1];
    if (total < 1e-4) return;
    setPose(a, a.carry && a.carry.heavy ? "CARRY" : "WALK");
    a.moving = true;
    a.stall = 0;
    let s = 0;
    let seg = 1;
    while (s < total - 1e-4) {
      const want = Math.min(vmax, Math.sqrt(2 * 3.4 * (total - s)) + 0.04); // eases to a stop in about 0.25 s
      a.speed += Math.max(-4 * DT, Math.min(4 * DT, want - a.speed));
      const before = s;
      s = Math.min(total, s + a.speed * DT);
      while (seg < line.length - 1 && cum[seg] < s) seg++;
      const k = (s - cum[seg - 1]) / Math.max(1e-6, cum[seg] - cum[seg - 1]);
      const p0 = line[seg - 1];
      const p1 = line[seg];
      a.x = p0.x + (p1.x - p0.x) * k;
      a.z = p0.z + (p1.z - p0.z) * k;
      a.yawT = yawTo(p0.x, p0.z, p1.x, p1.z);
      a.phase += a.speed * DT * 5.5; // the walk cycle is driven by distance travelled
      // stuck watchdog (must never fire: every walk here is unobstructed by construction)
      a.stall = s - before < 1e-5 ? a.stall + DT : 0;
      if (a.stall > T.stuckReplan) {
        sim.stats.watchdog++;
        a.stall = 0;
      }
      yield;
    }
    a.speed = 0;
    a.moving = false;
  }
  const face = (a, x, z) => {
    a.yawT = yawTo(a.x, a.z, x, z);
  };

  // ---------- crossing lock (shared by walkers and the truck) ----------
  const ZONE0 = L.STOP_LINE - 1.6; // past this point a moving truck can no longer stop at the line
  const ZONE1 = L.crossingX + 3.0;
  const crossingSafe = () => !(truck.speed > 0.02 && truck.dir > 0 && truck.x > ZONE0 && truck.x < ZONE1) && free("CROSSING");

  // ---------- farmers ----------
  const N = L.NORTH_Z;
  const S = L.SOUTH_Z;
  const CX = L.crossingX;
  // one trip between a south point (home) and a north point; holds the crossing only while on it
  function* crossNorth(f, to) {
    yield* walk(f, [P(f.home.x, S), P(CX, S)]);
    yield* until(f, crossingSafe, "IDLE");
    take("CROSSING", f);
    yield* walk(f, [P(CX, N)]);
    release("CROSSING", f);
    release("SOUTHX", f); // the south side is free again as soon as we are across
    yield* walk(f, northLeg(to));
  }
  function* crossSouth(f, onLeftNorth) {
    yield* walk(f, [P(f.x, N), P(CX, N)]);
    yield* until(f, crossingSafe, "IDLE");
    take("CROSSING", f);
    yield* walk(f, [P(CX, N + 0.8)]);
    release("NORTH", f); // clear of the north sidewalk lane
    if (onLeftNorth) onLeftNorth();
    yield* walk(f, [P(CX, S)]);
    release("CROSSING", f);
    yield* walk(f, [P(f.home.x, S), f.home]);
    f.yawT = SOUTH; // face the plot
  }
  // Two walking tokens keep farmers from ever meeting on a lane: NORTH (north sidewalk and the
  // chat spots) and SOUTHX (south sidewalk + crossing). A trip that needs both takes both at once.
  const bothFree = () => free("NORTH") && free("SOUTHX");
  const takeBoth = (f) => {
    take("NORTH", f);
    take("SOUTHX", f);
  };
  let errandsWaiting = 0; // errands go before ambient strolls
  const northLeg = (to) => (Math.abs(to.z - N) < 1e-3 ? [to] : [P(to.x, N), to]);

  const freeChat = () => L.CHAT.findIndex((_, i) => free(`CHAT${i}`));
  const chatting = () => farmers.filter((f) => f.ambientChat).length;
  const chatFace = (f) => face(f, 8.3, -3.05); // the middle of the group

  function* chatStay(f, idx, secs) {
    chatFace(f);
    yield* wait(f, secs, "CHAT");
    yield* until(f, () => bothFree() && errandsWaiting === 0, "CHAT");
    takeBoth(f);
    release(`CHAT${idx}`, f);
    yield* crossSouth(f);
    release("SOUTHX", f);
    f.ambientChat = false;
    f.atHome = true;
  }

  const ITEM_SHOWN = ["soil", "leaf", "emptySack"]; // what the farmer shows the owner
  const ITEM_PRODUCT = ["bag", "bottle", "sack"]; // what the owner hands over
  const APPLY_POSE = ["SCATTER", "SPRAY", "PLANT"];

  function* errand(f, need) {
    const plot = sim.plots[need.plot];
    f.state = "NOTICE";
    f.atHome = false;
    emit("NOTICE", need);
    yield* wait(f, T.notice, "NOTICE");
    f.carry = { item: ITEM_SHOWN[need.type] };
    f.ring = sim.time;
    yield* wait(f, T.needRing, "IDLE");

    f.state = "WAIT_HOLD";
    errandsWaiting++;
    // a farmer whose order is already on the shelf goes first
    const readyFirst = () => !sim.needs.some((n) => n !== need && n.restocked && !n.handed);
    yield* until(f, () => bothFree() && free("SHOP") && readyFirst(), "IDLE");
    errandsWaiting--;
    takeBoth(f);
    take("SHOP", f);
    const serve = L.SERVE[need.id % 2];
    need.serve = serve;
    f.state = "WALK_TO_SHOP";
    yield* crossNorth(f, serve);
    release("NORTH", f);
    f.yawT = NORTH;

    f.state = "SERVE";
    owner.jobs.push({ kind: "consult", need });
    yield* until(f, () => need.consulted, "HOLD_OUT");

    if (!need.direct) {
      // the shelf was empty: step back to the roadside group until the delivery is on the shelf
      f.state = "WAIT_FOR_STOCK";
      let spot = -1;
      yield* until(f, () => free("NORTH") && (spot = freeChat()) >= 0, "IDLE");
      take("NORTH", f);
      take(`CHAT${spot}`, f);
      yield* walk(f, northLeg(L.CHAT[spot]));
      release("SHOP", f); // only once the serve spot is really empty
      release("NORTH", f);
      chatFace(f);
      yield* until(f, () => need.restocked && free("NORTH") && free("SHOP"), "CHAT");
      take("NORTH", f);
      take("SHOP", f);
      release(`CHAT${spot}`, f);
      yield* walk(f, [P(f.x, N), serve]);
      release("NORTH", f);
      f.yawT = NORTH;
      owner.jobs.push({ kind: "handover", need });
    }
    f.state = "COLLECT";
    yield* until(f, () => need.handed, "RECEIVE");
    f.carry = { item: ITEM_PRODUCT[need.type] };

    f.state = "WALK_BACK";
    yield* until(f, bothFree, "IDLE");
    takeBoth(f);
    yield* crossSouth(f, () => release("SHOP", f)); // the shop front is free once we are on the crossing
    release("SOUTHX", f);

    f.state = "APPLY";
    emit("APPLY", need);
    yield* wait(f, T.apply, APPLY_POSE[need.type]);
    f.carry = null;
    plot.state = "RECOVER";
    plot.t = 0;
    emit("RECOVER", need);

    f.state = "CELEBRATE";
    yield* wait(f, T.celebrate, "CHEER");
    f.errand = null;
    f.atHome = true;
  }

  function* farmerMain(f) {
    if (f.startChat != null) {
      // F2 and F3 open the scene chatting by the roadside, like the reference image
      f.ambientChat = true;
      take(`CHAT${f.startChat}`, f);
      yield* chatStay(f, f.startChat, rand(5, 9) + f.startChat * 4);
    }
    const busy = () => !!f.errand;
    for (;;) {
      if (f.errand) {
        yield* errand(f, f.errand);
        continue;
      }
      f.state = "WORK";
      f.yawT = SOUTH;
      const spot = freeChat();
      const plotBusy = sim.plots[f.plot].state !== "HEALTHY";
      if (!plotBusy && sim.needs.length === 0 && dir.nextAt - sim.time > 20 && chatting() === 0 && bothFree() && spot >= 0 && rng() < 0.2) {
        // stroll over for a roadside chat, then come back
        f.ambientChat = true;
        f.atHome = false;
        f.state = "CHAT_TRIP";
        takeBoth(f);
        take(`CHAT${spot}`, f);
        yield* crossNorth(f, L.CHAT[spot]);
        release("NORTH", f);
        yield* chatStay(f, spot, rand(T.chat[0], T.chat[1]));
        continue;
      }
      const act = pick(["HOE", "PLANT", "WATER", "WEED"]);
      if (yield* waitUnless(f, T.work[act], act, busy)) continue;
      if (rng() < 0.35) yield* waitUnless(f, T.rest, "REST_DRINK", busy);
    }
  }

  // ---------- shop owner ----------
  const shelfSpot = (i) => P(L.shelfX[i], L.OWNER_SHELF_Z);
  function* ownerTo(p) {
    yield* walk(owner, [p]);
  }
  const shelfCrate = (color) => cratesAt("shelf", color)[0];

  function* handOver(need) {
    owner.state = "HAND_OVER";
    yield* ownerTo(shelfSpot(need.type));
    owner.yawT = NORTH;
    yield* wait(owner, T.place, "ARRANGE");
    const c = shelfCrate(need.type);
    c.loc = { at: "inbound" }; // one crate sold: the supplier side will refill the warehouse
    owner.carry = { item: ITEM_PRODUCT[need.type] };
    yield* ownerTo(P(need.serve.x, L.OWNER_Z));
    owner.yawT = SOUTH;
    yield* wait(owner, T.collect, "HANDOFF");
    owner.carry = null;
    need.handed = true;
    emit("HAND_OVER", need);
  }

  function* consult(need) {
    owner.state = "SERVE_FARMER";
    yield* ownerTo(P(need.serve.x, L.OWNER_Z));
    owner.yawT = SOUTH;
    emit("CONSULT", need);
    yield* wait(owner, T.consult - T.checkApp - 1.2, "LEAN");
    owner.state = "CHECK_APP";
    yield* ownerTo(L.OWNER_COUNTER);
    owner.yawT = SOUTH;
    sim.phone = { mode: "advice", type: need.type, t: sim.time }; // Klinik: bug, arrow, product
    emit("CHECK_APP", need);
    yield* wait(owner, T.checkApp + 1.2, "TAP_PHONE");
    if (shelfCount(need.type) > 0) {
      need.direct = true;
      need.consulted = true;
      yield* handOver(need);
      return;
    }
    owner.state = "ORDER_IN_APP";
    sim.phone = { mode: "order", type: need.type, t: sim.time };
    yield* wait(owner, T.orderTap, "TAP_PHONE");
    emit("ORDER", need);
    sim.orders.push({ need, type: need.type, at: sim.time + T.orderBeam, started: false });
    need.consulted = true;
    owner.state = "WAIT_DELIVERY";
  }

  function* receive(order) {
    const need = order.need;
    owner.state = "RECEIVE_DELIVERY";
    for (let k = 0; k < 2; k++) {
      yield* ownerTo(L.HANDOFF_IN);
      face(owner, L.HANDOFF_OUT.x, L.HANDOFF_OUT.z);
      owner.ready = true;
      yield* until(owner, () => driver.atHandoff && driver.carry, "IDLE");
      setPose(driver, "HANDOFF");
      yield* wait(owner, T.handoff, "HANDOFF");
      const crate = sim.crates[driver.carry.crate];
      crate.loc = { at: "hand", agent: owner.id };
      owner.carry = { crate: crate.id, heavy: true };
      driver.carry = null;
      driver.atHandoff = false;
      owner.ready = false;
      if (k === 0) emit("DELIVER", need);
      owner.state = "RESTOCK_SHELF";
      yield* ownerTo(shelfSpot(order.type));
      owner.yawT = NORTH;
      yield* wait(owner, T.place, "PLACE");
      crate.loc = { at: "shelf", slot: order.type };
      owner.carry = null;
      sim.slotGlow[order.type] = sim.time;
    }
    emit("RESTOCK", need);
    owner.state = "LEDGER";
    yield* ownerTo(L.OWNER_LEDGER);
    owner.yawT = SOUTH;
    sim.ledger.pulse = sim.time;
    if (sim.payLater) sim.ledger.hourglass = sim.time;
    else sim.phone = { mode: "paid", type: order.type, t: sim.time };
    yield* wait(owner, T.ledger, sim.payLater ? "WRITE" : "TAP_PHONE");
    emit("LEDGER", need, { payLater: sim.payLater });
    need.restocked = true;
    yield* wait(owner, T.wave, "WAVE"); // calls the waiting farmer back
  }

  function* ownerMain() {
    const pending = () => owner.jobs.length > 0;
    const rank = { receive: 0, handover: 1, consult: 2 };
    for (;;) {
      if (owner.jobs.length) {
        owner.jobs.sort((a, b) => rank[a.kind] - rank[b.kind]);
        const job = owner.jobs.shift();
        if (job.kind === "consult") yield* consult(job.need);
        else if (job.kind === "handover") yield* handOver(job.need);
        else yield* receive(job.order);
        continue;
      }
      owner.state = sim.orders.length ? "WAIT_DELIVERY" : "AMBIENT";
      const r = rng();
      if (r < 0.28) {
        yield* ownerTo(shelfSpot(Math.floor(rng() * 3)));
        owner.yawT = NORTH;
        yield* waitUnless(owner, 2.6, "ARRANGE", pending);
      } else if (r < 0.5) {
        yield* ownerTo(P(rand(1.8, 4.6), L.OWNER_Z));
        owner.yawT = SOUTH;
        yield* waitUnless(owner, 2.4, "WIPE", pending);
      } else if (r < 0.68) {
        yield* ownerTo(L.OWNER_LEDGER);
        owner.yawT = SOUTH;
        yield* waitUnless(owner, 2.5, "WRITE", pending);
      } else if (r < 0.86) {
        yield* ownerTo(L.OWNER_COUNTER);
        owner.yawT = SOUTH;
        yield* waitUnless(owner, 1.8, "TAP_PHONE", pending);
      } else {
        yield* ownerTo(L.OWNER_COUNTER);
        face(owner, -4, -0.8); // glances down the road, toward the warehouse
        yield* waitUnless(owner, 1.6, "IDLE", pending);
      }
    }
  }

  // ---------- warehouse crew ----------
  const activeOrder = () => sim.orders.find((o) => o.started && !o.loadedAll);
  const orderDue = () => !!activeOrder();

  function* w1Main() {
    for (;;) {
      const order = activeOrder();
      if (order && order.runner < 2) {
        // PICK: fetch the ordered colour from its stack (or straight from the inbound pile)
        w1.state = "PICK";
        const fromStack = cratesAt("wh", order.type)[0];
        const crate = fromStack || cratesAt("inbound", order.type)[0];
        yield* walk(w1, [fromStack ? L.PICK[order.type] : L.INBOUND_SPOT]);
        w1.yawT = -Math.PI / 2; // the stacks are on the west side of the lane
        if (order.type === 2 && fromStack) w1.yawT = Math.PI / 2;
        yield* wait(w1, T.lift, "LIFT");
        crate.loc = { at: "hand", agent: w1.id };
        w1.carry = { crate: crate.id, heavy: true };
        if (order.runner === 0) emit("PICK", order.need);
        w1.state = "CARRY_TO_TRUCK";
        yield* walk(w1, [L.PASS_POINT]);
        face(w1, L.LOAD_POINT.x, L.LOAD_POINT.z);
        yield* until(w1, () => w2.ready && !w2.carry, "CARRY");
        setPose(w2, "HANDOFF");
        yield* wait(w1, T.handoff, "HANDOFF");
        crate.loc = { at: "hand", agent: w2.id };
        w2.carry = { crate: crate.id, heavy: true };
        w1.carry = null;
        order.runner++;
        continue;
      }
      // ambient: refill the stacks from the supplier inbound pile, restack, short break
      w1.state = "AMBIENT";
      const inbound = cratesAt("inbound")[0];
      const r = rng();
      if (inbound && r < 0.75) {
        yield* walk(w1, [L.INBOUND_SPOT]);
        w1.yawT = -Math.PI / 2;
        yield* wait(w1, T.lift, "LIFT");
        inbound.loc = { at: "hand", agent: w1.id };
        w1.carry = { crate: inbound.id, heavy: true };
        yield* walk(w1, [L.PICK[inbound.color]]);
        w1.yawT = inbound.color === 2 ? Math.PI / 2 : -Math.PI / 2;
        yield* wait(w1, T.place, "PLACE");
        inbound.loc = { at: "wh" };
        w1.carry = null;
      } else if (r < 0.6) {
        const a = Math.floor(rng() * 3);
        yield* walk(w1, [L.PICK[a]]);
        w1.yawT = a === 2 ? Math.PI / 2 : -Math.PI / 2;
        if (yield* waitUnless(w1, 2.2, "RESTACK", orderDue)) continue;
      } else {
        yield* walk(w1, [L.PASS_POINT]);
        face(w1, L.LOAD_POINT.x, L.LOAD_POINT.z);
        if (yield* waitUnless(w1, rand(2, 3.5), "CHAT", orderDue)) continue;
      }
    }
  }

  function* w2Main() {
    for (;;) {
      const order = activeOrder();
      if (order) {
        w2.state = "LOAD";
        yield* walk(w2, [L.LOAD_POINT]);
        while (order.loaded < 2) {
          if (lite) {
            // the single picker fetches each crate from the stack lane himself
            w2.state = "PICK";
            const fromStack = cratesAt("wh", order.type)[0];
            const crate = fromStack || cratesAt("inbound", order.type)[0];
            yield* walk(w2, [L.PASS_POINT, fromStack ? L.PICK[order.type] : L.INBOUND_SPOT]);
            w2.yawT = order.type === 2 && fromStack ? Math.PI / 2 : -Math.PI / 2;
            yield* wait(w2, T.lift, "LIFT");
            crate.loc = { at: "hand", agent: w2.id };
            w2.carry = { crate: crate.id, heavy: true };
            if (order.loaded === 0) emit("PICK", order.need);
            w2.state = "LOAD";
            yield* walk(w2, [L.PASS_POINT, L.LOAD_POINT]);
          } else {
            face(w2, L.PASS_POINT.x, L.PASS_POINT.z);
            w2.ready = true;
            yield* until(w2, () => !!w2.carry, "IDLE");
            w2.ready = false;
          }
          yield* wait(w2, 0.2, "CARRY");
          face(w2, truck.x - L.truck.len / 2, truck.z); // the rear gate
          yield* wait(w2, T.handoff, "HANDOFF");
          const crate = sim.crates[w2.carry.crate];
          const slot = truck.bed.indexOf(null);
          truck.bed[slot] = crate.id;
          crate.loc = { at: "bed", slot };
          w2.carry = null;
          order.loaded++;
          emit("THUD", order.need);
        }
        emit("LOAD", order.need);
        yield* wait(w2, T.slap, "SLAP"); // two slaps on the truck side: "go"
        order.loadedAll = true;
        truck.order = order;
        truck.loaded = true;
        continue;
      }
      // ambient: carry a sack from the apron pile into the warehouse door
      w2.state = "AMBIENT";
      const r = rng();
      if (r < 0.55) {
        yield* walk(w2, [L.SACK_SPOT]);
        w2.yawT = -Math.PI / 2;
        if (yield* waitUnless(w2, T.lift, "LIFT", orderDue)) continue;
        w2.carry = { item: "sack", heavy: true };
        yield* walk(w2, [L.DOOR_SPOT]);
        w2.yawT = NORTH;
        yield* wait(w2, T.place, "PLACE");
        w2.carry = null;
      } else if (r < 0.8) {
        yield* walk(w2, [L.W2_HOME]);
        w2.yawT = SOUTH;
        if (yield* waitUnless(w2, rand(2, 4), "IDLE", orderDue)) continue;
      } else {
        yield* walk(w2, [L.LOAD_POINT]);
        face(w2, L.PASS_POINT.x, L.PASS_POINT.z);
        if (yield* waitUnless(w2, rand(2, 3.5), "CHAT", orderDue)) continue;
      }
    }
  }

  // ---------- truck + driver ----------
  function* drive(target, { vmax = T.truckCruise, crossing = false } = {}) {
    truck.dir = target >= truck.x ? 1 : -1;
    for (;;) {
      let goal = target;
      if (crossing && truck.dir > 0 && truck.x <= L.STOP_LINE + 1e-6 && !free("CROSSING")) goal = L.STOP_LINE;
      const dist = (goal - truck.x) * truck.dir;
      if (goal === target && dist < 0.004 && truck.speed < 0.08) break;
      const want = dist <= 0 ? 0 : Math.min(vmax, Math.sqrt(2 * T.truckBrake * dist));
      truck.speed += Math.max(-T.truckBrake * 1.5 * DT, Math.min(T.truckAccel * DT, want - truck.speed));
      truck.speed = Math.max(0, truck.speed);
      const d = Math.min(Math.max(0, dist), truck.speed * DT);
      truck.x += d * truck.dir;
      truck.dist += d * truck.dir;
      yield;
    }
    truck.x = target;
    truck.speed = 0;
  }
  const seatDriver = () => {
    driver.x = truck.x + L.truck.cabX;
    driver.z = truck.z;
    driver.yaw = driver.yawT = Math.PI / 2;
  };

  function* unload(order) {
    // the driver steps out of the cab, carries two crates to the shop, and climbs back in
    const door = P(truck.x + L.CAB_OUT_DX, -1.9);
    driver.seated = false;
    driver.state = "UNLOAD";
    setPose(driver, "STEP_OUT");
    const x0 = driver.x;
    const z0 = driver.z;
    for (let t = 0; t < T.driverExit; t += DT) {
      const k = Math.min(1, (t + DT) / T.driverExit);
      driver.x = x0 + (door.x - x0) * k;
      driver.z = z0 + (door.z - z0) * k;
      driver.yawT = NORTH;
      yield;
    }
    for (let k = 0; k < 2; k++) {
      yield* walk(driver, [L.UNLOAD_POINT]);
      face(driver, truck.x - L.truck.len / 2, truck.z);
      yield* wait(driver, T.lift, "LIFT");
      const slot = truck.bed.findIndex((id) => id != null);
      const crate = sim.crates[truck.bed[slot]];
      truck.bed[slot] = null;
      crate.loc = { at: "hand", agent: driver.id };
      driver.carry = { crate: crate.id, heavy: true };
      yield* walk(driver, [P(L.HANDOFF_OUT.x, -1.9), L.HANDOFF_OUT]);
      face(driver, L.HANDOFF_IN.x, L.HANDOFF_IN.z);
      driver.atHandoff = true;
      yield* until(driver, () => !driver.carry, "CARRY");
      yield* wait(driver, 0.25, "IDLE");
      yield* walk(driver, [P(L.HANDOFF_OUT.x, -1.9)]);
    }
    yield* walk(driver, [door]);
    setPose(driver, "STEP_IN");
    const cab = P(truck.x + L.truck.cabX, truck.z);
    for (let t = 0; t < T.driverEnter; t += DT) {
      const k = Math.min(1, (t + DT) / T.driverEnter);
      driver.x = door.x + (cab.x - door.x) * k;
      driver.z = door.z + (cab.z - door.z) * k;
      yield;
    }
    driver.seated = true;
    driver.state = "DRIVE";
    setPose(driver, "SIT_DRIVE");
    order.delivered = true;
  }

  function* truckMain() {
    for (;;) {
      truck.state = "IDLE";
      truck.lights = false;
      yield* until(driver, () => truck.loaded);
      truck.loaded = false;
      const order = truck.order;
      truck.state = "DRIVE";
      truck.lights = true;
      emit("DEPART", order.need);
      yield* drive(L.SHOP_STOP);
      truck.state = "UNLOAD";
      emit("ARRIVE", order.need);
      owner.jobs.push({ kind: "receive", order });
      yield* unload(order);
      sim.orders.splice(sim.orders.indexOf(order), 1);
      truck.state = "EXIT";
      yield* drive(L.EXIT_X, { crossing: true });
      truck.state = "DISSOLVE"; // sinks and shrinks at the platform edge, then comes back from the west
      emit("DUST", null, { x: truck.x });
      for (let t = 0; t < T.truckDissolve; t += DT) {
        truck.scale = Math.max(0, 1 - (t + DT) / T.truckDissolve);
        yield;
      }
      truck.state = "AWAY";
      yield* wait(driver, T.truckAway);
      truck.x = L.ENTER_X;
      truck.state = "APPEAR";
      emit("DUST", null, { x: truck.x });
      for (let t = 0; t < T.truckDissolve; t += DT) {
        truck.scale = Math.min(1, (t + DT) / T.truckDissolve);
        yield;
      }
      truck.scale = 1;
      truck.state = "RETURN";
      yield* drive(L.REVERSE_FROM);
      truck.state = "REVERSE_IN"; // slow, with the lights blinking and a soft beeper
      truck.blink = true;
      emit("REVERSE");
      yield* drive(L.DOCK_STOP, { vmax: T.truckReverse });
      truck.dir = 1;
      truck.blink = false;
    }
  }

  // ---------- director ----------
  const dir = { nextAt: T.firstNeed, lastType: -1, lastPlot: -1, bag: [], forced: null, needId: 0 };
  const drawType = () => {
    if (!dir.bag.length) {
      dir.bag = [0, 1, 2];
      for (let i = 2; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [dir.bag[i], dir.bag[j]] = [dir.bag[j], dir.bag[i]];
      }
      if (dir.bag[dir.bag.length - 1] === dir.lastType) dir.bag.reverse(); // never the same type twice in a row
    }
    return dir.bag.pop();
  };
  const farmerFor = (plot) => farmers.find((f) => f.plot === plot && f.atHome && !f.errand);
  const plotOk = (i) => sim.plots[i].state === "HEALTHY" && i !== dir.lastPlot && !!farmerFor(i);

  // the very first need of a session meets an empty shelf, so the order loop shows in the first minute
  const firstType = drawType();
  dir.bag.push(firstType);
  sim.crates.forEach((c) => {
    const firstOfColour = c.id < 3;
    if (firstOfColour && c.color !== firstType) c.loc = { at: "shelf", slot: c.color };
  });

  const startNeed = (type, plotIndex) => {
    const f = farmerFor(plotIndex);
    const need = { id: dir.needId++, type, typeName: NEED_TYPES[type], plot: plotIndex, farmer: f.id, events: [], startedAt: sim.time, direct: false };
    const plot = sim.plots[plotIndex];
    plot.state = ["NEED_SOIL", "NEED_PEST", "NEED_SEED"][type];
    plot.t = 0;
    plot.need = need;
    sim.needs.push(need);
    sim.stats.needsStarted++;
    dir.lastType = type;
    dir.lastPlot = plotIndex;
    f.errand = need;
    emit("NEED", need);
    return need;
  };

  const directorStep = () => {
    if (sim.time < dir.nextAt && !dir.forced) return;
    if (sim.needs.length >= T.maxActiveNeeds) return;
    let type;
    let plotIndex = -1;
    if (dir.forced) {
      type = dir.forced.type; // a visitor's pick is honoured as asked
      if (dir.forced.plot != null && plotOk(dir.forced.plot)) plotIndex = dir.forced.plot;
    }
    if (plotIndex < 0) {
      const ok = [0, 1, 2].filter(plotOk);
      if (!ok.length) return; // try again on the next step
      plotIndex = ok[Math.floor(rng() * ok.length)];
    }
    if (type == null) type = drawType();
    else dir.bag = dir.bag.filter((t) => t !== type);
    dir.forced = null;
    startNeed(type, plotIndex);
    dir.nextAt = sim.time + rand(T.needEvery[0], T.needEvery[1]);
  };

  sim.director = {
    // "Restock the kiosk": ask for a specific need (honoured as soon as the rules allow)
    // Returns false when a loop is already running (the visitor is told instead).
    trigger(type, plotIndex) {
      if (sim.needs.length > 0 || dir.forced) return false;
      dir.forced = { type: typeof type === "string" ? NEED_TYPES.indexOf(type) : type, plot: plotIndex };
      return true;
    },
    // tour hints only bring the next need forward; they never teleport anyone
    hint(stopId) {
      if ((stopId === "counter" || stopId === "supply") && sim.needs.length === 0) dir.nextAt = Math.min(dir.nextAt, sim.time);
    },
    state: dir,
  };

  // ---------- scripts ----------
  farmers.forEach((f) => (f.script = farmerMain(f)));
  owner.script = ownerMain();
  if (w1) w1.script = w1Main();
  w2.script = w2Main();
  const truckScript = truckMain();
  if (truckScript) seatDriver();

  const onRoad = (a) => a.z > L.road.z0 && a.z < L.road.z1 && !a.seated;

  sim.tick = () => {
    sim.time += DT;
    sim.steps++;

    directorStep();

    // warehouse: an order starts once its beam has arrived and the truck is at the dock
    const next = sim.orders[0];
    if (next && !next.started && sim.time >= next.at && truck.state === "IDLE" && !sim.orders.some((o) => o.started)) {
      next.started = true;
      next.runner = 0;
      next.loaded = 0;
      truck.state = "LOADING";
      emit("ORDER_ARRIVED", next.need);
    }

    truckScript.next(); // the truck moves first, so walkers always see its latest state
    if (driver.seated) seatDriver();
    for (let i = 0; i < sim.agents.length; i++) {
      const a = sim.agents[i];
      a.poseT += DT;
      if (a.script) a.script.next();
      // turn toward the path tangent at up to 6 rad/s
      let d = a.yawT - a.yaw;
      d -= Math.round(d / TAU) * TAU;
      a.yaw += Math.max(-6 * DT, Math.min(6 * DT, d));
    }

    // plots: RECOVER -> HEALTHY, which closes the need
    for (let i = 0; i < sim.plots.length; i++) {
      const p = sim.plots[i];
      p.t += DT;
      if (p.state === "RECOVER" && p.t >= T.recover + T.recoverSettle) {
        p.state = "HEALTHY";
        p.t = 0;
        const need = p.need;
        p.need = null;
        need.done = true;
        sim.needs.splice(sim.needs.indexOf(need), 1);
        sim.history.push(need);
        if (sim.history.length > 64) sim.history.shift();
        sim.stats.loops++;
        emit("DONE", need);
      }
    }

    // safety net + bookkeeping: pair separation (never expected to trigger) and road clearance
    const ag = sim.agents;
    for (let i = 0; i < ag.length; i++) {
      for (let j = i + 1; j < ag.length; j++) {
        const dx = ag[j].x - ag[i].x;
        const dz = ag[j].z - ag[i].z;
        const dist = Math.hypot(dx, dz);
        if (dist < sim.stats.minPair) sim.stats.minPair = dist;
        if (dist < AGENT_RADIUS * 2 && dist > 1e-6) {
          // the stationary (or later) agent yields sideways
          const yielder = ag[i].moving && !ag[j].moving ? ag[j] : ag[i];
          const sign = yielder === ag[j] ? 1 : -1;
          const push = (AGENT_RADIUS * 2 - dist) * sign;
          yielder.x += (dx / dist) * push;
          yielder.z += (dz / dist) * push;
          sim.stats.separations++;
        }
      }
      if (truck.scale > 0.5 && onRoad(ag[i])) {
        const ex = Math.max(0, Math.abs(ag[i].x - truck.x) - L.truck.len / 2);
        const ez = Math.max(0, Math.abs(ag[i].z - truck.z) - L.truck.w / 2);
        const dist = Math.hypot(ex, ez);
        if (dist < sim.stats.minTruckWalker) sim.stats.minTruckWalker = dist;
      }
    }
  };

  // real-time driver: eased global time scale (0 = paused, 1 = normal) + fixed-step accumulator
  sim.advance = (realDt) => {
    const dt = Math.min(realDt, 0.1);
    sim.timeScale += (sim.timeScaleTarget - sim.timeScale) * Math.min(1, dt * 6);
    sim.acc += dt * sim.timeScale;
    let n = 0;
    while (sim.acc >= DT && n < 12) {
      sim.tick();
      sim.acc -= DT;
      n++;
    }
    if (n === 12) sim.acc = 0;
  };

  return sim;
}
