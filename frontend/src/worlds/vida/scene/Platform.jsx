// Round clay platform with drifting topographic contour lines and event ripples,
// plus the dark universe around it (contour plane + dust).
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PAL } from "../palette";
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

export const Platform = ({ sim, ripples = true }) => {
  const { mesh, uniforms, slots } = useMemo(() => {
    const pts = [];
    pts.push(new THREE.Vector2(0.001, -0.9));
    pts.push(new THREE.Vector2(12.6, -0.9));
    for (let i = 1; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
      pts.push(new THREE.Vector2(12.6 + Math.cos(a) * 0.4, -0.5 + Math.sin(a) * 0.4));
    }
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      pts.push(new THREE.Vector2(12.55 + Math.cos(a) * 0.45, -0.45 + Math.sin(a) * 0.45));
    }
    pts.push(new THREE.Vector2(0.001, 0));
    const geo = new THREE.LatheGeometry(pts, 88);

    const u = {
      uTime: { value: 0 },
      uRip: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uTop: { value: new THREE.Color(PAL.platformTop) },
      uSide: { value: new THREE.Color(PAL.platformSide) },
      uLine: { value: new THREE.Color(PAL.contour) },
      uTeal: { value: new THREE.Color(PAL.tealLight) },
      uCoral: { value: new THREE.Color(PAL.coral) },
    };
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    mat.onBeforeCompile = (shader) => {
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
          uniform vec3 uTop; uniform vec3 uSide; uniform vec3 uLine; uniform vec3 uTeal; uniform vec3 uCoral;
          ${NOISE}`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float topMask = smoothstep(-0.16, -0.01, vWp.y);
          diffuseColor.rgb = mix(uSide, uTop, smoothstep(-0.55, -0.02, vWp.y));
          float cv = vFbm(vWp.xz * 0.105 + vec2(uTime * 0.006, uTime * 0.004)) * 12.0;
          float cw = fwidth(cv);
          float ln = 1.0 - smoothstep(cw * 0.5, cw * 1.7, abs(fract(cv) - 0.5));
          ln *= 1.0 - smoothstep(0.25, 0.6, cw);
          vec3 ripCol = vec3(0.0);
          for (int i = 0; i < 3; i++) {
            if (uRip[i].w > 0.5) {
              float d = distance(vWp.xz, uRip[i].xy);
              float band = exp(-pow((d - uRip[i].z * 4.4) / 0.6, 2.0));
              float fade = 1.0 - uRip[i].z / 2.5;
              ripCol += (uRip[i].w < 1.5 ? uTeal : uCoral) * band * fade * fade;
            }
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, uLine, ln * 0.16 * topMask);`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += ripCol * (0.07 + ln * 0.75) * topMask;`
        );
    };
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return { mesh: m, uniforms: u, slots: { i: 0, last: 0 } };
  }, []);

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
    return g;
  }, [dustCount]);

  return <primitive object={group} />;
};
