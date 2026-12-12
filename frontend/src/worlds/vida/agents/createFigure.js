// Procedural clay figure (about 1.1 units tall before FIG scale). No model files.
// Every rig owns all optional parts up front; configure() only toggles visibility
// and swaps shared geometries / materials, so nothing is created at runtime.
import * as THREE from "three";
import { clay, rbox, paint, smooth, merge } from "../scene/builders";
import { CLOTH } from "./outfits";

const HEAD_Y = 0.955;
const HIP_Y = 0.4;
const SHOULDER_Y = 0.745;
const MASK_SIDE = new THREE.Vector3(-0.47, 0.76, 0.12);
const MASK_FACE = new THREE.Vector3(0, HEAD_Y, 0);

let G = null;
function geos() {
  if (G) return G;
  const cap = (r, theta) => new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, theta);
  const lanyard = merge([
    paint(rbox(0.014, 0.19, 0.012, 0.004, 1).rotateZ(0.36).translate(0.036, 0.675, 0.143), "#1B2233"),
    paint(rbox(0.014, 0.19, 0.012, 0.004, 1).rotateZ(-0.36).translate(-0.036, 0.675, 0.143), "#1B2233"),
    paint(rbox(0.075, 0.095, 0.016, 0.01, 1).translate(0, 0.55, 0.147), "#CFD5DE"),
  ]);
  const strap = merge([
    rbox(0.036, 0.56, 0.012, 0.005, 1).rotateZ(-0.62).translate(0, 0.6, 0.142),
    rbox(0.036, 0.56, 0.012, 0.005, 1).rotateZ(0.62).translate(0, 0.6, -0.142),
    rbox(0.22, 0.19, 0.1, 0.04).translate(0.2, 0.41, -0.135),
  ]);
  const vest = merge([
    paint(rbox(0.386, 0.36, 0.264, 0.07), "#16A083"),
    paint(rbox(0.392, 0.04, 0.27, 0.01, 1).translate(0, -0.07, 0), "#E6ECEF"),
    paint(rbox(0.392, 0.04, 0.27, 0.01, 1).translate(0, 0.06, 0), "#E6ECEF"),
  ]);
  const capWear = merge([
    cap(0.214, Math.PI * 0.42),
    new THREE.CylinderGeometry(0.125, 0.125, 0.022, 18).scale(1, 1, 0.9).translate(0, 0.07, 0.16),
  ]);
  const staffCap = merge([
    new THREE.CylinderGeometry(0.2, 0.212, 0.1, 22).translate(0, 0.14, 0),
    new THREE.CylinderGeometry(0.245, 0.215, 0.05, 22).translate(0, 0.205, -0.01),
    new THREE.CylinderGeometry(0.13, 0.13, 0.022, 18).scale(1, 1, 0.85).translate(0, 0.085, 0.165),
  ]);
  const beanie = merge([
    cap(0.218, Math.PI * 0.5),
    new THREE.TorusGeometry(0.205, 0.03, 8, 22).rotateX(Math.PI / 2).translate(0, 0.02, 0),
  ]).rotateX(-0.2);
  const hoodCap = merge([
    cap(0.243, Math.PI * 0.78).rotateX(-0.95),
    new THREE.CylinderGeometry(0.12, 0.12, 0.022, 18).scale(1, 1, 0.9).translate(0, 0.085, 0.17),
    cap(0.216, Math.PI * 0.4),
  ]);
  const maskDark = merge([
    new THREE.SphereGeometry(0.036, 10, 8).scale(1.25, 0.8, 0.5).translate(0.078, 0.035, 0.235),
    new THREE.SphereGeometry(0.036, 10, 8).scale(1.25, 0.8, 0.5).translate(-0.078, 0.035, 0.235),
    new THREE.SphereGeometry(0.03, 8, 6).scale(1.3, 0.5, 0.5).translate(0, -0.085, 0.236),
    new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8).translate(0, -0.35, 0.09),
  ]);
  const crack = merge([
    rbox(0.012, 0.17, 0.012, 0.003, 1).rotateZ(0.5).translate(0.03, 0.1, 0.243),
    rbox(0.012, 0.13, 0.012, 0.003, 1).rotateZ(-0.7).translate(0.05, -0.02, 0.245),
    rbox(0.01, 0.1, 0.012, 0.003, 1).rotateZ(1.2).translate(-0.06, 0.06, 0.238),
    rbox(0.01, 0.09, 0.012, 0.003, 1).rotateZ(0.2).translate(0.09, -0.1, 0.228),
  ]);
  G = {
    head: new THREE.SphereGeometry(0.2, 22, 16),
    hair: {
      short: cap(0.212, Math.PI * 0.52).rotateX(-0.4),
      bowl: cap(0.214, Math.PI * 0.6).rotateX(-0.24),
      bob: cap(0.226, Math.PI * 0.72).rotateX(-0.55),
    },
    wear: { cap: capWear, staffCap, beanie, hoodcap: hoodCap },
    torso: rbox(0.36, 0.42, 0.24, 0.09),
    jacket: rbox(0.4, 0.4, 0.272, 0.09),
    shirt: rbox(0.13, 0.33, 0.02, 0.008, 1),
    arm: new THREE.CapsuleGeometry(0.062, 0.2, 3, 8).translate(0, -0.15, 0),
    hand: new THREE.SphereGeometry(0.066, 10, 8).translate(0, -0.31, 0),
    leg: new THREE.CapsuleGeometry(0.078, 0.2, 3, 8).translate(0, -0.19, 0),
    shoe: rbox(0.13, 0.08, 0.21, 0.035).translate(0, -0.36, 0.035),
    lanyard,
    strap,
    vest,
    backpack: rbox(0.3, 0.34, 0.14, 0.06),
    carry: {
      briefcase: merge([
        rbox(0.075, 0.17, 0.25, 0.03).translate(0.02, -0.46, 0),
        new THREE.TorusGeometry(0.035, 0.01, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(0.02, -0.375, 0),
      ]),
      tote: merge([
        rbox(0.07, 0.24, 0.26, 0.03).translate(0.03, -0.5, 0),
        new THREE.TorusGeometry(0.06, 0.009, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(0.03, -0.38, 0),
      ]),
    },
    card: rbox(0.105, 0.072, 0.012, 0.01, 1).translate(0, -0.38, 0.06),
    eyeMask: rbox(0.31, 0.075, 0.1, 0.03).translate(0, 0.03, 0.158),
    headStrap: new THREE.TorusGeometry(0.204, 0.011, 6, 26).rotateX(Math.PI / 2).translate(0, 0.03, 0),
    maskShell: cap(0.25, Math.PI * 0.42).rotateX(Math.PI / 2),
    maskRim: new THREE.TorusGeometry(0.2425, 0.022, 8, 28).translate(0, 0, 0.062),
    maskDark,
    crack,
    blob: new THREE.CircleGeometry(0.3, 20).rotateX(-Math.PI / 2),
  };
  return G;
}

const blobMat = () => {
  if (!blobMat.m) {
    blobMat.m = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.34, depthWrite: false });
  }
  return blobMat.m;
};

export function createFigure({ blobShadow = false } = {}) {
  const g = geos();
  const base = clay("#888888");
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const M = (geo, parent = body, cast = false) => {
    const m = new THREE.Mesh(geo, base);
    m.castShadow = cast;
    parent.add(m);
    return m;
  };
  const pivot = (x, y, parent = body) => {
    const p = new THREE.Group();
    p.position.set(x, y, 0);
    p.rotation.order = "YXZ";
    parent.add(p);
    return p;
  };

  const torso = M(g.torso, body, true);
  torso.position.y = 0.58;
  const jacket = M(g.jacket, body, true);
  const shirt = M(g.shirt);
  shirt.position.set(0, 0.615, 0.137);
  const lanyard = M(g.lanyard);
  lanyard.material = clay("#ffffff", { vertexColors: true });
  const strap = M(g.strap);
  strap.material = clay(CLOTH.brown);
  const vest = M(g.vest);
  vest.position.y = 0.6;
  vest.material = clay("#ffffff", { vertexColors: true });
  const backpack = M(g.backpack);
  backpack.position.set(0, 0.6, -0.2);

  const headG = new THREE.Group();
  headG.position.y = HEAD_Y;
  body.add(headG);
  const head = M(g.head, headG, true);
  head.scale.y = 0.94;
  const hair = M(g.hair.short, headG);
  const wear = M(g.wear.cap, headG);
  const eyeMask = M(g.eyeMask, headG);
  eyeMask.material = clay("#EEF1F4");
  const headStrap = M(g.headStrap, headG);
  headStrap.material = clay("#22252E");

  const legL = pivot(0.095, HIP_Y);
  const legR = pivot(-0.095, HIP_Y);
  const legMeshes = [M(g.leg, legL, true), M(g.leg, legR, true)];
  const shoes = [M(g.shoe, legL), M(g.shoe, legR)];

  const armL = pivot(0.24, SHOULDER_Y);
  const armR = pivot(-0.24, SHOULDER_Y);
  const armMeshes = [M(g.arm, armL), M(g.arm, armR)];
  const hands = [M(g.hand, armL), M(g.hand, armR)];
  const carry = M(g.carry.briefcase, armL);
  const card = M(g.card, armL);
  card.material = clay("#EEF1F4");

  const maskG = new THREE.Group();
  body.add(maskG);
  const maskShell = M(g.maskShell, maskG);
  maskShell.material = clay("#EDCDA8", { side: THREE.DoubleSide });
  const maskRim = M(g.maskRim, maskG);
  maskRim.material = clay("#C59F78");
  const maskDark = M(g.maskDark, maskG);
  maskDark.material = clay("#1B1C22");
  const crack = M(g.crack, maskG);
  crack.material = clay("#2A1512");

  let blob = null;
  if (blobShadow) {
    blob = new THREE.Mesh(g.blob, blobMat());
    blob.position.y = 0.006;
    blob.renderOrder = 1;
    root.add(blob);
  }

  const rig = {
    root, body, headG, armL, armR, legL, legR, maskG, crack,
    spec: null,
    configure(spec) {
      rig.spec = spec;
      const top = spec.jacket || spec.shirt;
      head.material = clay(spec.skin);
      hands.forEach((h) => (h.material = clay(spec.skin)));
      torso.material = clay(spec.shirt);
      jacket.visible = !!spec.jacket;
      shirt.visible = !!spec.jacket;
      if (spec.jacket) {
        jacket.material = clay(spec.jacket);
        shirt.material = clay(spec.shirt);
        jacket.scale.y = spec.coat ? 1.24 : 1;
        jacket.position.y = spec.coat ? 0.555 : 0.6;
      }
      armMeshes.forEach((m) => (m.material = clay(top)));
      legMeshes.forEach((m) => (m.material = clay(spec.pants)));
      shoes.forEach((m) => (m.material = clay(spec.shoes)));

      hair.visible = spec.hair !== "bald";
      if (hair.visible) {
        hair.geometry = g.hair[spec.hair];
        hair.material = clay(spec.hairColor);
      }
      wear.visible = !!spec.headwear;
      if (wear.visible) {
        wear.geometry = g.wear[spec.headwear];
        wear.material = clay(spec.headwearColor);
      }
      lanyard.visible = !!spec.lanyard;
      strap.visible = !!spec.shoulderBag;
      vest.visible = !!spec.vest;
      backpack.visible = !!spec.backpack;
      if (spec.backpack) backpack.material = clay(spec.backpack);
      carry.visible = !!spec.carry;
      if (spec.carry) {
        carry.geometry = g.carry[spec.carry];
        carry.material = clay(spec.carry === "tote" ? CLOTH.cream : CLOTH.brown);
      }
      card.visible = !!spec.card;
      eyeMask.visible = !!spec.eyeMask;
      headStrap.visible = !!spec.mask;
      maskG.visible = !!spec.mask;
      crack.visible = false;
    },
  };
  return rig;
}

// Walk cycle + idle + scan / fail poses, driven entirely by sim state.
// `p` = { speed, phase, seed, t (state time), maskRaise, mode: 'walk'|'station'|'recoil' }
export function animateFigure(rig, p, time) {
  const { body, headG, armL, armR, legL, legR, maskG, spec } = rig;
  const amp = Math.min(1, p.speed / 0.45);
  const idle = 1 - amp;
  const sw = Math.sin(p.phase);

  legL.rotation.x = sw * 0.5 * amp;
  legR.rotation.x = -sw * 0.5 * amp;
  let aL = -sw * 0.35 * amp * (spec.carry ? 0.4 : 1);
  let aR = sw * 0.35 * amp * (spec.mask ? 0.3 : 1);
  let aLz = 0.06;
  let aRy = 0;
  let aRz = -0.06;

  // bob, squash and stretch on foot contact, torso sway
  const breath = 0.0075 * (1 + Math.sin(time * 1.885 + p.seed));
  body.position.set(0, Math.abs(sw) * 0.04 * amp, 0);
  body.scale.y = 1 + amp * (0.02 - 0.05 * Math.abs(sw)) + idle * breath;
  body.rotation.set(0, sw * 0.052 * amp, idle * Math.sin(time * 0.6 + p.seed) * 0.022);

  const atStation = p.mode !== "walk";
  const look = Math.pow(Math.max(0, Math.sin(time * 0.23 + p.seed * 2.1)), 6) * 0.45 * (Math.sin(p.seed * 7) > 0 ? 1 : -1);
  headG.rotation.y = atStation ? 0 : idle * look;
  headG.position.y = HEAD_Y + amp * Math.abs(Math.cos(p.phase)) * 0.008;

  if (p.mode === "recoil") {
    // small hop back, lean back, then a nervous wobble
    const t = p.t;
    if (t < 0.3) {
      const k = Math.sin((t / 0.3) * Math.PI);
      body.position.y += k * 0.15 / 1.45;
      body.position.z = -0.1 * smooth(t / 0.3);
      body.rotation.x = -0.175 * k;
    } else {
      const w = Math.max(0, 1 - (t - 0.3) / 0.6);
      body.position.z = -0.1 * Math.max(0, 1 - (t - 0.3) / 1.0);
      body.rotation.z += Math.sin((t - 0.3) * 17) * 0.07 * w;
    }
  }

  if (spec.mask) {
    const m = smooth(p.maskRaise);
    aR = aR * (1 - m) - 1.35 * m;
    aRy = 0.62 * m;
    aRz = -0.5 * (1 - m);
    maskG.position.lerpVectors(MASK_SIDE, MASK_FACE, m);
    maskG.rotation.set(0.25 * (1 - m), -0.35 * (1 - m), 0);
  }
  if (spec.card) {
    const m = smooth(p.maskRaise);
    aL = aL * (1 - m) - 1.25 * m;
  }

  armL.rotation.set(aL, 0, aLz);
  armR.rotation.set(aR, aRy, aRz);
}

