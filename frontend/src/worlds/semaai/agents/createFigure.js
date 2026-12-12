// Procedural clay figure for the Semaai world (no model files). One rig = one Group with
// pivoted parts; every pose is a small set of joint targets blended over about 0.25 s.
import * as THREE from "three";
import { clay, glow, rbox as rboxHi, put, paint, merge } from "../../_shared/builders";
import { blob } from "../../_shared/clay";
import { PAL, FIG } from "../palette";

const rbox = (w, h, d, r = 0.05, seg = 1) => rboxHi(w, h, d, r, seg);
const G = {};
function geos() {
  if (G.head) return G;
  G.head = new THREE.SphereGeometry(0.19, 14, 10).scale(1, 0.93, 1);
  G.leg = new THREE.CapsuleGeometry(0.075, 0.2, 3, 8).translate(0, -0.14, 0);
  G.cuff = new THREE.CylinderGeometry(0.088, 0.088, 0.05, 8, 1, true);
  G.foot = rbox(0.13, 0.07, 0.21, 0.03);
  G.chest = new THREE.CapsuleGeometry(0.165, 0.24, 4, 12).scale(1.08, 1, 0.82);
  G.skirt = new THREE.CylinderGeometry(0.172, 0.215, 0.24, 12, 1, true).scale(1, 1, 0.82);
  G.sash = new THREE.TorusGeometry(0.187, 0.028, 5, 14).rotateX(Math.PI / 2).scale(1, 1, 0.82);
  G.vest = new THREE.CapsuleGeometry(0.18, 0.17, 4, 12).scale(1.08, 1, 0.84);
  G.stripe = new THREE.TorusGeometry(0.196, 0.017, 4, 14).rotateX(Math.PI / 2).scale(1, 1, 0.84);
  G.apron = rbox(0.27, 0.36, 0.03, 0.012);
  G.pocket = rbox(0.13, 0.085, 0.02, 0.008);
  G.arm = new THREE.CapsuleGeometry(0.055, 0.22, 3, 8).translate(0, -0.13, 0);
  G.hand = new THREE.SphereGeometry(0.062, 8, 6);
  G.glove = new THREE.SphereGeometry(0.07, 8, 6);
  G.hat = new THREE.ConeGeometry(0.37, 0.2, 18);
  G.hatRim = new THREE.TorusGeometry(0.355, 0.018, 4, 18).rotateX(Math.PI / 2);
  G.cap = new THREE.SphereGeometry(0.2, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1);
  G.brim = rbox(0.24, 0.025, 0.16, 0.01);
  G.bag = rbox(0.16, 0.18, 0.08, 0.03);
  // hand props
  G.leaf = new THREE.SphereGeometry(0.1, 12, 8).scale(0.62, 1.15, 0.12).translate(0, -0.1, 0);
  G.soil = new THREE.SphereGeometry(0.075, 10, 8).scale(1, 0.7, 1);
  G.flatSack = rbox(0.2, 0.26, 0.035, 0.015).translate(0, -0.12, 0);
  G.smallBag = rbox(0.16, 0.19, 0.11, 0.04).translate(0, -0.1, 0);
  G.bottle = new THREE.CylinderGeometry(0.04, 0.045, 0.16, 12).translate(0, -0.08, 0);
  G.bottleNeck = new THREE.CylinderGeometry(0.018, 0.022, 0.07, 10).translate(0, 0.02, 0);
  G.stick = new THREE.CylinderGeometry(0.016, 0.016, 0.95, 8);
  G.blade = rbox(0.17, 0.035, 0.11, 0.012);
  G.can = new THREE.CylinderGeometry(0.085, 0.095, 0.16, 14);
  G.spout = new THREE.CylinderGeometry(0.014, 0.022, 0.2, 8).rotateX(Math.PI / 2.6).translate(0, 0.03, 0.14);
  G.jug = new THREE.SphereGeometry(0.085, 12, 10).scale(1, 1.2, 1);
  G.phone = rbox(0.085, 0.15, 0.016, 0.007);
  G.screen = new THREE.PlaneGeometry(0.066, 0.125);
  G.pen = new THREE.CylinderGeometry(0.009, 0.009, 0.13, 6);
  G.bigSack = rbox(0.34, 0.22, 0.24, 0.08);
  G.ring = new THREE.TorusGeometry(0.2, 0.022, 5, 20).rotateX(Math.PI / 2);
  return G;
}

// Fuses the visible clay meshes of one pivot group into a single vertex-coloured mesh
// (one draw call per joint instead of one per part). Hidden props stay separate.
function fuse(group, cast = true) {
  const list = group.children.filter((m) => m.isMesh && m.visible && !m.material.isMeshBasicMaterial);
  if (list.length < 2) return;
  const geos = list.map((m) => {
    m.updateMatrix();
    return paint(m.geometry.clone().applyMatrix4(m.matrix), `#${m.material.color.getHexString()}`);
  });
  list.forEach((m) => group.remove(m));
  const mesh = new THREE.Mesh(merge(geos), clay("#ffffff", { vertexColors: true }));
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  group.add(mesh);
}

const hide = (m) => {
  m.visible = false;
  return m;
};

export function createFigure(o, { blobShadow = false } = {}) {
  const g = geos();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(FIG);
  const skin = clay(o.skin);
  const top = clay(o.top);
  const legM = clay(o.legs);
  const shoe = clay(PAL.woodDark);

  const mkLeg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.36, 0);
    put(p, g.leg, legM);
    put(p, g.cuff, legM, 0, -0.2, 0); // rolled-up trousers
    put(p, g.foot, shoe, 0, -0.325, 0.035);
    body.add(p);
    return p;
  };
  const legL = mkLeg(-0.09);
  const legR = mkLeg(0.09);

  const torso = new THREE.Group();
  torso.position.y = 0.36;
  body.add(torso);
  put(torso, g.chest, top, 0, 0.27, 0);
  if (o.tunic) put(torso, g.skirt, top, 0, 0.06, 0);
  if (o.sash) put(torso, g.sash, clay(o.sash), 0, 0.17, 0);
  if (o.vest) {
    put(torso, g.vest, clay(PAL.orange), 0, 0.3, 0);
    put(torso, g.stripe, clay(PAL.awningCream), 0, 0.22, 0);
    put(torso, g.stripe, clay(PAL.awningCream), 0, 0.36, 0);
  }
  if (o.apron) {
    put(torso, g.apron, clay(o.apron), 0, 0.14, 0.14);
    put(torso, g.pocket, clay(PAL.leafLight), 0, 0.09, 0.16);
  }
  if (o.bag) put(torso, g.bag, clay(PAL.wood), -0.2, 0.1, 0.02);

  const gloves = o.kind === "picker" || o.kind === "driver";
  const mkArm = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.47, 0);
    put(p, g.arm, top);
    put(p, gloves ? g.glove : g.hand, gloves ? clay(PAL.cream) : skin, 0, -0.31, 0);
    const socket = new THREE.Group();
    socket.position.set(0, -0.35, 0.03);
    p.add(socket);
    torso.add(p);
    return { p, socket };
  };
  const aL = mkArm(-0.235);
  const aR = mkArm(0.235);

  const head = new THREE.Group();
  head.position.y = 0.66;
  torso.add(head);
  put(head, g.head, skin);
  if (o.hat === "straw") {
    put(head, g.hat, clay(PAL.hat), 0, 0.2, 0);
    put(head, g.hatRim, clay(PAL.hatRim), 0, 0.105, 0);
  } else if (o.hat) {
    const m = clay(o.hatColor);
    put(head, g.cap, m, 0, 0.06, 0);
    put(head, g.brim, m, 0, 0.075, 0.2);
  }

  // props (all pre-built, toggled by state: nothing is created at runtime)
  const items = {};
  const R = aR.socket;
  if (o.kind === "farmer") {
    items.leaf = hide(put(R, g.leaf, clay(PAL.seedling)));
    items.soil = hide(put(R, g.soil, clay(PAL.soilLight)));
    items.emptySack = hide(put(R, g.flatSack, clay(PAL.sack)));
    const hoe = hide(new THREE.Group());
    put(hoe, g.stick, clay(PAL.wood), 0, 0, 0.3).rotation.x = Math.PI / 2;
    put(hoe, g.blade, clay(PAL.concrete), 0, -0.06, 0.76);
    R.add(hoe);
    items.hoe = hoe;
    const can = hide(new THREE.Group());
    put(can, g.can, clay(PAL.sage || PAL.cloth.sage), 0, -0.09, 0.02);
    put(can, g.spout, clay(PAL.cloth.sage), 0, -0.09, 0.02);
    R.add(can);
    items.can = can;
    items.jug = hide(put(R, g.jug, clay(PAL.cloth.terracotta), 0, -0.07, 0.02));
  }
  if (o.kind === "farmer" || o.kind === "owner") {
    items.bag = hide(put(R, g.smallBag, clay(PAL.crateGreen)));
    const bottle = hide(new THREE.Group());
    put(bottle, g.bottle, clay(PAL.leaf));
    put(bottle, g.bottleNeck, clay(PAL.leaf));
    R.add(bottle);
    items.bottle = bottle;
  }
  if (o.kind !== "driver") items.sack = hide(put(torso, g.bigSack, clay(PAL.sack), 0, 0.27, 0.3));
  if (o.kind === "owner") {
    const phone = hide(new THREE.Group());
    put(phone, g.phone, clay(PAL.glass), 0, -0.02, 0.02);
    const scr = new THREE.Mesh(g.screen, glow(PAL.mint, 1.4));
    scr.position.set(0, -0.02, 0.03);
    phone.add(scr);
    aL.socket.add(phone);
    items.phone = phone;
    items.pen = hide(put(R, g.pen, clay(PAL.woodDark), 0, -0.03, 0.02));
  }

  // the soft amber "needs help" ring (a shape, never text)
  const ring = hide(new THREE.Mesh(g.ring, glow(PAL.amber, 1.6)));
  ring.position.y = 1.55;
  root.add(ring);

  if (blobShadow) {
    const b = blob(0.95, 0.95, 0.5);
    b.position.y = 0.03 / FIG;
    root.add(b);
  }

  root.traverse((m) => {
    if (m.isMesh && !m.material.isMeshBasicMaterial) m.castShadow = true;
  });
  // only the body and head cast shadows: limbs would double the shadow pass for little gain
  [torso, head].forEach((g) => fuse(g, true));
  [legL, legR, aL.p, aR.p].forEach((g) => fuse(g, false));

  const cur = { legL: 0, legR: 0, aLx: 0, aRx: 0, aLz: 0, aRz: 0, pitch: 0, crouch: 0, head: 0, hop: 0, twist: 0 };
  return { root, body, torso, legL, legR, armL: aL.p, armR: aR.p, head, items, ring, cur, tgt: { ...cur }, outfit: o, shown: null };
}

const sin = Math.sin;
const PI = Math.PI;
const SEAT_Y = 0.12;
const SEAT_SCALE = 0.74; // seated in the cab, head below the roof

// Joint targets for one pose. Arms: 0 hangs down, negative swings forward / up.
function targets(t, a, time) {
  const p = a.poseT;
  const s = a.seed;
  t.legL = t.legR = t.aLx = t.aRx = t.aLz = t.aRz = t.pitch = t.crouch = t.head = t.hop = t.twist = 0;
  switch (a.pose) {
    case "HOE": {
      const k = sin(p * ((2 * PI) / 1.3));
      t.pitch = 0.36 + k * 0.18;
      t.aLx = t.aRx = -1.55 - k * 0.95;
      break;
    }
    case "PLANT":
    case "WEED":
    case "NOTICE":
      t.crouch = 0.17;
      t.pitch = 0.62;
      t.aRx = -0.85 + sin(p * 4) * 0.25;
      t.aLx = a.pose === "WEED" ? -0.85 - sin(p * 4) * 0.25 : -0.2;
      t.head = 0.25;
      break;
    case "WATER":
      t.pitch = 0.16;
      t.aRx = -1.15 + sin(p * 1.6) * 0.12;
      t.twist = sin(p * 0.9) * 0.3;
      break;
    case "SPRAY":
      t.aRx = -1.4;
      t.twist = sin(p * 2.2) * 0.55;
      t.pitch = 0.1;
      break;
    case "SCATTER":
      t.aRx = -1.1 + sin(p * 5) * 0.55;
      t.aLx = -0.9;
      t.twist = sin(p * 2.5) * 0.4;
      break;
    case "REST_DRINK":
      t.aRx = -2.25;
      t.head = -0.28;
      break;
    case "HOLD_OUT":
      t.aRx = -1.5 + sin(p * 2.4) * 0.06;
      t.pitch = 0.05;
      break;
    case "RECEIVE":
      t.aLx = t.aRx = -1.05;
      break;
    case "LEAN":
      t.pitch = 0.26;
      t.aLx = -0.5;
      t.head = 0.12;
      break;
    case "TAP_PHONE":
      t.aLx = -1.15;
      t.aLz = 0.25;
      t.aRx = -1.2 + Math.max(0, sin(p * 9)) * 0.22;
      t.aRz = -0.35;
      t.head = 0.3;
      break;
    case "WRITE":
      t.pitch = 0.3;
      t.head = 0.3;
      t.aRx = -0.95 + sin(p * 10) * 0.05;
      t.aRz = -0.2 + sin(p * 3.2) * 0.12;
      break;
    case "WIPE":
      t.pitch = 0.28;
      t.aRx = -1.0;
      t.aRz = sin(p * 4) * 0.45;
      break;
    case "ARRANGE":
    case "RESTACK":
      t.aLx = t.aRx = -1.35 + sin(p * 3) * 0.2;
      break;
    case "PLACE":
    case "HANDOFF":
      t.aLx = t.aRx = -1.4;
      t.pitch = 0.12;
      break;
    case "LIFT": {
      const k = sin(Math.min(1, p / 0.8) * PI);
      t.crouch = 0.16 * k;
      t.pitch = 0.55 * k;
      t.aLx = t.aRx = -0.9 - 0.3 * (1 - k);
      break;
    }
    case "SLAP":
      t.aRx = -1.5 + Math.max(0, sin(p * (4 * PI) / 0.9)) * 0.5;
      t.aRz = -0.2;
      break;
    case "WAVE":
      t.aRx = -2.75;
      t.aRz = sin(p * 9) * 0.35;
      break;
    case "CHAT":
      t.head = sin(time * 1.7 + s) * 0.12;
      t.aRx = -0.55 - Math.max(0, sin(time * 1.1 + s * 3)) * 0.6;
      t.twist = sin(time * 0.5 + s) * 0.1;
      break;
    case "CHEER":
      t.hop = Math.abs(sin(p * (PI / 0.6))) * 0.16;
      t.aLx = t.aRx = -2.9;
      t.aLz = 0.3;
      t.aRz = -0.3;
      break;
    case "SIT_DRIVE":
      t.legL = t.legR = -1.4;
      t.aLx = t.aRx = -1.1;
      break;
    case "CARRY":
      t.aLx = t.aRx = -1.15;
      t.pitch = -0.07;
      break;
    default: // IDLE, WALK, STEP_OUT, STEP_IN
      t.head = sin(time * 0.45 + s) * 0.12 * (sin(time * 0.13 + s * 2) > 0.6 ? 1 : 0);
      t.twist = sin(time * 0.35 + s) * 0.04;
  }
}

const TOOL_POSE = { HOE: "hoe", WATER: "can", REST_DRINK: "jug", TAP_PHONE: "phone", WRITE: "pen", SPRAY: "bottle" };

export function animateFigure(rig, a, time, dt) {
  const { cur, tgt } = rig;
  targets(tgt, a, time);

  // walking is layered on top: the cycle is driven by the distance travelled (no foot sliding)
  const w = Math.min(1, a.speed / 0.45);
  const heavy = a.carry && (a.carry.heavy || a.carry.item === "sack");
  if (w > 0.01) {
    const sw = sin(a.phase);
    tgt.legL += sw * 0.5 * w;
    tgt.legR -= sw * 0.5 * w;
    if (!heavy) {
      tgt.aLx -= sw * 0.35 * w;
      tgt.aRx += sw * 0.35 * w * (a.carry ? 0.3 : 1);
    }
    tgt.hop += Math.abs(sw) * 0.04 * w;
    tgt.twist += sw * 0.05 * w;
  }
  if (heavy) {
    tgt.aLx = tgt.aRx = Math.min(tgt.aLx, -1.15);
    tgt.pitch -= 0.07;
  } else if (a.carry && a.carry.item && w > 0.01) {
    tgt.aRx = -0.75; // a small product, held up in one hand while walking
  }

  const k = 1 - Math.exp(-dt * 13); // settles in about 0.25 s
  for (const key in cur) cur[key] += (tgt[key] - cur[key]) * k;

  const breath = 1 + (sin(time * 1.9 + a.seed) * 0.5 + 0.5) * 0.015;
  let y = 0;
  let scale = FIG;
  if (a.pose === "SIT_DRIVE") {
    y = SEAT_Y;
    scale = FIG * SEAT_SCALE;
  } else if (a.pose === "STEP_OUT") {
    const q = Math.max(0, 1 - a.poseT / 1.0);
    y = SEAT_Y * q;
    scale = FIG * (1 - (1 - SEAT_SCALE) * q);
  } else if (a.pose === "STEP_IN") {
    const q = Math.min(1, a.poseT / 0.9);
    y = SEAT_Y * q;
    scale = FIG * (1 - (1 - SEAT_SCALE) * q);
  }
  rig.root.position.set(a.x, y + 0.04, a.z); // feet on top of the sidewalk / road relief
  rig.root.rotation.y = a.yaw;
  rig.root.scale.setScalar(scale);
  rig.body.position.y = cur.hop - cur.crouch;
  rig.legL.rotation.x = cur.legL - cur.crouch * 2.2;
  rig.legR.rotation.x = cur.legR - cur.crouch * 2.2;
  rig.torso.rotation.set(cur.pitch, cur.twist, 0);
  rig.torso.scale.set(1, breath, 1);
  rig.armL.rotation.set(cur.aLx, 0, cur.aLz);
  rig.armR.rotation.set(cur.aRx, 0, cur.aRz);
  rig.head.rotation.x = cur.head;

  // which prop is in the hands right now
  const it = rig.items;
  let show = a.carry && a.carry.item ? a.carry.item : null;
  if (!show) show = TOOL_POSE[a.pose] || null;
  if (show === "hoe" || show === "can" || show === "jug") show = it[show] ? show : null;
  if (a.pose === "TAP_PHONE") show = "phone";
  if (show !== rig.shown) {
    if (rig.shown && it[rig.shown]) it[rig.shown].visible = false;
    if (show && it[show]) it[show].visible = true;
    rig.shown = show;
  }

  // the amber "needs help" ring
  const age = time - a.ring;
  const on = age >= 0 && age < 1.2;
  rig.ring.visible = on;
  if (on) {
    rig.ring.scale.setScalar(0.7 + sin((age / 1.2) * PI) * 0.6);
    rig.ring.position.y = 1.5 + age * 0.12;
  }
}
