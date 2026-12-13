// 3D highlight beacons for the Kargo coachmark tour and Try it: ring, area, follow (rides
// under a moving truck), path (amber chevrons along the delivery lane) and tracer (a light
// dot travelling the whole business loop once). Additive light on the FX layer only;
// nothing dims the rest of the scene. Pulses are 1.6 s (0.625 Hz), static when `still`.
import * as THREE from "three";
import { fxLayer, radialTexture } from "../../_shared/clay";
import { PAL } from "../palette";
import { LOOP } from "../ui/tourConfig";

const H = Math.PI / 2;
const mat = (color, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });

export function createBeacons(sim) {
  const root = new THREE.Group();
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const amber = new THREE.Color(PAL.amberGlow);
  const tmp = { x: 0, z: 0, yaw: 0, curv: 0 };

  const torus = new THREE.TorusGeometry(1, 0.02, 6, 72).rotateX(H);
  const mk = (color, opacity) => {
    const m = new THREE.Mesh(torus, mat(color, opacity));
    m.visible = false;
    m.renderOrder = 5;
    root.add(m);
    return m;
  };
  const ring = mk(PAL.signalGlow);
  const ring2 = mk(PAL.signalGlow);
  const inspect = mk(PAL.signalGlow, 0.9);
  const marks = [0, 1, 2].map(() => mk(PAL.signalGlow, 0.9));

  // path: chevrons flowing along the long delivery lane (toward the receiver)
  const lane = sim.paths.fromDock.B[2.7];
  const N = Math.floor((lane.len - lane.longS - 1.2) / 0.62);
  const chevGeo = (() => {
    const a = new THREE.BoxGeometry(0.34, 0.02, 0.08).rotateY(-0.7).translate(-0.12, 0, 0);
    const b = new THREE.BoxGeometry(0.34, 0.02, 0.08).rotateY(0.7).translate(0.12, 0, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array]), 3));
    return g;
  })();
  const chev = new THREE.InstancedMesh(chevGeo, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), N);
  for (let i = 0; i < N; i++) {
    lane.at(lane.longS + 0.8 + i * 0.62, tmp);
    dummy.position.set(tmp.x, 0.05, tmp.z);
    dummy.rotation.set(0, tmp.yaw, 0);
    dummy.updateMatrix();
    chev.setMatrixAt(i, dummy.matrix);
    chev.setColorAt(i, col.set("#000000"));
  }
  chev.visible = false;
  root.add(chev);

  // tracer: a faint dashed line of the whole loop and a light dot that runs it once
  const cum = [0];
  for (let i = 1; i < LOOP.length; i++) cum.push(cum[i - 1] + Math.hypot(LOOP[i][0] - LOOP[i - 1][0], LOOP[i][1] - LOOP[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = (s, out) => {
    let k = 1;
    while (k < LOOP.length - 1 && cum[k] < s) k++;
    const t = (s - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    out.set(LOOP[k - 1][0] + (LOOP[k][0] - LOOP[k - 1][0]) * t, 0.12, LOOP[k - 1][1] + (LOOP[k][1] - LOOP[k - 1][1]) * t);
    return Math.atan2(LOOP[k][0] - LOOP[k - 1][0], LOOP[k][1] - LOOP[k - 1][1]);
  };
  const D = Math.floor(total / 0.5);
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.02, 0.22), mat(PAL.signalGlow, 0.5), D);
  for (let i = 0; i < D; i++) {
    dummy.rotation.set(0, at((i + 0.5) * (total / D), dummy.position), 0);
    dummy.position.y = 0.13;
    dummy.updateMatrix();
    dash.setMatrixAt(i, dummy.matrix);
  }
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.signalGlow).multiplyScalar(1.8), toneMapped: false }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-H), new THREE.MeshBasicMaterial({ color: PAL.signalGlow, map: radialTexture(), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.position.y = -0.1;
  dot.add(halo);
  dash.visible = dot.visible = false;
  root.add(dash, dot);

  fxLayer(root);

  const TRACER_SECS = 9;
  let active = null;
  let hover = null;
  let inspectTarget = null; // () => { x, z, r, r2, yaw } | null
  let targets = {}; // name -> () => { x, z, yaw } | null (moving trucks)
  let markList = [];
  let t = 0;
  let since = 0; // when the active beacon was set (the tracer runs once from here)

  const place = (m, x, z, rx, rz, y = 0.07, yaw = 0) => {
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    m.userData.rx = rx;
    m.userData.rz = rz;
    m.visible = true;
  };

  return {
    root,
    set(beacon) {
      if (beacon !== active) since = t;
      active = beacon;
    },
    setHover(beacon) {
      hover = beacon;
    },
    setInspect(fn) {
      inspectTarget = fn;
    },
    setTargets(map) {
      targets = map;
    },
    setMarks(list) {
      markList = list || [];
    },
    update(dt, still) {
      t += dt;
      const pulse = still ? 0.7 : 0.5 + 0.5 * Math.sin((t / 1.6) * Math.PI * 2);
      const b = active || hover;
      const soft = active ? 1 : 0.55; // the hover highlight is softer than the tour beacon
      ring.visible = ring2.visible = chev.visible = dash.visible = dot.visible = false;
      if (b) {
        if (b.type === "ring") place(ring, b.x, b.z, b.r, b.r, b.y);
        if (b.type === "area") place(ring, b.x, b.z, b.rx, b.rz, b.y);
        if (b.type === "follow" || b.type === "path") {
          const p = targets[b.target] && targets[b.target]();
          if (p) place(ring, p.x, p.z, b.r2, b.r, 0.07, p.yaw);
        }
        if (b.type === "path") {
          chev.visible = true;
          for (let i = 0; i < N; i++) {
            const w = still ? 0.6 : 0.2 + 0.8 * Math.max(0, Math.sin(t * 2.4 - i * 0.7));
            chev.setColorAt(i, col.copy(amber).multiplyScalar(w * 1.4 * soft));
          }
          chev.instanceColor.needsUpdate = true;
        }
        if (b.type === "tracer") {
          const age = t - since;
          const running = !still && active === b && age < TRACER_SECS;
          dash.visible = true; // with reduced motion the loop is only this static dashed line
          dot.visible = running;
          if (running) {
            at((age / TRACER_SECS) * total, dot.position);
            dot.position.y = 0.3;
          }
          place(ring, b.ring.x, b.ring.z, b.ring.r, b.ring.r);
          if (!running) place(ring2, b.after.x, b.after.z, b.after.r, b.after.r); // then a ring stays on the tower
        }
        for (const m of [ring, ring2]) {
          if (!m.visible) continue;
          const s = 1 + (still ? 0 : pulse * 0.04);
          const thick = 1 + Math.min(3, 2 / Math.max(m.userData.rx, m.userData.rz));
          m.scale.set(m.userData.rx * s, thick, m.userData.rz * s);
          m.material.opacity = (0.45 + pulse * 0.55) * soft;
        }
      }
      const it = inspectTarget && inspectTarget();
      inspect.visible = !!it;
      if (it) {
        inspect.position.set(it.x, (it.y || 0) + 0.08, it.z);
        inspect.scale.set(it.r2 || it.r, 2.2, it.r);
        inspect.rotation.y = it.yaw || 0;
        inspect.material.opacity = 0.6 + pulse * 0.3;
      }
      for (let i = 0; i < marks.length; i++) {
        const k = markList[i];
        marks[i].visible = !!k;
        if (!k) continue;
        marks[i].position.set(k.x, k.y + 0.06, k.z);
        marks[i].scale.set(0.62, 2.4, 0.62);
        marks[i].material.opacity = k.on ? 1 : 0.45 + pulse * 0.4;
      }
    },
  };
}
