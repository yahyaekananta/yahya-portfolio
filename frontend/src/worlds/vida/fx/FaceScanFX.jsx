// Face verification FX for the person on the stop-mark: tight face mesh + landmarks, scan ring,
// ID hologram + link, pass check ring, fail crack + cross ring. One instance, reused.
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PAL, FIG } from "../palette";
import { L } from "../sim/paths";
import { smooth, clamp01, merge } from "../scene/builders";
import { pool, fxLayer } from "../materials/clay";

const TEAL = new THREE.Color(PAL.tealLight);
const SCAN_S = 2.4; // length of the scan, matches the sim
const CORAL = new THREE.Color(PAL.coral);
const add = (o) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, ...o });

// Glass ID card: dark-teal fill, crisp glowing rounded border, head + shoulders silhouette
// and faint scanlines. Icon only: no text, no numbers.
function holoTexture(fail) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 366;
  const x = c.getContext("2d");
  const col = fail ? "255,107,90" : "43,212,192";
  const rr = (px, py, w, h, r) => {
    x.beginPath();
    x.roundRect(px, py, w, h, r);
  };
  rr(10, 10, 236, 346, 30);
  x.fillStyle = `rgba(${col},0.2)`;
  x.fill();
  x.save();
  x.clip();
  x.fillStyle = `rgba(${col},0.07)`;
  for (let y = 14; y < 356; y += 7) x.fillRect(10, y, 236, 2);
  x.restore();
  rr(10, 10, 236, 346, 30);
  x.lineWidth = 7;
  x.strokeStyle = `rgba(${col},1)`;
  x.stroke();
  rr(34, 40, 188, 232, 18);
  x.lineWidth = 3;
  x.strokeStyle = `rgba(${col},0.55)`;
  x.stroke();
  x.fillStyle = `rgba(${col},0.92)`;
  x.beginPath();
  x.arc(128, 128, 42, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.moveTo(58, 258);
  x.quadraticCurveTo(58, 188, 128, 188);
  x.quadraticCurveTo(198, 188, 198, 258);
  x.closePath();
  x.fill();
  // two blank data bars (no text)
  x.fillStyle = `rgba(${col},0.6)`;
  rr(40, 294, 120, 12, 6);
  x.fill();
  rr(40, 318, 76, 12, 6);
  x.fill();
  if (fail) {
    x.strokeStyle = "rgba(255,235,228,1)";
    x.lineWidth = 5;
    x.lineJoin = "round";
    x.beginPath();
    [[152, 12], [120, 96], [150, 146], [106, 214], [140, 262], [114, 354]].forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function checkTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.strokeStyle = "rgb(95,227,192)";
  x.lineWidth = 16;
  x.lineCap = "round";
  x.lineJoin = "round";
  x.beginPath();
  x.moveTo(28, 68);
  x.lineTo(54, 94);
  x.lineTo(102, 38);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const R = 0.222; // hugs the head (and the mask shell of a spoofer), in head-local units
const D2R = Math.PI / 180;
const onHead = (u, v, r = R) => {
  // u: degrees left/right of the nose, v: degrees above/below the eye line
  const th = (90 - v) * D2R;
  const ph = u * D2R;
  return new THREE.Vector3(r * Math.sin(th) * Math.sin(ph), r * Math.cos(th), r * Math.sin(th) * Math.cos(ph));
};
// about 32 landmarks: eyes, brows, nose, mouth, jaw
const LANDMARKS = [
  [14, 8], [22, 12], [30, 8], [22, 4], [-14, 8], [-22, 12], [-30, 8], [-22, 4],
  [12, 20], [22, 23], [32, 19], [-12, 20], [-22, 23], [-32, 19],
  [0, 10], [0, 0], [0, -8], [7, -10], [-7, -10],
  [14, -24], [7, -27], [0, -28], [-7, -27], [-14, -24], [0, -22],
  [50, -10], [42, -32], [25, -48], [0, -55], [-25, -48], [-42, -32], [-50, -10],
];
// Floats just above and to the right of the scanned head as seen from the camera. From this
// camera the near gate pillar covers everything further right at head height, so this is the
// spot that never clips the pillar, the kiosk, the lanes or anyone in the queue.
const HOLO_POS = new THREE.Vector3(L.stopX + 0.35, 2.55, -0.1);

function build() {
  const root = new THREE.Group();

  // ---- face mesh: fine lat/long shell hugging the front of the head ----
  const segs = [];
  const SPAN = 100; // degrees each side: a little past the ears
  for (let i = 0; i < 9; i++) {
    const v = 70 - i * 17.5;
    for (let k = 0; k < 16; k++) segs.push([onHead(-SPAN + (k * 2 * SPAN) / 16, v), onHead(-SPAN + ((k + 1) * 2 * SPAN) / 16, v)]);
  }
  for (let i = 0; i < 12; i++) {
    const u = -SPAN + (i * 2 * SPAN) / 11;
    for (let k = 0; k < 8; k++) segs.push([onHead(u, 80 - k * 20), onHead(u, 80 - (k + 1) * 20)]);
  }
  segs.sort((s1, s2) => Math.max(s2[0].y, s2[1].y) - Math.max(s1[0].y, s1[1].y));
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const base = new Float32Array(segs.length * 6);
  const broken = new Uint8Array(segs.length);
  const jit = new Float32Array(segs.length * 6);
  segs.forEach((s, i) => {
    s[0].toArray(base, i * 6);
    s[1].toArray(base, i * 6 + 3);
    broken[i] = rnd() < 0.3 ? 1 : 0;
    for (let k = 0; k < 6; k++) jit[i * 6 + k] = rnd() * 2 - 1;
  });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
  const lineMat = new THREE.LineBasicMaterial(add({ color: TEAL.clone(), opacity: 0 }));
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;

  const dotMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone(), opacity: 0 }));
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), dotMat, LANDMARKS.length);
  const m4 = new THREE.Matrix4();
  LANDMARKS.forEach(([u, v], i) => dots.setMatrixAt(i, m4.makeTranslation(...onHead(u, v, R * 1.01).toArray())));
  dots.frustumCulled = false;

  const shellMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone(), opacity: 0 }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 24, 16, -SPAN * D2R + Math.PI / 2, 2 * SPAN * D2R, 0.17, Math.PI - 0.34), shellMat);

  // crisp scan ring: unit torus, scaled every frame to hug the head at its current height
  const ringMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone().multiplyScalar(1.8), opacity: 0 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 48).rotateX(Math.PI / 2), ringMat);

  const head = new THREE.Group();
  head.scale.set(FIG, FIG * 1.06, FIG);
  head.add(lines, dots, shell, ring);
  root.add(head);

  // ---- ID hologram card, floating at head height beside the kiosk ----
  const texOk = holoTexture(false);
  const texFail = holoTexture(true);
  const holoMat = new THREE.MeshBasicMaterial(add({ map: texOk, color: new THREE.Color(1.5, 1.5, 1.5), opacity: 0, side: THREE.DoubleSide }));
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.886), holoMat);
  holo.position.copy(HOLO_POS);
  holo.rotation.order = "YXZ";
  holo.rotation.set(-0.21, 0.75, 0); // faces the default camera, tilted about 12 degrees up toward it
  root.add(holo);

  // beam: face -> kiosk lens (thin cylinder so it stays visible)
  const beamMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone().multiplyScalar(1.4), opacity: 0 }));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6), beamMat);
  root.add(beam);
  // dotted link: a small particle stream running from the ID card to the face
  const STREAM = 9;
  const linkMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone(), opacity: 0 }));
  const link = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 8, 6), linkMat, STREAM);
  link.frustumCulled = false;
  root.add(link);

  // ---- floor rings on the stop-mark ----
  const segGeos = [];
  for (let i = 0; i < 18; i++) segGeos.push(new THREE.RingGeometry(0.86, 1.0, 5, 1, (i / 18) * Math.PI * 2, (Math.PI * 2) / 18 * 0.62));
  const scanRingMat = new THREE.MeshBasicMaterial(add({ color: new THREE.Color(PAL.teal).multiplyScalar(1.6), opacity: 0, side: THREE.DoubleSide }));
  const scanRing = new THREE.Mesh(merge(segGeos).rotateX(-Math.PI / 2), scanRingMat);
  scanRing.position.set(L.stopX, 0.068, 0);
  root.add(scanRing);

  // fail: soft double coral ring with a cross, on a coral pad pool
  const bar = new THREE.PlaneGeometry(1.2, 0.11);
  const crossGeo = merge([
    new THREE.RingGeometry(0.9, 0.98, 56),
    new THREE.RingGeometry(1.08, 1.115, 56),
    bar.clone().rotateZ(Math.PI / 4),
    bar.clone().rotateZ(-Math.PI / 4),
  ]).rotateX(-Math.PI / 2);
  const crossMat = new THREE.MeshBasicMaterial(add({ color: CORAL.clone().multiplyScalar(1.9), opacity: 0, side: THREE.DoubleSide }));
  const cross = new THREE.Mesh(crossGeo, crossMat);
  cross.position.set(L.stopX, 0.07, 0);
  root.add(cross);
  const failPool = pool(PAL.coral, 4.2, 4.2, 0);
  failPool.position.set(L.stopX, 0.067, 0);
  root.add(failPool);

  const checkMat = new THREE.SpriteMaterial(add({ map: checkTexture(), opacity: 0 }));
  const check = new THREE.Sprite(checkMat);
  check.scale.setScalar(0.55);
  root.add(check);

  fxLayer(root);
  root.visible = false;
  return { root, head, lines, lineMat, dots, dotMat, shellMat, ring, ringMat, holo, holoMat, texOk, texFail, beam, beamMat, link, linkMat, STREAM, scanRing, scanRingMat, cross, crossMat, failPool, check, checkMat, base, broken, jit, segCount: segs.length, ringY: 0 };
}

const vHead = new THREE.Vector3();
const vFace = new THREE.Vector3();
const vLens = new THREE.Vector3(...L.kiosk);
const vHolo = HOLO_POS.clone();
const m4 = new THREE.Matrix4();
const vTmp = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const col = new THREE.Color();

export const FaceScanFX = ({ sim, rigsRef, simple = false }) => {
  const fx = useMemo(build, []);

  useFrame(() => {
    const sc = sim.scan;
    const rig = sc.id >= 0 && rigsRef.current ? rigsRef.current[sc.id] : null;
    if (!sc.phase || !rig) {
      fx.root.visible = false;
      return;
    }
    fx.root.visible = true;
    const a = sim.agents[sc.id];
    const t = sc.t;
    const fail = sc.phase === "fail";
    const pass = sc.phase === "pass";
    const scanning = sc.phase === "scan";

    rig.headG.getWorldPosition(vHead);
    fx.head.position.copy(vHead);
    fx.head.rotation.y = a.yaw;
    vFace.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)).multiplyScalar(0.2 * FIG).add(vHead);

    // overall envelope per phase
    const out = pass ? 1 - clamp01((t - 1.0) / 0.4) : fail ? 1 - clamp01((t - 1.7) / 0.4) : 1;
    const ramp = scanning ? smooth(t / 0.3) : 1; // shell opacity ramps in over 0.3 s
    const build = scanning ? smooth(t / 0.8) : 1;
    const pulse = scanning && t > 1.8 ? Math.sin(((t - 1.8) / 0.6) * Math.PI) : 0;
    const toCoral = fail ? clamp01(t / 0.3) : 0;
    const flick = fail && t < 0.15 ? (Math.floor(t * 40) % 2 ? 0.25 : 1) : 1; // brief 0.15 s flicker
    col.copy(TEAL).lerp(CORAL, toCoral);

    // face mesh
    const lock = pass ? 1 : 0;
    fx.lineMat.color.copy(col).multiplyScalar(1 + pulse * 0.8 + lock * 0.6);
    fx.lineMat.opacity = ramp * out * flick * (0.7 + lock * 0.25);
    fx.dotMat.color.copy(fx.lineMat.color).multiplyScalar(1.3);
    fx.dotMat.opacity = build * out * flick;
    fx.shellMat.color.copy(col);
    fx.shellMat.opacity = (0.05 + lock * 0.14 + pulse * 0.07) * ramp * out;
    fx.lines.geometry.setDrawRange(0, Math.floor(fx.segCount * (scanning ? clamp01(t / 0.6) : 1)) * 2);

    const arr = fx.lines.geometry.attributes.position.array;
    if (fail) {
      // 30% of the lines break (vanish); the rest jitter briefly
      const amp = 0.02 * (1 - clamp01(t / 0.6));
      const n = Math.floor(sim.time * 30);
      for (let i = 0; i < fx.segCount; i++) {
        const o = i * 6;
        if (fx.broken[i]) {
          for (let k = 0; k < 6; k++) arr[o + k] = fx.base[o + (k % 3)];
        } else {
          for (let k = 0; k < 6; k++) arr[o + k] = fx.base[o + k] + fx.jit[(o + k + n * 7) % fx.jit.length] * amp;
        }
      }
      fx.lines.geometry.attributes.position.needsUpdate = true;
      fx.dirty = true;
    } else if (fx.dirty) {
      arr.set(fx.base);
      fx.lines.geometry.attributes.position.needsUpdate = true;
      fx.dirty = false;
    }

    // scan ring: sweeps from forehead to chin and back over the scan, hugging the head; stops on a fail
    if (scanning) fx.ringY = R * 0.82 * Math.cos((t / SCAN_S) * Math.PI * 2);
    const rr = Math.sqrt(Math.max(0.0004, R * R - fx.ringY * fx.ringY)) * 1.06;
    fx.ring.position.y = fx.ringY;
    fx.ring.scale.set(rr, R * 0.9, rr);
    fx.ring.visible = scanning || (fail && t < 0.8);
    fx.ringMat.color.copy(col).multiplyScalar(1.8);
    fx.ringMat.opacity = scanning ? ramp * 0.95 : (1 - clamp01(t / 0.8)) * 0.9;

    // hologram card + links
    const hIn = scanning ? smooth((t - 0.3) / 0.5) : 1;
    const flicker = fail && t < 1.2 ? (Math.floor(t * 6) % 2 === 0 ? 1 : 0.35) : 1; // 3 Hz max
    const want = fail ? fx.texFail : fx.texOk;
    if (fx.holoMat.map !== want) {
      fx.holoMat.map = want;
      fx.holoMat.needsUpdate = true;
    }
    fx.holoMat.opacity = hIn * out * flicker * (simple ? 0.7 : 1) * (0.85 + pulse * 0.15);
    fx.holo.position.y = HOLO_POS.y + Math.sin(sim.time * 1.3) * 0.01;
    fx.holo.scale.setScalar(0.85 + 0.15 * hIn);

    const draw = scanning ? clamp01((t - 0.4) / 0.8) : 1;
    const mismatch = sc.fraud === "faker" || fail;
    // beam
    vTmp.copy(vLens).sub(vFace);
    const len = vTmp.length() * draw;
    fx.beam.visible = draw > 0.01;
    fx.beam.scale.set(1, Math.max(0.001, len), 1);
    fx.beam.quaternion.setFromUnitVectors(UP, vTmp.normalize());
    fx.beam.position.copy(vFace).addScaledVector(vTmp, len / 2);
    fx.beamMat.color.copy(col).multiplyScalar(1.4);
    fx.beamMat.opacity = out * 0.9 * (fail ? flicker : 1);
    // particle stream from the card to the face (turns coral when the ID does not match)
    const run = scanning ? sim.time * 0.45 : 0.5;
    for (let i = 0; i < fx.STREAM; i++) {
      const k = (((i / fx.STREAM + run) % 1) + 1) % 1;
      vTmp.copy(vFace).sub(vHolo).multiplyScalar(k * draw).add(vHolo);
      fx.link.setMatrixAt(i, m4.makeTranslation(vTmp.x, vTmp.y, vTmp.z));
    }
    fx.link.instanceMatrix.needsUpdate = true;
    fx.linkMat.color.copy(mismatch && t > 0.9 ? CORAL : col).multiplyScalar(1.5);
    fx.linkMat.opacity = draw > 0.01 ? out * 0.9 * (fail ? flicker : 1) : 0;

    // floor: segmented ring while scanning, pulse on pass, cross ring on fail
    if (fail) {
      fx.scanRingMat.opacity = Math.max(0, 0.8 - t * 3);
      const cin = smooth(t / 0.2);
      const cout = 1 - clamp01((t - 2.5) / 0.5);
      fx.cross.scale.setScalar(0.7 + 0.3 * cin);
      fx.crossMat.opacity = cin * cout;
      fx.failPool.material.opacity = cin * cout * 0.55;
      fx.scanRing.scale.setScalar(1);
    } else {
      fx.crossMat.opacity = 0;
      fx.failPool.material.opacity = 0;
      const e = pass ? clamp01(t / 0.8) : 0;
      fx.scanRing.scale.setScalar(1 + e * 0.75);
      fx.scanRing.rotation.y = sim.time * 0.5;
      fx.scanRingMat.opacity = pass ? (1 - e) * 1.0 : build * (0.55 + pulse * 0.4);
    }

    // check icon above the head on pass
    if (pass) {
      const e = clamp01(t / 0.8);
      fx.check.position.copy(vHead);
      fx.check.position.y += 0.52 + smooth(e) * 0.3;
      fx.checkMat.opacity = smooth(t / 0.2) * out;
    } else {
      fx.checkMat.opacity = 0;
    }
  });

  return <primitive object={fx.root} />;
};
