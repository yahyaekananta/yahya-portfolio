// Everything that moves: trucks, cargo units, forklift, pallet jack, the cast and the data
// FX (pins, match hologram, order beam, GPS pings, geofence, ePOD and invoice glyphs, the
// tower screen). All rigs are pooled up front; the frame loop only reads the simulation.
import * as THREE from "three";
import { clay, glow, smooth, clamp01, merge } from "../../_shared/builders";
import { pool, blob, FX_LAYER, fxLayer } from "../../_shared/clay";
import { PAL } from "../palette";
import { L } from "../sim/layout";
import { T } from "../sim/timings";
import { createTruck, updateTruck, createForklift, createJack } from "./vehicles";
import { unitGeometry } from "./buildScene";
import { parts, vclay, rbox, glyph, glyphTexture, easeOutBack, seeded } from "./kit";
import { createFigure, animateFigure, OUTFITS } from "../agents/createFigure";

const H = Math.PI / 2;
const TH = L.terraceH;
export const groundY = (x, z) => (x < L.terraceX && z < L.terraceZ ? TH : 0);
const lerp = (a, b, k) => a + (b - a) * k;
const TRIP = { DEPARTING: 1, ON_ROUTE: 1, GEOFENCE: 1 };
const CARGO_GLYPH = { pallet: "box", container_load: "weight", chilled: "snow" };
const SCREEN = new THREE.Vector3(L.tower.x + 0.13 * L.towerScale, 1.2 * L.towerScale, L.tower.z + 0.56 * L.towerScale);

export function createDynamics(sim, scene, tier, reduced) {
  const root = new THREE.Group();
  const fx = new THREE.Group();
  root.add(fx);
  const rnd = seeded(41);
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();

  // ---------------------------------------------------------------- trucks
  const trucks = sim.trucks.map((t) => {
    const rig = createTruck(t, tier);
    root.add(rig.root);
    return rig;
  });
  const rearPoint = (t, out) => out.set(t.x - Math.sin(t.yaw) * (t.hl - 0.3), 0.42, t.z - Math.cos(t.yaw) * (t.hl - 0.3));

  // ---------------------------------------------------------------- forklift, pallet jack
  const forklift = createForklift(tier);
  root.add(forklift.root);
  const jack = createJack();
  root.add(jack.root);
  const forkTip = (out) => {
    const f = sim.forklift;
    return out.set(f.x + Math.sin(f.yaw) * 0.72, TH + 0.07 + f.lift * 0.42, f.z + Math.cos(f.yaw) * 0.72);
  };

  // ---------------------------------------------------------------- cargo units (24, pooled)
  const unitGeo = { pallet: unitGeometry("pallet"), container_load: unitGeometry("container_load"), chilled: unitGeometry("chilled") };
  const units = sim.units.map(() => {
    const g = new THREE.Group();
    const mat = clay("#ffffff", { vertexColors: true, cached: false });
    mat.color.setScalar(0.94 + rnd() * 0.12); // lightness jitter per unit
    const meshes = {};
    for (const type in unitGeo) {
      const m = new THREE.Mesh(unitGeo[type], mat);
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      g.add(m);
      meshes[type] = m;
    }
    const b = blob(1.3, 1.3, tier.shadows ? 0.3 : 0.55);
    b.position.y = 0.012;
    g.add(b);
    g.visible = false;
    root.add(g);
    return { g, meshes, shown: null, ry: (rnd() - 0.5) * 0.14, b };
  });
  function placeUnit(rig, u, time) {
    if (u.state === "POOL") {
      rig.g.visible = false;
      return;
    }
    const age = time - u.t0;
    let s = 1;
    let ground = true;
    if (u.state === "YARD") {
      const sl = L.slots[u.slot];
      v.set(sl.x, TH, sl.z);
      if (u.prev === "POOL") s = easeOutBack(age / 0.45);
    } else if (u.state === "FORK") {
      const sl = L.slots[u.slot];
      forkTip(v2);
      const k = smooth(age / 0.4);
      v.set(lerp(sl.x, v2.x, k), lerp(TH, v2.y, k), lerp(sl.z, v2.z, k));
      ground = false;
    } else if (u.state === "TRUCK") {
      if (age > 0.55) {
        rig.g.visible = false; // inside the truck body
        return;
      }
      const k = smooth(age / 0.55);
      forkTip(v2);
      rearPoint(sim.trucks[u.truck], v);
      v.set(lerp(v2.x, v.x, k), lerp(v2.y, v.y, k), lerp(v2.z, v.z, k));
      s = 1 - 0.4 * k;
      ground = false;
    } else {
      // JACK: out of the truck, onto the pallet jack, into the warehouse
      const jx = L.jack.outX + (L.jack.inX - L.jack.outX) * sim.jack.k;
      v.set(jx, 0.07, L.jack.z);
      if (u.truck >= 0 && age < 0.45) {
        const k = smooth(age / 0.45);
        rearPoint(sim.trucks[u.truck], v2);
        v.set(lerp(v2.x, v.x, k), lerp(v2.y, v.y, k), lerp(v2.z, v.z, k));
        s = 0.6 + 0.4 * k;
      }
      ground = false;
    }
    rig.g.visible = true;
    rig.g.position.copy(v);
    rig.g.rotation.y = rig.ry;
    rig.g.scale.setScalar(Math.max(0.001, s));
    rig.b.visible = ground;
    if (rig.shown !== u.type) {
      if (rig.shown) rig.meshes[rig.shown].visible = false;
      rig.meshes[u.type].visible = true;
      rig.shown = u.type;
    }
  }

  // ---------------------------------------------------------------- the cast
  let driverN = 0;
  const cast = sim.agents.map((a) => {
    const outfit = a.kind === "driver" ? OUTFITS.driver(driverN++) : OUTFITS[a.kind];
    const rig = createFigure(outfit, { shadows: tier.shadows });
    root.add(rig.root);
    return rig;
  });
  const CAB_SEAT = { y: 0.14, scale: 0.7 };
  const FORK_SEAT = { y: TH + 0.2, scale: 0.8 };

  // ---------------------------------------------------------------- pins (5, pooled)
  const cone = new THREE.ConeGeometry(0.1, 0.22, 10).rotateX(Math.PI);
  const pinGeo = parts().add(rbox(0.46, 0.46, 0.13, 0.11, 2), "#ffffff", 0, 0.43, 0).add(cone, "#ffffff", 0, 0.12, 0).geometry();
  const NAVY_PIN = new THREE.Color("#3D5290");
  const BLUE_PIN = new THREE.Color(PAL.signal);
  const pins = Array.from({ length: 5 }, () => {
    const g = new THREE.Group();
    const mat = clay("#3D5290", { vertexColors: true, cached: false, emissive: PAL.signal, emissiveIntensity: 0 });
    const body = new THREE.Mesh(pinGeo, mat);
    const icon = glyph("person", 0.3, PAL.cream, { glow: true, k: 1.15 });
    icon.position.set(0, 0.43, 0.07);
    icon.layers.set(FX_LAYER);
    g.add(body, icon);
    g.visible = false;
    fx.add(g);
    return { g, mat, icon, on: false, t0: -9, s: 0, blue: 0, chosen: false, dim: false, kind: null, id: 0 };
  });
  const showPin = (p, kind, id, name, dim = false, delay = 0) => {
    p.kind = kind;
    p.id = id;
    p.on = true;
    p.chosen = false;
    p.dim = dim;
    p.blue = 0;
    p.t0 = sim.time + delay;
    p.icon.material.map = glyphTexture(name);
  };

  // ---------------------------------------------------------------- match hologram (kargo-2)
  const holo = new THREE.Group();
  holo.visible = false;
  fx.add(holo);
  const bezel = parts()
    .add(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 48), "#1A2340", 0, 0, 0, H, 0, 0)
    .add(new THREE.TorusGeometry(0.85, 0.08, 8, 48), "#2D3A66")
    .add(new THREE.TorusGeometry(0.6, 0.11, 6, 48).scale(1, 1, 0.3), "#10172E", 0, 0, 0.04)
    .add(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 28), "#252F54", 0, 0, 0.05, H, 0, 0)
    .mesh(vclay({ sheen: true }), { cast: false, receive: false });
  holo.add(bezel);
  const SEG = 48;
  const step = (Math.PI * 2) / SEG;
  const arcGeo = merge(Array.from({ length: SEG }, (_, i) => new THREE.TorusGeometry(0.6, 0.075, 6, 2, step * 1.04).rotateZ(H - (i + 1) * step)));
  const SEG_VERTS = arcGeo.attributes.position.count / SEG;
  const arc = new THREE.Mesh(arcGeo, glow(PAL.signal, 1.3));
  arc.scale.z = 0.5;
  arc.position.z = 0.075;
  const checkDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 28).rotateX(H), glow(PAL.teal, 1.0));
  checkDisc.position.z = 0.1;
  const checkMark = glyph("check", 0.3, "#DBFFF7", { glow: true, k: 1.5 });
  checkMark.position.z = 0.125;
  const check = new THREE.Group();
  check.add(checkDisc, checkMark);
  holo.add(fxLayer(arc), fxLayer(check));
  // soft cone of light down onto the matched cargo
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(PAL.signalGlow) }, uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader:
      "varying vec2 vUv; uniform vec3 uColor; uniform float uAlpha; void main(){ float a = pow(vUv.y, 1.6) * (0.72 + 0.28 * sin(vUv.x * 75.0)); gl_FragColor = vec4(uColor * a * uAlpha, 1.0); }",
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.72, 1, 28, 1, true).translate(0, -0.5, 0), beamMat);
  beam.visible = false;
  beam.layers.set(FX_LAYER);
  fx.add(beam);
  const beamPool = pool(PAL.signalGlow, 2.4, 2.4, 0);
  fx.add(beamPool);
  const holoState = { t0: -99, to: new THREE.Vector3() };
  const DOWN = new THREE.Vector3(0, -1, 0);

  // ---------------------------------------------------------------- order beam (tablet -> tower)
  const orderMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.signalGlow).multiplyScalar(1.8), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const order = new THREE.Group();
  order.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.1, 0.5), new THREE.Vector3(0, 0, 1)), 28, 0.014, 5), orderMat));
  const orderDot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glow(PAL.signalGlow, 2.2));
  order.add(orderDot);
  order.visible = false;
  fx.add(fxLayer(order));
  const orderState = { t0: -99 };

  // ---------------------------------------------------------------- flying glyphs: ePOD document, invoice coin, loose box
  const flyer = (mesh, lift, size = 1, dur = T.glyph) => {
    mesh.visible = false;
    fx.add(mesh);
    return { mesh, t0: -99, from: new THREE.Vector3(), to: new THREE.Vector3(), lift, size, dur };
  };
  const doc = flyer(fxLayer(glyph("doc", 0.44, PAL.signalGlow, { glow: true, k: 2.0 })), 1.2, 0.44);
  const coin = flyer(fxLayer(glyph("coin", 0.4, PAL.amberGlow, { glow: true, k: 2.0 })), 1.2, 0.4);
  const looseBox = flyer(parts().add(rbox(0.27, 0.2, 0.22, 0.03), PAL.cardboard).add(rbox(0.06, 0.205, 0.225, 0.004), "#946238").mesh(), 0.35, 1, T.boxPlace);
  const fly = (f, time) => {
    const k = (time - f.t0) / f.dur;
    if (k < 0 || k > 1) {
      f.mesh.visible = false;
      return;
    }
    const e = smooth(k);
    f.mesh.visible = true;
    f.mesh.position.lerpVectors(f.from, f.to, e);
    f.mesh.position.y += Math.sin(e * Math.PI) * f.lift;
    f.mesh.scale.setScalar(f.size * (0.65 + 0.35 * Math.sin(k * Math.PI)));
  };

  // ---------------------------------------------------------------- geofence ring, GPS pings
  const GEO_SEG = 72;
  const geoMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.amber).multiplyScalar(1.9), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const geo = new THREE.Mesh(new THREE.RingGeometry(L.geofence.r - 0.07, L.geofence.r, GEO_SEG, 1).rotateX(-H), geoMat);
  geo.position.set(L.geofence.x, 0.035, L.geofence.z);
  geo.visible = false;
  geo.layers.set(FX_LAYER);
  fx.add(geo);
  const geoState = { t0: -99 };
  const pingGeo = new THREE.RingGeometry(0.86, 1, 40).rotateX(-H);
  const pings = Array.from({ length: 3 }, () => {
    const m = new THREE.Mesh(pingGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.signalGlow).multiplyScalar(1.7), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.visible = false;
    m.layers.set(FX_LAYER);
    fx.add(m);
    return m;
  });

  // ---------------------------------------------------------------- tower screen (canvas, 10 redraws per second)
  const sc = scene.screen.canvas;
  const sx = sc.getContext("2d");
  const W = sc.width;
  const Hh = sc.height;
  const mx = (x) => ((x + 7) / 14) * W;
  const mz = (z) => ((z + 6.6) / 13.6) * Hh;
  const bg = document.createElement("canvas");
  bg.width = W;
  bg.height = Hh;
  const drawPin = (c, x, y, color, r = 6) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y - r * 1.9, r, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(x - r * 0.8, y - r * 1.4);
    c.lineTo(x, y);
    c.lineTo(x + r * 0.8, y - r * 1.4);
    c.fill();
    c.fillStyle = PAL.glass;
    c.beginPath();
    c.arc(x, y - r * 1.9, r * 0.38, 0, Math.PI * 2);
    c.fill();
  };
  {
    const c = bg.getContext("2d");
    c.fillStyle = "#101E3D";
    c.fillRect(0, 0, W, Hh);
    c.lineCap = c.lineJoin = "round";
    // a stylised street network (shapes only)
    const r2 = seeded(17);
    c.strokeStyle = "#1E3566";
    c.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      let x = r2() * W;
      let y = r2() * Hh;
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r2() - 0.5) * 150;
        y += (r2() - 0.5) * 120;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    const P = sim.paths;
    const stroke = (path, from = 0) => {
      c.beginPath();
      let first = true;
      for (let i = 0; i < path.pts.length; i += 6) {
        const q = path.pts[i];
        if (q.s < from) continue;
        if (first) c.moveTo(mx(q.x), mz(q.z));
        else c.lineTo(mx(q.x), mz(q.z));
        first = false;
      }
      c.stroke();
    };
    c.strokeStyle = "#35579E";
    c.lineWidth = 3;
    P.toDock.forEach((p) => stroke(p));
    P.toBay.forEach((p) => stroke(p));
    c.strokeStyle = PAL.amber;
    c.shadowColor = PAL.amber;
    c.shadowBlur = 8;
    c.lineWidth = 4;
    stroke(P.fromDock.A[2.7]);
    stroke(P.fromDock.B[2.7]);
    c.shadowBlur = 0;
    drawPin(c, mx(L.docks.A.rearX - 1.2), mz(L.docks.A.z + 0.6), PAL.amber);
    drawPin(c, mx(L.recv.rearX - 0.6), mz(L.recv.z), PAL.amber);
    drawPin(c, mx(5.6), mz(-1.2), "#4F8FE0", 5);
    drawPin(c, mx(-0.6), mz(-4.2), "#4F8FE0", 5);
  }
  let screenAt = -1;
  function drawScreen(time) {
    sx.drawImage(bg, 0, 0);
    for (const t of sim.trucks) {
      if (t.state === "PARKED" || t.state === "CHARGING") continue;
      const x = mx(t.x);
      const y = mz(t.z);
      const live = TRIP[t.state];
      sx.shadowColor = live ? PAL.signalGlow : PAL.amberGlow;
      sx.shadowBlur = live ? 16 : 6;
      sx.fillStyle = live ? "#7CC6FF" : PAL.amberGlow;
      sx.beginPath();
      sx.arc(x, y, live ? 8 + Math.sin(time * 4) * 1.5 : 5, 0, Math.PI * 2);
      sx.fill();
      sx.shadowBlur = 0;
    }
    scene.screen.texture.needsUpdate = true;
  }
  drawScreen(0);

  // ---------------------------------------------------------------- simulation events
  const offs = [];
  const on = (name, cb) => offs.push(sim.on(name, cb));
  const attach = () => {
    on("ORDER", (job) => {
      const adm = sim.agents[1];
      orderState.t0 = sim.time;
      order.position.set(adm.x, groundY(adm.x, adm.z) + 0.95, adm.z);
      order.lookAt(SCREEN);
      order.scale.set(1, 1, order.position.distanceTo(SCREEN));
      pins.forEach((p) => {
        p.on = false;
      });
      showPin(pins[3], "unit", job.units[0], CARGO_GLYPH[job.type]);
      if (job.bulk && job.extra.length) showPin(pins[4], "unit", job.extra[0], CARGO_GLYPH[sim.units[job.extra[0]].type], true, 0.3);
    });
    on("BID", (job) => job.eligible.slice(0, 3).forEach((id, i) => showPin(pins[i], "truck", id, "person", false, i * 0.12)));
    on("MATCH", (job) => {
      pins.forEach((p) => {
        if (p.kind !== "truck") return;
        if (p.id === job.truck) p.chosen = true;
        else p.on = false;
      });
      const u = sim.units[job.units[0]];
      const sl = L.slots[u.slot];
      holoState.t0 = sim.time;
      holoState.to.set(sl.x, TH + 0.6, sl.z);
      holo.position.set(sl.x + 1.5, 3.0, sl.z * 0.75 + 0.2);
    });
    on("ASSIGN", () =>
      pins.forEach((p) => {
        p.on = false;
      })
    );
    on("EPOD", (job) => {
      const d = sim.agents[7 + job.truck];
      doc.t0 = sim.time;
      doc.from.set(d.x, 1.25, d.z);
      doc.to.copy(SCREEN);
    });
    on("INVOICE", () => {
      const o = sim.agents[5];
      coin.t0 = sim.time + 0.15;
      coin.from.copy(SCREEN);
      coin.to.set(o.x, 1.3, o.z);
    });
    on("BOX", ({ truck, from }) => {
      looseBox.t0 = sim.time;
      looseBox.from.set(from.x, groundY(from.x, from.z) + 0.75, from.z);
      rearPoint(truck, looseBox.to);
    });
    on("GEOFENCE", () => {
      geoState.t0 = sim.time;
    });
    return () => offs.splice(0).forEach((off) => off());
  };

  // ---------------------------------------------------------------- per frame
  let flowOn = 0;
  function update(dt, camera) {
    const time = sim.time;
    const cam = camera.position;
    const yawTo = (x, z) => Math.atan2(cam.x - x, cam.z - z);

    let onRoute = false;
    for (let i = 0; i < trucks.length; i++) {
      updateTruck(trucks[i], sim.trucks[i], time, dt);
      if (TRIP[sim.trucks[i].state]) onRoute = true;
    }
    const f = sim.forklift;
    forklift.root.position.set(f.x, TH, f.z);
    forklift.root.rotation.y = f.yaw;
    forklift.forks.position.y = f.lift * 0.42;
    jack.root.position.x = L.jack.outX + (L.jack.inX - L.jack.outX) * sim.jack.k;
    for (let i = 0; i < units.length; i++) placeUnit(units[i], sim.units[i], time);

    for (let i = 0; i < cast.length; i++) {
      const a = sim.agents[i];
      const rig = cast[i];
      const inCab = a.kind === "driver" && a.seated && !a.boarding;
      rig.iconYaw = yawTo(a.x, a.z);
      animateFigure(rig, a, time, dt, groundY(a.x, a.z), a.riding ? FORK_SEAT : CAB_SEAT);
      rig.legL.visible = rig.legR.visible = !inCab;
      if (a.riding) {
        rig.root.position.x -= Math.sin(a.yaw) * 0.2;
        rig.root.position.z -= Math.cos(a.yaw) * 0.2;
      }
    }

    // pins: pop in with a small overshoot, bob, always face the camera on the y axis
    for (const p of pins) {
      const target = p.on && time >= p.t0 ? 1 : 0;
      if (target) p.s = easeOutBack((time - p.t0) / 0.35);
      else p.s = Math.max(0, p.s - dt * 4);
      p.g.visible = p.s > 0.01;
      if (!p.g.visible) continue;
      let y;
      if (p.kind === "truck") {
        const t = sim.trucks[p.id];
        p.g.position.set(t.x, 0, t.z);
        y = 1.42;
      } else {
        const u = sim.units[p.id];
        const sl = L.slots[Math.max(0, u.slot)];
        p.g.position.set(sl.x, 0, sl.z);
        y = TH + 0.95;
      }
      p.g.position.y = y + Math.sin(time * Math.PI) * 0.04;
      p.g.rotation.y = yawTo(p.g.position.x, p.g.position.z);
      p.g.scale.setScalar(p.s * (p.dim ? 0.78 : 1));
      p.blue += ((p.chosen ? 1 : 0) - p.blue) * Math.min(1, dt * 8);
      p.mat.color.copy(NAVY_PIN).lerp(BLUE_PIN, p.blue);
      if (p.dim) p.mat.color.multiplyScalar(0.7);
      p.mat.emissiveIntensity = p.blue * 1.5;
    }

    // match hologram: arc fills, teal check pops, beam onto the cargo, then it fades
    const ha = time - holoState.t0;
    const hOn = ha >= 0 && ha < T.holoLife;
    holo.visible = beam.visible = beamPool.visible = hOn;
    if (hOn) {
      // reduced motion: the hologram eases in without the overshoot
      const s = Math.min(reduced ? smooth(ha / 0.35) : easeOutBack(ha / 0.35), 1 - smooth((ha - (T.holoLife - 0.4)) / 0.4) + 0.0001);
      holo.scale.setScalar(Math.max(0.001, s));
      holo.position.y = 3.0 + Math.sin(time * 1.3) * 0.04;
      holo.lookAt(cam);
      const k = clamp01(ha / T.holoFill);
      arc.geometry.setDrawRange(0, Math.round(k * SEG) * SEG_VERTS);
      const c = ha > T.holoFill ? easeOutBack((ha - T.holoFill) / 0.35) : 0;
      check.visible = c > 0.01;
      check.scale.setScalar(Math.max(0.001, c));
      v.copy(holo.position);
      v.y -= 0.8 * s;
      v2.copy(holoState.to).sub(v);
      const len = v2.length();
      beam.position.copy(v);
      beam.quaternion.setFromUnitVectors(DOWN, v2.normalize());
      beam.scale.set(s, len, s);
      beamMat.uniforms.uAlpha.value = s * (0.25 + 0.3 * k);
      beamPool.position.set(holoState.to.x, TH + 0.04, holoState.to.z);
      beamPool.material.opacity = 0.5 * s * (0.4 + 0.6 * k);
    }

    // order beam
    const oa = time - orderState.t0;
    order.visible = oa >= 0 && oa < T.orderBeam + 0.4;
    if (order.visible) {
      const k = clamp01(oa / T.orderBeam);
      orderMat.opacity = Math.min(1, oa / 0.2) * (1 - smooth((oa - T.orderBeam) / 0.4)) * 0.9;
      orderDot.position.set(0, 2 * k * (1 - k) * 1.1, k);
      orderDot.scale.set(1, 1, 1 / order.scale.z);
      orderDot.visible = k < 1;
    }

    const camYawDoc = yawTo(doc.mesh.position.x, doc.mesh.position.z);
    fly(doc, time);
    fly(coin, time);
    fly(looseBox, time);
    doc.mesh.rotation.y = camYawDoc;
    coin.mesh.rotation.y = yawTo(coin.mesh.position.x, coin.mesh.position.z) + (reduced ? 0 : Math.sin(time * 5) * 0.5);

    // geofence ring draws on, holds, fades
    const ga = time - geoState.t0;
    geo.visible = ga >= 0 && ga < 3.2;
    if (geo.visible) {
      geo.geometry.setDrawRange(0, Math.round(clamp01(ga / T.geofence) * GEO_SEG) * 6);
      geoMat.opacity = 0.9 * (1 - smooth((ga - 2.2) / 1.0));
    }

    // GPS pings above every truck on a trip (one slow ring each, well under 1 Hz)
    let n = 0;
    for (const t of sim.trucks) {
      if (!TRIP[t.state] || n >= pings.length) continue;
      const m = pings[n++];
      const ph = ((time + t.id * 0.5) % T.ping) / T.ping;
      m.visible = true;
      m.position.set(t.x, 1.5, t.z);
      // reduced motion: a static ring instead of an expanding ping
      m.scale.setScalar(reduced ? 0.7 : 0.2 + 0.7 * ph);
      m.material.opacity = reduced ? 0.6 : (1 - ph) * 0.85;
    }
    for (; n < pings.length; n++) pings[n].visible = false;

    // slow breathing lights (never a strobe)
    const still = reduced ? 0 : 1;
    scene.beaconMat.color.set(PAL.amberGlow).multiplyScalar(1.7 + still * 0.5 * Math.sin(time * Math.PI * 0.5));
    scene.chargerMat.color.set(PAL.evGlow).multiplyScalar(0.8 + sim.charging * (1.0 + still * 0.4 * Math.sin(time * 4)));
    scene.pools.forEach((p, i) => {
      p.material.opacity = p.userData.base * (1 + still * 0.05 * Math.sin(time * 1.1 + i * 1.7));
    });
    scene.chargerPool.material.opacity = 0.14 + 0.34 * sim.charging;
    scene.door.scale.y = 1 - 0.93 * smooth(sim.door);
    flowOn += ((onRoute ? 1 : 0) - flowOn) * Math.min(1, dt * 3);
    scene.flowMat.opacity = flowOn * 0.9;
    scene.dashTex.offset.x -= (dt * 0.3) / 1.6;

    if (time - screenAt > 0.1 || time < screenAt) {
      screenAt = time;
      drawScreen(time);
    }
  }

  return { root, update, attach, holo };
}
