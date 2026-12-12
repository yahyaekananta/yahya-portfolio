// Procedural soft-clay material system: one shared tileable grain texture, clay and
// glow materials, soft radial decals (light pools, blob shadows) and box-projected UVs
// so the grain keeps a constant physical size on every mesh. No external assets.
import * as THREE from "three";

// Light FX (additive decals, holograms, veils) live on this layer: the main camera sees
// it, the contact-shadow camera does not, so glows never cast shadows.
export const FX_LAYER = 1;
export const fxLayer = (obj) => {
  obj.traverse((o) => o.layers.set(FX_LAYER));
  return obj;
};

const TILE = 1.2; // world units covered by one grain tile

function lcg(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

let grain = null;
export function clayTexture() {
  if (grain) return grain;
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const x = c.getContext("2d");
  const rnd = lcg(71);

  // 3 octaves of tileable value noise around a light grey (the green channel scales roughness)
  const octs = [8, 16, 32].map((n) => ({ n, g: Float32Array.from({ length: n * n }, () => rnd()) }));
  const amp = [0.16, 0.1, 0.06];
  const img = x.createImageData(N, N);
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      let v = 0.84;
      octs.forEach(({ n, g }, k) => {
        const fx = (px / N) * n;
        const fy = (py / N) * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        let tx = fx - x0;
        let ty = fy - y0;
        tx = tx * tx * (3 - 2 * tx);
        ty = ty * ty * (3 - 2 * ty);
        const x1 = (x0 + 1) % n;
        const y1 = (y0 + 1) % n;
        const a = g[y0 * n + x0] + (g[y0 * n + x1] - g[y0 * n + x0]) * tx;
        const b = g[y1 * n + x0] + (g[y1 * n + x1] - g[y1 * n + x0]) * tx;
        v += (a + (b - a) * ty - 0.5) * amp[k];
      });
      const o = (py * N + px) * 4;
      const u = Math.max(0, Math.min(255, Math.round(v * 255)));
      img.data[o] = img.data[o + 1] = img.data[o + 2] = u;
      img.data[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);

  // clay stipple: tiny soft dots, repeated across the edges so the texture tiles
  for (let i = 0; i < 6000; i++) {
    const px = rnd() * N;
    const py = rnd() * N;
    const r = 0.6 + rnd() * 1.0;
    const a = 0.03 + rnd() * 0.05;
    x.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    for (let ox = -N; ox <= N; ox += N) {
      for (let oy = -N; oy <= N; oy += N) {
        if (px + ox < -2 || px + ox > N + 2 || py + oy < -2 || py + oy > N + 2) continue;
        x.beginPath();
        x.arc(px + ox, py + oy, r, 0, Math.PI * 2);
        x.fill();
      }
    }
  }
  // faint fingerprint strokes
  x.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const cx = rnd() * N;
    const cy = rnd() * N;
    const rad = 14 + rnd() * 30;
    const a0 = rnd() * Math.PI * 2;
    x.strokeStyle = i % 2 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)";
    x.lineWidth = 1 + rnd() * 1.5;
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      x.arc(cx, cy, rad + k * 3.5, a0, a0 + 0.5 + rnd() * 0.5);
      x.stroke();
    }
  }

  grain = new THREE.CanvasTexture(c);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.colorSpace = THREE.NoColorSpace;
  grain.anisotropy = 4;
  grain.repeat.set(1 / TILE, 1 / TILE);
  return grain;
}

// Bump mapping can produce an undefined normal on edge-on fragments; with bloom on, a single
// such pixel smears into a white blob. Fall back to the plain normal and cap the output.
export function guardShader(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nvec3 vidaPlainNormal = normal;")
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (!(dot(normal, normal) > 0.25)) normal = vidaPlainNormal;")
    .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = clamp(gl_FragColor.rgb, vec3(0.0), vec3(6.0));");
}

const clayCache = new Map();

// Matte clay. `sheen` adds the velvety rim used on the navy architecture.
export function makeClay(color, opts = {}) {
  const { sheen = false, vertexColors = false, side = THREE.FrontSide, emissive = null, emissiveIntensity = 0, cached = true } = opts;
  const key = `${color}|${sheen}|${vertexColors}|${side}|${emissive}|${emissiveIntensity}`;
  if (cached && clayCache.has(key)) return clayCache.get(key);
  const tex = clayTexture();
  const base = {
    color,
    roughness: 1, // x grain texture (about 0.85 on average)
    metalness: 0,
    roughnessMap: tex,
    bumpMap: tex,
    bumpScale: 0.6,
    envMapIntensity: 1,
    vertexColors,
    side,
  };
  if (emissive) {
    base.emissive = new THREE.Color(emissive);
    base.emissiveIntensity = emissiveIntensity;
  }
  const m = sheen
    ? new THREE.MeshPhysicalMaterial({ ...base, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#5C6DB5") })
    : new THREE.MeshStandardMaterial(base);
  m.onBeforeCompile = guardShader;
  if (cached) clayCache.set(key, m);
  return m;
}

// Rewrites UVs as a per-triangle box projection in object units (grain stays the same
// physical size on every mesh, whatever its shape).
export function boxUV(geo) {
  if (geo.userData.boxUV) return geo;
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position;
  if (p.count % 3 !== 0) return g;
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const v = [a, b, c];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(c.clone().sub(a));
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const q = v[k];
      const o = (i + k) * 2;
      if (ax >= ay && ax >= az) {
        uv[o] = q.z;
        uv[o + 1] = q.y;
      } else if (ay >= az) {
        uv[o] = q.x;
        uv[o + 1] = q.z;
      } else {
        uv[o] = q.x;
        uv[o + 1] = q.y;
      }
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.userData.boxUV = true;
  return g;
}

// Soft radial falloff (white centre to black edge), shared by light pools and blob shadows.
let radial = null;
export function radialTexture() {
  if (radial) return radial;
  const N = 128;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, "rgb(255,255,255)");
  g.addColorStop(0.25, "rgb(190,190,190)");
  g.addColorStop(0.55, "rgb(78,78,78)");
  g.addColorStop(0.8, "rgb(18,18,18)");
  g.addColorStop(1, "rgb(0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, N, N);
  radial = new THREE.CanvasTexture(c);
  radial.colorSpace = THREE.NoColorSpace;
  return radial;
}

const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// Additive light pool lying on the ground in front of a light source.
export function pool(color, w, d, opacity = 0.45) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    map: radialTexture(),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const m = new THREE.Mesh(flat, mat);
  m.scale.set(w, 1, d);
  m.renderOrder = 2;
  m.userData.base = opacity;
  m.layers.set(FX_LAYER);
  return m;
}

// Soft blob shadow for tiers without real shadows.
let blobMat = null;
export function blob(w, d, opacity = 0.5) {
  if (!blobMat) {
    blobMat = new THREE.MeshBasicMaterial({ color: "#02040A", alphaMap: radialTexture(), transparent: true, opacity: 0.5, depthWrite: false });
  }
  const mat = opacity === 0.5 ? blobMat : Object.assign(blobMat.clone(), { opacity });
  const m = new THREE.Mesh(flat, mat);
  m.scale.set(w, 1, d);
  m.renderOrder = 1;
  m.layers.set(FX_LAYER);
  return m;
}
