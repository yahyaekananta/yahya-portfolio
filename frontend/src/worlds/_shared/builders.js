// Shared procedural building blocks: cached clay / glow materials and soft geometries.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeClay, boxUV, FX_LAYER } from "./clay";

const glowCache = new Map();

// Matte clay with the shared grain maps. Cached per colour so figures share materials.
export function clay(hex, opts = {}) {
  return makeClay(hex, opts);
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
  const m = new THREE.Mesh(boxUV(geo), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function extrudeSoft(shape, d, bevel) {
  const depth = Math.max(0.01, d - bevel * 2);
  let g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments: 16,
  });
  g.translate(0, 0, -depth / 2);
  g = toCreasedNormals(g, Math.PI / 3); // smooth over the bevels, crisp nowhere
  return g;
}

// Rounded arch (upside-down U) as a bevelled extrude. Width runs along Z, depth along X, base at y = 0.
export function archGeometry({ w, h, d, r, ow, oh, or, bevel = 0.11 }) {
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
  const g = extrudeSoft(s, d, bevel);
  g.rotateY(Math.PI / 2);
  return boxUV(g);
}

// Solid rounded-top block (barrel roof / tombstone). Width along Z, depth along X, base at y = 0.
export function vaultGeometry({ w, h, d, r, bevel = 0.08 }) {
  const hw = w / 2;
  const rr = Math.min(r, hw - 0.01, h - 0.01);
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(-hw, h - rr);
  s.absarc(-hw + rr, h - rr, rr, Math.PI, Math.PI / 2, true);
  s.lineTo(hw - rr, h);
  s.absarc(hw - rr, h - rr, rr, Math.PI / 2, 0, true);
  s.lineTo(hw, 0);
  s.closePath();
  const g = extrudeSoft(s, d, bevel);
  g.rotateY(Math.PI / 2);
  return boxUV(g);
}

function roundRect(path, w, h, r) {
  const hw = w / 2;
  const hh = h / 2;
  path.moveTo(-hw + r, -hh);
  path.lineTo(hw - r, -hh);
  path.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0, false);
  path.lineTo(hw, hh - r);
  path.absarc(hw - r, hh - r, r, 0, Math.PI / 2, false);
  path.lineTo(-hw + r, hh);
  path.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-hw, -hh + r);
  path.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

// Bevelled window frame: rounded rectangle with a rounded hole, facing +Z, back at z = 0.
export function frameGeometry({ w, h, border = 0.1, depth = 0.1, r = 0.06 }) {
  const s = roundRect(new THREE.Shape(), w + border * 2, h + border * 2, r + border * 0.6);
  s.holes.push(roundRect(new THREE.Path(), w, h, r));
  let g = new THREE.ExtrudeGeometry(s, { depth: depth - 0.02, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelOffset: -0.02, bevelSegments: 2, curveSegments: 5 });
  g = toCreasedNormals(g, Math.PI / 3);
  return boxUV(g);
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
  return boxUV(out);
}

// Collapses every static opaque mesh under `root` into one mesh per material.
// Anything under a node flagged userData.dynamic (animated parts) is left alone.
export function bakeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const done = [];
  const walk = (o) => {
    if (o.userData.dynamic) return;
    if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.layers.mask === 1) {
      const attrs = Object.keys(o.geometry.attributes).sort().join(",");
      const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${attrs}`;
      if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [] });
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      buckets.get(key).geos.push(g);
      done.push(o);
    }
    o.children.forEach(walk);
  };
  root.children.forEach(walk);
  done.forEach((o) => {
    if (o.children.length === 0) o.removeFromParent();
    else o.geometry = new THREE.BufferGeometry(); // keep the node for its (dynamic) children
  });
  buckets.forEach(({ mat, cast, receive, geos }) => {
    const g = geos.length === 1 ? geos[0] : mergeGeometries(geos);
    if (!g) throw new Error("vida: static bake failed");
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    // glowing parts and small non-casting details stay out of the contact-shadow pass
    if (mat.isMeshBasicMaterial || !cast) m.layers.set(FX_LAYER);
    root.add(m);
  });
  return root;
}
