import { useEffect, useRef } from "react";
import { HOME } from "@/constants/testIds";

/**
 * Cursor follower inspired by Figma: the pointer leaves a fading vector path
 * with anchor nodes + bezier handles (like the Pen tool), and every so often
 * a small design-tool icon drifts off behind it.
 */

// 24x24 icon paths (Figma toolbar-ish)
const ICONS = [
  // move / cursor
  "M4.04 4.69a.5.5 0 0 1 .65-.65l16 6.5a.5.5 0 0 1-.06.95l-6.13 1.58a2 2 0 0 0-1.43 1.43l-1.58 6.13a.5.5 0 0 1-.95.06z",
  // frame (#)
  "M22 6H2M22 18H2M6 2v20M18 2v20",
  // pen tool
  "M15.7 21.3a1 1 0 0 1-1.4 0l-1.6-1.6a1 1 0 0 1 0-1.4l5.6-5.6a1 1 0 0 1 1.4 0l1.6 1.6a1 1 0 0 1 0 1.4zM18 13l-1.4-6.9a1 1 0 0 0-.7-.8L3.2 2a1 1 0 0 0-1.2 1.2l3.3 12.7a1 1 0 0 0 .8.7L13 18M2.3 2.3l7.3 7.3M13 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0z",
  // rectangle
  "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
  // component (four diamonds)
  "M12 2.5l3 3-3 3-3-3zM18.5 9l3 3-3 3-3-3zM5.5 9l3 3-3 3-3-3zM12 15.5l3 3-3 3-3-3z",
  // ellipse
  "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z",
  // text
  "M4 7V4h16v3M9 20h6M12 4v16",
  // vector bezier
  "M3 18c4-10 14-10 18 0M3 18h0M21 18h0M8 6h8",
];

// Figma brand palette, used softly
const COLORS = ["#0D99FF", "#A259FF", "#0ACF83", "#FF7262", "#F24E1E", "#1ABCFE"];
const FIGMA_BLUE = "#0D99FF";

const TRAIL_LIFE = 750; // ms
const ICON_LIFE = 1500; // ms
const SAMPLE_DIST = 9; // px between trail samples
const NODE_EVERY = 5; // anchor every N samples
const ICON_EVERY = 190; // px travelled between icons

const FigmaTrail = () => {
  const ref = useRef(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return undefined;

    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const paths = ICONS.map((d) => new Path2D(d));

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let points = []; // {x,y,t,i}
    let icons = []; // {x,y,vx,vy,rot,vr,t,k,c}
    let sampleIdx = 0;
    let travelled = 0;
    let iconIdx = 0;
    let lastPt = null;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = canvas.getBoundingClientRect().height || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    const ensureLoop = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (y < -40 || y > rect.height + 40) return;
      const now = performance.now();
      if (!lastPt) {
        lastPt = { x, y };
        points.push({ x, y, t: now, i: sampleIdx++ });
        ensureLoop();
        return;
      }
      const dx = x - lastPt.x;
      const dy = y - lastPt.y;
      const dist = Math.hypot(dx, dy);
      if (dist < SAMPLE_DIST) return;
      travelled += dist;
      lastPt = { x, y };
      points.push({ x, y, t: now, i: sampleIdx++ });
      if (points.length > 120) points.shift();

      if (travelled > ICON_EVERY) {
        travelled = 0;
        const ang = Math.atan2(dy, dx);
        const side = iconIdx % 2 === 0 ? 1 : -1;
        const back = 26;
        const off = 18 * side;
        icons.push({
          x: x - Math.cos(ang) * back - Math.sin(ang) * off,
          y: y - Math.sin(ang) * back + Math.cos(ang) * off,
          vx: -Math.cos(ang) * 0.012 - Math.sin(ang) * 0.01 * side,
          vy: -Math.sin(ang) * 0.012 + Math.cos(ang) * 0.01 * side - 0.008,
          rot: (Math.random() - 0.5) * 0.5,
          vr: (Math.random() - 0.5) * 0.0006,
          t: now,
          k: iconIdx % paths.length,
          c: COLORS[iconIdx % COLORS.length],
        });
        iconIdx++;
        if (icons.length > 14) icons.shift();
      }
      ensureLoop();
    };

    const onLeave = () => {
      lastPt = null;
    };

    const drawNode = (x, y, a, active) => {
      const s = active ? 6 : 5;
      ctx.globalAlpha = a;
      ctx.fillStyle = "#000";
      ctx.strokeStyle = active ? FIGMA_BLUE : "#ffffff";
      ctx.lineWidth = 1;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
      ctx.strokeRect(x - s / 2 + 0.5, y - s / 2 + 0.5, s - 1, s - 1);
    };

    const drawHandles = (p, prev, next, a, color) => {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const L = 20;
      ctx.globalAlpha = a;
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(p.x - ux * L, p.y - uy * L);
      ctx.lineTo(p.x + ux * L, p.y + uy * L);
      ctx.stroke();
      ctx.fillStyle = "#000";
      [-1, 1].forEach((d) => {
        ctx.beginPath();
        ctx.arc(p.x + ux * L * d, p.y + uy * L * d, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    };

    const frame = () => {
      raf = 0;
      const now = performance.now();
      points = points.filter((p) => now - p.t < TRAIL_LIFE);
      icons = icons.filter((ic) => now - ic.t < ICON_LIFE);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // vector path
      if (points.length > 1) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let k = 1; k < points.length; k++) {
          const p0 = points[k - 1];
          const p1 = points[k];
          const life = 1 - (now - p1.t) / TRAIL_LIFE;
          const pos = k / points.length;
          ctx.globalAlpha = Math.max(0, life * pos) * 0.42;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (k === 1) {
            ctx.moveTo(p0.x, p0.y);
          } else {
            const pp = points[k - 2];
            ctx.moveTo((pp.x + p0.x) / 2, (pp.y + p0.y) / 2);
          }
          ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
          ctx.stroke();
        }

        // anchor nodes along the path
        for (let k = 1; k < points.length - 1; k++) {
          const p = points[k];
          if (p.i % NODE_EVERY !== 0) continue;
          const life = Math.max(0, 1 - (now - p.t) / TRAIL_LIFE);
          const pos = k / points.length;
          const a = life * pos;
          if (p.i % (NODE_EVERY * 2) === 0) {
            drawHandles(p, points[k - 1], points[k + 1], a * 0.35, "#ffffff");
          }
          drawNode(p.x, p.y, a * 0.7, false);
        }

        // head node — selected, Figma blue, with handles
        const head = points[points.length - 1];
        const prev = points[Math.max(0, points.length - 3)];
        const headLife = Math.max(0, 1 - (now - head.t) / TRAIL_LIFE);
        if (prev !== head) drawHandles(head, prev, head, headLife * 0.75, FIGMA_BLUE);
        drawNode(head.x, head.y, headLife * 0.95, true);
      }

      // floating tool icons
      icons.forEach((ic) => {
        const age = now - ic.t;
        const p = age / ICON_LIFE;
        const fadeIn = Math.min(1, age / 220);
        const a = fadeIn * (1 - p) * (1 - p) * 0.6;
        const scale = 0.7 + 0.3 * Math.min(1, age / 300);
        const size = 16 * scale;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(ic.x + ic.vx * age, ic.y + ic.vy * age);
        ctx.rotate(ic.rot + ic.vr * age);
        ctx.scale(size / 24, size / 24);
        ctx.translate(-12, -12);
        ctx.strokeStyle = ic.c;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke(paths[ic.k]);
        ctx.restore();
      });

      ctx.globalAlpha = 1;
      if (points.length || icons.length) ensureLoop();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="figma-trail" aria-hidden="true" data-testid={HOME.cursorTrail} />;
};

export default FigmaTrail;
