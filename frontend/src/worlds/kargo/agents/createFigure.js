// Vinyl-toy clay figure for the Kargo world (no model files). One rig = one Group with
// pivoted parts (hips, shoulders, elbows, head); every pose is a small set of joint targets
// blended over about 0.25 s. Faces are blank; headwear, vests, headsets and props are sculpted.
import * as THREE from "three";
import { glow } from "../../_shared/builders";
import { blob } from "../../_shared/clay";
import { PAL, FIG } from "../palette";
import { parts, vclay, rbox, glyph } from "../scene/kit";

const H = Math.PI / 2;
const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

const G = {};
function geos() {
  if (G.head) return G;
  G.head = new THREE.SphereGeometry(0.13, 14, 10).scale(1, 1.06, 1);
  G.neck = new THREE.CylinderGeometry(0.05, 0.056, 0.07, 10);
  G.leg = new THREE.CapsuleGeometry(0.058, 0.2, 3, 8).translate(0, -0.15, 0);
  G.cuff = new THREE.CylinderGeometry(0.067, 0.067, 0.035, 8, 1, true);
  G.boot = new THREE.SphereGeometry(0.085, 8, 6).scale(0.92, 0.62, 1.35);
  G.sole = rbox(0.125, 0.03, 0.225, 0.012);
  G.torso = lathe([[0.001, -0.012], [0.15, -0.012], [0.168, 0.03], [0.152, 0.13], [0.172, 0.27], [0.165, 0.335], [0.125, 0.385], [0.06, 0.405], [0.001, 0.41]]).scale(1, 1, 0.78);
  G.vest = lathe([[0.156, 0.105], [0.166, 0.11], [0.187, 0.27], [0.181, 0.34], [0.138, 0.392], [0.075, 0.412]]).scale(1, 1, 0.8);
  G.stripeLo = new THREE.TorusGeometry(0.178, 0.013, 4, 12).rotateX(H).scale(1, 1, 0.8);
  G.stripeHi = new THREE.TorusGeometry(0.188, 0.013, 4, 12).rotateX(H).scale(1, 1, 0.8);
  G.collar = new THREE.TorusGeometry(0.066, 0.022, 4, 10).rotateX(H);
  G.shirt = new THREE.SphereGeometry(0.075, 8, 6).scale(0.85, 1.35, 0.3);
  G.lapel = new THREE.BoxGeometry(0.05, 0.16, 0.02);
  G.tie = new THREE.BoxGeometry(0.03, 0.14, 0.016);
  G.lanyard = new THREE.TorusGeometry(0.085, 0.008, 4, 14).scale(1, 1.45, 1);
  G.badge = new THREE.BoxGeometry(0.06, 0.075, 0.012);
  G.badgeStripe = new THREE.BoxGeometry(0.06, 0.018, 0.014);
  G.shoulder = new THREE.SphereGeometry(0.06, 8, 6);
  G.upper = new THREE.CapsuleGeometry(0.05, 0.1, 3, 8).translate(0, -0.08, 0);
  G.fore = new THREE.CapsuleGeometry(0.046, 0.09, 3, 8).translate(0, -0.07, 0);
  G.sleeve = new THREE.CylinderGeometry(0.053, 0.053, 0.03, 8);
  G.hand = new THREE.SphereGeometry(0.052, 8, 6).scale(1, 1.1, 1);
  G.thumb = new THREE.SphereGeometry(0.022, 5, 4);
  // headwear
  G.crop = new THREE.SphereGeometry(0.137, 12, 5, 0, Math.PI * 2, 0, 1.12).rotateX(-0.5).scale(1, 1.06, 1);
  G.bun = new THREE.SphereGeometry(0.052, 8, 6);
  G.dome = new THREE.SphereGeometry(0.148, 14, 6, 0, Math.PI * 2, 0, H);
  G.hatBrim = new THREE.CylinderGeometry(0.172, 0.172, 0.018, 16);
  G.hatLip = rbox(0.2, 0.018, 0.1, 0.008);
  G.ridge = new THREE.TorusGeometry(0.148, 0.015, 4, 10, Math.PI).rotateY(H);
  G.cap = new THREE.SphereGeometry(0.141, 14, 5, 0, Math.PI * 2, 0, H).scale(1, 0.84, 1);
  G.peak = rbox(0.2, 0.018, 0.14, 0.008);
  G.button = new THREE.SphereGeometry(0.017, 6, 5);
  G.band = new THREE.TorusGeometry(0.143, 0.013, 5, 12, Math.PI);
  G.cup = new THREE.CylinderGeometry(0.047, 0.047, 0.036, 10).rotateZ(H);
  G.boom = new THREE.CylinderGeometry(0.008, 0.008, 0.15, 5);
  G.mic = new THREE.SphereGeometry(0.017, 6, 5);
  // props
  G.tablet = rbox(0.21, 0.15, 0.016, 0.007);
  G.tabletScreen = new THREE.PlaneGeometry(0.18, 0.12);
  G.phone = rbox(0.07, 0.12, 0.013, 0.006);
  G.phoneScreen = new THREE.PlaneGeometry(0.054, 0.1);
  G.board = rbox(0.17, 0.22, 0.014, 0.006);
  G.paper = new THREE.BoxGeometry(0.14, 0.18, 0.006);
  G.clip = new THREE.BoxGeometry(0.06, 0.02, 0.012);
  G.carry = rbox(0.27, 0.2, 0.22, 0.03);
  return G;
}

const hide = (m) => {
  m.visible = false;
  return m;
};

export function createFigure(o, { shadows = true } = {}) {
  const g = geos();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mat = vclay();
  const boot = o.boots || PAL.boot;

  const mkLeg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.36, 0);
    p.add(
      parts().add(g.leg, o.legs).add(g.cuff, o.legs, 0, -0.262, 0).add(g.boot, boot, 0, -0.312, 0.035).add(g.sole, "#2A1E18", 0, -0.347, 0.035).mesh(mat, { cast: false })
    );
    body.add(p);
    return p;
  };
  const legL = mkLeg(-0.085);
  const legR = mkLeg(0.085);

  const torso = new THREE.Group();
  torso.position.y = 0.36;
  body.add(torso);
  const tp = parts().add(g.torso, o.top).add(g.neck, o.skin, 0, 0.43, 0);
  if (o.shirt) {
    tp.add(g.shirt, o.shirt, 0, 0.3, 0.112).add(g.collar, o.shirt, 0, 0.4, 0);
    for (const s of [-1, 1]) tp.add(g.lapel, o.lapel || o.top, s * 0.052, 0.3, 0.134, 0, 0, s * 0.3);
  } else tp.add(g.collar, o.top, 0, 0.4, 0);
  if (o.tie) tp.add(g.tie, o.tie, 0, 0.285, 0.14);
  if (o.vest) {
    tp.add(g.vest, o.vest).add(g.stripeLo, PAL.stripe, 0, 0.17, 0).add(g.stripeHi, PAL.stripe, 0, 0.265, 0);
  }
  if (o.lanyard) {
    tp.add(g.lanyard, o.lanyard, 0, 0.31, 0.075, 0.5, 0, 0).add(g.badge, PAL.cream, 0, 0.2, 0.142).add(g.badgeStripe, o.lanyard, 0, 0.222, 0.143);
  }
  const torsoMesh = tp.mesh(mat);
  torso.add(torsoMesh);

  const mkArm = (s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.205, 0.335, 0);
    p.add(parts().add(g.shoulder, o.top).add(g.upper, o.top).mesh(mat, { cast: false }));
    const fore = new THREE.Group();
    fore.position.y = -0.16;
    const hand = o.gloves ? PAL.cream : o.skin;
    fore.add(parts().add(g.fore, o.top).add(g.sleeve, o.cuff || o.top, 0, -0.135, 0).add(g.hand, hand, 0, -0.187, 0).add(g.thumb, hand, -s * 0.02, -0.175, 0.046).mesh(mat, { cast: false }));
    p.add(fore);
    torso.add(p);
    return { p, fore };
  };
  const aL = mkArm(-1);
  const aR = mkArm(1);

  const head = new THREE.Group();
  head.position.y = 0.53;
  torso.add(head);
  const hp = parts().add(g.head, o.skin);
  if (o.hat === "hardhat") {
    hp.add(g.dome, o.hatColor, 0, 0.025, 0).add(g.hatBrim, o.hatColor, 0, 0.03, 0).add(g.hatLip, o.hatColor, 0, 0.03, 0.13).add(g.ridge, o.hatColor, 0, 0.03, 0);
  } else if (o.hat === "cap") {
    hp.add(g.cap, o.hatColor, 0, 0.03, 0).add(g.peak, o.hatColor, 0, 0.04, 0.17, 0.14, 0, 0).add(g.button, o.hatColor, 0, 0.15, 0);
  } else {
    hp.add(g.crop, o.hair || PAL.hair);
    if (o.hairStyle === "bun") hp.add(g.bun, o.hair || PAL.hair, 0, 0.11, -0.1);
  }
  if (o.headset) {
    hp.add(g.band, PAL.charcoal, 0, 0.004, 0);
    for (const s of [-1, 1]) hp.add(g.cup, PAL.charcoal, s * 0.138, -0.012, 0);
    hp.add(g.boom, PAL.charcoal, -0.1, -0.055, 0.075, 1.15, 0.55, 0).add(g.mic, PAL.charcoal, -0.06, -0.085, 0.135);
  }
  const headMesh = hp.mesh(mat);
  head.add(headMesh);
  torsoMesh.castShadow = headMesh.castShadow = shadows;

  // props: pre-built and toggled, nothing is created at runtime
  const items = {};
  const screenMat = glow(PAL.signalGlow, 1.25);
  const slab = (geo, color, screenGeo) => {
    const grp = new THREE.Group();
    grp.add(parts().add(geo, color).mesh(mat, { cast: false }));
    if (screenGeo) {
      const s = new THREE.Mesh(screenGeo, screenMat);
      s.position.z = 0.0095;
      grp.add(s);
    }
    grp.rotation.x = -0.3;
    aL.fore.add(grp);
    return grp;
  };
  if (o.hold === "tablet") {
    items.tablet = slab(g.tablet, PAL.charcoal, g.tabletScreen);
    items.tablet.position.set(0.075, -0.215, 0.045);
  }
  if (o.hold === "clipboard") {
    const grp = new THREE.Group();
    grp.add(parts().add(g.board, PAL.pallet).add(g.paper, PAL.cream, 0, -0.008, 0.009).add(g.clip, PAL.bumper, 0, 0.1, 0.012).mesh(mat, { cast: false }));
    grp.rotation.x = -0.3;
    grp.position.set(0.07, -0.225, 0.045);
    aL.fore.add(grp);
    items.clipboard = grp;
  }
  if (o.phone) {
    items.phone = hide(slab(g.phone, PAL.charcoal, g.phoneScreen));
    items.phone.position.set(0.035, -0.215, 0.05);
  }
  if (o.carries) {
    items.box = hide(parts().add(g.carry, PAL.cardboard).add(rbox(0.06, 0.205, 0.225, 0.004), "#946238").mesh(mat, { cast: false }));
    items.box.position.set(0, 0.2, 0.25);
    torso.add(items.box);
  }
  // a small glowing icon above the head (manifest list, ePOD check, invoice coin): shapes only
  const icons = {};
  if (o.phone) {
    for (const name of ["list", "check", "coin"]) {
      const m = hide(glyph(name, 0.24, name === "coin" ? PAL.amberGlow : PAL.signalGlow, { glow: true, k: 1.8 }));
      m.position.y = 1.32;
      m.layers.set(1);
      root.add(m);
      icons[name] = m;
    }
  }

  const b = blob(0.62, 0.62, shadows ? 0.32 : 0.55);
  b.position.y = 0.012;
  root.add(b);

  const cur = { legL: 0, legR: 0, aLx: 0, aRx: 0, aLz: -0.09, aRz: 0.09, eL: -0.22, eR: -0.22, pitch: 0, crouch: 0, head: 0, headY: 0, hop: 0, twist: 0 };
  return { root, body, torso, legL, legR, armL: aL, armR: aR, head, items, icons, blob: b, cur, tgt: { ...cur }, outfit: o, shownIcon: null, seat: 0 };
}

const sin = Math.sin;
const PI = Math.PI;

function targets(t, a, time, o) {
  const p = a.poseT;
  const s = a.seed;
  t.legL = t.legR = t.aLx = t.aRx = t.pitch = t.crouch = t.head = t.headY = t.hop = t.twist = 0;
  t.aLz = -0.09;
  t.aRz = 0.09;
  t.eL = t.eR = -0.22;
  const hold = () => {
    t.aLx = -0.4;
    t.eL = -1.25;
    t.aLz = 0.22;
  };
  if (o.hold) hold();
  switch (a.pose) {
    case "TAP_TABLET":
    case "TAP_PHONE":
      hold();
      t.aRx = -0.5;
      t.eR = -1.2 - Math.max(0, sin(p * 9)) * 0.2;
      t.aRz = -0.32;
      t.head = 0.28;
      break;
    case "TALK_HEADSET":
      t.aRx = -0.5;
      t.eR = -2.3;
      t.aRz = 0.5;
      t.head = sin(p * 3) * 0.07;
      t.twist = sin(time * 0.5 + s) * 0.14;
      break;
    case "POINT":
      t.aRx = -1.42;
      t.eR = -0.06;
      t.aRz = 0;
      t.twist = -0.12;
      break;
    case "NOD":
      t.head = Math.max(0, sin(p * 9)) * 0.32;
      break;
    case "WAVE_IN": {
      const k = sin(p * 2 * PI);
      t.aLx = t.aRx = -1.55 - k * 0.25;
      t.eL = t.eR = -0.85 + k * 0.55;
      t.aLz = 0.12;
      t.aRz = -0.12;
      break;
    }
    case "LIFT": {
      const k = sin(Math.min(1, p / 0.8) * PI);
      t.crouch = 0.13 * k;
      t.pitch = 0.5 * k;
      t.aLx = t.aRx = -0.85;
      t.eL = t.eR = -0.5;
      break;
    }
    case "PLACE":
      t.aLx = t.aRx = -1.25;
      t.eL = t.eR = -0.25;
      t.pitch = 0.14;
      break;
    case "PUSH_JACK":
      t.aLx = t.aRx = -0.85;
      t.eL = t.eR = -0.45;
      t.pitch = 0.15 + sin(p * 3) * 0.03;
      break;
    case "SIGN":
      hold();
      t.aRx = -0.5;
      t.eR = -1.2 + sin(p * 11) * 0.06;
      t.aRz = -0.34 + sin(p * 3) * 0.08;
      t.head = 0.3;
      break;
    case "PLUG":
      t.aRx = -1.15;
      t.eR = -0.25;
      t.pitch = 0.16;
      break;
    case "SIT_DRIVE":
      t.legL = t.legR = -1.45;
      t.aLx = t.aRx = -0.85;
      t.eL = t.eR = -0.55;
      t.aLz = 0.1;
      t.aRz = -0.1;
      break;
    case "THUMBS_UP":
      t.aRx = -1.05;
      t.eR = -1.35;
      t.hop = sin(Math.min(1, p / 0.6) * PI) * 0.03;
      break;
    case "LEAN":
      t.pitch = 0.26;
      t.aRx = -0.95;
      t.eR = -0.3;
      t.head = 0.12;
      break;
    default: // IDLE, WALK, STEP_OUT, STEP_IN: weight shift and an occasional head turn
      t.headY = sin(time * 0.45 + s) * 0.4 * (sin(time * 0.13 + s * 2) > 0.5 ? 1 : 0);
      t.twist = sin(time * 0.35 + s) * 0.05;
  }
}

// y: ground height under the figure. seat: { y, scale } while seated (cab or forklift).
export function animateFigure(rig, a, time, dt, y, seat) {
  const { cur, tgt, outfit: o } = rig;
  targets(tgt, a, time, o);

  // walking is layered on top: the cycle follows the distance travelled (no foot sliding)
  const w = Math.min(1, a.speed / 0.45);
  if (w > 0.01) {
    const sw = sin(a.phase);
    tgt.legL += sw * 0.5 * w;
    tgt.legR -= sw * 0.5 * w;
    tgt.aRx += sw * 0.35 * w;
    if (!o.hold) tgt.aLx -= sw * 0.35 * w;
    tgt.hop += Math.abs(sw) * 0.04 * w;
    tgt.twist += sw * 0.05 * w;
  }
  if (a.carry) {
    tgt.aLx = tgt.aRx = -1.0;
    tgt.eL = tgt.eR = -0.6;
    tgt.aLz = 0.2;
    tgt.aRz = -0.2;
  }
  const k = 1 - Math.exp(-dt * 13); // settles in about 0.25 s
  for (const key in cur) cur[key] += (tgt[key] - cur[key]) * k;

  // seated blend: 1 in the seat, easing out or in while stepping through the door
  let q = a.pose === "SIT_DRIVE" ? 1 : 0;
  if (a.pose === "STEP_OUT") q = Math.max(0, 1 - a.poseT / 0.8);
  else if (a.pose === "STEP_IN") q = Math.min(1, a.poseT / 0.8);
  const sy = seat ? seat.y : 0.14;
  const ss = seat ? seat.scale : 0.7;
  const breath = 1 + (sin(time * 1.9 + a.seed) * 0.5 + 0.5) * 0.015;
  rig.root.position.set(a.x, y * (1 - q) + sy * q, a.z);
  rig.root.rotation.y = a.yaw;
  rig.root.scale.setScalar(FIG * (1 - (1 - ss) * q));
  rig.body.position.y = cur.hop - cur.crouch;
  rig.legL.rotation.x = cur.legL - cur.crouch * 2.2;
  rig.legR.rotation.x = cur.legR - cur.crouch * 2.2;
  rig.torso.rotation.set(cur.pitch, cur.twist, sin(a.phase) * 0.05 * w);
  rig.torso.scale.set(1, breath, 1);
  rig.armL.p.rotation.set(cur.aLx, 0, cur.aLz);
  rig.armR.p.rotation.set(cur.aRx, 0, cur.aRz);
  rig.armL.fore.rotation.x = cur.eL;
  rig.armR.fore.rotation.x = cur.eR;
  rig.head.rotation.set(cur.head, cur.headY, 0);
  rig.blob.visible = q < 0.5;

  const it = rig.items;
  if (it.phone) it.phone.visible = a.pose === "TAP_PHONE";
  if (it.box) it.box.visible = !!a.carry;
  if (a.glyph !== rig.shownIcon) {
    if (rig.shownIcon && rig.icons[rig.shownIcon]) rig.icons[rig.shownIcon].visible = false;
    if (a.glyph && rig.icons[a.glyph]) rig.icons[a.glyph].visible = true;
    rig.shownIcon = a.glyph;
  }
  if (rig.shownIcon && rig.icons[rig.shownIcon]) {
    const m = rig.icons[rig.shownIcon];
    m.position.y = 1.32 + sin(time * 3) * 0.02;
    m.rotation.y = rig.iconYaw - a.yaw; // stays turned toward the camera
  }
}

// ---- the cast: role-appropriate outfits, nobody is plain ----
const S = PAL.skin;
const lime = { vest: PAL.hiLime, top: PAL.navy, legs: PAL.navy };
export const OUTFITS = {
  dispatcher: { top: PAL.navy, lapel: "#27345A", shirt: PAL.cream, tie: "#16203A", legs: "#1A2238", skin: S[0], hair: "#2A211C", headset: true, hold: "tablet", boots: PAL.boot },
  dispatcherAlt: { ...lime, skin: S[0], hair: "#2A211C", headset: true, hold: "tablet" },
  admin: { top: PAL.charcoal, shirt: PAL.cream, legs: "#3A3F4D", skin: S[1], hairStyle: "bun", hair: "#3A2A22", lanyard: PAL.signal, hold: "tablet", boots: "#4A3A32" },
  loaderA: { top: PAL.navy, vest: PAL.hiOrange, legs: PAL.navy, skin: S[2], hat: "hardhat", hatColor: PAL.hiOrange, gloves: true, carries: true },
  loaderB: { top: PAL.navy, vest: PAL.hiOrange, legs: PAL.navy, skin: S[3], hat: "cap", hatColor: PAL.navy, gloves: true },
  receiver: { top: PAL.olive, vest: PAL.hiOrange, legs: PAL.charcoal, skin: S[1], hat: "hardhat", hatColor: PAL.cream, hold: "clipboard" },
  owner: { top: PAL.brown, shirt: PAL.cream, legs: PAL.charcoal, skin: S[3], hat: "cap", hatColor: PAL.navy, phone: true },
  checker: { ...lime, skin: S[4], hat: "cap", hatColor: PAL.navy, hold: "clipboard" },
  driver: (i) => ({ ...lime, skin: S[(i + 2) % 5], hat: "cap", hatColor: i % 2 ? "#27345A" : PAL.navy, phone: true }),
};
