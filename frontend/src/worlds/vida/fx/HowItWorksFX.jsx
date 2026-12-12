// "How it works" explainer: when the How hotspot is open, three icon-only holographic
// plaques float in front of the gate and play a looping demonstration of the
// verification steps - ID document, liveness, device - each with a sweeping scan line
// and a confirming check mark. No text in 3D: the labels live in the HTML card. Self-contained: no dependency on the
// queue simulation, so the illustration is always visible the moment How is selected.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PAL } from "../palette";
import { clamp01, smooth } from "../scene/builders";
import { fxLayer } from "../materials/clay";

const TEAL = new THREE.Color(PAL.tealLight);
const COL = "43,212,192"; // teal, as canvas rgb
const DIR = new THREE.Vector3(14.5, 13.4, 15.5).normalize(); // matches the world camera
const RIGHT = new THREE.Vector3(DIR.z, 0, -DIR.x).normalize(); // screen-right on the ground
const FACE_YAW = Math.atan2(DIR.x, DIR.z); // panels turn to face the camera
const CENTER = new THREE.Vector3(2.46, 2.5, 1.9); // floats in front of the verification gate
const GAP = 1.05;
const PANEL_W = 0.82;
const PANEL_H = 1.04;

const STEP = 2.0; // time budget per panel
const SCAN_DELAY = 0.6;
const SCAN_DUR = 1.2;
const LOOP = 3 * STEP + 2.0; // scan all three, then hold, then repeat

const add = (o) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, ...o });

function roundRect(x, px, py, w, h, r) {
  x.beginPath();
  x.roundRect(px, py, w, h, r);
}

// Glass plaque with a glowing border and one icon. `kind` picks the icon.
function panelTexture(kind) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const x = c.getContext("2d");

  roundRect(x, 10, 10, 236, 300, 28);
  x.fillStyle = `rgba(${COL},0.18)`;
  x.fill();
  x.save();
  x.clip();
  x.fillStyle = `rgba(${COL},0.06)`;
  for (let y = 14; y < 310; y += 7) x.fillRect(10, y, 236, 2);
  x.restore();
  roundRect(x, 10, 10, 236, 300, 28);
  x.lineWidth = 7;
  x.strokeStyle = `rgba(${COL},1)`;
  x.stroke();

  // icons are drawn around (128, 196); centre and enlarge them on the plaque
  x.translate(128, 160);
  x.scale(1.4, 1.4);
  x.translate(-128, -196);

  if (kind === "id") {
    x.lineWidth = 5;
    x.strokeStyle = `rgba(${COL},0.9)`;
    roundRect(x, 56, 150, 144, 104, 12);
    x.fillStyle = `rgba(${COL},0.16)`;
    x.fill();
    x.stroke();
    x.fillStyle = `rgba(${COL},0.9)`;
    x.beginPath();
    x.arc(92, 186, 16, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.moveTo(72, 224);
    x.quadraticCurveTo(72, 206, 92, 206);
    x.quadraticCurveTo(112, 206, 112, 224);
    x.closePath();
    x.fill();
    x.fillRect(128, 172, 56, 8);
    x.fillRect(128, 190, 56, 8);
    x.fillRect(128, 208, 40, 8);
  } else if (kind === "face") {
    x.lineWidth = 5;
    x.strokeStyle = `rgba(${COL},0.9)`;
    x.beginPath();
    x.arc(128, 196, 46, 0, Math.PI * 2);
    x.fillStyle = `rgba(${COL},0.12)`;
    x.fill();
    x.stroke();
    x.fillStyle = `rgba(${COL},0.95)`;
    x.beginPath();
    x.arc(112, 188, 5, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(144, 188, 5, 0, Math.PI * 2);
    x.fill();
    x.lineCap = "round";
    x.strokeStyle = `rgba(${COL},0.95)`;
    x.beginPath();
    x.arc(128, 200, 20, 0.15 * Math.PI, 0.85 * Math.PI);
    x.stroke();
    x.lineWidth = 4;
    x.strokeStyle = `rgba(${COL},0.6)`;
    x.beginPath();
    x.arc(128, 196, 64, -0.32 * Math.PI, 0.32 * Math.PI);
    x.stroke();
    x.beginPath();
    x.arc(128, 196, 64, 0.68 * Math.PI, 1.32 * Math.PI);
    x.stroke();
  } else {
    x.lineWidth = 5;
    x.strokeStyle = `rgba(${COL},0.9)`;
    roundRect(x, 96, 142, 64, 122, 12);
    x.fillStyle = `rgba(${COL},0.14)`;
    x.fill();
    x.stroke();
    x.fillStyle = `rgba(${COL},0.9)`;
    x.beginPath();
    x.arc(128, 190, 14, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.moveTo(110, 220);
    x.quadraticCurveTo(110, 206, 128, 206);
    x.quadraticCurveTo(146, 206, 146, 220);
    x.closePath();
    x.fill();
    x.beginPath();
    x.arc(128, 250, 4, 0, Math.PI * 2);
    x.fill();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function checkTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.strokeStyle = "rgb(43,212,192)";
  x.lineWidth = 18;
  x.lineCap = "round";
  x.lineJoin = "round";
  x.beginPath();
  x.moveTo(30, 70);
  x.lineTo(56, 96);
  x.lineTo(102, 36);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const STEPS = [{ kind: "id" }, { kind: "face" }, { kind: "device" }];

function build() {
  const root = new THREE.Group();
  root.visible = false;
  const check = checkTexture();
  const panels = STEPS.map((s, i) => {
    const group = new THREE.Group();
    const base = CENTER.clone().addScaledVector(RIGHT, (i - 1) * GAP);
    group.position.copy(base);
    group.rotation.y = FACE_YAW;

    const holoMat = new THREE.MeshBasicMaterial(add({ map: panelTexture(s.kind), opacity: 0, side: THREE.DoubleSide }));
    const holo = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), holoMat);
    group.add(holo);

    const scanMat = new THREE.MeshBasicMaterial(add({ color: TEAL.clone().multiplyScalar(1.6), opacity: 0 }));
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W * 0.86, 0.022), scanMat);
    scan.position.z = 0.012;
    scan.visible = false;
    group.add(scan);

    const checkMat = new THREE.SpriteMaterial(add({ map: check, opacity: 0 }));
    const checkSprite = new THREE.Sprite(checkMat);
    checkSprite.scale.setScalar(0.24);
    checkSprite.position.set(0.27, -0.36, 0.05);
    group.add(checkSprite);

    root.add(group);
    return { group, base, holo, holoMat, scan, scanMat, check: checkSprite, checkMat };
  });
  fxLayer(root);
  return { root, panels };
}

export const HowItWorksFX = ({ active, reduced = false }) => {
  const fx = useMemo(build, []);
  const t = useRef(0);

  useFrame((_, delta) => {
    const root = fx.root;
    if (!active) {
      if (root.visible) {
        root.visible = false;
        t.current = 0;
      }
      return;
    }
    root.visible = true;
    if (reduced) {
      t.current = LOOP - 1.2; // steady, everything already verified
    } else {
      t.current += Math.min(0.05, delta);
      if (t.current > LOOP) t.current -= LOOP;
    }
    const time = t.current;
    const env = clamp01(time / 0.4) * (1 - clamp01((time - (LOOP - 0.5)) / 0.5));

    fx.panels.forEach((p, i) => {
      const appear = clamp01((time - i * 0.25) / 0.4);
      const op = appear * env;
      p.holoMat.opacity = op * 0.92;
      p.group.position.y = p.base.y + Math.sin(time * 1.2 + i * 1.3) * 0.02;

      const s0 = i * STEP + SCAN_DELAY;
      const scanning = !reduced && time >= s0 && time <= s0 + SCAN_DUR;
      p.scan.visible = scanning && op > 0.02;
      if (p.scan.visible) {
        const k = clamp01((time - s0) / SCAN_DUR);
        p.scan.position.y = (0.5 - k) * (PANEL_H - 0.14);
        p.scanMat.opacity = Math.sin(k * Math.PI) * 0.9 * env;
      }

      const done = reduced ? 1 : clamp01((time - (s0 + SCAN_DUR)) / 0.3);
      p.checkMat.opacity = done * op;
      p.check.scale.setScalar(0.24 * (0.65 + 0.35 * smooth(done)));
    });
  });

  return <primitive object={fx.root} />;
};
