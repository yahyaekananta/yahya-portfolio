// Face verification FX for the person on the stop-mark: face mesh, liveness ring,
// ID hologram + link, pass check ring, fail crack + cross ring. One instance, reused.
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PAL, FIG } from "../palette";
import { L } from "../sim/paths";
import { smooth, clamp01, merge } from "../scene/builders";

const TEAL = new THREE.Color(PAL.tealLight);
const CORAL = new THREE.Color(PAL.coral);
const add = (o) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, ...o });

function holoTexture(fail) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const x = c.getContext("2d");
  const col = fail ? "255,107,87" : "95,227,192";
  const rr = (px, py, w, h, r) => {
    x.beginPath();
    x.roundRect(px, py, w, h, r);
  };
  rr(8, 8, 240, 304, 26);
  x.fillStyle = `rgba(${col},0.16)`;
  x.fill();
  x.lineWidth = 7;
  x.strokeStyle = `rgba(${col},1)`;
  x.stroke();
  // generic silhouette: head + shoulders (no text, no numbers)
  x.fillStyle = `rgba(${col},0.9)`;
  x.beginPath();
  x.arc(128, 128, 46, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.moveTo(52, 262);
  x.quadraticCurveTo(52, 190, 128, 190);
  x.quadraticCurveTo(204, 190, 204, 262);
  x.closePath();
  x.fill();
  // corner dots
  x.fillStyle = `rgba(${col},0.8)`;
  [[30, 30], [226, 30], [30, 290], [226, 290]].forEach(([px, py]) => {
    x.beginPath();
    x.arc(px, py, 4, 0, Math.PI * 2);
    x.fill();
  });
  if (fail) {
    x.strokeStyle = "rgba(255,235,228,1)";
    x.lineWidth = 6;
    x.lineJoin = "round";
    x.beginPath();
    [[150, 10], [118, 86], [150, 132], [104, 196], [140, 240], [112, 310]].forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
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

function build() {
  const root = new THREE.Group();

  // ---- face mesh: front hemisphere of an icosphere ----
  const ico = new THREE.IcosahedronGeometry(0.236, 2);
  const p = ico.attributes.position;
  const key = (v) => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
  const edges = new Map();
  const verts = new Map();
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    tri.forEach((v, k) => v.fromBufferAttribute(p, i + k));
    if ((tri[0].z + tri[1].z + tri[2].z) / 3 < 0.03) continue;
    for (let k = 0; k < 3; k++) {
      const a = tri[k];
      const b = tri[(k + 1) % 3];
      const ka = key(a);
      const kb = key(b);
      verts.set(ka, a.clone());
      const id = ka < kb ? ka + "|" + kb : kb + "|" + ka;
      if (!edges.has(id)) edges.set(id, [a.clone(), b.clone()]);
    }
  }
  const segs = [...edges.values()].sort((s1, s2) => Math.max(s2[0].y, s2[1].y) - Math.max(s1[0].y, s1[1].y));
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
    broken[i] = rnd() < 0.4 ? 1 : 0;
    for (let k = 0; k < 6; k++) jit[i * 6 + k] = rnd() * 2 - 1;
  });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
  const lineMat = new THREE.LineBasicMaterial(add({ color: TEAL.clone(), opacity: 0 }));
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;

  const vp = [...verts.values()];
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vp.flatMap((v) => [v.x, v.y, v.z])), 3));
  const dotMat = new THREE.PointsMaterial(add({ color: TEAL.clone(), size: 0.03, opacity: 0 }));
  const dots = new THREE.Points(dotGeo, dotMat);

  const shellMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone(), opacity: 0 }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.228, 20, 14, 0, Math.PI, 0, Math.PI), shellMat);

  const ringMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone().multiplyScalar(1.5), opacity: 0 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.008, 6, 40).rotateX(Math.PI / 2), ringMat);

  const head = new THREE.Group();
  head.scale.set(FIG, FIG * 0.94, FIG);
  head.add(lines, dots, shell, ring);
  root.add(head);

  // ---- ID hologram near the kiosk ----
  const texOk = holoTexture(false);
  const texFail = holoTexture(true);
  const holoMat = new THREE.MeshBasicMaterial(add({ map: texOk, opacity: 0, side: THREE.DoubleSide }));
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.98), holoMat);
  holo.position.set(...L.holo);
  holo.rotation.y = 0.75; // faces the default camera
  root.add(holo);

  // beam: face -> kiosk lens (thin cylinder so it stays visible)
  const beamMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone().multiplyScalar(1.4), opacity: 0 }));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 6), beamMat);
  root.add(beam);
  // dashed link: face -> ID hologram
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
  const linkMat = new THREE.LineDashedMaterial(add({ color: TEAL.clone(), opacity: 0, dashSize: 0.07, gapSize: 0.05 }));
  const link = new THREE.Line(linkGeo, linkMat);
  link.frustumCulled = false;
  root.add(link);

  // ---- floor rings on the stop-mark ----
  const segGeos = [];
  for (let i = 0; i < 18; i++) segGeos.push(new THREE.RingGeometry(0.86, 1.02, 5, 1, (i / 18) * Math.PI * 2, (Math.PI * 2) / 18 * 0.62));
  const scanRingMat = new THREE.MeshBasicMaterial(add({ color: new THREE.Color(PAL.teal).multiplyScalar(1.5), opacity: 0, side: THREE.DoubleSide }));
  const scanRing = new THREE.Mesh(merge(segGeos).rotateX(-Math.PI / 2), scanRingMat);
  scanRing.position.set(L.stopX, 0.058, 0);
  root.add(scanRing);

  const bar = new THREE.PlaneGeometry(1.25, 0.13);
  const crossGeo = merge([
    new THREE.RingGeometry(0.92, 1.03, 48),
    bar.clone().rotateZ(Math.PI / 4),
    bar.clone().rotateZ(-Math.PI / 4),
  ]).rotateX(-Math.PI / 2);
  const crossMat = new THREE.MeshBasicMaterial(add({ color: CORAL.clone().multiplyScalar(1.5), opacity: 0, side: THREE.DoubleSide }));
  const cross = new THREE.Mesh(crossGeo, crossMat);
  cross.position.set(L.stopX, 0.06, 0);
  root.add(cross);

  const checkMat = new THREE.SpriteMaterial(add({ map: checkTexture(), opacity: 0 }));
  const check = new THREE.Sprite(checkMat);
  check.scale.setScalar(0.55);
  root.add(check);

  root.visible = false;
  return { root, head, lines, lineMat, dots, dotMat, shellMat, ring, ringMat, holo, holoMat, texOk, texFail, beam, beamMat, link, linkMat, scanRing, scanRingMat, cross, crossMat, check, checkMat, base, broken, jit, segCount: segs.length };
}

const vHead = new THREE.Vector3();
const vFace = new THREE.Vector3();
const vLens = new THREE.Vector3(...L.kiosk);
const vHolo = new THREE.Vector3(...L.holo);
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
    const build = scanning ? smooth(t / 0.8) : 1;
    const pulse = scanning && t > 1.8 ? Math.sin(((t - 1.8) / 0.6) * Math.PI) : 0;
    const toCoral = fail ? clamp01(t / 0.4) : 0;
    col.copy(TEAL).lerp(CORAL, toCoral);

    // face mesh
    const lock = pass ? 1 : 0;
    fx.lineMat.color.copy(col).multiplyScalar(1 + pulse * 0.8 + lock * 0.6);
    fx.lineMat.opacity = build * out * (0.8 + lock * 0.2);
    fx.dotMat.color.copy(fx.lineMat.color);
    fx.dotMat.opacity = build * out;
    fx.shellMat.color.copy(col);
    fx.shellMat.opacity = (0.07 + lock * 0.16 + pulse * 0.08) * build * out;
    fx.lines.geometry.setDrawRange(0, Math.floor(fx.segCount * (scanning ? clamp01(t / 0.8) : 1)) * 2);

    const arr = fx.lines.geometry.attributes.position.array;
    if (fail) {
      const amp = 0.006 + 0.03 * Math.sin(clamp01(t / 0.9) * Math.PI);
      const fly = clamp01(t / 0.7);
      const n = Math.floor(sim.time * 30);
      for (let i = 0; i < fx.segCount; i++) {
        const o = i * 6;
        if (fx.broken[i]) {
          // 40% of the lines break away and vanish
          const sFly = fly >= 1 ? 0 : 1 + fly * 0.9;
          for (let k = 0; k < 6; k++) arr[o + k] = fx.base[o + k] * sFly - (k % 3 === 1 ? fly * fly * 0.25 : 0);
          if (fly >= 1) for (let k = 3; k < 6; k++) arr[o + k] = arr[o + k - 3];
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

    // liveness ring: sweeps down then up the head between 0.8 and 1.8 s
    const ru = scanning ? (t - 0.8) / 1.0 : -1;
    fx.ring.visible = ru >= 0 && ru <= 1;
    if (fx.ring.visible) {
      fx.ring.position.y = 0.24 * Math.cos(ru * Math.PI * 2);
      fx.ringMat.opacity = Math.sin(ru * Math.PI) * 0.9 + 0.1;
    }

    // hologram + links
    const hIn = scanning ? smooth((t - 0.4) / 0.5) : 1;
    const flicker = fail && t < 1.2 ? (Math.floor(t * 6) % 2 === 0 ? 1 : 0.35) : 1; // 3 Hz max
    const want = fail ? fx.texFail : fx.texOk;
    if (fx.holoMat.map !== want) {
      fx.holoMat.map = want;
      fx.holoMat.needsUpdate = true;
    }
    fx.holoMat.opacity = hIn * out * flicker * (simple ? 0.7 : 1) * (0.85 + pulse * 0.15);
    fx.holo.position.y = L.holo[1] + Math.sin(sim.time * 1.3) * 0.02;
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
    // dashed link (coral + dashed gaps wider when the ID does not match)
    const lp = fx.link.geometry.attributes.position.array;
    vTmp.copy(vHolo).sub(vFace).multiplyScalar(draw).add(vFace);
    vFace.toArray(lp, 0);
    vTmp.toArray(lp, 3);
    fx.link.geometry.attributes.position.needsUpdate = true;
    fx.link.computeLineDistances();
    fx.linkMat.color.copy(mismatch && t > 0.9 ? CORAL : col);
    fx.linkMat.gapSize = mismatch && t > 0.9 ? 0.09 : 0.03;
    fx.linkMat.opacity = draw > 0.01 ? out * 0.9 : 0;

    // floor: segmented ring while scanning, pulse on pass, cross ring on fail
    if (fail) {
      fx.scanRingMat.opacity = Math.max(0, 0.8 - t * 3);
      const cin = smooth(t / 0.2);
      const cout = 1 - clamp01((t - 2.5) / 0.5);
      fx.cross.scale.setScalar(0.7 + 0.3 * cin);
      fx.crossMat.opacity = cin * cout;
      fx.scanRing.scale.setScalar(1);
    } else {
      fx.crossMat.opacity = 0;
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
