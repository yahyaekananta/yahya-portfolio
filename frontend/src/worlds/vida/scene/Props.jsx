// Static plaza props (scanner booth, verification gate, kiosk, lanes, side exit,
// background buildings) and their small sim-driven animations. Everything is procedural
// clay; static parts are merged per material, light FX sit on their own layer.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clay, glow, rbox, put, archGeometry, vaultGeometry, frameGeometry, bakeStatic, merge } from "./builders";
import { makeClay, pool, blob, FX_LAYER } from "../materials/clay";
import { PAL } from "../palette";
import { L } from "../sim/paths";

const NO_SHADOW = { cast: false, receive: false };
const NO_CAST = { cast: false };
const LANE_HW = 0.8;
const GLOW_TEAL = 2.0;
const GLOW_CORAL = 2.4; // coral is less luminous than teal: needs more to reach the bloom threshold

const sbox = (w, h, d, r) => rbox(w, h, d, r, 1);
const additive = (o) => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, ...o });

// ---------- lanes ----------
const tmp = new THREE.Vector3();

// Strip of quads along a centre line. cols: [{ o: lateral offset, y, c: Color }].
function ribbon(pts, cols, { fade = null, bevelEnds = false } = {}) {
  let line = pts;
  if (bevelEnds) {
    const a = pts[0].clone().addScaledVector(tmp.subVectors(pts[0], pts[1]).normalize(), 0.045);
    const n = pts.length;
    const b = pts[n - 1].clone().addScaledVector(tmp.subVectors(pts[n - 1], pts[n - 2]).normalize(), 0.045);
    line = [a, ...pts, b];
  }
  const n = line.length;
  const m = cols.length;
  const pos = new Float32Array(n * m * 3);
  const col = new Float32Array(n * m * 3);
  for (let i = 0; i < n; i++) {
    tmp.subVectors(line[Math.min(n - 1, i + 1)], line[Math.max(0, i - 1)]).setY(0).normalize();
    const sx = tmp.z;
    const sz = -tmp.x;
    const f = fade ? fade(line[i]) : 1;
    const flatRow = bevelEnds && (i === 0 || i === n - 1);
    for (let j = 0; j < m; j++) {
      const c = cols[j];
      const k = (i * m + j) * 3;
      pos[k] = line[i].x + sx * c.o;
      pos[k + 1] = flatRow ? 0 : c.y;
      pos[k + 2] = line[i].z + sz * c.o;
      col[k] = c.c.r * f;
      col[k + 1] = c.c.g * f;
      col[k + 2] = c.c.b * f;
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j;
      const b = a + 1;
      const c = a + m;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mid = Math.floor(n / 2) * m + Math.floor(m / 2);
  if (g.attributes.normal.getY(mid) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

function offsetLine(pts, o, y) {
  const n = pts.length;
  return pts.map((p, i) => {
    tmp.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).setY(0).normalize();
    return new THREE.Vector3(p.x + tmp.z * o, y, p.z - tmp.x * o);
  });
}

function pipe(pts, o, y, fade = null) {
  const line = offsetLine(pts, o, y);
  const curve = line.length === 2 ? new THREE.LineCurve3(line[0], line[1]) : new THREE.CatmullRomCurve3(line, false, "centripetal");
  const g = new THREE.TubeGeometry(curve, Math.max(1, (line.length - 1) * 2), 0.02, 6, false);
  if (fade) {
    const p = g.attributes.position;
    const c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1;
      c[i * 4 + 3] = fade(tmp.fromBufferAttribute(p, i));
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 4));
  }
  return g;
}

// A lane = matte bevelled slab with a colour wash + glowing edge piping + soft ground spill.
function lane(root, pts, { tint, glowHex, glowK, top, fade = null, pipeMat, spillMat }) {
  const base = new THREE.Color(PAL.lane);
  const t = new THREE.Color(tint);
  const edge = base.clone().lerp(t, 0.34);
  const mid = base.clone().lerp(t, 0.5);
  const centre = base.clone().lerp(t, 0.62);
  const hw = LANE_HW;
  const slab = ribbon(
    pts,
    [
      { o: -hw, y: 0, c: edge },
      { o: -hw + 0.05, y: top, c: edge },
      { o: -hw * 0.5, y: top, c: mid },
      { o: 0, y: top, c: centre },
      { o: hw * 0.5, y: top, c: mid },
      { o: hw - 0.05, y: top, c: edge },
      { o: hw, y: 0, c: edge },
    ],
    { bevelEnds: true }
  );
  put(root, slab, makeClay("#ffffff", { vertexColors: true }), 0, 0, 0, NO_CAST);

  const pm = pipeMat || glow(glowHex, glowK);
  [-1, 1].forEach((s) => put(root, pipe(pts, s * (hw - 0.07), top + 0.012, fade), pm, 0, 0, 0, NO_SHADOW));

  const g = new THREE.Color(glowHex);
  const k = (v) => g.clone().multiplyScalar(v);
  const spill = new THREE.Mesh(
    ribbon(
      pts,
      [
        { o: -hw - 0.6, y: 0.014, c: k(0) },
        { o: -hw - 0.02, y: top * 0.4, c: k(0.5) },
        { o: -hw + 0.07, y: top + 0.006, c: k(0.55) },
        { o: -hw + 0.34, y: top + 0.006, c: k(0.1) },
        { o: 0, y: top + 0.006, c: k(0.05) },
        { o: hw - 0.34, y: top + 0.006, c: k(0.1) },
        { o: hw - 0.07, y: top + 0.006, c: k(0.55) },
        { o: hw + 0.02, y: top * 0.4, c: k(0.5) },
        { o: hw + 0.6, y: 0.014, c: k(0) },
      ],
      { fade }
    ),
    spillMat || additive({ vertexColors: true, opacity: 0.55 })
  );
  spill.layers.set(FX_LAYER);
  spill.renderOrder = 2;
  root.add(spill);
  return spill;
}

// ---------- architecture bits ----------

// Glowing capsule bar sitting in a recessed groove on an arch face (faceSign: +1 = +X face).
function lightBar(parent, x, y, len, mat, faceSign = 1) {
  put(parent, sbox(0.1, 0.36, len + 0.5, 0.05), clay(PAL.archDark), x - 0.035 * faceSign, y, 0, NO_CAST);
  const cap = new THREE.CapsuleGeometry(0.075, len, 6, 14).rotateX(Math.PI / 2);
  return put(parent, cap, mat, x + 0.03 * faceSign, y, 0, NO_SHADOW);
}

function building(parent, { x, z, w, h, d, roofH, gable = false }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const navy = makeClay(PAL.building, { sheen: true });
  const trim = makeClay(PAL.buildingRoof, { sheen: true });
  put(g, rbox(w + 0.34, 0.26, d + 0.34, 0.11), trim, 0, 0.13, 0);
  put(g, rbox(w, h, d, 0.16, 4), navy, 0, h / 2 + 0.06, 0);
  put(g, rbox(w + 0.3, 0.12, d + 0.3, 0.055), trim, 0, h + 0.1, 0); // roof overhang
  // rounded roof cap; `gable` turns the flat end toward the camera-facing +Z wall
  const span = gable ? w : d;
  const run = gable ? d : w;
  const roof = put(g, vaultGeometry({ w: span + 0.12, h: roofH, d: run + 0.12, r: Math.min(roofH * 0.82, span * 0.46), bevel: 0.1 }), navy, 0, h + 0.14, 0);
  if (gable) roof.rotation.y = Math.PI / 2;
  parent.add(g);
  return g;
}

// Recessed window on a wall: bevelled frame, glowing amber pane (brighter at the bottom),
// mullion cross, sill and a warm pool on the ground. axis "z" = +Z wall, "x" = +X wall.
function windowAt(g, pools, paneMat, x, y, z, w, h, axis = "z") {
  const win = new THREE.Group();
  win.position.set(x, y, z);
  if (axis === "x") win.rotation.y = Math.PI / 2;
  const frame = clay(PAL.frame);
  put(win, frameGeometry({ w, h, border: 0.09, depth: 0.11 }), frame, 0, 0, -0.01, NO_CAST);
  const pane = new THREE.PlaneGeometry(w + 0.02, h + 0.02, 1, 4);
  const p = pane.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5;
    const v = 1 - 0.45 * t; // brighter at the bottom
    c[i * 3] = v;
    c[i * 3 + 1] = v * (0.86 + 0.14 * (1 - t));
    c[i * 3 + 2] = v;
  }
  pane.setAttribute("color", new THREE.BufferAttribute(c, 3));
  put(win, pane, paneMat, 0, 0, 0.025, NO_SHADOW);
  put(win, sbox(0.04, h, 0.03, 0.012), frame, 0, 0, 0.045, NO_SHADOW);
  put(win, sbox(w, 0.04, 0.03, 0.012), frame, 0, 0.04, 0.045, NO_SHADOW);
  put(win, sbox(w + 0.3, 0.07, 0.17, 0.03), makeClay(PAL.buildingRoof, { sheen: true }), 0, -h / 2 - 0.12, 0.07, NO_CAST);
  const spill = pool(PAL.amber, w * 2 + 0.8, 1.9, 0.3);
  spill.position.set(0, -y + 0.035, 0.7);
  win.add(spill);
  pools.push(spill);
  g.add(win);
}

function sensorTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.strokeStyle = "#fff";
  x.fillStyle = "#fff";
  x.lineWidth = 11;
  x.lineCap = "round";
  x.lineJoin = "round";
  // rounded-square scan brackets + a dot: icon only, no text
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => {
    x.beginPath();
    x.moveTo(64 + sx * 44, 64 + sy * 16);
    x.lineTo(64 + sx * 44, 64 + sy * 34);
    x.quadraticCurveTo(64 + sx * 44, 64 + sy * 44, 64 + sx * 34, 64 + sy * 44);
    x.lineTo(64 + sx * 16, 64 + sy * 44);
    x.stroke();
  });
  x.beginPath();
  x.arc(64, 64, 11, 0, Math.PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const CURTAIN_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vN;
  void main(){
    vUv = uv;
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const CURTAIN_FRAG = /* glsl */ `
  varying vec2 vUv; varying vec3 vN;
  uniform float uTime; uniform float uIntensity; uniform float uSweep;
  uniform vec3 uDeep; uniform vec3 uBright;
  void main(){
    float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    float top = smoothstep(1.0, 0.75, vUv.y);
    float bottom = mix(1.0, 0.45, vUv.y); // stronger near the floor
    float bands = 0.5 + 0.5 * sin(vUv.x * 24.0 + sin(uTime * 0.35 + vUv.y * 3.0) * 0.6);
    float shimmer = 0.6 + 0.4 * sin(vUv.y * 9.0 - uTime * 0.9);
    float fres = pow(1.0 - abs(dot(normalize(vN), vec3(0.0, 0.0, 1.0))), 1.5);
    float sw = uSweep < 0.0 ? 0.0 : exp(-pow((vUv.y - (1.0 - uSweep)) / 0.07, 2.0)) * 0.25;
    float alpha = edge * top * bottom * (0.10 + 0.14 * bands * shimmer + 0.12 * fres + sw) * uIntensity;
    vec3 col = mix(uDeep, uBright, clamp(0.35 + 0.65 * bands * shimmer + sw, 0.0, 1.0));
    gl_FragColor = vec4(col * 1.6, alpha);
    #include <colorspace_fragment>
  }`;

function build({ blobs, motes }) {
  const root = new THREE.Group();
  const refs = { pools: [] };
  const navy = makeClay(PAL.arch, { sheen: true });
  const trim = makeClay(PAL.trim, { sheen: true });
  const dark = clay(PAL.archDark);
  const addPool = (parent, color, w, d, op, x, y, z) => {
    const p = pool(color, w, d, op);
    p.position.set(x, y, z);
    parent.add(p);
    refs.pools.push(p);
    return p;
  };
  const addBlob = (w, d, x, z, op = 0.5) => {
    if (!blobs) return;
    const b = blob(w, d, op);
    b.position.set(x, 0.062, z);
    root.add(b);
  };

  // ---- lanes (render-only curves; the sim keeps walking its own path data) ----
  const mainPts = [new THREE.Vector3(-6.3, 0, 0), new THREE.Vector3(L.endX, 0, 0)];
  lane(root, mainPts, { tint: PAL.teal, glowHex: PAL.tealLight, glowK: GLOW_TEAL, top: 0.05 });

  const rej = L.reject;
  const rejCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(rej[0][0], 0, rej[0][1]),
      new THREE.Vector3(rej[1][0], 0, rej[1][1]),
      new THREE.Vector3(rej[2][0], 0, rej[2][1]),
      new THREE.Vector3(rej[2][0], 0, 3.0),
      new THREE.Vector3(rej[3][0], 0, 6.2),
      new THREE.Vector3(rej[3][0], 0, rej[3][1]),
    ],
    false,
    "centripetal"
  );
  const rejPts = rejCurve.getSpacedPoints(44);
  // the coral edge fades in as the branch leaves the main lane: no hard seam
  const leave = (p) => THREE.MathUtils.smoothstep(p.z, 0.8, 2.0);
  refs.rejectEdge = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.coral).multiplyScalar(GLOW_CORAL), toneMapped: false, transparent: true, vertexColors: true });
  refs.rejectSpill = additive({ vertexColors: true, opacity: 0.55 });
  lane(root, rejPts, { tint: PAL.coralClay, glowHex: PAL.coral, glowK: GLOW_CORAL, top: 0.043, fade: leave, pipeMat: refs.rejectEdge, spillMat: refs.rejectSpill });

  // chevron studs on the pass lane (instanced)
  const chev = merge([sbox(0.3, 0.03, 0.07, 0.014).rotateY(0.62).translate(0, 0, -0.085), sbox(0.3, 0.03, 0.07, 0.014).rotateY(-0.62).translate(0, 0, 0.085)]);
  const xs = [];
  for (let x = L.gateX + 1.5; x < L.endX - 0.5; x += 0.6) xs.push(x);
  const studs = new THREE.InstancedMesh(chev, makeClay("#1D7F74", { emissive: PAL.teal, emissiveIntensity: 0.3 }), xs.length);
  const mtx = new THREE.Matrix4();
  xs.forEach((x, i) => studs.setMatrixAt(i, mtx.makeTranslation(x, 0.062, 0)));
  studs.receiveShadow = true;
  root.add(studs);

  // verification stop: rounded teal ring pad with dashed inner segments (instanced)
  const pad = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.022, 8, 72).rotateX(Math.PI / 2), glow(PAL.tealLight, 1.7));
  pad.position.set(L.stopX, 0.062, 0);
  root.add(pad);
  const DASH = 16;
  const dashes = new THREE.InstancedMesh(sbox(0.16, 0.014, 0.045, 0.006), makeClay("#1D7F74", { emissive: PAL.tealLight, emissiveIntensity: 0.7 }), DASH);
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < DASH; i++) {
    const a = (i / DASH) * Math.PI * 2;
    dashes.setMatrixAt(i, mtx.compose(new THREE.Vector3(L.stopX + Math.cos(a) * 0.56, 0.058, Math.sin(a) * 0.56), q.setFromAxisAngle(up, -a + Math.PI / 2), one));
  }
  root.add(dashes);
  addPool(root, PAL.tealLight, 3.0, 3.0, 0.3, L.stopX, 0.066, 0);

  // ---- scanner booth-arch ----
  const sc = new THREE.Group();
  sc.position.set(L.scannerX, 0, 0);
  root.add(sc);
  put(sc, archGeometry({ w: 3.3, h: 3.5, d: 2.4, r: 0.62, ow: 2.0, oh: 2.6, or: 0.46, bevel: 0.12 }), navy);
  [-1.34, 1.34].forEach((z) => put(sc, rbox(2.72, 0.34, 0.98, 0.13), trim, 0, 0.17, z));
  put(sc, rbox(0.12, 2.6, 2.0, 0.04), dark, -1.06, 1.3, 0, NO_CAST);
  refs.scannerBar = glow(PAL.tealLight, GLOW_TEAL, false);
  lightBar(sc, 1.2, 3.06, 1.35, refs.scannerBar);
  addBlob(4.4, 4.6, L.scannerX, 0, 0.55);

  // volumetric teal light curtain: two soft additive veils, never opaque stripes
  refs.curtain = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uSweep: { value: -1 },
      uDeep: { value: new THREE.Color(PAL.teal) },
      uBright: { value: new THREE.Color(PAL.tealLight) },
    },
    vertexShader: CURTAIN_VERT,
    fragmentShader: CURTAIN_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  [0.78, 0.36].forEach((x) => {
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.6), refs.curtain);
    veil.rotation.y = Math.PI / 2;
    veil.position.set(x, 1.3, 0);
    veil.layers.set(FX_LAYER);
    veil.renderOrder = 3;
    sc.add(veil);
  });
  refs.scannerPool = addPool(sc, PAL.tealLight, 3.6, 3.0, 0.5, 2.0, 0.066, 0);
  addPool(sc, PAL.teal, 2.2, 2.0, 0.45, 0.2, 0.03, 0); // inside the booth

  if (motes) {
    const N = 24;
    const arr = new Float32Array(N * 3);
    let seed = 13;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < N; i++) {
      arr[i * 3] = 0.1 + rnd() * 1.3;
      arr[i * 3 + 1] = rnd() * 2.4;
      arr[i * 3 + 2] = (rnd() - 0.5) * 1.7;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    refs.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(PAL.tealLight).multiplyScalar(1.4), size: 0.035, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    refs.motes.layers.set(FX_LAYER);
    sc.add(refs.motes);
  }

  // ---- verification gate ----
  const gate = new THREE.Group();
  gate.position.set(L.gateX, 0, 0);
  root.add(gate);
  put(gate, archGeometry({ w: 3.5, h: 3.7, d: 0.92, r: 0.62, ow: 2.1, oh: 2.8, or: 0.46, bevel: 0.12 }), navy);
  [-1.4, 1.4].forEach((z) => put(gate, rbox(1.24, 0.34, 1.02, 0.13), trim, 0, 0.17, z));
  refs.gateBar = glow(PAL.tealLight, GLOW_TEAL, false);
  lightBar(gate, 0.46, 3.25, 1.3, refs.gateBar, 1);
  lightBar(gate, -0.46, 3.25, 1.3, refs.gateBar, -1);
  refs.gatePool = addPool(gate, PAL.tealLight, 3.2, 3.2, 0.42, 0.9, 0.066, 0);
  addBlob(2.6, 5.0, L.gateX, 0, 0.55);

  // boom barrier: rounded post with a cap, cream capsule arm with soft coral bands
  put(gate, rbox(0.2, 0.86, 0.2, 0.08), trim, 0, 0.43, -1.0);
  put(gate, new THREE.SphereGeometry(0.115, 16, 12), dark, 0, 0.88, -1.0);
  refs.barrier = new THREE.Group();
  refs.barrier.userData.dynamic = true;
  refs.barrier.position.set(0, 0.8, -1.0);
  gate.add(refs.barrier);
  put(refs.barrier, new THREE.SphereGeometry(0.1, 14, 10), dark, 0, 0, 0);
  put(refs.barrier, new THREE.CapsuleGeometry(0.058, 1.86, 6, 14).rotateX(Math.PI / 2), clay(PAL.cream), 0, 0, 1.0);
  refs.stripes = makeClay(PAL.coralClay, { emissive: PAL.coral, emissiveIntensity: 0.12, cached: false });
  const band = new THREE.CylinderGeometry(0.0605, 0.0605, 0.2, 14).rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) put(refs.barrier, band, refs.stripes, 0, 0, 0.42 + i * 0.4, NO_SHADOW);

  // face-scan kiosk on the near pillar: rounded body, bevelled frame, recessed screen, glowing sensor icon
  const kx = L.kiosk[0] - L.gateX;
  const ky = L.kiosk[1];
  const kz = L.kiosk[2];
  put(gate, rbox(0.27, 0.62, 0.48, 0.09), trim, kx + 0.135, ky - 0.04, kz);
  put(gate, rbox(0.5, 0.15, 0.2, 0.06), navy, kx + 0.42, ky - 0.08, kz);
  put(gate, sbox(0.04, 0.5, 0.38, 0.03), dark, kx + 0.005, ky - 0.04, kz, NO_CAST); // lens face (toward the person)
  put(gate, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 20).rotateZ(Math.PI / 2), clay("#080B16"), kx - 0.012, ky, kz, NO_CAST);
  put(gate, new THREE.SphereGeometry(0.034, 14, 10), glow(PAL.tealLight, 2.0), kx - 0.03, ky, kz, NO_SHADOW);
  put(gate, frameGeometry({ w: 0.16, h: 0.4, border: 0.03, depth: 0.05, r: 0.03 }), dark, kx + 0.135, ky - 0.04, kz + 0.235, NO_CAST); // camera-facing side
  put(gate, sbox(0.17, 0.41, 0.02, 0.008), clay("#080B16"), kx + 0.135, ky - 0.04, kz + 0.245, NO_SHADOW);
  const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshBasicMaterial({ map: sensorTexture(), color: new THREE.Color(PAL.tealLight).multiplyScalar(1.9), transparent: true, depthWrite: false, toneMapped: false }));
  icon.position.set(kx + 0.135, ky + 0.02, kz + 0.262);
  icon.layers.set(FX_LAYER);
  gate.add(icon);

  // ---- side exit door at the end of the reject lane ----
  const door = new THREE.Group();
  door.position.set(L.door[0], 0, L.door[1]);
  door.rotation.y = Math.PI / 2; // arch width along X
  root.add(door);
  put(door, archGeometry({ w: 1.8, h: 2.4, d: 0.42, r: 0.42, ow: 1.16, oh: 1.92, or: 0.2, bevel: 0.09 }), navy);
  put(door, rbox(0.56, 0.2, 2.0, 0.08), trim, 0, 0.1, 0);
  put(door, rbox(0.3, 2.1, 1.2, 0.09), trim, 0, 1.05, 1.42); // pocket the panel slides into
  put(door, rbox(0.44, 0.2, 1.3, 0.08), trim, 0, 0.1, 1.42);
  // recessed coral light trim around the opening, on both faces
  refs.doorTrim = glow(PAL.coral, GLOW_CORAL, false);
  const tp = [];
  const tw = 0.64;
  const th = 1.98;
  const tr = 0.24;
  tp.push(new THREE.Vector3(0, 0.06, -tw), new THREE.Vector3(0, th - tr, -tw));
  for (let i = 1; i <= 8; i++) {
    const a = Math.PI - (i / 8) * (Math.PI / 2);
    tp.push(new THREE.Vector3(0, th - tr + Math.sin(a) * tr, -tw + tr + Math.cos(a) * tr));
  }
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI / 2 - (i / 8) * (Math.PI / 2);
    tp.push(new THREE.Vector3(0, th - tr + Math.sin(a) * tr, tw - tr + Math.cos(a) * tr));
  }
  tp.push(new THREE.Vector3(0, 0.06, tw));
  const trimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp, false, "catmullrom", 0.1), 64, 0.022, 6, false);
  [-0.2, 0.2].forEach((x) => put(door, trimGeo, refs.doorTrim, x, 0, 0, NO_SHADOW));
  // sliding panel: rounded clay slab with a lighter inset and a round handle
  refs.doorPanel = put(door, rbox(0.09, 1.9, 1.14, 0.04), clay(PAL.coralClay), 0, 0.96, 0);
  refs.doorPanel.userData.dynamic = true;
  [-1, 1].forEach((s) => {
    put(refs.doorPanel, sbox(0.03, 1.5, 0.78, 0.012), clay("#EE7E6C"), s * 0.038, 0.02, 0, NO_CAST);
    put(refs.doorPanel, new THREE.SphereGeometry(0.05, 12, 10), clay(PAL.cream), s * 0.07, -0.05, -0.44, NO_CAST);
  });
  // coral light behind the panel: shows through the gap as the door opens
  refs.doorGlow = additive({ color: new THREE.Color(PAL.coral), opacity: 0, side: THREE.DoubleSide });
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.88).rotateY(Math.PI / 2), refs.doorGlow);
  gap.position.set(-0.06, 0.96, 0);
  gap.layers.set(FX_LAYER);
  door.add(gap);
  refs.doorPool = addPool(door, PAL.coral, 2.8, 2.6, 0.4, 0.9, 0.066, 0);
  addBlob(1.6, 3.6, L.door[0] + 0.5, L.door[1], 0.5);

  // ---- background buildings (decor only) ----
  refs.pane = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.amber).multiplyScalar(1.5), vertexColors: true, toneMapped: false });
  const signBlank = (g, x, y, z, axis) => {
    const s = new THREE.Group();
    s.position.set(x, y, z);
    if (axis === "x") s.rotation.y = Math.PI / 2;
    put(s, sbox(0.84, 0.3, 0.08, 0.035), trim, 0, 0, 0.03, NO_CAST);
    put(s, sbox(0.7, 0.18, 0.03, 0.012), clay("#C9BEAA"), 0, 0, 0.075, NO_SHADOW);
    g.add(s);
  };

  const kiosk = building(root, { x: -7.3, z: 5.7, w: 1.9, h: 1.55, d: 1.9, roofH: 1.05 });
  windowAt(kiosk, refs.pools, refs.pane, 0.95, 0.9, 0, 0.7, 0.6, "x");
  windowAt(kiosk, refs.pools, refs.pane, 0, 0.9, 0.95, 0.7, 0.6, "z");
  signBlank(kiosk, 0, 1.43, 0.95, "z");
  addBlob(3.4, 3.4, -7.3, 5.7);

  const shop = building(root, { x: -1.4, z: -7.6, w: 2.6, h: 2.3, d: 2.2, roofH: 1.25, gable: true });
  windowAt(shop, refs.pools, refs.pane, 0, 0.9, 1.1, 1.5, 0.85, "z");
  windowAt(shop, refs.pools, refs.pane, 1.3, 1.0, -0.1, 0.9, 0.8, "x");
  signBlank(shop, 1.3, 1.82, -0.1, "x");
  // scalloped awning: sloped coral / cream stripes, each ending in a rounded scallop
  const scallop = new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 1, 0.4);
  for (let i = 0; i < 7; i++) {
    const mat = clay(i % 2 ? PAL.cream : PAL.coralClay);
    const x = (i - 3) * 0.3;
    const seg = put(shop, sbox(0.3, 0.07, 0.66, 0.03), mat, x, 1.93, 1.4);
    seg.rotation.x = 0.5;
    put(shop, scallop, mat, x, 1.775, 1.685);
  }
  addBlob(4.2, 3.8, -1.4, -7.6);
  addBlob(2.4, 1.0, -1.4, -6.0, 0.4); // soft shadow under the awning

  const clinic = building(root, { x: 3.9, z: -8.2, w: 3.2, h: 2.7, d: 2.4, roofH: 1.4, gable: true });
  [-0.5, 0.5].forEach((x) => windowAt(clinic, refs.pools, refs.pane, x, 1.0, 1.2, 0.62, 1.25, "z"));
  windowAt(clinic, refs.pools, refs.pane, 1.6, 1.15, 0, 0.9, 0.9, "x");
  put(clinic, rbox(2.5, 0.18, 0.62, 0.08), trim, 0, 1.96, 1.42);
  put(clinic, rbox(2.3, 0.16, 0.62, 0.07), trim, 0, 0.1, 1.46);
  const plus = makeClay(PAL.cream, { emissive: PAL.cream, emissiveIntensity: 0.3 });
  put(clinic, rbox(0.74, 0.23, 0.14, 0.06), plus, 0, 3.42, 1.3, NO_CAST);
  put(clinic, rbox(0.23, 0.74, 0.14, 0.06), plus, 0, 3.42, 1.3, NO_CAST);
  addBlob(4.8, 4.0, 3.9, -8.2);

  bakeStatic(root);
  return { root, refs };
}

export const Props = ({ sim, blobs = false, motes = true, reduced = false }) => {
  const { root, refs } = useMemo(() => build({ blobs, motes }), [blobs, motes]);
  const fx = useMemo(
    () => ({ sweep: -1, pulse: 0, gate: 0, reject: 0, fail: 0, last: 0, clock: 0, teal: new THREE.Color(PAL.tealLight), coral: new THREE.Color(PAL.coral) }),
    []
  );

  useEffect(() => {
    const offs = [
      sim.on("spawn", () => {
        fx.sweep = 0;
        fx.pulse = 1;
      }),
      sim.on("pass", () => {
        fx.gate = 1;
        fx.fail = 0;
      }),
      sim.on("fail", () => {
        fx.reject = 1;
        fx.gate = 1;
        fx.fail = 1;
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [sim, fx]);

  useFrame(() => {
    const dt = Math.max(0, Math.min(0.1, sim.time - fx.last));
    fx.last = sim.time;
    if (!reduced) fx.clock += dt * (1 + fx.pulse * 0.8); // shimmer runs a little faster during a scan

    // scanner curtain: calm veil at idle, brighter with a soft sweep whenever someone walks through
    if (fx.sweep >= 0) {
      fx.sweep += dt / 1.1;
      if (fx.sweep > 1) fx.sweep = -1;
    }
    fx.pulse = Math.max(0, fx.pulse - dt / 1.4);
    refs.curtain.uniforms.uTime.value = fx.clock;
    refs.curtain.uniforms.uSweep.value = fx.sweep;
    refs.curtain.uniforms.uIntensity.value = 0.85 + fx.pulse * 0.9;
    refs.scannerBar.color.copy(fx.teal).multiplyScalar(GLOW_TEAL + fx.pulse * 0.7);

    // gate: barrier lift, light bar brightens on pass, coral bands pulse 3 times on fail
    fx.gate = Math.max(0, fx.gate - dt / 2.2);
    refs.barrier.rotation.x = -sim.barrier.open * 1.4;
    refs.gateBar.color.copy(fx.teal).multiplyScalar(GLOW_TEAL + Math.max(fx.gate, sim.barrier.open * 0.6) * 0.8);
    const alarm = sim.barrier.alarm;
    const beat = alarm >= 0 ? 0.5 - 0.5 * Math.cos(alarm * Math.PI * 4) : 0; // 2 Hz, 3 beats
    refs.stripes.emissiveIntensity = 0.12 + beat * 1.5;

    // reject lane + side door
    fx.reject = Math.max(0, fx.reject - dt / 6);
    const hot = Math.min(1, fx.reject * 2);
    refs.rejectEdge.color.copy(fx.coral).multiplyScalar(GLOW_CORAL * (0.8 + hot * 0.45));
    refs.rejectSpill.opacity = 0.45 + hot * 0.3;
    const open = sim.door.open;
    refs.doorPanel.position.z = open * 1.02;
    refs.doorTrim.color.copy(fx.coral).multiplyScalar(GLOW_CORAL * (0.75 + open * 0.35 + hot * 0.15));
    refs.doorGlow.opacity = open * 0.42;

    // light pools breathe slowly (4-6%); the gate pool turns coral on a fail
    const t = reduced ? 0 : sim.time;
    for (let i = 0; i < refs.pools.length; i++) {
      const p = refs.pools[i];
      p.material.opacity = p.userData.base * (1 + 0.05 * Math.sin(t * 0.9 + i * 1.7));
    }
    refs.scannerPool.material.opacity *= 1 + fx.pulse * 0.6;
    refs.gatePool.material.color.copy(fx.teal).lerp(fx.coral, fx.fail * Math.min(1, fx.gate * 1.5));
    refs.gatePool.material.opacity *= 1 + fx.gate * 0.7;
    refs.doorPool.material.opacity *= 0.75 + open * 0.9;

    if (refs.motes && !reduced) {
      const arr = refs.motes.geometry.attributes.position.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] += dt * 0.11;
        if (arr[i] > 2.45) arr[i] = 0.05;
      }
      refs.motes.geometry.attributes.position.needsUpdate = true;
    }
  });

  return <primitive object={root} />;
};
