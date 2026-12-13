// Static Kargo yard: platform, lanes with amber piping, shipper terrace and docks, containers,
// kiosk, dispatch tower, receiver warehouse, charger and the universe. Everything is
// procedural clay; no text, letters, digits or logos anywhere in 3D.
import * as THREE from "three";
import { toCreasedNormals, mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clay, glow, put, bakeStatic, frameGeometry } from "../../_shared/builders";
import { clayTexture, guardShader, boxUV, pool, blob, FX_LAYER } from "../../_shared/clay";
import { PAL } from "../palette";
import { L } from "../sim/layout";
import { buildPlan } from "../sim/paths";
import { parts, vclay, rbox, box, seeded, jitter, glyph } from "./kit";

const H = Math.PI / 2;
const LANE_W = 1.08;

// ---------------------------------------------------------------- cargo kit (also used by the pooled units)
export function unitGeometry(type, seed = 3) {
  const rnd = seeded(seed);
  const p = parts();
  if (type === "pallet") {
    for (const z of [-0.34, 0, 0.34]) p.add(box(0.84, 0.06, 0.1), PAL.palletDark, 0, 0.03, z);
    for (const x of [-0.35, -0.175, 0, 0.175, 0.35]) p.add(box(0.14, 0.035, 0.84), jitter(PAL.pallet, rnd), x, 0.078, 0);
    const card = (w, h, d, x, y, z, ry = 0) => {
      p.add(rbox(w, h, d, 0.03), jitter(rnd() < 0.5 ? PAL.cardboard : PAL.cardboardLight, rnd, 0.06), x, y + h / 2, z, 0, ry, 0);
      p.add(box(0.07, h + 0.008, d + 0.008), "#946238", x, y + h / 2, z, 0, ry, 0); // tape band
    };
    for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) card(0.385, 0.3, 0.385, x, 0.096, z);
    card(0.4, 0.27, 0.42, -0.17, 0.396, -0.12, 0.12);
    card(0.36, 0.25, 0.36, 0.2, 0.396, 0.16, -0.1);
  } else if (type === "container_load") {
    // the navy cargo cube from kargo-2: panelled sides and a lid
    const c = "#3A4E86";
    for (const x of [-0.26, 0.26]) p.add(box(0.12, 0.05, 0.7), PAL.navy, x, 0.025, 0);
    p.add(rbox(0.76, 0.6, 0.76, 0.05, 2), c, 0, 0.35, 0);
    p.add(rbox(0.8, 0.07, 0.8, 0.03), "#465C9A", 0, 0.66, 0);
    for (let k = 0; k < 4; k++) {
      const a = k * H;
      for (const o of [-0.17, 0.17]) p.add(rbox(0.3, 0.46, 0.02, 0.008), "#324377", Math.sin(a) * 0.38 + Math.cos(a) * o, 0.35, Math.cos(a) * 0.38 - Math.sin(a) * o, 0, a, 0);
    }
  } else {
    // chilled: a rust crate with a snowflake (three crossed bars) on every side
    p.add(rbox(0.72, 0.56, 0.72, 0.05, 2), PAL.rust, 0, 0.3, 0);
    for (const y of [0.1, 0.5]) p.add(rbox(0.76, 0.07, 0.76, 0.025), "#9C4925", 0, y, 0);
    for (let k = 0; k < 4; k++) {
      const a = k * H;
      for (let j = 0; j < 3; j++) p.add(box(0.26, 0.04, 0.014), PAL.cream, Math.sin(a) * 0.365, 0.3, Math.cos(a) * 0.365, 0, a, (j * Math.PI) / 3);
    }
  }
  return p.geometry();
}

function containerParts(p, color, rib, len = 2.0) {
  p.add(rbox(len, 0.9, 0.9, 0.035), color, 0, 0.45, 0);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + 0.16 + (i * (len - 0.32)) / (n - 1);
    for (const s of [-1, 1]) p.add(box(0.04, 0.74, 0.03), rib, x, 0.45, s * 0.452);
    p.add(box(0.04, 0.03, 0.84), rib, x, 0.902, 0);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(0.07, 0.9, 0.07), rib, sx * (len / 2 - 0.02), 0.45, sz * 0.43);
  for (const z of [-0.26, -0.09, 0.09, 0.26]) p.add(new THREE.CylinderGeometry(0.014, 0.014, 0.76, 6), rib, len / 2 + 0.012, 0.45, z);
  return p;
}

// ---------------------------------------------------------------- helpers
function softExtrude(shape, depth, bevel = 0.03, curveSegments = 24) {
  let g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments });
  g.rotateX(-H);
  g = toCreasedNormals(g, Math.PI / 3);
  return boxUV(g);
}

// flat ribbon along path samples {x, z, yaw}
function ribbon(pts, w, y) {
  const pos = [];
  const idx = [];
  pts.forEach((q, i) => {
    const nx = Math.cos(q.yaw);
    const nz = -Math.sin(q.yaw);
    pos.push(q.x - (nx * w) / 2, y, q.z - (nz * w) / 2, q.x + (nx * w) / 2, y, q.z + (nz * w) / 2);
    if (i) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}
const thin = (path, back = 0, fwd = 0, from = 0, to = Infinity) => {
  const src = path.pts.filter((q) => q.s >= from && q.s <= to);
  const out = src.filter((_, i) => i % 4 === 0 || i === src.length - 1).map((q) => ({ x: q.x, z: q.z, yaw: q.yaw }));
  if (back) {
    const a = out[0];
    out.unshift({ x: a.x - Math.sin(a.yaw) * back, z: a.z - Math.cos(a.yaw) * back, yaw: a.yaw });
  }
  if (fwd) {
    const b = out[out.length - 1];
    out.push({ x: b.x + Math.sin(b.yaw) * fwd, z: b.z + Math.cos(b.yaw) * fwd, yaw: b.yaw });
  }
  return out;
};
const offset = (pts, d) => pts.map((q) => new THREE.Vector3(q.x + Math.cos(q.yaw) * d, 0.022, q.z - Math.sin(q.yaw) * d));
function tube(vecs, r = 0.022) {
  const curve = new THREE.CatmullRomCurve3(vecs, false, "centripetal");
  return new THREE.TubeGeometry(curve, Math.max(8, Math.ceil(curve.getLength() / 0.14)), r, 5, false);
}
// U-shaped outline around a parked truck: open at xOpen, rounded and closed at xClosed
function outlineU(xOpen, xClosed, zc, hw, r = 0.3) {
  const sg = Math.sign(xClosed - xOpen);
  const v = [];
  v.push(new THREE.Vector3(xOpen, 0.022, zc - hw));
  const cx = xClosed - sg * r;
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * H;
    v.push(new THREE.Vector3(cx + sg * Math.sin(a) * r, 0.022, zc - hw + r - Math.cos(a) * r));
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * H;
    v.push(new THREE.Vector3(cx + sg * Math.cos(a) * r, 0.022, zc + hw - r + Math.sin(a) * r));
  }
  v.push(new THREE.Vector3(xOpen, 0.022, zc + hw));
  // straight runs need a few knots or the spline bulges
  const out = [];
  for (let i = 0; i < v.length - 1; i++) {
    const n = Math.max(1, Math.round(v[i].distanceTo(v[i + 1]) / 0.3));
    for (let k = 0; k < n; k++) out.push(v[i].clone().lerp(v[i + 1], k / n));
  }
  out.push(v[v.length - 1]);
  return out;
}

function platformTop() {
  const N = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, "#2A3760");
  g.addColorStop(0.55, PAL.platformTop);
  g.addColorStop(1, "#171F36");
  x.fillStyle = g;
  x.fillRect(0, 0, N, N);
  // soft noise-warped contour rings
  x.lineWidth = 3;
  x.shadowColor = "rgba(150,175,240,0.5)";
  x.shadowBlur = 4;
  x.strokeStyle = "rgba(150,175,240,0.075)";
  for (let i = 0; i < 14; i++) {
    const r = 56 + i * 33;
    x.beginPath();
    for (let k = 0; k <= 180; k++) {
      const a = (k / 180) * Math.PI * 2;
      const rr = r + 13 * Math.sin(a * 3 + i * 1.7) + 8 * Math.sin(a * 5 - i * 0.9) + 5 * Math.sin(a * 9 + i * 2.3);
      const px = N / 2 + Math.cos(a) * rr;
      const py = N / 2 + Math.sin(a) * rr;
      if (k) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const grain = clayTexture().clone();
  grain.repeat.set(12, 12);
  grain.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: 1, metalness: 0, roughnessMap: grain, bumpMap: grain, bumpScale: 0.6, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#5C6DB5") });
  m.onBeforeCompile = guardShader;
  return m;
}

// ---------------------------------------------------------------- the scene
export function buildScene(tier) {
  const root = new THREE.Group();
  const C = (hex) => clay(hex);
  const S = (hex) => clay(hex, { sheen: true });
  const pools = [];
  const addPool = (color, w, d, x, z, o, y = 0.03) => {
    const m = pool(color, w, d, o);
    m.position.set(x, y, z);
    root.add(m);
    pools.push(m);
    return m;
  };
  const shadow = (w, d, x, z, y = 0.014, o = 0.5) => {
    if (tier.shadows) return;
    const b = blob(w, d, o);
    b.position.set(x, y, z);
    root.add(b);
  };
  const R = L.platformR;
  const TH = L.terraceH;

  // ---- platform: thick disc, bevelled rim, thinner lower step ----
  const prof = [[0, -0.86], [R + 0.12, -0.86], [R + 0.25, -0.76], [R + 0.25, -0.6], [R + 0.2, -0.55], [R, -0.55], [R, -0.14], [R - 0.02, -0.07], [R - 0.07, -0.02], [R - 0.14, 0], [R - 0.3, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  put(root, new THREE.LatheGeometry(prof, 96), S(PAL.platformSide), 0, 0, 0, { cast: false });
  put(root, new THREE.TorusGeometry(R - 0.1, 0.035, 5, 96).rotateX(H), S(PAL.rim), 0, -0.012, 0, { cast: false });
  const top = new THREE.Mesh(new THREE.CircleGeometry(R - 0.2, 96).rotateX(-H), platformTop());
  top.position.y = 0.001;
  top.receiveShadow = true;
  top.userData.dynamic = true;
  root.add(top);

  // ---- lanes: a darker recessed surface under every path a truck drives ----
  const plan = buildPlan();
  const P = plan.paths;
  const laneGeos = [];
  const lane = (pts) => laneGeos.push(ribbon(pts, LANE_W, 0.004));
  L.trucks.forEach((tr, i) => {
    lane(thin(P.toDock[i], tr.len / 2 + 0.2));
    lane(thin(P.toBay[i]));
    lane(thin(P.bayRev[i], 0, tr.len / 2 + 0.2));
  });
  for (const k of ["A", "B"]) {
    lane(thin(P.dockRev[k][2.7], 0, 1.45));
    lane(thin(P.fromDock[k][2.7]));
  }
  lane(thin(P.recvRev[1], 0, 1.5));
  const laneMesh = put(root, mergeGeometries(laneGeos), C("#1A2340"), 0, 0, 0, { cast: false });
  laneMesh.userData.dynamic = true; // keep its own draw call, drawn after the platform top

  // glowing amber piping: both edges of the delivery lane, and a rounded outline around every stand
  const long = P.fromDock.B[2.7];
  const longPts = thin(long, 0, 0, long.longS + 0.6);
  const edges = [offset(longPts, LANE_W / 2), offset(longPts, -LANE_W / 2)];
  const pipes = edges.map((v) => tube(v));
  L.bays.forEach((b, i) => {
    const hl = L.trucks[i].len / 2;
    pipes.push(tube(outlineU(b.x - hl - 0.5, b.x + hl + 0.24, b.z, 0.64)));
  });
  for (const k of ["A", "B"]) pipes.push(tube(outlineU(0.7, L.docks[k].rearX + 0.06, L.docks[k].z, 0.64, 0.12)));
  pipes.push(tube(outlineU(-0.05, L.recv.rearX - 0.06, L.recv.z, 0.64, 0.12)));
  const piping = new THREE.Mesh(mergeGeometries(pipes.map((g) => g.toNonIndexed())), glow(PAL.amber, 1.7));
  piping.layers.set(FX_LAYER);
  root.add(piping);
  // a slow flow of light along the active route (a scrolling dash; shown only while a truck is on it)
  const dashC = document.createElement("canvas");
  dashC.width = 64;
  dashC.height = 4;
  const dx = dashC.getContext("2d");
  const dg = dx.createLinearGradient(0, 0, 64, 0);
  dg.addColorStop(0, "#000");
  dg.addColorStop(0.35, "#000");
  dg.addColorStop(0.55, "#fff");
  dg.addColorStop(0.75, "#000");
  dg.addColorStop(1, "#000");
  dx.fillStyle = dg;
  dx.fillRect(0, 0, 64, 4);
  const dashTex = new THREE.CanvasTexture(dashC);
  dashTex.wrapS = THREE.RepeatWrapping;
  dashTex.repeat.set(long.len / 1.6, 1);
  const flowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.amberGlow).multiplyScalar(2.2), alphaMap: dashTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const flow = new THREE.Mesh(mergeGeometries(edges.map((v) => tube(v, 0.034))), flowMat);
  flow.layers.set(FX_LAYER);
  root.add(flow);

  // ---- shipper terrace (a low raised yard) and the loading docks ----
  const tr = L.terraceR;
  const tz = L.terraceZ;
  const tx = L.terraceX;
  const sh = new THREE.Shape();
  sh.moveTo(tx, -tz);
  sh.lineTo(-Math.sqrt(tr * tr - tz * tz), -tz);
  sh.absarc(0, 0, tr, Math.atan2(-tz, -Math.sqrt(tr * tr - tz * tz)) + Math.PI * 2, Math.atan2(Math.sqrt(tr * tr - tx * tx), tx), true);
  sh.closePath();
  put(root, softExtrude(sh, TH, 0.03, 40), S("#222D49"), 0, 0, 0, { cast: false });
  // dock edge: kerb, rubber bumpers, lamp posts, amber lamps
  put(root, rbox(0.16, 0.2, 4.1, 0.05), S(PAL.steel), tx - 0.04, 0.1, -0.9);
  const lampMat = glow(PAL.amberGlow, 2.0);
  for (const k of ["A", "B"]) {
    const d = L.docks[k];
    for (const s of [-1, 1]) put(root, rbox(0.1, 0.16, 0.16, 0.04), C(PAL.tyre), tx + 0.07, 0.13, d.z + s * 0.3);
    const lz = d.z + (k === "A" ? -0.95 : 0.95);
    put(root, new THREE.CylinderGeometry(0.035, 0.045, 1.25, 8), C(PAL.steel), tx - 0.3, TH + 0.62, lz);
    put(root, rbox(0.34, 0.07, 0.2, 0.03), C(PAL.steel), tx - 0.18, TH + 1.25, lz);
    put(root, new THREE.SphereGeometry(0.06, 10, 8).scale(1.3, 0.6, 1.3), lampMat, tx - 0.08, TH + 1.2, lz, { cast: false });
    addPool(PAL.amberGlow, 2.2, 2.0, tx + 0.3, lz + (k === "A" ? 0.5 : -0.5), 0.3);
  }

  // ---- stacked containers, static crates with engraved icons ----
  const co = L.containers;
  const lower = containerParts(parts(), PAL.container, PAL.containerLight).mesh(vclay({ sheen: true }));
  lower.position.set(co.x, TH, co.z);
  lower.rotation.y = 0.04;
  const upper = containerParts(parts(), "#3A5A9E", "#4B6FB8").mesh(vclay({ sheen: true }));
  upper.position.set(co.x - 0.12, TH + 0.9, co.z - 0.02);
  upper.rotation.y = -0.05;
  root.add(lower, upper);
  shadow(3.2, 1.9, co.x, co.z, TH + 0.012);
  const icon = (name, x, y, z, ry = 0, size = 0.26, color = "#1B2238") => {
    const m = glyph(name, size, color);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    root.add(m);
  };
  icon("box", co.x + 0.55, TH + 0.42, co.z + 0.475, 0.04, 0.3, "#8FA6DE");
  icon("glass", co.x + 0.15, TH + 0.42, co.z + 0.475, 0.04, 0.3, "#8FA6DE");
  const crate = (x, z, y, s, color, name) => {
    put(root, rbox(s, s * 0.82, s, 0.05, 2), C(color), x, y + s * 0.41, z);
    put(root, rbox(s + 0.04, 0.06, s + 0.04, 0.025), C(color === PAL.rust ? "#9C4925" : "#222C48"), x, y + s * 0.82 - 0.05, z);
    const dark = color === PAL.rust ? "#5E2A12" : "#8FA6DE";
    icon(name, x, y + s * 0.38, z + s / 2 + 0.004, 0, s * 0.42, dark);
    icon(name, x + s / 2 + 0.004, y + s * 0.38, z, H, s * 0.42, dark);
    return y + s * 0.82;
  };
  const y1 = crate(-5.72, -3.0, TH, 0.74, PAL.rust, "weight");
  crate(-5.74, -3.02, y1, 0.5, PAL.navyCrate, "glass");
  crate(-5.28, -3.98, TH, 0.66, PAL.navyCrate, "snow");
  shadow(1.6, 1.6, -5.6, -3.3, TH + 0.012);

  // ---- shipper office kiosk ----
  const ki = L.kiosk;
  put(root, rbox(0.8, 0.95, 0.8, 0.1, 2), S(PAL.steel), ki.x, TH + 0.475, ki.z);
  put(root, rbox(0.96, 0.1, 0.96, 0.045), S(PAL.towerTrim), ki.x, TH + 0.98, ki.z);
  const kf = put(root, frameGeometry({ w: 0.42, h: 0.34, border: 0.05, depth: 0.07, r: 0.05 }), S(PAL.towerTrim), ki.x + 0.4, TH + 0.56, ki.z);
  kf.rotation.y = H;
  const winMat = glow(PAL.amber, 1.7);
  const kw = put(root, new THREE.PlaneGeometry(0.42, 0.34), winMat, ki.x + 0.425, TH + 0.56, ki.z, { cast: false });
  kw.rotation.y = H;
  addPool(PAL.amberGlow, 1.6, 1.5, ki.x + 0.95, ki.z, 0.32, TH + 0.03);
  shadow(1.5, 1.5, ki.x, ki.z, TH + 0.012);

  // ---- dispatch tower (front faces +z) ----
  const tw = new THREE.Group();
  tw.position.set(L.tower.x, 0, L.tower.z);
  tw.scale.setScalar(L.towerScale);
  root.add(tw);
  const navy = S(PAL.towerNavy);
  const trim = S(PAL.towerTrim);
  put(tw, rbox(1.75, 0.18, 1.35, 0.07, 2), navy, 0, 0.09, 0);
  put(tw, rbox(1.4, 1.75, 1.0, 0.13, 3), navy, 0, 1.055, 0);
  put(tw, rbox(1.46, 0.09, 1.06, 0.04), trim, 0, 1.9, 0);
  put(tw, rbox(1.0, 0.09, 0.9, 0.04), trim, 0, 1.99, 0);
  put(tw, rbox(0.85, 0.55, 0.75, 0.11, 2), navy, 0, 2.28, 0);
  put(tw, new THREE.CylinderGeometry(0.14, 0.17, 0.09, 14), trim, 0, 2.6, 0);
  put(tw, new THREE.CapsuleGeometry(0.055, 0.4, 3, 10), navy, 0, 2.9, 0);
  put(tw, new THREE.SphereGeometry(0.04, 8, 6), trim, 0, 3.17, 0);
  // beacon: a recessed round lamp in a bevelled bezel
  put(tw, new THREE.TorusGeometry(0.135, 0.04, 8, 20), trim, 0, 2.28, 0.385);
  const beaconMat = glow(PAL.amberGlow, 2.0, false);
  const beacon = put(tw, new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20).rotateX(H), beaconMat, 0, 2.28, 0.385, { cast: false });
  beacon.userData.dynamic = true;
  // map screen, recessed into a bevelled frame
  const SX = 0.13;
  const SY = 1.2;
  put(tw, frameGeometry({ w: 0.9, h: 0.68, border: 0.085, depth: 0.1, r: 0.07 }), trim, SX, SY, 0.5);
  const sc = document.createElement("canvas");
  sc.width = 360;
  sc.height = 272;
  const screenTex = new THREE.CanvasTexture(sc);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), new THREE.MeshBasicMaterial({ map: screenTex, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false }));
  screen.position.set(SX, SY, 0.545);
  screen.userData.dynamic = true;
  screen.layers.set(FX_LAYER);
  tw.add(screen);
  // two amber indicators under the screen, a side console, a pill light, small boxes and a cable
  for (const dxi of [-0.27, 0.27]) {
    put(tw, rbox(0.24, 0.2, 0.06, 0.04), trim, SX + dxi, 0.56, 0.51);
    put(tw, rbox(0.16, 0.12, 0.03, 0.025), winMat, SX + dxi, 0.56, 0.545, { cast: false });
  }
  put(tw, rbox(0.2, 0.44, 0.12, 0.05), trim, -0.56, 1.0, 0.53);
  put(tw, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12).rotateX(H), winMat, -0.56, 1.04, 0.6, { cast: false });
  put(tw, rbox(0.2, 0.09, 0.07, 0.04), C(PAL.rust), -0.54, 1.56, 0.51);
  put(tw, new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5), C(PAL.navy), -0.56, 0.55, 0.57);
  put(tw, rbox(0.15, 0.22, 0.14, 0.03), trim, -0.6, 0.29, 0.62);
  put(tw, rbox(0.13, 0.18, 0.13, 0.03), navy, -0.44, 0.27, 0.63);
  addPool(PAL.signalGlow, 2.6, 2.2, L.tower.x + 0.15, L.tower.z + 1.6, 0.3);
  addPool(PAL.amberGlow, 2.4, 1.6, L.tower.x, L.tower.z + 0.9, 0.16);
  shadow(2.6, 2.2, L.tower.x, L.tower.z);

  // ---- receiver warehouse: low and wide, roll-up door facing +x ----
  const wh = L.warehouse;
  const wy = 1.02;
  put(root, rbox(wh.w, wy, wh.d, 0.1, 2), S(PAL.steel), wh.x, wy / 2, wh.z);
  put(root, rbox(wh.w + 0.22, 0.1, wh.d + 0.22, 0.045), S(PAL.towerTrim), wh.x, wy + 0.03, wh.z);
  put(root, rbox(0.1, 0.16, 1.02, 0.04), S(PAL.towerTrim), wh.doorX + 0.03, 0.88, L.recv.z);
  for (const s of [-1, 1]) put(root, rbox(0.1, 0.82, 0.1, 0.035), S(PAL.towerTrim), wh.doorX + 0.03, 0.41, L.recv.z + s * 0.48);
  put(root, box(0.02, 0.8, 0.86), C("#0B1020"), wh.doorX + 0.012, 0.4, L.recv.z, { cast: false });
  put(root, rbox(0.62, 0.05, 1.2, 0.02), S("#222D49"), wh.doorX + 0.3, 0.025, L.recv.z, { cast: false });
  const door = new THREE.Group(); // six rounded slats that slide up into the lintel
  door.position.set(wh.doorX + 0.045, 0.8, L.recv.z);
  door.userData.dynamic = true;
  const slats = parts();
  for (let i = 0; i < 6; i++) slats.add(rbox(0.05, 0.125, 0.86, 0.02), i % 2 ? PAL.bumper : "#7A808C", 0, -0.066 - i * 0.133, 0);
  door.add(slats.mesh());
  root.add(door);
  const wf = put(root, frameGeometry({ w: 0.46, h: 0.26, border: 0.045, depth: 0.07, r: 0.05 }), S(PAL.towerTrim), wh.x - 0.2, 0.62, wh.z + wh.d / 2 - 0.005);
  wf.userData.keep = true;
  put(root, new THREE.PlaneGeometry(0.46, 0.26), winMat, wh.x - 0.2, 0.62, wh.z + wh.d / 2 + 0.02, { cast: false });
  addPool(PAL.amberGlow, 2.2, 2.0, wh.doorX + 0.9, L.recv.z, 0.26);
  shadow(2.3, 2.1, wh.x, wh.z);

  // ---- EV charging post ----
  const ch = L.charger;
  put(root, new THREE.CylinderGeometry(0.2, 0.23, 0.07, 14), C(PAL.bumper), ch.x, 0.035, ch.z);
  put(root, rbox(0.24, 0.85, 0.2, 0.08, 2), C(PAL.cab), ch.x, 0.47, ch.z);
  put(root, rbox(0.27, 0.12, 0.23, 0.05), C(PAL.evGreen), ch.x, 0.9, ch.z);
  const chargerMat = glow(PAL.evGlow, 1.0, false);
  const ring = put(root, new THREE.TorusGeometry(0.075, 0.02, 6, 18), chargerMat, ch.x, 0.62, ch.z + 0.105, { cast: false });
  ring.userData.dynamic = true;
  const cable = new THREE.CatmullRomCurve3([[0.12, 0.42, 0.04], [0.26, 0.2, 0.12], [0.2, 0.04, 0.3], [-0.02, 0.03, 0.42], [-0.2, 0.03, 0.34]].map(([a, b, c2]) => new THREE.Vector3(ch.x + a, b, ch.z + c2)));
  put(root, new THREE.TubeGeometry(cable, 16, 0.018, 5), C(PAL.charcoal), 0, 0, 0);
  const chargerPool = addPool(PAL.evGlow, 1.8, 1.8, ch.x, ch.z + 0.5, 0.22);
  shadow(0.9, 0.9, ch.x, ch.z);

  bakeStatic(root);
  return { root, piping, pools, flowMat, dashTex, beaconMat, chargerMat, chargerPool, door, screen: { canvas: sc, texture: screenTex } };
}

// The universe: a dark plane with faint concentric wavy contour lines, plus dim dust.
const NOISE = `
float sHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(sHash(i), sHash(i+vec2(1.0,0.0)), f.x), mix(sHash(i+vec2(0.0,1.0)), sHash(i+vec2(1.0,1.0)), f.x), f.y); }
float sFbm(vec2 p){ return 0.55*sNoise(p) + 0.3*sNoise(p*2.03+7.1) + 0.15*sNoise(p*4.1+3.3); }
`;
export function buildUniverse(dustCount) {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    depthWrite: false,
    fog: false,
    vertexShader: "varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position,1.0)).xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec2 vP; uniform float uTime; ${NOISE}
      void main(){
        float r = length(vP * vec2(1.0, 1.2));
        float w = r + (sFbm(vP * 0.11 + uTime * 0.004) - 0.5) * 6.5;
        float l = abs(fract(w * 0.62) - 0.5);
        float line = 1.0 - smoothstep(0.0, 0.012 + r * 0.0009, l);
        float fade = smoothstep(27.0, 9.0, r) * smoothstep(6.6, 8.6, r);
        gl_FragColor = vec4(vec3(0.62, 0.66, 0.8) * line * fade * 0.1 + vec3(0.0015, 0.0021, 0.0048), 1.0);
      }`,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-H), mat);
  plane.position.y = -1.5;
  plane.renderOrder = -2;
  g.add(plane);
  if (dustCount > 0) {
    const pos = new Float32Array(dustCount * 3);
    const rnd = seeded(5);
    for (let i = 0; i < dustCount; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 9 + rnd() * 18;
      pos.set([Math.cos(a) * r, -0.5 + rnd() * 9, Math.sin(a) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: "#7C88B0", size: 0.05, transparent: true, opacity: 0.45, depthWrite: false, fog: false })));
  }
  return { group: g, material: mat };
}
