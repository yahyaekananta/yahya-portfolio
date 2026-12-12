// 3D highlight beacons for the coachmark tour: ring, area, path (chevrons) and tracer.
// All additive light on the FX layer; nothing dims the rest of the scene.
import * as THREE from "three";
import { fxLayer, radialTexture } from "../../_shared/clay";
import { PAL } from "../palette";
import { L } from "../sim/layout";

const mat = (opacity = 1) =>
  new THREE.MeshBasicMaterial({ color: PAL.leafLight, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });

// the business loop the tracer follows: field -> shop -> warehouse -> truck lane -> shop -> field
const LOOP = [
  [6.0, 3.1], [5.6, 1.95], [5.6, -2.0], [3.2, -2.0], [3.2, -1.42], [-8.0, -1.42], [-8.0, -2.6],
  [-8.0, -0.8], [-1.0, -0.8], [0.9, -2.1], [3.2, -2.0], [5.6, -2.0], [5.6, 1.95], [6.0, 3.1],
];

export function createBeacons() {
  const root = new THREE.Group();
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const base = new THREE.Color(PAL.leafLight);

  // ring / area: one unit torus, scaled per use (a second one for the supply stop's warehouse outline)
  const torus = new THREE.TorusGeometry(1, 0.02, 6, 72).rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(torus, mat());
  const ring2 = new THREE.Mesh(torus, mat());
  // inspect ring (follows a clicked figure)
  const inspect = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 36).rotateX(Math.PI / 2), mat(0.9));
  [ring, ring2, inspect].forEach((m) => {
    m.visible = false;
    m.renderOrder = 5;
    root.add(m);
  });

  // path: chevrons on the truck lane, warehouse -> shop
  const N = 9;
  const chevGeo = (() => {
    const a = new THREE.BoxGeometry(0.5, 0.02, 0.1).rotateY(0.75).translate(0, 0, -0.16);
    const b = new THREE.BoxGeometry(0.5, 0.02, 0.1).rotateY(-0.75).translate(0, 0, 0.16);
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array([...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array]);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  })();
  const chev = new THREE.InstancedMesh(chevGeo, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), N);
  for (let i = 0; i < N; i++) {
    dummy.position.set(-5.6 + i * 0.62, 0.07, L.road.laneZ);
    dummy.updateMatrix();
    chev.setMatrixAt(i, dummy.matrix);
    chev.setColorAt(i, col.set("#000000"));
  }
  chev.visible = false;
  root.add(chev);

  // tracer: a light dot travelling the loop + a faint dashed line of the whole path
  const cum = [0];
  for (let i = 1; i < LOOP.length; i++) cum.push(cum[i - 1] + Math.hypot(LOOP[i][0] - LOOP[i - 1][0], LOOP[i][1] - LOOP[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = (s, out) => {
    let k = 1;
    while (k < LOOP.length - 1 && cum[k] < s) k++;
    const t = (s - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    out.set(LOOP[k - 1][0] + (LOOP[k][0] - LOOP[k - 1][0]) * t, 0.1, LOOP[k - 1][1] + (LOOP[k][1] - LOOP[k - 1][1]) * t);
    return Math.atan2(LOOP[k][0] - LOOP[k - 1][0], LOOP[k][1] - LOOP[k - 1][1]);
  };
  const D = Math.floor(total / 0.5);
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.02, 0.24), mat(0.5), D);
  for (let i = 0; i < D; i++) {
    dummy.rotation.set(0, at((i + 0.5) * (total / D), dummy.position), 0);
    dummy.position.y = 0.075;
    dummy.updateMatrix();
    dash.setMatrixAt(i, dummy.matrix);
  }
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.mint).multiplyScalar(1.8), toneMapped: false }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PAL.mint, map: radialTexture(), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.position.y = -0.03;
  dot.add(halo);
  dash.visible = dot.visible = false;
  root.add(dash, dot);

  fxLayer(root);

  let active = null; // { type, ... }
  let hover = null;
  let inspectTarget = null; // () => {x, z, r}
  let t = 0;

  const placeRing = (m, b) => {
    m.position.set(b.x, b.y != null ? b.y : 0.08, b.z);
    m.userData.rx = b.r != null ? b.r : b.rx;
    m.userData.rz = b.r != null ? b.r : b.rz;
    m.visible = true;
  };

  return {
    root,
    set(beacon) {
      active = beacon;
    },
    setHover(beacon) {
      hover = beacon;
    },
    setInspect(fn) {
      inspectTarget = fn;
    },
    update(dt, reduced) {
      t += dt;
      // slow 1.6 s pulse (0.625 Hz); static when reduced motion is on
      const pulse = reduced ? 0.7 : 0.5 + 0.5 * Math.sin((t / 1.6) * Math.PI * 2);
      const b = active || hover;
      const soft = active ? 1 : 0.55; // hover highlight is softer than the tour beacon
      ring.visible = ring2.visible = chev.visible = dash.visible = dot.visible = false;
      if (b) {
        if (b.type === "ring" || b.type === "area") placeRing(ring, b);
        if (b.type === "path") {
          chev.visible = true;
          for (let i = 0; i < N; i++) {
            const w = reduced ? 0.7 : 0.25 + 0.75 * Math.max(0, Math.sin(t * 2.4 - i * 0.7));
            chev.setColorAt(i, col.copy(base).multiplyScalar(w * 1.5 * soft));
          }
          chev.instanceColor.needsUpdate = true;
          if (b.area) placeRing(ring2, b.area);
        }
        if (b.type === "tracer") {
          dash.visible = true;
          dot.visible = !reduced; // reduced motion: the loop is a static dashed line
          if (!reduced) at(((t % 6) / 6) * total, dot.position);
          dot.position.y = 0.22;
        }
        for (const m of [ring, ring2]) {
          if (!m.visible) continue;
          const s = 1 + (reduced ? 0 : pulse * 0.035);
          m.scale.set(m.userData.rx * s, 1 + Math.min(4, 2.2 / m.userData.rx), m.userData.rz * s);
          m.material.opacity = (0.45 + pulse * 0.55) * soft;
        }
      }
      const it = inspectTarget && inspectTarget();
      inspect.visible = !!it;
      if (it) {
        inspect.position.set(it.x, 0.09, it.z);
        inspect.scale.set(it.r, 1, it.r2 || it.r);
        inspect.rotation.y = it.yaw || 0;
        inspect.material.opacity = 0.6 + pulse * 0.3;
      }
    },
  };
}
