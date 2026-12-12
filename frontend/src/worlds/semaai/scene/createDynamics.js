// Everything that moves besides the people: truck, pooled crates, crops, phone, order beam,
// ripples, fireflies and sparkles. Built once; update() only reads the simulation.
import * as THREE from "three";
import { clay, glow, rbox as rboxHi, put, bakeStatic } from "../../_shared/builders";
import { radialTexture, blob, fxLayer } from "../../_shared/clay";
import { PAL, CRATE_COLORS, FIG } from "../palette";
import { L } from "../sim/layout";
import { T } from "../sim/timings";
import { crateGeometry } from "./buildScene";

const rbox = (w, h, d, r = 0.05, seg = 1) => rboxHi(w, h, d, r, seg);
const additive = (color, opacity = 1, map = null) =>
  new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const lerp = (a, b, k) => a + (b - a) * k;
const toward = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

function buildTruck(tier) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); // scales and sinks for the dissolve
  g.add(inner);
  const body = clay(PAL.orange);
  const dark = clay(PAL.orangeDark);
  put(inner, rbox(3.0, 0.2, 1.3, 0.06), clay(PAL.tire), 0, 0.4, 0);
  // cargo box, open at the rear (the rear faces the camera while it drives away)
  put(inner, rbox(1.75, 0.08, 1.36, 0.03), dark, -0.62, 0.52, 0);
  put(inner, rbox(1.75, 0.08, 1.4, 0.03), body, -0.62, 1.5, 0);
  for (const s of [-1, 1]) put(inner, rbox(1.75, 1.0, 0.08, 0.03), body, -0.62, 1.01, s * 0.66);
  put(inner, rbox(0.08, 1.0, 1.36, 0.03), body, 0.22, 1.01, 0);
  // cab: low body, pillars, roof, dark windshield; the driver shows through the side windows
  put(inner, rbox(1.2, 0.62, 1.36, 0.12), body, 0.9, 0.72, 0);
  put(inner, rbox(1.14, 0.09, 1.36, 0.04), body, 0.87, 1.44, 0);
  for (const s of [-1, 1]) {
    put(inner, rbox(0.09, 0.46, 0.09, 0.03), body, 1.4, 1.2, s * 0.62);
    put(inner, rbox(0.09, 0.46, 0.09, 0.03), body, 0.36, 1.2, s * 0.62);
  }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.42), new THREE.MeshStandardMaterial({ color: PAL.glass, transparent: true, opacity: 0.55, roughness: 0.3, side: THREE.DoubleSide }));
  glass.rotation.y = Math.PI / 2;
  glass.position.set(1.43, 1.2, 0);
  inner.add(glass);
  for (const s of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.4), glass.material);
    pane.position.set(0.88, 1.2, s * 0.665);
    inner.add(pane);
  }
  put(inner, rbox(0.1, 0.16, 1.4, 0.04), dark, 1.5, 0.5, 0); // bumper
  // wheels roll with the distance travelled
  const wheelGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.2, 14).rotateX(Math.PI / 2);
  const hubGeo = rbox(0.34, 0.07, 0.22, 0.02);
  const wheels = [];
  for (const x of [-0.95, 0.95]) {
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(x, 0.27, s * 0.62);
      put(w, wheelGeo, clay(PAL.tire));
      put(w, hubGeo, clay(PAL.concrete), 0, 0, 0, { cast: false });
      w.userData.dynamic = true;
      inner.add(w);
      wheels.push(w);
    }
  }
  // lights
  const headMat = new THREE.MeshBasicMaterial({ color: PAL.amber, toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: PAL.amber, toneMapped: false });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), headMat);
    h.position.set(1.53, 0.66, s * 0.46);
    inner.add(h);
    const t = new THREE.Mesh(rbox(0.05, 0.1, 0.12, 0.02), tailMat);
    t.position.set(-1.5, 0.62, s * 0.6);
    inner.add(t);
  }
  let lamp = null;
  if (tier.bloom) {
    lamp = new THREE.PointLight(PAL.amber, 0, 4.5, 2);
    lamp.position.set(2.3, 0.7, 0);
    inner.add(lamp);
  }
  // amber light trail behind the truck
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), additive(PAL.amber, 0, radialTexture()));
  trail.scale.set(6.5, 1, 1.5);
  trail.position.set(-3.2, 0.06, 0);
  fxLayer(trail);
  g.add(trail);
  if (!tier.shadows) {
    const b = blob(3.9, 2.2, 0.55);
    b.position.y = 0.045;
    g.add(b);
  }
  inner.traverse((m) => {
    if (m.isMesh) m.castShadow = !m.material.isMeshBasicMaterial && !m.material.transparent;
  });
  bakeStatic(inner); // one mesh per material; the wheels stay separate so they can roll
  // exhaust / dust puffs (6, pooled)
  const puffs = [];
  const puffGeo = new THREE.SphereGeometry(1, 7, 5);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: "#B9B0A4", transparent: true, opacity: 0, depthWrite: false }));
    fxLayer(p);
    g.add(p);
    puffs.push(p);
  }
  return { g, inner, wheels, headMat, tailMat, lamp, trail, puffs };
}

export function createDynamics(sim, scene, tier, reduced) {
  const root = new THREE.Group();
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const cA = new THREE.Color();
  const fx = { beamAt: -99, doorAt: -99, burst: { at: -99, x: 0, z: 0 }, dustAt: -99 };

  // ---------- truck ----------
  const truck = buildTruck(tier);
  root.add(truck.g);

  // ---------- crates (12 pooled meshes; they only ever move) ----------
  const crates = sim.crates.map((c) => {
    const m = new THREE.Mesh(crateGeometry(c.color), clay(CRATE_COLORS[c.color]));
    m.castShadow = false;
    root.add(m);
    return { m, at: null, hop: 1, init: false };
  });
  const target = new THREE.Vector3();
  const crateTarget = (c, idx) => {
    const loc = c.loc;
    let yaw = 0;
    let s = 1;
    if (loc.at === "wh") {
      const st = L.stacks[c.color];
      if (c.color === 2) target.set(st.x + 0.05, 0.16 + 0.27 * (1 + idx), st.z);
      else target.set(st.x - 0.05, 0.16 + 0.31 * (1 + (idx >> 1)), st.z + (idx % 2 ? 0.23 : -0.23));
    } else if (loc.at === "inbound") {
      target.set(L.inbound.x + (idx % 2) * 0.46, 0.25 + (idx >> 1) * 0.31, L.inbound.z);
    } else if (loc.at === "shelf") {
      target.set(L.shelfX[loc.slot] + (idx % 2 ? 0.24 : -0.24), 1.2 + 0.19, L.shelfZ + 0.02);
    } else if (loc.at === "bed") {
      const k = loc.slot;
      target.set(sim.truck.x - 1.2 + (k >> 1) * 0.46, 0.56 + 0.16, sim.truck.z + (k % 2 ? 0.3 : -0.3));
      s = sim.truck.scale;
      target.y -= (1 - s) * 0.6;
    } else {
      const a = sim.agents[loc.agent];
      const f = 0.36 * FIG;
      target.set(a.x + Math.sin(a.yaw) * f, 0.66 * FIG, a.z + Math.cos(a.yaw) * f);
      yaw = a.yaw;
    }
    return { yaw, s };
  };

  // ---------- crops: 3 plots x 36 seedlings in one InstancedMesh ----------
  const PER = 36;
  const sprouts = new THREE.InstancedMesh(scene.sproutGeometry(), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, metalness: 0 }), PER * 3);
  sprouts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(sprouts);
  const specks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 5), clay("#2A2418"), 18);
  specks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(specks);
  const green = new THREE.Color(PAL.seedling);
  const light = new THREE.Color(PAL.seedlingLight);
  const sick = new THREE.Color(PAL.sick);
  const soilA = new THREE.Color(PAL.soil);
  const soilB = new THREE.Color(PAL.soilDry);
  const seedlings = [];
  let rs = 3;
  const rnd = () => {
    rs = (rs * 16807) % 2147483647;
    return rs / 2147483647;
  };
  L.plots.forEach((p, pi) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 12; c++) {
        seedlings.push({ plot: pi, row: r, x: p.x - 1.21 + c * 0.22 + (rnd() - 0.5) * 0.05, z: p.z - 0.62 + r * 0.62 + (rnd() - 0.5) * 0.08, s: 1.25 + rnd() * 0.5, ph: rnd() * 6.28, tint: rnd(), yaw: rnd() * 3.14 });
      }
    }
  });
  const vis = L.plots.map(() => ({ pest: 0, soil: 0, seed: 0, pop: 0 }));

  // ---------- phone on the counter + the 3D icon bubble (shapes only) ----------
  const counterTop = L.shop.counterH + 0.07;
  const phone = new THREE.Group();
  phone.position.set(L.phone.x, counterTop, L.phone.z);
  phone.rotation.y = -0.2;
  put(phone, rbox(0.26, 0.035, 0.44, 0.015), clay(PAL.glass), 0, 0.018, 0, { cast: false });
  const screenMat = new THREE.MeshBasicMaterial({ color: PAL.mint, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.38).rotateX(-Math.PI / 2), screenMat);
  screen.position.y = 0.037;
  phone.add(screen);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), additive(PAL.mint, 0.3, radialTexture()));
  halo.position.y = 0.045;
  fxLayer(halo);
  phone.add(halo);
  root.add(phone);

  const bubble = new THREE.Group();
  bubble.position.set(L.phone.x, 2.0, L.phone.z + 0.3);
  bubble.scale.setScalar(1.3);
  bubble.rotation.y = -0.7; // faces the default camera
  const mkIcon = (x) => {
    const g = new THREE.Group();
    g.position.x = x;
    g.scale.setScalar(0);
    bubble.add(g);
    return g;
  };
  const needIcons = [0, 1, 2].map(() => mkIcon(-0.36));
  // soil: a dry mound with a drooping sprout; pest: a bug; seed: a seed
  put(needIcons[0], new THREE.SphereGeometry(0.11, 10, 8).scale(1.3, 0.6, 0.6), glow(PAL.sick, 1.2));
  put(needIcons[0], rbox(0.025, 0.14, 0.025, 0.01), glow(PAL.sick, 1.2), 0, 0.1, 0).rotation.z = 0.6;
  put(needIcons[1], new THREE.SphereGeometry(0.09, 10, 8).scale(1, 1.25, 0.6), glow(PAL.sick, 1.2));
  put(needIcons[1], new THREE.SphereGeometry(0.05, 8, 6), glow(PAL.sick, 1.2), 0, 0.14, 0);
  for (const s of [-1, 1]) for (const y of [-0.06, 0, 0.06]) put(needIcons[1], rbox(0.09, 0.016, 0.016, 0.005), glow(PAL.sick, 1.2), s * 0.11, y, 0);
  put(needIcons[2], new THREE.SphereGeometry(0.09, 10, 8).scale(0.7, 1.2, 0.6), glow(PAL.sick, 1.2)).rotation.z = 0.5;
  const arrow = mkIcon(0);
  put(arrow, rbox(0.16, 0.035, 0.035, 0.012), glow(PAL.cream, 1.1), -0.03, 0, 0);
  put(arrow, new THREE.ConeGeometry(0.06, 0.11, 10).rotateZ(-Math.PI / 2), glow(PAL.cream, 1.1), 0.09, 0, 0);
  const prodIcons = [0, 1, 2].map(() => mkIcon(0.36));
  put(prodIcons[0], rbox(0.2, 0.15, 0.12, 0.03), glow(PAL.crateGreen, 1.5));
  put(prodIcons[1], new THREE.CylinderGeometry(0.05, 0.055, 0.17, 10), glow(PAL.orange, 1.3));
  put(prodIcons[1], new THREE.CylinderGeometry(0.022, 0.026, 0.08, 8), glow(PAL.orange, 1.3), 0, 0.12, 0);
  put(prodIcons[2], rbox(0.19, 0.2, 0.1, 0.05), glow(PAL.sack, 0.85));
  put(prodIcons[2], rbox(0.1, 0.04, 0.08, 0.015), glow(PAL.sack, 0.85), 0, 0.12, 0);
  fxLayer(bubble);
  root.add(bubble);

  // ---------- ledger: green check (pulses) + hourglass (pay later) ----------
  const checkMat = new THREE.MeshBasicMaterial({ color: PAL.leafLight, toneMapped: false });
  const check = new THREE.Group();
  check.position.set(L.ledger.x + 0.02, counterTop + 0.05, L.ledger.z);
  check.rotation.y = 0.12;
  const c1 = new THREE.Mesh(rbox(0.035, 0.012, 0.11, 0.004), checkMat);
  c1.position.set(-0.05, 0, 0.03);
  c1.rotation.y = -0.75;
  const c2 = new THREE.Mesh(rbox(0.035, 0.012, 0.2, 0.004), checkMat);
  c2.position.set(0.03, 0, -0.01);
  c2.rotation.y = 0.6;
  check.add(c1, c2);
  root.add(check);
  const hourglass = new THREE.Group();
  const hgMat = glow(PAL.amber, 1.5);
  put(hourglass, new THREE.ConeGeometry(0.075, 0.11, 12), hgMat, 0, 0.055, 0).rotation.x = Math.PI;
  put(hourglass, new THREE.ConeGeometry(0.075, 0.11, 12), hgMat, 0, -0.055, 0);
  for (const y of [-0.12, 0.12]) put(hourglass, new THREE.CylinderGeometry(0.09, 0.09, 0.018, 12), hgMat, 0, y, 0);
  hourglass.position.set(L.ledger.x, 1.2, L.ledger.z);
  hourglass.visible = false;
  fxLayer(hourglass);
  root.add(hourglass);

  // ---------- shelf slot lights ----------
  const slotMats = L.shelfX.map((x, i) => {
    const m = new THREE.MeshBasicMaterial({ color: "#000000", toneMapped: false });
    const bar = new THREE.Mesh(rbox(0.95, 0.035, 0.035, 0.012), m);
    bar.position.set(x, 1.2, L.shelfZ + 0.27);
    root.add(bar);
    return { m, c: new THREE.Color(CRATE_COLORS[i]) };
  });

  // ---------- order beam: dashed green light along the ground, phone -> warehouse door ----------
  const beamPts = [
    [L.phone.x, -2.45], [L.phone.x, -1.42], [L.warehouse.doorX, -1.42], [L.warehouse.doorX, L.warehouse.z1 + 0.05],
  ];
  const dashes = [];
  let run = 0;
  for (let i = 1; i < beamPts.length; i++) {
    const [ax, az] = beamPts[i - 1];
    const [bx, bz] = beamPts[i];
    const len = Math.hypot(bx - ax, bz - az);
    for (let d = 0.2; d < len; d += 0.46) dashes.push({ x: lerp(ax, bx, d / len), z: lerp(az, bz, d / len), yaw: Math.atan2(bx - ax, bz - az), s: run + d });
    run += len;
  }
  const beam = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.02, 0.3), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), dashes.length);
  dashes.forEach((d, i) => {
    dummy.position.set(d.x, 0.075, d.z);
    dummy.rotation.set(0, d.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    beam.setMatrixAt(i, dummy.matrix);
    beam.setColorAt(i, col.set("#000000"));
  });
  beam.visible = false;
  fxLayer(beam);
  root.add(beam);
  const mint = new THREE.Color(PAL.mint);

  // warehouse door glow (amber) when the order arrives
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(L.warehouse.doorW, L.warehouse.doorH), additive(PAL.amber, 0));
  doorGlow.position.set(L.warehouse.doorX, L.warehouse.doorH / 2, L.warehouse.z1 + 0.04);
  fxLayer(doorGlow);
  root.add(doorGlow);
  const doorPool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), additive(PAL.amber, 0, radialTexture()));
  doorPool.scale.set(4.2, 1, 2.6);
  doorPool.position.set(L.warehouse.doorX, 0.08, L.warehouse.z1 + 0.9);
  fxLayer(doorPool);
  root.add(doorPool);
  // warm pool of light under the awning
  const shopPool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), additive(PAL.amber, 0.16, radialTexture()));
  shopPool.scale.set(5.5, 1, 3);
  shopPool.position.set(3.2, 0.075, -2.1);
  fxLayer(shopPool);
  root.add(shopPool);

  // ---------- fireflies over the fields + the recovery sparkle burst ----------
  const dot = radialTexture();
  const N = tier.fireflies;
  const flyPos = new Float32Array(N * 3);
  const flies = [];
  for (let i = 0; i < N; i++) flies.push({ x: 0.8 + rnd() * 10.4, z: 2.6 + rnd() * 3.6, y: 0.5 + rnd() * 1.5, ph: rnd() * 6.28, sp: 0.25 + rnd() * 0.5 });
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
  const flyMat = new THREE.PointsMaterial({ color: new THREE.Color(PAL.firefly).multiplyScalar(1.5), size: 0.13, map: dot, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const flyPts = new THREE.Points(flyGeo, flyMat);
  flyPts.frustumCulled = false;
  fxLayer(flyPts);
  root.add(flyPts);
  const SP = 24;
  const spPos = new Float32Array(SP * 3);
  const sparks = [];
  for (let i = 0; i < SP; i++) sparks.push({ a: rnd() * 6.28, r: 0.3 + rnd() * 1.3, v: 0.7 + rnd() * 1.1, ph: rnd() * 6.28 });
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
  const spMat = new THREE.PointsMaterial({ color: new THREE.Color(PAL.firefly).multiplyScalar(2), size: 0.22, map: dot, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const spPts = new THREE.Points(spGeo, spMat);
  spPts.frustumCulled = false;
  spPts.visible = false;
  fxLayer(spPts);
  root.add(spPts);

  // ---------- simulation events ----------
  const shopX = L.phone.x;
  const shopZ = -3.2;
  // subscribed from a React effect (attach returns the unsubscribe), so StrictMode's
  // mount / unmount / mount cycle always leaves exactly one live subscription
  const attach = () => {
   const offs = [
    sim.on("ORDER", () => {
      fx.beamAt = sim.time;
      scene.grass.ripple(shopX, shopZ, sim.time);
    }),
    sim.on("ORDER_ARRIVED", () => (fx.doorAt = sim.time)),
    sim.on("DELIVER", () => scene.grass.ripple(shopX, shopZ, sim.time)),
    sim.on("RECOVER", (need) => {
      const p = L.plots[need.plot];
      scene.grass.ripple(p.x, p.z, sim.time);
      fx.burst = { at: sim.time, x: p.x, z: p.z };
    }),
    sim.on("DUST", () => (fx.dustAt = sim.time)),
   ];
   return () => offs.forEach((off) => off());
  };

  let first = true;
  function update(dt) {
    const time = sim.time;
    const tr = sim.truck;
    scene.grass.uniforms.uTime.value = time;

    // ----- truck -----
    const moving = tr.speed > 0.05;
    const rumble = !moving && tr.scale === 1 && !reduced ? Math.sin(time * 38) * 0.003 : 0;
    truck.g.position.set(tr.x, 0.02, tr.z);
    truck.inner.scale.setScalar(Math.max(0.001, tr.scale));
    truck.inner.position.y = rumble - (1 - tr.scale) * 0.7;
    truck.g.visible = tr.scale > 0.002;
    for (const w of truck.wheels) w.rotation.z = -tr.dist / 0.27;
    const blinkOn = !tr.blink || Math.sin(time * Math.PI * 2 * 1.5) > 0; // 1.5 Hz, under the 2 Hz limit
    const lit = tr.lights || tr.blink ? 1 : 0.25;
    truck.headMat.color.set(PAL.amber).multiplyScalar(lit * (blinkOn ? 1.6 : 0.2));
    truck.tailMat.color.set(tr.blink ? PAL.amber : PAL.orangeDark).multiplyScalar(tr.blink ? (blinkOn ? 1.8 : 0.15) : 0.7);
    if (truck.lamp) truck.lamp.intensity = tr.lights ? 5 * tr.scale : 0;
    const trailOn = moving && tr.dir > 0 && tr.state !== "REVERSE_IN" ? Math.min(1, tr.speed / T.truckCruise) : 0;
    truck.trail.material.opacity = lerp(truck.trail.material.opacity, trailOn * 0.5 * tr.scale, Math.min(1, dt * 5));
    const dusty = time - fx.dustAt < 0.9;
    truck.puffs.forEach((p, i) => {
      if (dusty) {
        const k = (time - fx.dustAt) / 0.9;
        const a = (i / 6) * Math.PI * 2;
        p.position.set(Math.cos(a) * (0.8 + k * 1.2), 0.2 + k * 0.4, Math.sin(a) * (0.5 + k * 0.7));
        p.scale.setScalar(0.18 + k * 0.3);
        p.material.opacity = (1 - k) * 0.4;
      } else if (!moving && tr.scale === 1) {
        const k = (time * 0.45 + i / 6) % 1;
        p.position.set(-1.55 - k * 0.35, 0.3 + k * 0.6, 0.45 + Math.sin(i * 2.1) * 0.05);
        p.scale.setScalar(0.04 + k * 0.11);
        p.material.opacity = (1 - k) * 0.28;
      } else p.material.opacity = 0;
    });

    // ----- crates -----
    const counts = {};
    for (let i = 0; i < sim.crates.length; i++) {
      const c = sim.crates[i];
      const v = crates[i];
      const key = c.loc.at === "shelf" ? `s${c.loc.slot}` : c.loc.at === "wh" ? `w${c.color}` : c.loc.at;
      const idx = counts[key] || 0;
      counts[key] = idx + 1;
      const { yaw, s } = crateTarget(c, idx);
      if (v.at !== c.loc.at) {
        v.at = c.loc.at;
        v.hop = 0;
      }
      v.hop = Math.min(1, v.hop + dt / 0.5);
      if (first) v.m.position.copy(target);
      else v.m.position.lerp(target, 1 - Math.exp(-dt * 12));
      v.m.position.y += Math.sin(v.hop * Math.PI) * 0.035;
      v.m.rotation.y = yaw;
      const squash = 1 - Math.sin(v.hop * Math.PI) * 0.08;
      v.m.scale.set(s * (2 - squash), s * squash, s * (2 - squash));
    }

    // ----- crops -----
    for (let p = 0; p < 3; p++) {
      const st = sim.plots[p].state;
      const v = vis[p];
      const step = dt / 1.2;
      v.pest = toward(v.pest, st === "NEED_PEST" ? 1 : 0, step);
      v.soil = toward(v.soil, st === "NEED_SOIL" ? 1 : 0, step);
      v.seed = toward(v.seed, st === "NEED_SEED" ? 1 : 0, step);
      v.pop = st === "RECOVER" ? Math.sin(Math.min(1, sim.plots[p].t / T.recover) * Math.PI) : 0;
      scene.soils[p].color.copy(soilA).lerp(soilB, v.soil);
    }
    for (let i = 0; i < seedlings.length; i++) {
      const sd = seedlings[i];
      const v = vis[sd.plot];
      const bare = sd.row > 0 ? 1 - v.seed : 1;
      dummy.position.set(sd.x, L.plotSize.h + 0.03, sd.z);
      dummy.rotation.set(v.soil * 0.75 + (reduced ? 0 : Math.sin(time * 1.3 + sd.ph) * 0.07), sd.yaw, v.soil * 0.25);
      dummy.scale.setScalar(Math.max(0.0001, sd.s * bare * (1 + v.pop * 0.3) * (1 - v.soil * 0.15)));
      dummy.updateMatrix();
      sprouts.setMatrixAt(i, dummy.matrix);
      cA.copy(green).lerp(light, sd.tint * 0.7 + v.pop * 0.3).lerp(sick, Math.max(v.pest * 0.9, v.soil * 0.55));
      sprouts.setColorAt(i, cA);
    }
    sprouts.instanceMatrix.needsUpdate = true;
    sprouts.instanceColor.needsUpdate = true;
    for (let i = 0; i < 18; i++) {
      const p = Math.floor(i / 6);
      const sd = seedlings[p * PER + (i % 6) * 5 + 2];
      dummy.position.set(sd.x + 0.05, L.plotSize.h + 0.2 * sd.s, sd.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(Math.max(0.0001, vis[p].pest * 1.2));
      dummy.updateMatrix();
      specks.setMatrixAt(i, dummy.matrix);
    }
    specks.instanceMatrix.needsUpdate = true;

    // ----- phone + icon bubble -----
    const ph = sim.phone;
    const age = time - ph.t;
    const pulse = ph.mode !== "idle" && age < 1.6 ? Math.max(0, Math.sin(age * 7)) * (1 - age / 1.6) : 0;
    screenMat.color.set(PAL.mint).multiplyScalar(0.9 + pulse * 1.6);
    halo.scale.setScalar(0.9 + pulse * 1.3);
    halo.material.opacity = 0.25 + pulse * 0.5;
    const showing = (ph.mode === "advice" || ph.mode === "order") && age < 4.2;
    const adviceAge = ph.mode === "order" ? age + 2.7 : age; // the order tap follows the advice
    const popA = (delay) => (showing ? Math.max(0, Math.min(1, (adviceAge - delay) / 0.25)) * Math.min(1, (4.2 - age) / 0.3) : 0);
    for (let k = 0; k < 3; k++) {
      needIcons[k].scale.setScalar(k === ph.type ? popA(0.1) : 0);
      prodIcons[k].scale.setScalar(k === ph.type ? popA(1.0) * (ph.mode === "order" ? 1 + pulse * 0.25 : 1) : 0);
    }
    arrow.scale.setScalar(popA(0.55));
    bubble.position.y = 2.0 + Math.sin(time * 2) * 0.02;
    bubble.visible = showing;
    for (let k = 0; k < 3; k++) {
      needIcons[k].visible = needIcons[k].scale.x > 0.001;
      prodIcons[k].visible = prodIcons[k].scale.x > 0.001;
    }
    arrow.visible = arrow.scale.x > 0.001;

    // ----- ledger -----
    const lAge = time - sim.ledger.pulse;
    const lp = lAge >= 0 && lAge < T.ledger ? Math.max(0, Math.sin(lAge * 6)) : 0;
    checkMat.color.set(PAL.leafLight).multiplyScalar(0.8 + lp * 1.8);
    check.scale.setScalar(1 + lp * 0.25);
    const hAge = time - sim.ledger.hourglass;
    hourglass.visible = hAge >= 0 && hAge < T.hourglass;
    if (hourglass.visible) {
      const k = hAge / T.hourglass;
      hourglass.position.y = 1.05 + k * 0.3;
      hourglass.rotation.z = Math.max(0, k - 0.5) * 2 * Math.PI;
      hourglass.scale.setScalar(Math.min(1, k * 6) * Math.min(1, (1 - k) * 6));
    }

    // ----- shelf slot lights -----
    slotMats.forEach((s, i) => {
      const g = Math.max(0, 1 - (time - sim.slotGlow[i]) / T.slotGlow);
      s.m.color.copy(s.c).multiplyScalar(g * 2.2);
    });

    // ----- order beam + door glow -----
    const bAge = time - fx.beamAt;
    const total = run;
    beam.visible = bAge >= 0 && bAge < T.orderBeam + 1.0;
    if (beam.visible) {
      const head = Math.min(1, bAge / T.orderBeam) * total;
      const fade = bAge > T.orderBeam ? 1 - (bAge - T.orderBeam) / 1.0 : 1;
      for (let i = 0; i < dashes.length; i++) {
        const d = dashes[i].s;
        const on = d <= head ? 1 : 0;
        const hot = Math.max(0, 1 - Math.abs(head - d) / 1.2);
        beam.setColorAt(i, col.copy(mint).multiplyScalar(on * fade * (0.9 + hot * 2.2)));
      }
      beam.instanceColor.needsUpdate = true;
    }
    const dAge = time - fx.doorAt;
    const dg = dAge >= 0 && dAge < 3 ? Math.min(1, dAge * 4) * (1 - dAge / 3) : 0;
    doorGlow.material.opacity = dg * 0.55;
    doorPool.material.opacity = dg * 0.5;
    shopPool.material.opacity = 0.16 + pulse * 0.2;

    // ----- fireflies + sparkles -----
    const bAge2 = time - fx.burst.at;
    const bursting = bAge2 >= 0 && bAge2 < 1.5;
    for (let i = 0; i < N; i++) {
      const f = flies[i];
      const t = reduced ? 0 : time;
      flyPos[i * 3] = f.x + Math.sin(t * f.sp * 0.6 + f.ph) * 0.5;
      flyPos[i * 3 + 1] = f.y + Math.sin(t * f.sp + f.ph * 2) * 0.22;
      flyPos[i * 3 + 2] = f.z + Math.cos(t * f.sp * 0.5 + f.ph) * 0.4;
    }
    flyGeo.attributes.position.needsUpdate = true;
    flyMat.opacity = 0.7 + Math.sin(time * 1.3) * 0.12 + (bursting ? 0.25 : 0);
    flyMat.size = bursting ? 0.17 : 0.13;
    spPts.visible = bursting;
    if (bursting) {
      const k = bAge2 / 1.5;
      for (let i = 0; i < SP; i++) {
        const s = sparks[i];
        spPos[i * 3] = fx.burst.x + Math.cos(s.a) * s.r * (0.5 + k * 0.7);
        spPos[i * 3 + 1] = 0.3 + s.v * k * 1.5 + Math.sin(k * 6 + s.ph) * 0.05;
        spPos[i * 3 + 2] = fx.burst.z + Math.sin(s.a) * s.r * 0.7 * (0.5 + k * 0.7);
      }
      spGeo.attributes.position.needsUpdate = true;
      spMat.opacity = Math.sin(Math.min(1, k * 1.15) * Math.PI);
    }
    first = false;
  }

  return { root, update, attach };
}
