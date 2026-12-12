// Static plaza props (scanner booth, verification gate, kiosk, lanes, side exit,
// background buildings) and their small sim-driven animations.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clay, glow, rbox, put, archGeometry } from "./builders";
import { PAL } from "../palette";
import { L } from "../sim/paths";

const NO_SHADOW = { cast: false, receive: false };

function lightBar(parent, x, y, mat, faceSign = 1) {
  put(parent, rbox(0.1, 0.34, 1.9, 0.05), clay(PAL.archDark), x - 0.02 * faceSign, y, 0, { cast: false });
  return put(parent, rbox(0.1, 0.15, 1.55, 0.07), mat, x + 0.03 * faceSign, y, 0, NO_SHADOW);
}

function building(parent, { x, z, w, h, d, roofH }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  put(g, rbox(w + 0.25, 0.22, d + 0.25, 0.1), clay(PAL.building), 0, 0.11, 0);
  put(g, rbox(w, h, d, 0.28, 3), clay(PAL.building), 0, h / 2 + 0.05, 0);
  put(g, rbox(w + 0.12, roofH, d + 0.12, Math.min(roofH / 2, 0.55), 4), clay(PAL.buildingRoof), 0, h + roofH * 0.32, 0);
  parent.add(g);
  return g;
}

function windowZ(g, x, y, z, w, h) {
  put(g, rbox(w + 0.14, h + 0.14, 0.08, 0.05), clay(PAL.archDark), x, y, z, { cast: false });
  put(g, rbox(w, h, 0.08, 0.04), glow(PAL.amber, 1.25), x, y, z + 0.03, NO_SHADOW);
}
function windowX(g, x, y, z, w, h) {
  put(g, rbox(0.08, h + 0.14, w + 0.14, 0.05), clay(PAL.archDark), x, y, z, { cast: false });
  put(g, rbox(0.08, h, w, 0.04), glow(PAL.amber, 1.25), x + 0.03, y, z, NO_SHADOW);
}

function build() {
  const root = new THREE.Group();
  const refs = {};
  const arch = clay(PAL.arch);

  // ---- lanes ----
  const laneLen = L.endX - -6.3;
  put(root, rbox(laneLen, 0.07, 1.6, 0.03), clay(PAL.laneTeal), -6.3 + laneLen / 2, 0.01, 0, { cast: false });
  [-0.74, 0.74].forEach((z) => put(root, new THREE.BoxGeometry(laneLen - 0.1, 0.012, 0.035), glow(PAL.tealLight, 1.15), -6.3 + laneLen / 2, 0.05, z, NO_SHADOW));
  const rejLen = 9.5 - 0.8;
  put(root, rbox(1.6, 0.07, rejLen, 0.03), clay(PAL.laneCoral), 1.8, 0.012, 0.8 + rejLen / 2, { cast: false });
  refs.rejectEdge = glow(PAL.coral, 1.0, false);
  [-0.74, 0.74].forEach((x) => put(root, new THREE.BoxGeometry(0.035, 0.012, rejLen - 0.1), refs.rejectEdge, 1.8 + x, 0.052, 0.8 + rejLen / 2, NO_SHADOW));

  // stop-mark: thin teal ring on the lane
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.74, 0.78, 48).rotateX(-Math.PI / 2), glow(PAL.tealLight, 1.0));
  ring.position.set(L.stopX, 0.052, 0);
  root.add(ring);

  // ---- scanner booth-arch ----
  const sc = new THREE.Group();
  sc.position.set(L.scannerX, 0, 0);
  root.add(sc);
  put(sc, archGeometry({ w: 3.2, h: 3.4, d: 2.4, r: 1.0, ow: 2.0, oh: 2.6, or: 0.55, bevel: 0.16 }), arch);
  [-1.3, 1.3].forEach((z) => put(sc, rbox(2.6, 0.3, 0.86, 0.12), arch, 0, 0.15, z));
  put(sc, new THREE.BoxGeometry(0.1, 2.6, 2.0), clay(PAL.archDark), -1.05, 1.3, 0, { cast: false });
  refs.scannerBar = glow(PAL.tealLight, 1.5, false);
  lightBar(sc, 1.2, 3.0, refs.scannerBar);

  // teal light curtain (drapes) that people emerge through
  refs.curtain = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPulse: { value: 0 }, uSweep: { value: -1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform float uPulse; uniform float uSweep;
      void main(){
        float folds = 0.5 + 0.5 * sin(vUv.x * 40.0 + sin(vUv.y * 5.0 + uTime * 0.8) * 0.7);
        float g = smoothstep(0.0, 1.0, vUv.y);
        vec3 dark = vec3(0.004, 0.035, 0.045);
        vec3 mid = vec3(0.02, 0.26, 0.24);
        vec3 hi = vec3(0.12, 0.76, 0.52);
        vec3 c = mix(dark, mid, folds * (0.3 + 0.7 * g));
        c += hi * folds * (0.08 * g + uPulse * 0.35);
        float sw = uSweep < 0.0 ? 0.0 : exp(-pow((vUv.y - (1.0 - uSweep)) / 0.03, 2.0));
        c += hi * sw * 1.6;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const drape = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 2.62), refs.curtain);
  drape.rotation.y = Math.PI / 2;
  drape.position.set(0.72, 1.3, 0);
  sc.add(drape);

  // ---- verification gate ----
  const gate = new THREE.Group();
  gate.position.set(L.gateX, 0, 0);
  root.add(gate);
  put(gate, archGeometry({ w: 3.4, h: 3.6, d: 0.9, r: 1.0, ow: 2.1, oh: 2.8, or: 0.55, bevel: 0.16 }), arch);
  [-1.38, 1.38].forEach((z) => put(gate, rbox(1.12, 0.3, 0.9, 0.12), arch, 0, 0.15, z));
  refs.gateBar = glow(PAL.tealLight, 1.5, false);
  lightBar(gate, 0.45, 3.18, refs.gateBar, 1);
  lightBar(gate, -0.45, 3.18, refs.gateBar, -1);

  // boom barrier (pivots on the far pillar)
  refs.barrier = new THREE.Group();
  refs.barrier.position.set(0, 0.8, -1.0);
  gate.add(refs.barrier);
  put(refs.barrier, rbox(0.2, 0.3, 0.2, 0.06), clay(PAL.archDark), 0, 0, 0);
  put(refs.barrier, rbox(0.11, 0.11, 1.95, 0.05), clay("#141a2e"), 0, 0, 1.0);
  refs.stripes = glow(PAL.coral, 0.9, false);
  for (let i = 0; i < 4; i++) put(refs.barrier, rbox(0.118, 0.118, 0.2, 0.03), refs.stripes, 0, 0, 0.42 + i * 0.4, NO_SHADOW);

  // face-scan kiosk on the near pillar
  const kx = L.kiosk[0] - L.gateX;
  put(gate, rbox(0.24, 0.5, 0.42, 0.08), clay("#2A3356"), kx + 0.13, L.kiosk[1] - 0.04, L.kiosk[2]);
  put(gate, rbox(0.5, 0.14, 0.18, 0.05), clay(PAL.arch), kx + 0.42, L.kiosk[1] - 0.06, L.kiosk[2]);
  put(gate, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20).rotateZ(Math.PI / 2), clay("#0B0F1C"), kx + 0.01, L.kiosk[1], L.kiosk[2], { cast: false });
  put(gate, new THREE.SphereGeometry(0.035, 12, 10), glow(PAL.tealLight, 1.6), kx - 0.01, L.kiosk[1], L.kiosk[2], NO_SHADOW);
  // scan-frame icon on the side that faces the camera
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 6, 4), glow(PAL.tealLight, 1.3));
  frame.rotation.z = Math.PI / 4;
  frame.position.set(kx + 0.13, L.kiosk[1] - 0.02, L.kiosk[2] + 0.215);
  gate.add(frame);

  // ---- side exit door at the end of the reject lane ----
  const door = new THREE.Group();
  door.position.set(L.door[0], 0, L.door[1]);
  door.rotation.y = Math.PI / 2; // arch width along X
  root.add(door);
  refs.doorMat = new THREE.MeshStandardMaterial({ color: PAL.laneCoral, roughness: 0.8, emissive: new THREE.Color(PAL.coral), emissiveIntensity: 0.35 });
  put(door, archGeometry({ w: 1.7, h: 2.3, d: 0.36, r: 0.35, ow: 1.16, oh: 1.92, or: 0.16, bevel: 0.08 }), refs.doorMat);
  refs.doorPanel = put(door, rbox(0.09, 1.9, 1.14, 0.04), clay("#B5503F"), 0, 0.96, 0);
  put(refs.doorPanel, new THREE.SphereGeometry(0.05, 10, 8), clay("#F0C8A0"), 0.06, 0, 0.38, { cast: false });
  put(refs.doorPanel, new THREE.SphereGeometry(0.05, 10, 8), clay("#F0C8A0"), -0.06, 0, 0.38, { cast: false });

  // ---- background buildings (decor only) ----
  const kiosk = building(root, { x: -7.3, z: 5.7, w: 1.9, h: 1.55, d: 1.9, roofH: 1.1 });
  windowX(kiosk, 0.95, 0.95, 0, 0.7, 0.6);
  windowZ(kiosk, 0, 0.95, 0.95, 0.7, 0.6);

  const shop = building(root, { x: -1.4, z: -7.6, w: 2.6, h: 2.3, d: 2.2, roofH: 1.3 });
  windowZ(shop, 0, 0.85, 1.1, 1.5, 0.85);
  windowX(shop, 1.3, 0.95, 0, 0.9, 0.8);
  for (let i = 0; i < 5; i++) {
    const seg = put(shop, rbox(0.44, 0.52, 0.5, 0.14), clay(i % 2 ? "#8B3E33" : "#B8574A"), -0.88 + i * 0.44, 1.78, 1.28);
    seg.rotation.x = 0.55;
  }

  const clinic = building(root, { x: 3.9, z: -8.2, w: 3.2, h: 2.7, d: 2.4, roofH: 1.4 });
  [-0.5, 0.5].forEach((x) => windowZ(clinic, x, 1.0, 1.2, 0.62, 1.25));
  windowX(clinic, 1.6, 1.15, 0, 0.9, 0.9);
  put(clinic, rbox(2.5, 0.18, 0.6, 0.07), clay(PAL.buildingRoof), 0, 1.92, 1.38);
  put(clinic, rbox(2.3, 0.16, 0.6, 0.06), clay(PAL.buildingRoof), 0, 0.1, 1.45);
  const plus = glow("#F0C8A0", 1.0);
  put(clinic, rbox(0.78, 0.24, 0.12, 0.05), plus, 0, 2.95, 1.2, NO_SHADOW);
  put(clinic, rbox(0.24, 0.78, 0.12, 0.05), plus, 0, 2.95, 1.2, NO_SHADOW);

  return { root, refs };
}

export const Props = ({ sim }) => {
  const { root, refs } = useMemo(build, []);
  const fx = useMemo(() => ({ sweep: -1, pulse: 0, gate: 0, reject: 0, last: 0, base: new THREE.Color(PAL.tealLight), coral: new THREE.Color(PAL.coral) }), []);

  useEffect(() => {
    const offs = [
      sim.on("spawn", () => {
        fx.sweep = 0;
        fx.pulse = 1;
      }),
      sim.on("pass", () => {
        fx.gate = 1;
      }),
      sim.on("fail", () => {
        fx.reject = 1;
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [sim, fx]);

  useFrame(() => {
    const dt = Math.max(0, Math.min(0.1, sim.time - fx.last));
    fx.last = sim.time;

    // scanner curtain: shimmer, pulse and a ring sweep whenever someone walks through
    if (fx.sweep >= 0) {
      fx.sweep += dt / 1.1;
      if (fx.sweep > 1) fx.sweep = -1;
    }
    fx.pulse = Math.max(0, fx.pulse - dt / 1.4);
    refs.curtain.uniforms.uTime.value = sim.time;
    refs.curtain.uniforms.uSweep.value = fx.sweep;
    refs.curtain.uniforms.uPulse.value = fx.pulse;
    refs.scannerBar.color.copy(fx.base).multiplyScalar(1.15 + fx.pulse * 0.6);

    // gate: barrier lift, light bar brightens on pass, stripes pulse 3 times on fail
    fx.gate = Math.max(0, fx.gate - dt / 2.2);
    refs.barrier.rotation.x = -sim.barrier.open * 1.4;
    refs.gateBar.color.copy(fx.base).multiplyScalar(1.15 + Math.max(fx.gate, sim.barrier.open * 0.6) * 0.7);
    const alarm = sim.barrier.alarm;
    const beat = alarm >= 0 ? 0.5 - 0.5 * Math.cos(alarm * Math.PI * 4) : 0; // 2 Hz, 3 beats
    refs.stripes.color.copy(fx.coral).multiplyScalar(0.85 + beat * 0.8);

    // reject lane + side door
    fx.reject = Math.max(0, fx.reject - dt / 6);
    refs.rejectEdge.color.copy(fx.coral).multiplyScalar(0.9 + Math.min(1, fx.reject * 2) * 1.0);
    refs.doorPanel.position.z = sim.door.open * 1.02;
    refs.doorMat.emissiveIntensity = 0.35 + sim.door.open * 0.55 + Math.min(1, fx.reject * 2) * 0.25;
  });

  return <primitive object={root} />;
};
