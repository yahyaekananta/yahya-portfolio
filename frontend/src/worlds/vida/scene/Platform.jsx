// Round clay diorama base with soft baked topographic shading and event ripples,
// plus the dark universe around it (contour plane + dust).
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PAL } from "../palette";
import { makeClay, boxUV, fxLayer, guardShader } from "../materials/clay";
import { L } from "../sim/paths";

const NOISE = /* glsl */ `
  float vHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vNoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(vHash(i), vHash(i + vec2(1.0, 0.0)), f.x), mix(vHash(i + vec2(0.0, 1.0)), vHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float vFbm(vec2 p){
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * vNoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
    return s;
  }
`;

// Soft topographic map baked once: R = contour lines (blurred, never hard vectors),
// G = low-frequency height used for shading.
function topoTexture(size) {
  const N = size;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const x = c.getContext("2d");
  let seed = 37;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const G = 64;
  const grid = Float32Array.from({ length: G * G }, () => rnd());
  const noise = (px, py) => {
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    let tx = px - x0;
    let ty = py - y0;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    const i = (xx, yy) => grid[(((yy % G) + G) % G) * G + (((xx % G) + G) % G)];
    const a = i(x0, y0) + (i(x0 + 1, y0) - i(x0, y0)) * tx;
    const b = i(x0, y0 + 1) + (i(x0 + 1, y0 + 1) - i(x0, y0 + 1)) * tx;
    return a + (b - a) * ty;
  };
  const SPAN = 27; // world units covered by the texture
  const PX = N / 1024; // keeps the line width constant in world units at any resolution
  const field = new Float32Array(N * N);
  const low = new Float32Array(N * N);
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const wx = (px / N - 0.5) * SPAN;
      const wz = (py / N - 0.5) * SPAN;
      const n = noise(wx * 0.16 + 20, wz * 0.16 + 20) * 0.7 + noise(wx * 0.37 + 5, wz * 0.37 + 9) * 0.3;
      low[py * N + px] = n;
      field[py * N + px] = Math.hypot(wx, wz) * 0.62 + n * 7.5; // about 14 warped rings
    }
  }
  const img = x.createImageData(N, N);
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const k = py * N + px;
      const v = field[k];
      const gx = field[py * N + Math.min(N - 1, px + 1)] - field[py * N + Math.max(0, px - 1)];
      const gy = field[Math.min(N - 1, py + 1) * N + px] - field[Math.max(0, py - 1) * N + px];
      const grad = Math.max(1e-4, Math.hypot(gx, gy) * 0.5);
      const dist = Math.abs(v - Math.round(v)) / grad; // distance to the nearest contour, in pixels
      const t = Math.max(0, Math.min(1, (2.6 - dist / PX) / 2.2));
      const line = t * t * (3 - 2 * t);
      const o = k * 4;
      img.data[o] = Math.round(line * 255);
      img.data[o + 1] = Math.round(Math.max(0, Math.min(1, low[k])) * 255);
      img.data[o + 2] = 0;
      img.data[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

export const Platform = ({ sim, ripples = true, detail = 1024 }) => {
  const { mesh, uniforms, slots } = useMemo(() => {
    // profile: lower base step, then the main disc with a bevelled rim
    const pts = [new THREE.Vector2(0.001, -0.86), new THREE.Vector2(13.02, -0.86)];
    const arc = (cx, cy, r, a0, a1, n) => {
      for (let i = 1; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
      }
    };
    arc(13.02, -0.76, 0.1, -Math.PI / 2, 0, 5);
    arc(13.02, -0.66, 0.1, 0, Math.PI / 2, 5);
    pts.push(new THREE.Vector2(12.9, -0.56));
    pts.push(new THREE.Vector2(12.9, -0.16));
    arc(12.74, -0.16, 0.16, 0, Math.PI / 2, 8);
    pts.push(new THREE.Vector2(0.001, 0));
    const geo = boxUV(new THREE.LatheGeometry(pts, 96));

    const u = {
      uTime: { value: 0 },
      uRip: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uTopo: { value: topoTexture(detail) },
      uTop: { value: new THREE.Color(PAL.platformTop) },
      uMid: { value: new THREE.Color(PAL.platformMid) },
      uSide: { value: new THREE.Color(PAL.platformSide) },
      uLine: { value: new THREE.Color(PAL.contour) },
      uGlow: { value: new THREE.Color("#16203D") },
      uTeal: { value: new THREE.Color(PAL.tealLight) },
      uCoral: { value: new THREE.Color(PAL.coral) },
    };
    const mat = makeClay("#ffffff", { cached: false });
    mat.onBeforeCompile = (shader) => {
      guardShader(shader);
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vWp;
          uniform float uTime;
          uniform vec4 uRip[3];
          uniform sampler2D uTopo;
          uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uSide; uniform vec3 uLine; uniform vec3 uGlow; uniform vec3 uTeal; uniform vec3 uCoral;
          float vTopMask; float vLine;`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vTopMask = smoothstep(-0.16, -0.01, vWp.y);
          vec4 tp = texture2D(uTopo, vWp.xz / 27.0 + 0.5);
          vLine = tp.r * vTopMask;
          float rr = length(vWp.xz) / 12.9;
          vec3 top = mix(uMid, uTop, smoothstep(0.05, 0.95, rr));
          top *= 0.82 + 0.36 * tp.g;
          diffuseColor.rgb = mix(uSide, top, smoothstep(-0.5, -0.02, vWp.y));
          vec3 ripCol = vec3(0.0);
          for (int i = 0; i < 3; i++) {
            if (uRip[i].w > 0.5) {
              float d = distance(vWp.xz, uRip[i].xy);
              float band = exp(-pow((d - uRip[i].z * 4.4) / 0.6, 2.0));
              float fade = 1.0 - uRip[i].z / 2.5;
              ripCol += (uRip[i].w < 1.5 ? uTeal : uCoral) * band * fade * fade;
            }
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, uLine, vLine * 0.075);`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += uGlow * 0.35 * vLine + ripCol * (0.07 + vLine * 0.75) * vTopMask;`
        );
    };
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return { mesh: m, uniforms: u, slots: { i: 0, last: 0 } };
  }, [detail]);

  useEffect(() => {
    if (!ripples) return undefined;
    const add = (x, z, kind) => {
      const v = uniforms.uRip.value[slots.i++ % 3];
      v.set(x, z, 0, kind);
    };
    const offPass = sim.on("pass", () => add(L.gateX, 0, 1));
    const offFail = sim.on("fail", () => add(L.stopX, 0, 2));
    return () => {
      offPass();
      offFail();
    };
  }, [sim, ripples, uniforms, slots]);

  useFrame(() => {
    const dt = Math.max(0, Math.min(0.1, sim.time - slots.last));
    slots.last = sim.time;
    uniforms.uTime.value = sim.time;
    uniforms.uRip.value.forEach((v) => {
      if (v.w > 0.5) {
        v.z += dt;
        if (v.z > 2.5) v.w = 0;
      }
    });
  });

  return <primitive object={mesh} />;
};

export const Universe = ({ dustCount = 150 }) => {
  const group = useMemo(() => {
    const g = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uLine: { value: new THREE.Color(PAL.contour) } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP; uniform vec3 uLine;
        ${NOISE}
        void main(){
          float d = length(vP) + vNoise(vP * 0.045) * 9.0;
          float v = d * 0.19;
          float w = fwidth(v);
          float ln = 1.0 - smoothstep(w * 0.5, w * 1.6, abs(fract(v) - 0.5));
          ln *= 1.0 - smoothstep(0.2, 0.5, w);
          float fade = (1.0 - smoothstep(16.0, 62.0, length(vP))) * smoothstep(9.0, 16.0, length(vP));
          gl_FragColor = vec4(uLine * ln * fade * 0.075, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const plane = new THREE.Mesh(new THREE.CircleGeometry(70, 64), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -7;
    g.add(plane);

    if (dustCount > 0) {
      const pos = new Float32Array(dustCount * 3);
      let seed = 9;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let i = 0; i < dustCount; i++) {
        const a = rnd() * Math.PI * 2;
        const r = 15 + rnd() * 34;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = -6 + rnd() * 22;
        pos[i * 3 + 2] = Math.sin(a) * r;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#7D8CA3", size: 0.1, transparent: true, opacity: 0.4, depthWrite: false, fog: false }));
      g.add(pts);
    }
    return fxLayer(g);
  }, [dustCount]);

  return <primitive object={group} />;
};
