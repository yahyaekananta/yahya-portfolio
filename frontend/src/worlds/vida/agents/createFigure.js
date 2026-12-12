// Procedural vinyl-toy clay figure (about 1.1 units tall before FIG scale). No model files.
// Each outfit is baked once into six vertex-coloured meshes (body, head, two arms, two
// legs) and cached, so a figure costs six draw calls and configure() only swaps shared
// geometries. The pivots the animation drives (body, headG, armL/R, legL/R, maskG) are
// unchanged.
import * as THREE from "three";
import { rbox, paint, smooth, clamp01, merge } from "../scene/builders";
import { makeClay, blob, FX_LAYER } from "../materials/clay";
import { PAL } from "../palette";
import { CLOTH } from "./outfits";

const HEAD_Y = 0.955;
const HIP_Y = 0.4;
const SHOULDER_Y = 0.745;
const HEAD_R = 0.19;
// mask held at the hip, tucked against the body, inner side toward the body
const MASK_SIDE = new THREE.Vector3(-0.1, 0.5, 0.035);
const MASK_FACE = new THREE.Vector3(0, HEAD_Y, 0);
const ELBOW = -0.21; // about 12 degrees of rest bend, baked into the forearm
const MASK = { a: 0.2, b: 0.228, c: 0.216 }; // half-ellipsoid radii (slightly larger than the head)

const P = (geo, hex) => paint(geo.index ? geo.toNonIndexed() : geo, hex);
const sb = (w, h, d, r = 0.012) => rbox(w, h, d, r, 1);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const hexOf = (c) => `#${c.getHexString()}`;
const darker = (hex, k) => hexOf(new THREE.Color(hex).multiplyScalar(k));
const lighter = (hex, k) => hexOf(new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), k));

// ---------- torso ----------
const PROFILE = [
  [0.13, 0.4],
  [0.15, 0.435],
  [0.153, 0.55],
  [0.172, 0.68],
  [0.166, 0.745],
  [0.125, 0.795],
  [0.06, 0.814],
];
const DEPTH = 0.74; // torso is flatter front to back
const radiusAt = (y) => {
  for (let i = 1; i < PROFILE.length; i++) {
    if (y <= PROFILE[i][1]) {
      const [r0, y0] = PROFILE[i - 1];
      const [r1, y1] = PROFILE[i];
      return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
  }
  return 0.06;
};
const frontZ = (y, grow = 0) => (radiusAt(y) + grow) * DEPTH;

function torsoGeo() {
  const pts = [new THREE.Vector2(0.001, 0.4), ...PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), new THREE.Vector2(0.001, 0.816)];
  return new THREE.LatheGeometry(pts, 16).scale(1, 1, DEPTH);
}

// Jacket shell: the torso profile grown outward, with a flared hem and an optional front opening.
function shellGeo({ grow = 0.017, bottom = 0.39, top = 0.8, gap = 0, from = null, len = null }) {
  const pts = [new THREE.Vector2(radiusAt(Math.max(0.4, bottom)) + grow + 0.014, bottom)];
  PROFILE.forEach(([r, y]) => {
    if (y > bottom + 0.02 && y <= top) pts.push(new THREE.Vector2(r + grow, y));
  });
  const start = from != null ? from : gap;
  const length = len != null ? len : Math.PI * 2 - gap * 2;
  return new THREE.LatheGeometry(pts, 16, start, length).scale(1, 1, DEPTH);
}

function bodyParts(s) {
  const out = [P(torsoGeo(), s.shirt), P(new THREE.CylinderGeometry(0.062, 0.07, 0.07, 10).translate(0, 0.835, 0), s.skin)];
  const top = s.top || "none";
  const jk = s.jacket;
  let grow = 0;
  if (top === "blazer" || top === "coat") {
    grow = 0.017;
    out.push(P(shellGeo({ gap: 0.34, bottom: top === "coat" ? 0.26 : 0.385 }), jk));
    // sculpted lapels
    [-1, 1].forEach((sx) => out.push(P(sb(0.062, 0.17, 0.018).rotateZ(sx * -0.3).translate(sx * 0.058, 0.7, frontZ(0.7, grow) - 0.012), lighter(jk, 0.1))));
    if (top === "coat") out.push(P(sb(0.3, 0.035, 0.03).translate(0, 0.47, frontZ(0.47, grow) - 0.02), darker(jk, 0.8))); // belt
  } else if (top === "cardigan") {
    grow = 0.017;
    out.push(P(shellGeo({ gap: 0.5 }), jk));
    [-1, 1].forEach((sx) => out.push(P(sb(0.024, 0.34, 0.016).translate(sx * 0.082, 0.585, frontZ(0.58, grow) - 0.006), lighter(jk, 0.14)))); // ribbed front edges
  } else if (top === "hoodie") {
    grow = 0.02;
    out.push(P(shellGeo({ grow }), jk));
    out.push(P(new THREE.TorusGeometry(0.1, 0.042, 6, 14).rotateX(Math.PI / 2).scale(1, 1, 0.9).translate(0, 0.815, -0.02), jk)); // hood collar wrapping the neck
    out.push(P(sb(0.2, 0.085, 0.022).translate(0, 0.49, frontZ(0.49, grow) - 0.004), darker(jk, 0.85))); // pocket
    [-1, 1].forEach((sx) => out.push(P(box(0.01, 0.1, 0.008).translate(sx * 0.03, 0.72, frontZ(0.72, grow) + 0.002), lighter(jk, 0.5))));
  } else if (top === "knit") {
    grow = 0.014;
    out.push(P(shellGeo({ grow, gap: 0.2, top: 0.75 }), jk));
    out.push(P(sb(0.3, 0.03, 0.02).translate(0, 0.41, frontZ(0.41, grow) - 0.012), darker(jk, 0.82)));
  }
  // collar wedges + tie (real 3D, no flat decals)
  if (top !== "hoodie") {
    const col = lighter(s.shirt, 0.25);
    [-1, 1].forEach((sx) => out.push(P(sb(0.07, 0.036, 0.024).rotateZ(sx * 0.5).translate(sx * 0.04, 0.797, 0.09), col)));
  }
  if (s.tie) {
    out.push(P(sb(0.046, 0.036, 0.022).translate(0, 0.772, 0.105), s.tie));
    out.push(P(sb(0.036, 0.17, 0.014).rotateX(0.16).translate(0, 0.675, frontZ(0.68, 0) + 0.006), s.tie));
  }
  // lanyard: neck strap + small badge with a teal stripe (no text)
  if (s.lanyard) {
    const z = frontZ(0.66, grow) + 0.008;
    [-1, 1].forEach((sx) => out.push(P(box(0.013, 0.2, 0.008).rotateX(0.17).rotateZ(sx * 0.34).translate(sx * 0.034, 0.685, z - 0.006), "#1B2233")));
    const bz = frontZ(0.56, grow) + 0.01;
    out.push(P(sb(0.07, 0.09, 0.014, 0.008).translate(0, 0.552, bz), "#D6DAE0"));
    out.push(P(box(0.05, 0.014, 0.004).translate(0, 0.574, bz + 0.008), PAL.teal));
  }
  if (s.backpack) {
    out.push(P(rbox(0.28, 0.32, 0.13, 0.06).translate(0, 0.6, -0.185), s.backpack));
    out.push(P(sb(0.2, 0.12, 0.04).translate(0, 0.53, -0.262), lighter(s.backpack, 0.12)));
    [-1, 1].forEach((sx) => out.push(P(box(0.032, 0.3, 0.012).translate(sx * 0.115, 0.65, frontZ(0.65, grow) + 0.004), darker(s.backpack, 0.8))));
  }
  if (s.shoulderBag) {
    const z = frontZ(0.6, grow) + 0.004;
    out.push(P(box(0.034, 0.52, 0.012).rotateZ(-0.62).translate(0, 0.62, z), CLOTH.darkBrown));
    out.push(P(box(0.034, 0.52, 0.012).rotateZ(0.62).translate(0, 0.62, -z), CLOTH.darkBrown));
    out.push(P(rbox(0.1, 0.19, 0.24, 0.04).translate(0.215, 0.4, -0.03), CLOTH.brown));
    out.push(P(sb(0.02, 0.1, 0.22).translate(0.268, 0.44, -0.03), lighter(CLOTH.brown, 0.1))); // flap
  }
  if (s.vest) {
    // safety vest: front and back shells open at the sides + shoulder straps
    const v = { grow: 0.022, bottom: 0.45, top: 0.75 };
    out.push(P(shellGeo({ ...v, from: -0.95, len: 1.9 }), CLOTH.teal));
    out.push(P(shellGeo({ ...v, from: Math.PI - 0.95, len: 1.9 }), CLOTH.teal));
    [-1, 1].forEach((sx) => out.push(P(sb(0.05, 0.03, 0.2).translate(sx * 0.105, 0.803, 0), CLOTH.teal)));
    out.push(P(sb(0.036, 0.062, 0.022).translate(-0.085, 0.7, frontZ(0.7, 0.022) + 0.006), "#1B2233")); // radio at the chest
    out.push(P(box(0.006, 0.05, 0.006).translate(-0.095, 0.75, frontZ(0.7, 0.022) + 0.006), "#1B2233"));
  }
  if (s.belt) {
    out.push(P(new THREE.TorusGeometry(0.151, 0.016, 6, 18).rotateX(Math.PI / 2).scale(1, 1, DEPTH + 0.02).translate(0, 0.425, 0), "#1A1F30"));
    out.push(P(sb(0.062, 0.072, 0.036).translate(0.105, 0.41, 0.085), "#1A1F30"));
  }
  return out;
}

// reflective bands of the staff vest: their own lightly emissive material, so they catch the bloom
function bandParts() {
  const out = [];
  [0.52, 0.64].forEach((y) => {
    [-0.95, Math.PI - 0.95].forEach((from) => {
      const pts = [new THREE.Vector2(radiusAt(y) + 0.027, y), new THREE.Vector2(radiusAt(y + 0.036) + 0.027, y + 0.036)];
      out.push(new THREE.LatheGeometry(pts, 16, from, 1.9).scale(1, 1, DEPTH));
    });
  });
  return out;
}

// ---------- head ----------
const cap = (r, theta, seg = 16) => new THREE.SphereGeometry(r, seg, 8, 0, Math.PI * 2, 0, theta);

// hair is sculpted, with slightly lighter tips
function hairPaint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const base = new THREE.Color(hex);
  const tip = base.clone().lerp(new THREE.Color("#ffffff"), 0.16);
  const p = g.attributes.position;
  const arr = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(base).lerp(tip, clamp01((0.16 - p.getY(i)) / 0.3));
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

function hairParts(style, hex) {
  const R = HEAD_R + 0.012;
  const H = (g) => hairPaint(g, hex);
  switch (style) {
    case "crop": // short crop with a forward fringe
      return [H(cap(R, Math.PI * 0.5).rotateX(-0.42)), H(new THREE.SphereGeometry(0.07, 10, 6).scale(1.7, 0.5, 0.8).translate(0, 0.135, 0.105))];
    case "part": // side parting: shell + tilted fringe wedge
      return [H(cap(R, Math.PI * 0.52).rotateX(-0.36)), H(sb(0.2, 0.055, 0.1, 0.025).rotateZ(0.32).translate(0.035, 0.125, 0.13))];
    case "bob": // shell + two side panels
      return [
        H(cap(R + 0.004, Math.PI * 0.58).rotateX(-0.5)),
        H(new THREE.CapsuleGeometry(0.05, 0.11, 3, 8).translate(0.165, -0.06, -0.015)),
        H(new THREE.CapsuleGeometry(0.05, 0.11, 3, 8).translate(-0.165, -0.06, -0.015)),
      ];
    case "bun":
      return [H(cap(R, Math.PI * 0.52).rotateX(-0.45)), H(new THREE.SphereGeometry(0.072, 10, 8).translate(0, 0.19, -0.11))];
    default:
      return [];
  }
}

function brim(r, w) {
  // thin curved brim: half a flat disc, slightly drooping
  return new THREE.CylinderGeometry(r, r, 0.02, 14, 1, false, -Math.PI / 2, Math.PI).scale(w, 1, 1).rotateX(0.16);
}

function wearParts(kind, hex) {
  const R = HEAD_R + 0.02;
  switch (kind) {
    case "cap":
      return [P(cap(R, Math.PI * 0.46), hex), P(brim(0.13, 1.15).translate(0, 0.055, 0.15), darker(hex, 0.8)), P(new THREE.SphereGeometry(0.018, 6, 4).translate(0, 0.21, 0), darker(hex, 0.8))];
    case "beanie": // dome + rib fold
      return [
        P(cap(R + 0.004, Math.PI * 0.5).scale(1, 1.08, 1).rotateX(-0.2), hex),
        P(new THREE.TorusGeometry(R - 0.004, 0.03, 6, 18).rotateX(Math.PI / 2).translate(0, 0.02, 0).rotateX(-0.2), lighter(hex, 0.12)),
      ];
    case "hood": // hood up over a cap; the collar itself is part of the hoodie
      return [P(cap(R + 0.03, Math.PI * 0.76).rotateX(-0.95), hex), P(cap(R, Math.PI * 0.42), darker(hex, 0.8)), P(brim(0.125, 1.1).translate(0, 0.075, 0.155), darker(hex, 0.7))];
    case "staffCap": // peaked cap: rounded crown, darker band, curved brim, tiny round badge
      return [
        P(new THREE.SphereGeometry(0.235, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1).translate(0, 0.155, -0.01), hex),
        P(new THREE.CylinderGeometry(0.203, 0.208, 0.07, 18).translate(0, 0.125, 0), darker(hex, 0.6)),
        P(brim(0.14, 1.2).translate(0, 0.085, 0.15), darker(hex, 0.5)),
        P(new THREE.SphereGeometry(0.026, 8, 6).scale(1, 1, 0.4).translate(0, 0.135, 0.207), PAL.cream),
      ];
    default:
      return [];
  }
}

function headParts(s) {
  const out = [P(new THREE.SphereGeometry(HEAD_R, 18, 12).scale(1, 1.06, 1), s.skin)];
  if (s.hair && s.hair !== "bald") out.push(...hairParts(s.hair, s.hairColor));
  if (s.headwear) out.push(...wearParts(s.headwear, s.headwearColor));
  if (s.eyeMask) out.push(P(rbox(0.3, 0.075, 0.1, 0.03).translate(0, 0.03, 0.15), "#EEF1F4"));
  return out;
}

// ---------- limbs ----------
// forearm frame: origin at the elbow, -Y along the forearm, bent forward by ELBOW
const fore = (g) => g.rotateX(ELBOW).translate(0, -0.165, 0);

function armParts(s, side) {
  const sleeveless = !s.top || s.top === "none" || s.top === "knit";
  const sleeve = sleeveless ? s.shirt : s.jacket;
  const out = [
    P(new THREE.SphereGeometry(0.068, 8, 6), sleeve), // rounded shoulder cap
    P(new THREE.CapsuleGeometry(0.058, 0.09, 3, 8).translate(0, -0.09, 0), sleeve),
    P(fore(new THREE.CapsuleGeometry(0.054, 0.09, 3, 8).translate(0, -0.065, 0)), sleeve),
    P(fore(new THREE.CylinderGeometry(0.059, 0.059, 0.03, 10).translate(0, -0.13, 0)), lighter(sleeve, 0.12)), // cuff
  ];
  if (s.palm && side < 0) {
    // open "stop" hand: palm with four short fingers and a thumb
    const hand = [sb(0.088, 0.085, 0.036, 0.016).translate(0, -0.2, 0)];
    for (let i = 0; i < 4; i++) hand.push(new THREE.CapsuleGeometry(0.0125, 0.036, 2, 6).translate(-0.033 + i * 0.022, -0.262, 0));
    hand.push(new THREE.CapsuleGeometry(0.014, 0.03, 2, 6).rotateZ(-0.9).translate(0.056, -0.2, 0));
    hand.forEach((g) => out.push(P(fore(g.translate(0, 0.15, 0).rotateX(-0.55).translate(0, -0.15, 0)), s.skin)));
  } else {
    out.push(P(fore(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.1, 1).translate(0, -0.19, 0)), s.skin)); // mitten
    out.push(P(fore(new THREE.SphereGeometry(0.024, 6, 4).translate(side * -0.03, -0.18, 0.045)), s.skin)); // thumb nub
  }
  if (side > 0) {
    // things held in the left hand
    if (s.carry === "briefcase") {
      out.push(P(rbox(0.08, 0.18, 0.26, 0.035).translate(0.02, -0.5, 0.035), CLOTH.brown));
      out.push(P(new THREE.TorusGeometry(0.035, 0.01, 5, 10, Math.PI).rotateY(Math.PI / 2).translate(0.02, -0.41, 0.035), CLOTH.darkBrown));
      out.push(P(box(0.084, 0.02, 0.05).translate(0.02, -0.45, 0.035), "#C9A86A"));
    } else if (s.carry === "tote") {
      out.push(P(rbox(0.075, 0.24, 0.26, 0.035).translate(0.03, -0.54, 0.035), CLOTH.cream));
      out.push(P(new THREE.TorusGeometry(0.06, 0.009, 5, 10, Math.PI).rotateY(Math.PI / 2).translate(0.03, -0.42, 0.035), CLOTH.tan));
    }
    if (s.card) out.push(P(sb(0.105, 0.072, 0.012, 0.008).translate(0, -0.41, 0.09), "#EEF1F4"));
  }
  return out;
}

function legParts(s) {
  return [
    P(new THREE.CapsuleGeometry(0.072, 0.2, 3, 8).translate(0, -0.175, 0), s.pants),
    P(new THREE.CylinderGeometry(0.077, 0.077, 0.03, 10).translate(0, -0.318, 0), darker(s.pants, 0.85)), // trouser cuff
    P(new THREE.SphereGeometry(0.086, 10, 6).scale(0.88, 0.62, 1.38).translate(0, -0.352, 0.04), s.shoes), // rounded chunky shoe
    P(sb(0.14, 0.026, 0.235, 0.012).translate(0, -0.388, 0.04), darker(s.shoes, 0.55)), // darker sole
  ];
}

// ---------- mask ("Mask spoof") ----------
const onMask = (x, y) => MASK.c * Math.sqrt(Math.max(0.05, 1 - (x / MASK.a) ** 2 - (y / MASK.b) ** 2));

function maskGeos() {
  // curved face shell: part of an ellipsoid, a little narrower at the chin, darker rim band
  const shell = new THREE.SphereGeometry(1, 18, 14, Math.PI / 2 - 0.98, 1.96, 0.4, Math.PI - 0.8).toNonIndexed();
  const p = shell.attributes.position;
  const uv = shell.attributes.uv;
  const cream = new THREE.Color(PAL.cream);
  const rim = new THREE.Color("#C9B99C");
  const col = new Float32Array(p.count * 3);
  // the uv range of the partial sphere, so the rim can be found at its edges
  let u0 = 1;
  let u1 = 0;
  let v0 = 1;
  let v1 = 0;
  for (let i = 0; i < p.count; i++) {
    u0 = Math.min(u0, uv.getX(i));
    u1 = Math.max(u1, uv.getX(i));
    v0 = Math.min(v0, uv.getY(i));
    v1 = Math.max(v1, uv.getY(i));
  }
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    const y = p.getY(i);
    if (y < 0) x *= 1 + 0.3 * y;
    p.setXYZ(i, x * MASK.a, y * MASK.b, p.getZ(i) * MASK.c);
    const u = (uv.getX(i) - u0) / (u1 - u0);
    const v = (uv.getY(i) - v0) / (v1 - v0);
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const c = edge < 0.075 ? rim : cream;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  shell.setAttribute("color", new THREE.BufferAttribute(col, 3));
  shell.computeVertexNormals();
  const dark = "#1B1C22";
  const parts = [shell];
  [-1, 1].forEach((sx) => {
    parts.push(P(new THREE.SphereGeometry(0.034, 8, 6).scale(1.3, 0.75, 0.3).translate(sx * 0.072, 0.04, onMask(0.072, 0.04) - 0.004), dark)); // eye holes
    parts.push(P(new THREE.CapsuleGeometry(0.012, 0.062, 2, 6).rotateZ(Math.PI / 2 + sx * 0.12).translate(sx * 0.072, 0.088, onMask(0.072, 0.088)), PAL.cream)); // brow ridge
  });
  parts.push(P(new THREE.SphereGeometry(0.021, 8, 6).scale(0.8, 1.7, 1).translate(0, 0, onMask(0, 0) + 0.004), PAL.cream)); // nose ridge
  parts.push(P(sb(0.076, 0.012, 0.012, 0.004).translate(0, -0.105, onMask(0, -0.105) - 0.002), dark)); // mouth slit
  parts.push(P(sb(0.03, 0.055, 0.03, 0.01).translate(0, -0.2, 0.1), "#C9B99C")); // small grip, hidden in the fingers

  const crackBits = [
    [0.03, 0.1, 0.17, 0.5],
    [0.05, -0.02, 0.13, -0.7],
    [-0.06, 0.06, 0.1, 1.2],
    [0.09, -0.1, 0.09, 0.2],
    [-0.02, -0.06, 0.08, -0.4],
  ].map(([x, y, len, rot]) => box(0.008, len, 0.006).rotateZ(rot).translate(x, y, onMask(x, y) + 0.003));

  // elastic strap that wraps behind the head when the mask is worn
  const strap = new THREE.TorusGeometry(0.198, 0.008, 5, 20, Math.PI).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
  return { mask: merge(parts), crack: merge(crackBits), strap };
}

// ---------- caches ----------
const outfitCache = new Map();
function outfitGeos(spec) {
  let g = outfitCache.get(spec);
  if (!g) {
    g = {
      body: merge(bodyParts(spec)),
      head: merge(headParts(spec)),
      armL: merge(armParts(spec, 1)),
      armR: merge(armParts(spec, -1)),
      leg: merge(legParts(spec)),
      bands: spec.vest ? merge(bandParts()) : null,
    };
    outfitCache.set(spec, g);
  }
  return g;
}

let shared = null;
function sharedBits() {
  if (!shared) {
    shared = {
      ...maskGeos(),
      empty: new THREE.BufferGeometry(),
      maskMat: makeClay("#ffffff", { vertexColors: true, side: THREE.DoubleSide }),
      strapMat: makeClay("#22252E"),
      bandMat: makeClay("#E6ECEF", { emissive: "#E6ECEF", emissiveIntensity: 0.6 }),
    };
  }
  return shared;
}

let rigCount = 0;

export function createFigure({ blobShadow = false } = {}) {
  const sh = sharedBits();
  // one vertex-coloured clay material per rig, with a slight lightness jitter (about +/-4%)
  // so no two neighbours look identical
  const mat = makeClay("#ffffff", { vertexColors: true, cached: false });
  mat.color.setScalar(0.96 + 0.08 * (((rigCount++ * 7) % 5) / 4));

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const M = (parent, cast, material = mat) => {
    const m = new THREE.Mesh(sh.empty, material);
    m.castShadow = cast;
    m.receiveShadow = true;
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

  const bodyM = M(body, true);
  const bandsM = M(body, false, sh.bandMat);

  const headG = new THREE.Group();
  headG.position.y = HEAD_Y;
  body.add(headG);
  const headM = M(headG, true);

  const legL = pivot(0.095, HIP_Y);
  const legR = pivot(-0.095, HIP_Y);
  const legMs = [M(legL, true), M(legR, true)];

  const armL = pivot(0.24, SHOULDER_Y);
  const armR = pivot(-0.24, SHOULDER_Y);
  const armLM = M(armL, false);
  const armRM = M(armR, false);
  // arms (and what they hold) skip the contact-shadow pass: the body and legs ground the figure
  armLM.layers.set(FX_LAYER);
  armRM.layers.set(FX_LAYER);

  // mask holder: same pivot the sim-driven animation moves from the hand onto the face
  const maskG = new THREE.Group();
  maskG.rotation.order = "YXZ";
  body.add(maskG);
  const maskM = M(maskG, false, sh.maskMat);
  maskM.geometry = sh.mask;
  const strap = M(maskG, false, sh.strapMat);
  strap.geometry = sh.strap;
  const crackMat = makeClay(PAL.coral, { emissive: PAL.coral, emissiveIntensity: 1.6, cached: false });
  crackMat.transparent = true;
  const crack = M(maskG, false, crackMat);
  crack.geometry = sh.crack;
  crack.receiveShadow = false;
  crack.visible = false;
  [maskM, strap, crack].forEach((m) => m.layers.set(FX_LAYER));

  if (blobShadow) {
    const b = blob(0.78, 0.78, 0.5); // soft contact blob for tiers without real shadows
    b.position.y = 0.008;
    root.add(b);
  }

  const rig = {
    root, body, headG, armL, armR, legL, legR, maskG, crack, strap,
    spec: null,
    crackSince: -1,
    configure(spec) {
      rig.spec = spec;
      const g = outfitGeos(spec);
      bodyM.geometry = g.body;
      headM.geometry = g.head;
      armLM.geometry = g.armL;
      armRM.geometry = g.armR;
      legMs.forEach((m) => (m.geometry = g.leg));
      bandsM.visible = !!g.bands;
      if (g.bands) bandsM.geometry = g.bands;
      maskG.visible = !!spec.mask;
      crack.visible = false;
      rig.crackSince = -1;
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
  let aR = sw * 0.35 * amp * (spec.mask ? 0.2 : 1);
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
  headG.rotation.y = atStation || spec.mask ? 0 : idle * look;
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
    // eased move from the hand at the hip up onto the face (and back when the sim lowers it)
    const m = smooth(p.maskRaise);
    const arc = Math.sin(m * Math.PI);
    aR = aR * (1 - m) - 1.3 * m;
    aRy = 0.6 * m;
    aRz = -0.1 * (1 - m);
    maskG.position.lerpVectors(MASK_SIDE, MASK_FACE, m);
    maskG.position.x -= arc * 0.07;
    maskG.position.z += arc * 0.13;
    maskG.position.y += m * (headG.position.y - HEAD_Y);
    maskG.rotation.set(0, (-Math.PI / 2) * (1 - m), 0.1 * (1 - m));
    rig.strap.visible = m > 0.85; // the elastic sits behind the head only while the mask is worn

    // crack lines fade in over 0.5 s once the sim flags the fail
    if (rig.crack.visible) {
      if (rig.crackSince < 0) rig.crackSince = time;
      rig.crack.material.opacity = clamp01((time - rig.crackSince) / 0.5);
    } else {
      rig.crackSince = -1;
    }
  }
  if (spec.card) {
    const m = smooth(p.maskRaise);
    aL = aL * (1 - m) - 1.25 * m;
  }

  armL.rotation.set(aL, 0, aLz);
  armR.rotation.set(aR, aRy, aRz);
}
