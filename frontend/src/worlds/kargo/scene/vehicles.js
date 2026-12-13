// Sculpted toy vehicles: createTruck(variant), the compact forklift and the pallet jack.
// Each truck is a sprung body (one merged clay mesh + glass + lights) on separate wheels.
import * as THREE from "three";
import { pool, blob, FX_LAYER, boxUV } from "../../_shared/clay";
import { PAL } from "../palette";
import { L } from "../sim/layout";
import { parts, vclay, rbox, box } from "./kit";

const H = Math.PI / 2;
export const WHEEL_R = 0.17;

let wheelGeo = null;
function wheel() {
  if (wheelGeo) return wheelGeo;
  const prof = [[0.085, -0.07], [0.15, -0.07], [0.17, -0.04], [0.17, 0.04], [0.15, 0.07], [0.085, 0.07]].map(([r, y]) => new THREE.Vector2(r, y));
  wheelGeo = parts()
    .add(new THREE.LatheGeometry(prof, 12), PAL.tyre, 0, 0, 0, 0, 0, H)
    .add(new THREE.CylinderGeometry(0.09, 0.09, 0.15, 10), "#A9AFBA", 0, 0, 0, 0, 0, H)
    .add(new THREE.CylinderGeometry(0.035, 0.035, 0.17, 6), PAL.bumper, 0, 0, 0, 0, 0, H)
    .geometry();
  return wheelGeo;
}
let pairGeo = null;
// both wheels of one rear axle in a single mesh (keeps the wheel's own vertex colours)
function pairWithColours() {
  if (pairGeo) return pairGeo;
  const a = wheel().clone().translate(-0.41, 0, 0);
  const b = wheel().clone().translate(0.41, 0, 0);
  const g = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv", "color"]) {
    const A = a.attributes[name];
    const B = b.attributes[name];
    const arr = new Float32Array(A.array.length + B.array.length);
    arr.set(A.array, 0);
    arr.set(B.array, A.array.length);
    g.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize));
  }
  g.userData.boxUV = true;
  pairGeo = g;
  return g;
}

function boltGeometry() {
  const s = new THREE.Shape();
  [[0.08, 0.36], [-0.14, 0.02], [-0.01, 0.02], [-0.06, -0.3], [0.16, 0.08], [0.03, 0.08]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return boxUV(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).scale(0.75, 0.75, 1));
}

const bodyGeos = new Map();
function bodyGeometry(variant, len) {
  const key = `${variant}|${len}`;
  if (bodyGeos.has(key)) return bodyGeos.get(key);
  const hl = len / 2;
  const cz = hl - 0.37; // cab centre
  const p = parts();
  // chassis
  p.add(box(0.5, 0.1, len - 0.2), PAL.charcoal, 0, 0.25, -0.02);
  p.add(box(0.82, 0.05, 0.05), PAL.bumper, 0, 0.22, -hl + 0.03);
  // cab: lower block with a darker band, pillars, back wall and roof around the glass
  p.add(rbox(0.93, 0.46, 0.7, 0.1, 2), PAL.cab, 0, 0.45, cz);
  p.add(rbox(0.95, 0.14, 0.72, 0.05), PAL.cabDark, 0, 0.3, cz);
  p.add(box(0.9, 0.36, 0.07), PAL.cab, 0, 0.84, cz - 0.31);
  for (const s of [-1, 1]) {
    p.add(box(0.065, 0.36, 0.065), PAL.cab, s * 0.425, 0.84, cz + 0.305);
    p.add(box(0.05, 0.11, 0.035), PAL.charcoal, s * 0.535, 0.86, cz + 0.24); // mirror
    p.add(box(0.09, 0.022, 0.022), PAL.charcoal, s * 0.49, 0.84, cz + 0.24);
    p.add(rbox(0.12, 0.07, 0.4, 0.03), PAL.cabDark, s * 0.44, 0.385, hl - 0.42); // front fender
  }
  p.add(rbox(0.93, 0.1, 0.7, 0.045), PAL.cab, 0, 1.045, cz);
  p.add(rbox(0.96, 0.11, 0.1, 0.04), PAL.bumper, 0, 0.26, hl - 0.03);
  for (let i = 0; i < 4; i++) p.add(box(0.4, 0.022, 0.02), PAL.charcoal, 0, 0.43 + i * 0.043, hl - 0.012);
  p.add(rbox(0.5, 0.2, 0.02, 0.008), "#9BA1AD", 0, 0.495, hl - 0.018);

  // cargo body
  const z0 = -hl + 0.03;
  const z1 = cz - 0.39;
  const bl = z1 - z0;
  const bc = (z0 + z1) / 2;
  if (variant === "container") {
    p.add(box(0.93, 0.06, bl), PAL.bumper, 0, 0.36, bc);
    p.add(rbox(0.9, 0.8, bl - 0.02, 0.03), PAL.container, 0, 0.79, bc);
    const n = Math.round(bl / 0.15);
    for (let i = 0; i < n; i++) {
      const z = z0 + 0.1 + (i * (bl - 0.2)) / (n - 1);
      for (const s of [-1, 1]) p.add(box(0.03, 0.68, 0.04), PAL.containerLight, s * 0.452, 0.79, z);
    }
    for (const sx of [-1, 1]) for (const z of [z0 + 0.03, z1 - 0.03]) p.add(box(0.07, 0.8, 0.07), PAL.containerLight, sx * 0.43, 0.79, z);
    for (const x of [-0.26, -0.09, 0.09, 0.26]) p.add(new THREE.CylinderGeometry(0.013, 0.013, 0.7, 5), PAL.containerLight, x, 0.79, z0 - 0.002);
  } else if (variant === "ev") {
    p.add(rbox(0.93, 0.32, bl, 0.05), PAL.boxBody, 0, 0.5, bc);
    p.add(rbox(0.94, 0.56, bl + 0.01, 0.06, 2), PAL.evGreen, 0, 0.9, bc);
    const bolt = boltGeometry();
    for (const s of [-1, 1]) p.add(bolt, "#356E30", s * 0.472, 0.9, bc, 0, s * H, 0);
    for (const s of [-1, 1]) p.add(rbox(0.42, 0.46, 0.014, 0.01), "#458C3E", s * 0.22, 0.9, z0 - 0.004);
  } else {
    p.add(rbox(0.93, 0.84, bl, 0.06, 2), PAL.boxBody, 0, 0.76, bc);
    p.add(box(0.95, 0.05, bl - 0.1), "#7B8290", 0, 0.37, bc);
    for (const s of [-1, 1]) {
      p.add(rbox(0.42, 0.72, 0.014, 0.01), "#9BA1AD", s * 0.22, 0.77, z0 - 0.004);
      for (const y of [0.55, 0.99]) p.add(box(0.035, 0.06, 0.02), PAL.charcoal, s * 0.43, y, z0 - 0.008);
    }
  }
  const geo = p.geometry();
  bodyGeos.set(key, geo);
  return geo;
}

let lightGeo = null;
function lightGeometries(hl) {
  if (!lightGeo) lightGeo = new Map();
  if (lightGeo.has(hl)) return lightGeo.get(hl);
  const head = parts();
  for (const s of [-1, 1]) {
    head.add(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 12), PAL.headlight, s * 0.32, 0.385, hl - 0.012, H, 0, 0);
    head.add(box(0.035, 0.035, 0.02), PAL.amber, s * 0.445, 0.385, hl - 0.012);
  }
  const tail = parts();
  for (const s of [-1, 1]) tail.add(box(0.11, 0.05, 0.02), "#ffffff", s * 0.35, 0.3, -hl + 0.0);
  const out = { head: head.geometry(), tail: tail.geometry() };
  lightGeo.set(hl, out);
  return out;
}

const glassGeo = boxUV(rbox(0.87, 0.33, 0.63, 0.05));
let glassMat = null;

export function createTruck(spec, tier) {
  const { variant, len } = spec;
  const hl = len / 2;
  const cz = hl - 0.37;
  const root = new THREE.Group();
  const body = new THREE.Group(); // sprung on the chassis: rolls in curves, pitches on braking
  root.add(body);

  const shell = new THREE.Mesh(bodyGeometry(variant, len), vclay());
  shell.castShadow = true;
  shell.receiveShadow = true;
  body.add(shell);

  if (!glassMat) {
    glassMat = new THREE.MeshStandardMaterial({ color: "#070D1F", roughness: 0.3, metalness: 0, transparent: true, opacity: 0.58, envMapIntensity: 0.7 });
  }
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.set(0, 0.845, cz);
  glass.renderOrder = 2;
  body.add(glass);

  const lg = lightGeometries(hl);
  const headMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const head = new THREE.Mesh(lg.head, headMat);
  const tailMat = new THREE.MeshBasicMaterial({ color: PAL.amber, toneMapped: false });
  const tail = new THREE.Mesh(lg.tail, tailMat);
  head.layers.set(FX_LAYER);
  tail.layers.set(FX_LAYER);
  body.add(head, tail);

  let port = null;
  if (variant === "ev") {
    port = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12).rotateZ(H), new THREE.MeshBasicMaterial({ color: PAL.evGlow, toneMapped: false }));
    port.position.set(-0.475, 0.5, cz - 0.62);
    port.layers.set(FX_LAYER);
    body.add(port);
  }

  // wheels: two steering front wheels, one or two rear axles
  const wmat = vclay();
  const front = [-1, 1].map((s) => {
    const steer = new THREE.Group();
    steer.position.set(s * 0.41, WHEEL_R, hl - 0.42);
    const m = new THREE.Mesh(wheel(), wmat);
    steer.add(m);
    root.add(steer);
    return { steer, m };
  });
  const rear = (variant === "container" ? [-hl + 0.42, -hl + 0.82] : [-hl + 0.5]).map((z) => {
    const m = new THREE.Mesh(pairWithColours(), wmat);
    m.position.set(0, WHEEL_R, z);
    root.add(m);
    return m;
  });

  // two soft warm pools in front of the headlights (they move with the truck)
  const pools = [-1, 1].map((s) => {
    const m = pool(PAL.headlight, 0.75, 2.0, 0);
    m.position.set(s * 0.3, 0.035, hl + 0.95);
    root.add(m);
    return m;
  });
  const b = blob(1.7, len + 0.9, tier.shadows ? 0.3 : 0.55);
  b.position.y = 0.012;
  root.add(b);

  return { root, body, front, rear, headMat, tailMat, pools, port, hl, variant, light: 0, roll: 0, pitch: 0, steer: 0, tail: 0 };
}

export function updateTruck(rig, t, time, dt) {
  rig.root.position.set(t.x, 0, t.z);
  rig.root.rotation.y = t.yaw;
  const k = 1 - Math.exp(-dt * 6);
  const dir = t.reverse ? -1 : 1;
  const roll = Math.max(-0.035, Math.min(0.035, t.curv * t.speed * t.speed * 0.03));
  const pitch = Math.max(-0.026, Math.min(0.026, -t.accel * 0.013 * dir));
  rig.roll += (roll - rig.roll) * k;
  rig.pitch += (pitch - rig.pitch) * k;
  rig.body.rotation.set(rig.pitch, 0, rig.roll);
  const spin = t.dist / WHEEL_R;
  const steer = Math.max(-0.5, Math.min(0.5, t.curv * 1.6 * dir));
  rig.steer += (steer - rig.steer) * k;
  for (const f of rig.front) {
    f.steer.rotation.y = rig.steer;
    f.m.rotation.x = spin;
  }
  for (const r of rig.rear) r.rotation.x = spin;

  const away = t.state !== "PARKED" && t.state !== "CHARGING";
  rig.light += ((t.lights || away ? 1 : 0) - rig.light) * Math.min(1, dt * 5);
  rig.headMat.color.setScalar(0.22 + rig.light * 1.9);
  for (const p of rig.pools) {
    p.material.opacity = 0.42 * rig.light;
    p.visible = rig.light > 0.02;
  }
  // amber reverse lights while backing in; one brake pulse on every stop
  const reversing = t.reverse && (t.speed > 0 || t.pause > 0);
  const brake = time - t.brakeAt < 0.5 ? 1 : 0;
  rig.tail += ((reversing || brake ? 1 : 0) - rig.tail) * Math.min(1, dt * 12);
  rig.tailMat.color.set(PAL.amber).multiplyScalar(0.3 + rig.tail * 1.9);
}

// ---------------------------------------------------------------- forklift
export function createForklift(tier) {
  const root = new THREE.Group();
  const p = parts();
  const O = PAL.forklift;
  p.add(rbox(0.62, 0.34, 0.78, 0.1, 2), O, 0, 0.31, -0.12);
  p.add(rbox(0.6, 0.3, 0.24, 0.09, 2), "#D4821F", 0, 0.36, -0.5); // counterweight
  p.add(rbox(0.34, 0.07, 0.3, 0.03), PAL.charcoal, 0, 0.5, -0.2); // seat
  p.add(rbox(0.34, 0.26, 0.06, 0.03), PAL.charcoal, 0, 0.64, -0.36);
  p.add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), PAL.charcoal, 0, 0.6, 0.12, -0.5, 0, 0);
  p.add(new THREE.TorusGeometry(0.07, 0.014, 4, 10), PAL.charcoal, 0, 0.74, 0.05, -1.05, 0, 0);
  for (const sx of [-1, 1]) {
    for (const z of [0.2, -0.46]) p.add(new THREE.CylinderGeometry(0.022, 0.022, 0.82, 6), PAL.charcoal, sx * 0.27, 0.88, z);
    p.add(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), PAL.tyre, sx * 0.31, 0.12, 0.16, 0, 0, H);
    p.add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10), PAL.tyre, sx * 0.3, 0.1, -0.42, 0, 0, H);
    p.add(box(0.05, 1.0, 0.05), PAL.charcoal, sx * 0.2, 0.55, 0.33); // mast rails
  }
  p.add(rbox(0.62, 0.045, 0.76, 0.02), PAL.charcoal, 0, 1.29, -0.13); // roll-cage roof
  p.add(box(0.45, 0.05, 0.05), PAL.charcoal, 0, 1.03, 0.33);
  root.add(p.mesh());
  const forks = new THREE.Group();
  const f = parts();
  f.add(box(0.5, 0.16, 0.04), PAL.charcoal, 0, 0.1, 0.375);
  for (const sx of [-1, 1]) f.add(box(0.075, 0.03, 0.62), "#8A909C", sx * 0.16, 0.035, 0.68);
  forks.add(f.mesh());
  root.add(forks);
  const b = blob(1.3, 1.9, tier.shadows ? 0.3 : 0.55);
  b.position.y = 0.012;
  root.add(b);
  return { root, forks };
}

// ---------------------------------------------------------------- pallet jack
export function createJack() {
  const root = new THREE.Group();
  const p = parts();
  for (const s of [-1, 1]) p.add(box(0.5, 0.035, 0.1), "#8A909C", 0.02, 0.05, s * 0.17);
  p.add(rbox(0.12, 0.16, 0.46, 0.04), PAL.forklift, 0.32, 0.1, 0);
  p.add(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6), PAL.charcoal, 0.42, 0.42, 0, 0, 0, -0.35);
  p.add(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), PAL.charcoal, 0.53, 0.71, 0, H, 0, 0);
  root.add(p.mesh());
  root.position.set(L.jack.outX, 0, L.jack.z);
  root.rotation.y = Math.PI; // handle toward the warehouse
  return { root };
}
