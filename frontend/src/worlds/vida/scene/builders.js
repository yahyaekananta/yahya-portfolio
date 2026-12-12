// Shared procedural building blocks: cached clay / glow materials and soft geometries.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const clayCache = new Map();
const glowCache = new Map();

// Matte clay. Cached per colour so figures share materials.
export function clay(hex, { vertexColors = false, side = THREE.FrontSide } = {}) {
  const key = `${hex}|${vertexColors}|${side}`;
  let m = clayCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, metalness: 0, vertexColors, side });
    clayCache.set(key, m);
  }
  return m;
}

// Unlit emissive light (teal / coral / amber). k > 1 pushes it over the bloom threshold.
export function glow(hex, k = 1.5, cached = true) {
  const key = `${hex}|${k}`;
  if (cached && glowCache.has(key)) return glowCache.get(key);
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
  if (cached) glowCache.set(key, m);
  return m;
}

export function rbox(w, h, d, r = 0.05, seg = 2) {
  const rr = Math.max(0.001, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
  return new RoundedBoxGeometry(w, h, d, seg, rr);
}

export function put(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// Rounded arch (upside-down U). Width runs along Z, depth along X, base at y = 0.
export function archGeometry({ w, h, d, r, ow, oh, or, bevel = 0.12 }) {
  const hw = w / 2;
  const ho = ow / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(-hw, h - r);
  s.absarc(-hw + r, h - r, r, Math.PI, Math.PI / 2, true);
  s.lineTo(hw - r, h);
  s.absarc(hw - r, h - r, r, Math.PI / 2, 0, true);
  s.lineTo(hw, 0);
  s.lineTo(ho, 0);
  s.lineTo(ho, oh - or);
  s.absarc(ho - or, oh - or, or, 0, Math.PI / 2, false);
  s.lineTo(-ho + or, oh);
  s.absarc(-ho + or, oh - or, or, Math.PI / 2, Math.PI, false);
  s.lineTo(-ho, 0);
  s.closePath();
  const depth = Math.max(0.01, d - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: 9,
  });
  g.translate(0, 0, -depth / 2);
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

// Paint a whole geometry with one vertex colour (used before merging).
export function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

export const smooth = (t) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
export const clamp01 = (t) => Math.max(0, Math.min(1, t));

// Merge mixed geometries (indexed or not) into one draw call.
export function merge(list) {
  const out = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
  if (!out) throw new Error("vida: geometries could not be merged");
  return out;
}
