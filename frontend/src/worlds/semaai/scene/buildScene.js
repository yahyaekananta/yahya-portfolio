// Static diorama: platform, road, warehouse, Toko Tani, plots, sign and decor.
// Everything is procedural clay; no text, letters or logos anywhere in 3D.
import * as THREE from "three";
import { clay, glow, rbox as rboxHi, put, merge, bakeStatic } from "../../_shared/builders";
import { clayTexture, guardShader, boxUV } from "../../_shared/clay";
import { PAL, CRATE_COLORS } from "../palette";
import { L } from "../sim/layout";

// low-segment rounded box: 108 triangles instead of 300 (the world has a 60k triangle budget)
const rbox = (w, h, d, r = 0.05, seg = 1) => rboxHi(w, h, d, r, seg);

const NOISE = `
float sHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(sHash(i), sHash(i+vec2(1.0,0.0)), f.x), mix(sHash(i+vec2(0.0,1.0)), sHash(i+vec2(1.0,1.0)), f.x), f.y); }
float sFbm(vec2 p){ return 0.55*sNoise(p) + 0.3*sNoise(p*2.03+7.1) + 0.15*sNoise(p*4.1+3.3); }
`;

// Grass top: drifting iso-contour lines + up to 3 ripple rings travelling across them.
function grassMaterial() {
  const tex = clayTexture();
  const uniforms = {
    uTime: { value: 0 },
    uLine: { value: new THREE.Color(PAL.grassLine) },
    uDark: { value: new THREE.Color(PAL.grassDark) },
    uRipCol: { value: new THREE.Color(PAL.mint) },
    uRip: { value: [new THREE.Vector3(0, 0, -99), new THREE.Vector3(0, 0, -99), new THREE.Vector3(0, 0, -99)] },
  };
  const m = new THREE.MeshStandardMaterial({ color: PAL.grass, roughness: 1, metalness: 0, roughnessMap: tex, bumpMap: tex, bumpScale: 0.9 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 sWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nsWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 sWorld;\nuniform float uTime;\nuniform vec3 uLine;\nuniform vec3 uDark;\nuniform vec3 uRipCol;\nuniform vec3 uRip[3];\nfloat sRipAmt;\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float sn = sFbm(sWorld.xz * 0.17 + vec2(uTime * 0.012, uTime * 0.007));
        float sl = abs(fract(sn * 9.0) - 0.5);
        float sLineAmt = 1.0 - smoothstep(0.0, 0.07, sl);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDark, smoothstep(0.35, 0.75, sFbm(sWorld.xz * 0.45 + 11.0)) * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLine, sLineAmt * 0.13);
        sRipAmt = 0.0;
        for (int i = 0; i < 3; i++) {
          float age = uTime - uRip[i].z;
          if (age > 0.0 && age < 2.5) {
            float d = distance(sWorld.xz, uRip[i].xy);
            float band = 1.0 - smoothstep(0.0, 0.55, abs(d - age * 4.2));
            sRipAmt += band * (1.0 - age / 2.5) * (0.3 + 0.7 * sLineAmt);
          }
        }`
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uRipCol * sRipAmt * 0.9;");
    guardShader(shader);
  };
  let next = 0;
  return {
    material: m,
    uniforms,
    ripple(x, z, time) {
      uniforms.uRip.value[next].set(x, z, time);
      next = (next + 1) % 3; // capped at 3 simultaneous ripples
    },
  };
}

const crateGeo = () => rbox(0.42, 0.3, 0.36, 0.05);
const sackGeo = () => rbox(0.44, 0.26, 0.34, 0.11, 2);
export const crateGeometry = (color) => (color === 2 ? sackGeo() : crateGeo());

function sproutGeometry() {
  // 24 triangles: an open 4-sided stem and two flattened octahedron leaves
  const stem = new THREE.CylinderGeometry(0.012, 0.02, 0.13, 4, 1, true).translate(0, 0.065, 0);
  const leaf = (sx) => new THREE.OctahedronGeometry(0.085, 0).scale(1, 0.2, 0.5).rotateZ(sx * 0.7).translate(sx * 0.06, 0.15, 0);
  return merge([stem, leaf(1), leaf(-1)]);
}

function tree(parent, x, z, s = 1) {
  put(parent, new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 0.6 * s, 6, 1, true), clay(PAL.woodDark), x, 0.3 * s, z);
  put(parent, new THREE.SphereGeometry(0.42 * s, 9, 6).scale(1, 0.9, 1), clay(PAL.grassDark), x, 0.85 * s, z);
  put(parent, new THREE.SphereGeometry(0.28 * s, 8, 5), clay(PAL.awningGreen), x + 0.12 * s, 1.2 * s, z + 0.05 * s);
}

export function buildScene() {
  const root = new THREE.Group();
  const grass = grassMaterial();
  const C = (hex) => clay(hex);

  // ---- platform ----
  put(root, new THREE.CylinderGeometry(L.platformR, L.platformR - 0.5, 0.8, 72, 1, true), C(PAL.platformSide), 0, -0.42, 0, { cast: false });
  put(root, new THREE.TorusGeometry(L.platformR - 0.06, 0.13, 6, 72).rotateX(Math.PI / 2), C(PAL.platformRim), 0, -0.02, 0, { cast: false });
  const top = new THREE.Mesh(boxUV(new THREE.CircleGeometry(L.platformR - 0.12, 72).rotateX(-Math.PI / 2)), grass.material);
  top.position.y = 0.005;
  top.receiveShadow = true;
  top.userData.dynamic = true;
  root.add(top);

  // ---- road, sidewalks, dashes, crossing ----
  const rd = L.road;
  put(root, new THREE.BoxGeometry(rd.x1 - rd.x0, 0.04, rd.z1 - rd.z0), C(PAL.asphalt), 0, 0.012, 0, { cast: false });
  put(root, rbox(rd.x1 - rd.x0 - 0.2, 0.06, 0.8, 0.02), C(PAL.concrete), 0, 0.02, -2.0, { cast: false });
  put(root, rbox(rd.x1 - rd.x0 - 0.2, 0.06, 0.7, 0.02), C(PAL.concrete), 0, 0.02, 1.95, { cast: false });
  const dash = C(PAL.dash);
  for (let x = rd.x0 + 0.7; x < rd.x1 - 0.5; x += 1.4) {
    if (Math.abs(x - L.crossingX) < 0.9) continue;
    put(root, new THREE.BoxGeometry(0.8, 0.012, 0.11), dash, x, 0.036, 0, { cast: false });
  }
  for (let z = -1.3; z <= 1.31; z += 0.52) put(root, new THREE.BoxGeometry(0.95, 0.012, 0.28), dash, L.crossingX, 0.036, z, { cast: false });

  // ---- warehouse ----
  const wh = L.warehouse;
  const wx = (wh.x0 + wh.x1) / 2;
  const wz = (wh.z0 + wh.z1) / 2;
  put(root, rbox(wh.x1 - wh.x0, wh.h, wh.z1 - wh.z0, 0.14, 3), C(PAL.wall), wx, wh.h / 2, wz);
  put(root, rbox(wh.x1 - wh.x0 - 0.5, 0.12, wh.z1 - wh.z0 - 0.5, 0.05), C(PAL.roof), wx, wh.h + 0.03, wz, { cast: false });
  put(root, new THREE.BoxGeometry(wh.doorW, wh.doorH, 0.1), C(PAL.doorDark), wh.doorX, wh.doorH / 2, wh.z1 - 0.02, { cast: false });
  put(root, rbox(wh.doorW + 0.3, 0.28, 0.2, 0.06), C(PAL.roof), wh.doorX, wh.doorH + 0.14, wh.z1 + 0.04);
  put(root, rbox(0.16, wh.doorH, 0.16, 0.04), C(PAL.roof), wh.doorX - wh.doorW / 2 - 0.08, wh.doorH / 2, wh.z1 + 0.03);
  put(root, rbox(0.16, wh.doorH, 0.16, 0.04), C(PAL.roof), wh.doorX + wh.doorW / 2 + 0.08, wh.doorH / 2, wh.z1 + 0.03);
  // a few crates just inside the door, side windows, dock apron
  [[-0.75, 0, 0], [-0.3, 0, 1], [-0.72, 1, 1], [0.7, 0, 2]].forEach(([dx, lvl, c]) =>
    put(root, crateGeometry(c), C(CRATE_COLORS[c]), wh.doorX + dx, 0.2 + lvl * 0.31, wh.z1 - 0.12)
  );
  for (let k = 0; k < 2; k++) put(root, rbox(0.06, 0.45, 0.8, 0.02), C(PAL.doorDark), wh.x0 - 0.01, 2.1, wz - 0.7 + k * 1.4, { cast: false });
  put(root, rbox(wh.x1 - wh.x0 + 0.6, 0.05, 0.5, 0.02), C(PAL.wall), wx, 0.035, wh.z1 + 0.22, { cast: false });
  // colour-coded stacks: a static base layer; the pooled crates sit on top
  L.stacks.forEach((s, c) => {
    for (const dz of [-0.23, 0.23]) put(root, crateGeometry(c), C(CRATE_COLORS[c]), s.x - (c === 2 ? -0.05 : 0.05), 0.16, s.z + dz * (c === 2 ? 0 : 1) + (c === 2 ? 0 : 0));
    if (c !== 2) for (const dz of [-0.23, 0.23]) put(root, crateGeometry(c), C(CRATE_COLORS[c]), s.x - 0.5, 0.16, s.z + dz);
    if (c !== 2) put(root, crateGeometry(c), C(CRATE_COLORS[c]), s.x - 0.5, 0.47, s.z - 0.2);
  });
  put(root, rbox(0.95, 0.1, 0.8, 0.03), C(PAL.wood), L.inbound.x + 0.2, 0.05, L.inbound.z, { cast: false }); // inbound pallet

  // ---- Toko Tani ----
  const sh = L.shop;
  const sx = (sh.x0 + sh.x1) / 2;
  const sw = sh.x1 - sh.x0;
  const sd = sh.z1 - sh.z0;
  const plaster = C("#E6D7B8");
  const wood = C(PAL.wood);
  const woodDark = C(PAL.woodDark);
  put(root, rbox(sw, 0.06, sd, 0.02), woodDark, sx, 0.03, (sh.z0 + sh.z1) / 2, { cast: false });
  put(root, rbox(sw, sh.h, 0.16, 0.05), plaster, sx, sh.h / 2, sh.z0 + 0.08);
  put(root, rbox(sw + 0.04, 1.05, 0.2, 0.05), wood, sx, 0.525, sh.z0 + 0.08);
  for (const x of [sh.x0 + 0.08, sh.x1 - 0.08]) {
    put(root, rbox(0.16, sh.h, sd, 0.05), plaster, x, sh.h / 2, (sh.z0 + sh.z1) / 2);
    put(root, rbox(0.2, 1.05, sd + 0.04, 0.05), wood, x, 0.525, (sh.z0 + sh.z1) / 2);
    put(root, rbox(0.22, sh.h + 0.1, 0.22, 0.05), wood, x, sh.h / 2, sh.z1 - 0.05); // front posts
  }
  // side window (west wall)
  put(root, rbox(0.06, 0.6, 0.7, 0.02), woodDark, sh.x0 - 0.02, 1.75, -4.5, { cast: false });
  put(root, rbox(0.07, 0.48, 0.58, 0.02), C(PAL.glass), sh.x0 - 0.035, 1.75, -4.5, { cast: false });
  // shed roof, tilted down toward the back
  const roof = put(root, rbox(sw + 0.6, 0.16, sd + 0.5, 0.06), C(PAL.cloth.tan), sx, sh.h + 0.1, (sh.z0 + sh.z1) / 2 - 0.05);
  roof.rotation.x = -0.09;
  // counter
  put(root, rbox(sw - 0.1, sh.counterH, 0.46, 0.04), wood, sx, sh.counterH / 2, sh.counterZ);
  put(root, rbox(sw + 0.1, 0.07, 0.6, 0.03), woodDark, sx, sh.counterH + 0.035, sh.counterZ);
  // shelves on the back wall + neutral decor on the lower shelf
  for (const y of [0.55, 1.2]) put(root, rbox(sw - 0.5, 0.07, 0.5, 0.02), woodDark, sx, y, L.shelfZ);
  for (const x of [sh.x0 + 0.35, sh.x1 - 0.35, sx - 0.65, sx + 0.65]) put(root, rbox(0.07, 1.25, 0.46, 0.02), wood, x, 0.62, L.shelfZ, { cast: false });
  for (let k = 0; k < 3; k++) {
    const b = L.shelfX[1] + 0.32 + k * 0.13;
    put(root, new THREE.CylinderGeometry(0.045, 0.05, 0.2, 10), C(PAL.leaf), b, 0.69, L.shelfZ + 0.06, { cast: false });
    put(root, new THREE.CylinderGeometry(0.02, 0.024, 0.08, 8), C(PAL.leaf), b, 0.83, L.shelfZ + 0.06, { cast: false });
  }
  put(root, rbox(0.34, 0.2, 0.3, 0.05), C(PAL.cloth.tan), L.shelfX[0], 0.69, L.shelfZ, { cast: false });
  put(root, rbox(0.3, 0.18, 0.3, 0.08), C(PAL.sack), L.shelfX[2], 0.68, L.shelfZ, { cast: false });
  // ledger notebook (the pay-later book) and a small pile of sacks on the counter
  const top2 = sh.counterH + 0.07;
  put(root, rbox(0.34, 0.045, 0.44, 0.015), C(PAL.cream), L.ledger.x, top2 + 0.022, L.ledger.z, { cast: false }).rotation.y = 0.12;
  put(root, rbox(0.03, 0.05, 0.44, 0.01), C(PAL.woodDark), L.ledger.x - 0.17, top2 + 0.025, L.ledger.z - 0.02, { cast: false }).rotation.y = 0.12;
  put(root, sackGeo(), C(PAL.sack), 4.85, top2 + 0.13, sh.counterZ);
  put(root, sackGeo(), C(PAL.sack), 4.8, top2 + 0.38, sh.counterZ + 0.02).rotation.y = 0.3;
  // striped awning with a scalloped front edge
  const slats = 8;
  const slatW = (sw + 0.3) / slats;
  for (let i = 0; i < slats; i++) {
    const mat = C(i % 2 ? PAL.awningCream : PAL.awningGreen);
    const x = sh.x0 - 0.15 + slatW * (i + 0.5);
    const slat = put(root, rbox(slatW, 0.07, 1.0, 0.03), mat, x, sh.h + 0.02, -2.62);
    slat.rotation.x = 0.33;
    // the slat ends in a half-round, lying in the awning's own slope
    const sc = put(root, new THREE.CylinderGeometry(slatW / 2, slatW / 2, 0.07, 14), mat, x, sh.h + 0.02 - 0.5 * Math.sin(0.33), -2.62 + 0.5 * Math.cos(0.33));
    sc.rotation.x = 0.33;
  }

  // ---- A-frame chalkboard sign: a sprout and a bug, painted as shapes ----
  const sign = new THREE.Group();
  sign.position.set(L.sign.x, 0, L.sign.z);
  sign.rotation.y = -0.25;
  const board = new THREE.Group();
  board.rotation.x = -0.2;
  board.position.set(0, 0, 0.16);
  put(board, rbox(0.86, 1.1, 0.07, 0.03), wood, 0, 0.6, 0);
  put(board, rbox(0.7, 0.9, 0.03, 0.02), C(PAL.board), 0, 0.62, 0.035, { cast: false });
  const ic = C(PAL.seedlingLight);
  put(board, rbox(0.03, 0.26, 0.02, 0.008), ic, -0.14, 0.56, 0.06, { cast: false });
  put(board, new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.55, 0.12), ic, -0.07, 0.74, 0.06, { cast: false }).rotation.z = 0.7;
  put(board, new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.55, 0.12), ic, -0.21, 0.74, 0.06, { cast: false }).rotation.z = -0.7;
  const bug = C(PAL.sick);
  put(board, new THREE.SphereGeometry(0.075, 10, 8).scale(1, 1.25, 0.15), bug, 0.17, 0.5, 0.06, { cast: false });
  put(board, new THREE.SphereGeometry(0.045, 8, 6).scale(1, 1, 0.2), bug, 0.17, 0.62, 0.06, { cast: false });
  for (const s of [-1, 1]) for (const y of [0.45, 0.5, 0.55]) put(board, rbox(0.07, 0.014, 0.012, 0.004), bug, 0.17 + s * 0.09, y, 0.06, { cast: false });
  sign.add(board);
  const back = put(sign, rbox(0.86, 1.1, 0.05, 0.02), woodDark, 0, 0.58, -0.16);
  back.rotation.x = 0.2;
  root.add(sign);

  // ---- plots (soil is per-plot and dynamic; the wooden borders are static) ----
  const ps = L.plotSize;
  const soils = L.plots.map((p) => {
    const mat = new THREE.MeshStandardMaterial({ color: PAL.soil, roughness: 1, metalness: 0, roughnessMap: clayTexture(), bumpMap: clayTexture(), bumpScale: 1.2 });
    mat.onBeforeCompile = guardShader;
    const soil = put(root, rbox(ps.w - 0.1, ps.h, ps.d - 0.1, 0.05), mat, p.x, ps.h / 2, p.z, { cast: false });
    soil.userData.dynamic = true;
    for (const dz of [-0.62, 0, 0.62]) put(root, rbox(ps.w - 0.4, 0.07, 0.3, 0.035), C(PAL.soilLight), p.x, ps.h + 0.005, p.z + dz, { cast: false });
    for (const s of [-1, 1]) {
      put(root, rbox(ps.w + 0.12, ps.h + 0.06, 0.13, 0.04), wood, p.x, (ps.h + 0.06) / 2, p.z + s * (ps.d / 2));
      put(root, rbox(0.13, ps.h + 0.06, ps.d + 0.12, 0.04), wood, p.x + s * (ps.w / 2), (ps.h + 0.06) / 2, p.z);
    }
    return mat;
  });

  // ---- decor: small trees, stones, grass tufts (nothing blocks the story) ----
  [[-3.2, -8.6, 1.1], [0.6, -9.6, 0.9], [7.4, -8.2, 1.2], [10.2, -5.6, 0.9], [-11.0, 3.6, 0.8], [-6.6, 9.2, 0.7], [11.4, 1.9, 0.6]].forEach(([x, z, s]) => tree(root, x, z, s));
  [[-4.6, -7.2, 0.3], [9.0, -6.6, 0.22], [-8.4, 6.2, 0.26], [-2.2, 7.6, 0.2], [11.2, -1.9 - 2.2, 0.2]].forEach(([x, z, r]) =>
    put(root, new THREE.SphereGeometry(r, 7, 5).scale(1.2, 0.6, 1), C(PAL.concrete), x, r * 0.3, z)
  );

  bakeStatic(root);

  // grass tufts: one instanced mesh
  const tufts = new THREE.InstancedMesh(sproutGeometry(), C(PAL.seedling), 56);
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const blocked = (x, z) =>
    Math.hypot(x, z) > L.platformR - 0.9 ||
    (z > -2.6 && z < 2.5) ||
    (x > wh.x0 - 2.2 && x < wh.x1 + 0.4 && z > wh.z0 - 0.3 && z < -1.5) ||
    (x > sh.x0 - 0.4 && x < sh.x1 + 0.4 && z > sh.z0 - 0.3 && z < -1.5) ||
    (x > 0.6 && x < 11.4 && z > 2.4 && z < 5.9) ||
    (x > 5.6 && x < 10.4 && z < -1.5 && z > -4.0);
  const d = new THREE.Object3D();
  let n = 0;
  while (n < 56) {
    const x = (rnd() * 2 - 1) * L.platformR;
    const z = (rnd() * 2 - 1) * L.platformR;
    if (blocked(x, z)) continue;
    d.position.set(x, 0.01, z);
    d.rotation.y = rnd() * Math.PI;
    d.scale.setScalar(1.1 + rnd() * 1.3);
    d.updateMatrix();
    tufts.setMatrixAt(n++, d.matrix);
  }
  root.add(tufts);

  return { root, grass, soils, sproutGeometry };
}

// The universe: a dark plane with faint concentric wavy contour lines, plus dim dust.
export function buildUniverse(dustCount) {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    depthWrite: false,
    vertexShader: "varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position,1.0)).xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec2 vP; uniform float uTime; ${NOISE}
      void main(){
        float r = length(vP * vec2(1.0, 1.25));
        float w = r + (sFbm(vP * 0.07 + uTime * 0.004) - 0.5) * 9.0;
        float l = abs(fract(w * 0.3) - 0.5);
        float line = 1.0 - smoothstep(0.0, 0.012 + r * 0.0005, l);
        float fade = smoothstep(44.0, 14.0, r) * smoothstep(11.0, 15.0, r);
        gl_FragColor = vec4(vec3(0.78) * line * fade * 0.26 + vec3(0.0196), 1.0);
      }`,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), mat);
  plane.position.y = -2.2;
  plane.renderOrder = -2;
  g.add(plane);
  if (dustCount > 0) {
    const pos = new Float32Array(dustCount * 3);
    let s = 5;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < dustCount; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 16 + rnd() * 34;
      pos.set([Math.cos(a) * r, -1 + rnd() * 16, Math.sin(a) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#8A8578", size: 0.09, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
    g.add(pts);
  }
  return { group: g, material: mat };
}

export { glow };
