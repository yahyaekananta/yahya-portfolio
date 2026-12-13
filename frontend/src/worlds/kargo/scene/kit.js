// Small procedural kit for the Kargo world: merged vertex-coloured part lists, colour
// jitter, and icon glyphs drawn on canvas (shapes only, never letters or digits).
import * as THREE from "three";
import { clay, paint, merge, rbox as rboxHi } from "../../_shared/builders";

export const rbox = (w, h, d, r = 0.05, seg = 1) => rboxHi(w, h, d, r, seg);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

const M4 = new THREE.Matrix4();
const E = new THREE.Euler();

// A list of painted geometries that becomes ONE mesh (one draw call).
export function parts() {
  const list = [];
  const api = {
    add(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      const g = geo.clone();
      if (rx || ry || rz) g.applyMatrix4(M4.makeRotationFromEuler(E.set(rx, ry, rz)));
      g.translate(x, y, z);
      list.push(paint(g, hex));
      return api;
    },
    geometry: () => merge(list),
    mesh(material, { cast = true, receive = true } = {}) {
      const m = new THREE.Mesh(merge(list), material || clay("#ffffff", { vertexColors: true }));
      m.castShadow = cast;
      m.receiveShadow = receive;
      return m;
    },
  };
  return api;
}

export const vclay = (opts = {}) => clay("#ffffff", { vertexColors: true, ...opts });

export function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// +-4% lightness so repeated props never look cloned
const C = new THREE.Color();
export function jitter(hex, rnd, k = 0.04) {
  C.set(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  C.getHSL(hsl);
  C.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l * (1 + (rnd() * 2 - 1) * k))));
  return `#${C.getHexString()}`;
}

// ---- icon glyphs (white on transparent, tinted by the material colour) ----
const glyphs = new Map();
const DRAW = {
  check(x) {
    x.beginPath();
    x.moveTo(24, 50);
    x.lineTo(42, 68);
    x.lineTo(74, 30);
    x.stroke();
  },
  person(x) {
    x.beginPath();
    x.arc(48, 33, 14, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.ellipse(48, 82, 27, 24, 0, Math.PI, Math.PI * 2);
    x.fill();
  },
  box(x) {
    x.lineWidth = 7;
    x.strokeRect(22, 28, 52, 46);
    x.beginPath();
    x.moveTo(22, 45);
    x.lineTo(74, 45);
    x.moveTo(48, 28);
    x.lineTo(48, 45);
    x.stroke();
  },
  weight(x) {
    x.beginPath();
    x.moveTo(31, 42);
    x.lineTo(65, 42);
    x.lineTo(75, 80);
    x.lineTo(21, 80);
    x.closePath();
    x.fill();
    x.lineWidth = 7;
    x.beginPath();
    x.arc(48, 31, 10, 0, Math.PI * 2);
    x.stroke();
  },
  snow(x) {
    x.lineWidth = 7;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      const dx = Math.cos(a) * 32;
      const dy = Math.sin(a) * 32;
      x.beginPath();
      x.moveTo(48 - dx, 48 - dy);
      x.lineTo(48 + dx, 48 + dy);
      x.stroke();
    }
    x.beginPath();
    x.arc(48, 48, 7, 0, Math.PI * 2);
    x.fill();
  },
  glass(x) {
    x.beginPath();
    x.moveTo(27, 18);
    x.lineTo(69, 18);
    x.quadraticCurveTo(69, 52, 48, 54);
    x.quadraticCurveTo(27, 52, 27, 18);
    x.fill();
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(48, 52);
    x.lineTo(48, 78);
    x.moveTo(32, 80);
    x.lineTo(64, 80);
    x.stroke();
  },
  bolt(x) {
    x.beginPath();
    x.moveTo(56, 12);
    x.lineTo(26, 54);
    x.lineTo(45, 54);
    x.lineTo(39, 84);
    x.lineTo(70, 42);
    x.lineTo(51, 42);
    x.closePath();
    x.fill();
  },
  doc(x) {
    x.lineWidth = 7;
    x.strokeRect(28, 16, 40, 62);
    x.beginPath();
    x.moveTo(37, 56);
    x.lineTo(45, 64);
    x.lineTo(60, 44);
    x.stroke();
    x.beginPath();
    x.moveTo(37, 30);
    x.lineTo(59, 30);
    x.stroke();
  },
  coin(x) {
    x.lineWidth = 8;
    x.beginPath();
    x.arc(48, 48, 29, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(48, 48, 11, 0, Math.PI * 2);
    x.fill();
  },
  list(x) {
    x.lineWidth = 8;
    for (const y of [28, 48, 68]) {
      x.beginPath();
      x.arc(26, y, 5, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.moveTo(40, y);
      x.lineTo(74, y);
      x.stroke();
    }
  },
  arrow(x) {
    x.beginPath();
    x.moveTo(20, 48);
    x.lineTo(70, 48);
    x.moveTo(52, 28);
    x.lineTo(72, 48);
    x.lineTo(52, 68);
    x.stroke();
  },
};

export function glyphTexture(name) {
  if (glyphs.has(name)) return glyphs.get(name);
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const x = c.getContext("2d");
  x.strokeStyle = x.fillStyle = "#fff";
  x.lineWidth = 10;
  x.lineCap = x.lineJoin = "round";
  DRAW[name](x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  glyphs.set(name, t);
  return t;
}

const plane = new THREE.PlaneGeometry(1, 1);
// Flat icon facing +z. glow = unlit and over the bloom threshold; otherwise a dark "engraved" inset.
export function glyph(name, size, color, { glow = false, k = 1.6 } = {}) {
  const col = new THREE.Color(color);
  if (glow) col.multiplyScalar(k);
  const m = new THREE.Mesh(
    plane,
    new THREE.MeshBasicMaterial({ map: glyphTexture(name), color: col, transparent: true, depthWrite: false, toneMapped: !glow, side: THREE.DoubleSide })
  );
  m.scale.set(size, size, 1);
  m.renderOrder = 3;
  return m;
}

export const easeOutBack = (t) => {
  const k = Math.max(0, Math.min(1, t));
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
};
