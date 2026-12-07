import { useEffect, useRef } from "react";
import { HOME } from "@/constants/testIds";

/**
 * Site-wide cursor follower inspired by Figma (one fixed canvas over the page,
 * never blocks clicks):
 *  - a smooth, real-time vector line that tapers and fades behind the cursor
 *  - an occasional static anchor node (Pen-tool style) left on the path
 *  - a burst of design-tool icons around the cursor on every click / tap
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
  // hand
  "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",
  // comment
  "M7.9 20A9 9 0 1 0 4 16.1L2 22z",
];

// Monochrome greys only (dark theme)
const NODE_GREY = "#8a8a8a";
const ICON_GREY = "#a6a6a6";

const TRAIL_LIFE = 420; // ms a point stays on the line (trail retracts into the cursor when it stops)
const HEAD_WIDTH = 6; // px thickness right at the cursor
const MIN_STEP = 2; // px between samples (dense = smooth curve)
const NODE_DIST = 340; // px travelled between anchor nodes (occasional)
const NODE_LIFE = 900;
const DRIFT_DIST = 420; // px travelled between drifting icons
const DRIFT_LIFE = 1400;
const BURST_COUNT = 6;
const BURST_LIFE = 760;

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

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
    let points = []; // {x,y,t} page coords
    let nodes = []; // {x,y,t,ang,handles}
    let drifts = []; // {x,y,vx,vy,rot,vr,t,k}
    let bursts = []; // {x,y,ang,dist,rot,vr,t,k,size}
    let boxes = []; // click selection box {x,y,t}
    let lastPt = null;
    let sinceNode = 0;
    let sinceDrift = 0;
    let nodeCount = 0;
    let iconIdx = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ensureLoop();
    };

    const ensureLoop = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const addPoint = (x, y, now) => {
      if (!lastPt) {
        lastPt = { x, y };
        points.push({ x, y, t: now });
        return;
      }
      const dx = x - lastPt.x;
      const dy = y - lastPt.y;
      const dist = Math.hypot(dx, dy);
      if (dist < MIN_STEP) return;
      lastPt = { x, y };
      points.push({ x, y, t: now });
      if (points.length > 400) points.shift();

      sinceNode += dist;
      if (sinceNode > NODE_DIST) {
        sinceNode = 0;
        nodes.push({ x, y, t: now, ang: Math.atan2(dy, dx), handles: nodeCount % 2 === 0 });
        nodeCount++;
      }

      sinceDrift += dist;
      if (sinceDrift > DRIFT_DIST) {
        sinceDrift = 0;
        const ang = Math.atan2(dy, dx);
        const side = iconIdx % 2 === 0 ? 1 : -1;
        drifts.push({
          x: x - Math.cos(ang) * 24 - Math.sin(ang) * 18 * side,
          y: y - Math.sin(ang) * 24 + Math.cos(ang) * 18 * side,
          vx: -Math.cos(ang) * 0.012 - Math.sin(ang) * 0.01 * side,
          vy: -Math.sin(ang) * 0.012 + Math.cos(ang) * 0.01 * side - 0.008,
          rot: (Math.random() - 0.5) * 0.5,
          vr: (Math.random() - 0.5) * 0.0006,
          t: now,
          k: iconIdx % paths.length,
        });
        iconIdx++;
      }
    };

    const onMove = (e) => {
      const sx = window.scrollX;
      const sy = window.scrollY;
      const list = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : null;
      const now = performance.now();
      if (list && list.length) {
        list.forEach((ce) => addPoint(ce.clientX + sx, ce.clientY + sy, now));
      } else {
        addPoint(e.clientX + sx, e.clientY + sy, now);
      }
      ensureLoop();
    };

    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      const x = e.clientX + window.scrollX;
      const y = e.clientY + window.scrollY;
      const now = performance.now();
      const base = Math.random() * Math.PI * 2;
      for (let i = 0; i < BURST_COUNT; i++) {
        bursts.push({
          x,
          y,
          ang: base + (i / BURST_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.5,
          dist: 38 + Math.random() * 22,
          rot: (Math.random() - 0.5) * 0.6,
          vr: (Math.random() - 0.5) * 1.2,
          t: now + i * 18,
          k: (iconIdx + i) % paths.length,
          size: 18 + Math.random() * 4,
        });
      }
      iconIdx += BURST_COUNT;
      boxes.push({ x, y, t: now });
      if (bursts.length > 48) bursts.splice(0, bursts.length - 48);
      ensureLoop();
    };

    const onLeave = () => {
      lastPt = null;
    };

    const onScroll = () => {
      lastPt = null; // don't connect the line across a scroll jump
      if (points.length || nodes.length || drifts.length || bursts.length || boxes.length) ensureLoop();
    };

    const drawIcon = (k, x, y, size, rot, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(size / 24, size / 24);
      ctx.translate(-12, -12);
      ctx.strokeStyle = ICON_GREY;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke(paths[k]);
      ctx.restore();
    };

    const drawNode = (n, a) => {
      const s = 6;
      if (n.handles) {
        const ux = Math.cos(n.ang);
        const uy = Math.sin(n.ang);
        const L = 20;
        ctx.globalAlpha = a * 0.6;
        ctx.strokeStyle = NODE_GREY;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(n.x - ux * L, n.y - uy * L);
        ctx.lineTo(n.x + ux * L, n.y + uy * L);
        ctx.stroke();
        ctx.fillStyle = "#000";
        [-1, 1].forEach((d) => {
          ctx.beginPath();
          ctx.arc(n.x + ux * L * d, n.y + uy * L * d, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = "#000";
      ctx.strokeStyle = NODE_GREY;
      ctx.lineWidth = 1;
      ctx.fillRect(n.x - s / 2, n.y - s / 2, s, s);
      ctx.strokeRect(n.x - s / 2 + 0.5, n.y - s / 2 + 0.5, s - 1, s - 1);
    };

    const frame = () => {
      raf = 0;
      const now = performance.now();
      points = points.filter((p) => now - p.t < TRAIL_LIFE);
      nodes = nodes.filter((n) => now - n.t < NODE_LIFE);
      drifts = drifts.filter((d) => now - d.t < DRIFT_LIFE);
      bursts = bursts.filter((b) => now - b.t < BURST_LIFE);
      boxes = boxes.filter((b) => now - b.t < 420);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, -window.scrollX * dpr, -window.scrollY * dpr);

      // ---- tapered ribbon: thick at the cursor, thinning to a sharp point ----
      if (points.length > 2) {
        // light smoothing of the centre line (removes integer-pixel jitter)
        const c = points.map((p, i) => {
          if (i === 0 || i === points.length - 1) return p;
          const a = points[i - 1];
          const b = points[i + 1];
          return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
        });
        const n = c.length;
        // cumulative length -> width follows distance from the cursor
        const len = new Array(n).fill(0);
        for (let i = 1; i < n; i++) len[i] = len[i - 1] + Math.hypot(c[i].x - c[i - 1].x, c[i].y - c[i - 1].y);
        const total = len[n - 1] || 1;
        const headW = Math.min(HEAD_WIDTH, 1.5 + total / 40); // short flicks stay slim

        const left = [];
        const right = [];
        for (let i = 0; i < n; i++) {
          const a = c[Math.max(0, i - 2)];
          const b = c[Math.min(n - 1, i + 2)];
          let tx = b.x - a.x;
          let ty = b.y - a.y;
          const tl = Math.hypot(tx, ty) || 1;
          tx /= tl;
          ty /= tl;
          const t = len[i] / total; // 0 tail -> 1 head
          const hw = (headW * Math.pow(t, 1.15)) / 2;
          left.push([c[i].x - ty * hw, c[i].y + tx * hw]);
          right.push([c[i].x + ty * hw, c[i].y - tx * hw]);
        }

        const tail = c[0];
        const head = c[n - 1];
        const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        g.addColorStop(0, "rgba(160,160,160,0)");
        g.addColorStop(0.35, "rgba(160,160,160,0.12)");
        g.addColorStop(1, "rgba(170,170,170,0.32)");

        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(left[0][0], left[0][1]);
        for (let i = 1; i < n; i++) ctx.lineTo(left[i][0], left[i][1]);
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
        ctx.closePath();
        ctx.fill();
      }

      // ---- occasional static anchor nodes ----
      nodes.forEach((nd) => {
        const age = (now - nd.t) / NODE_LIFE;
        const a = Math.min(1, (now - nd.t) / 120) * (1 - age) * 0.9;
        drawNode(nd, a);
      });

      // ---- drifting icons while moving ----
      drifts.forEach((d) => {
        const age = now - d.t;
        const p = age / DRIFT_LIFE;
        const a = Math.min(1, age / 220) * (1 - p) * (1 - p) * 0.5;
        const size = 16 * (0.7 + 0.3 * Math.min(1, age / 300));
        drawIcon(d.k, d.x + d.vx * age, d.y + d.vy * age, size, d.rot + d.vr * age, a);
      });

      // ---- click: Figma-style selection box pulse ----
      boxes.forEach((b) => {
        const p = (now - b.t) / 420;
        const s = 10 + easeOut(p) * 26;
        ctx.globalAlpha = (1 - p) * 0.55;
        ctx.strokeStyle = NODE_GREY;
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x - s / 2, b.y - s / 2, s, s);
        ctx.fillStyle = "#000";
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].forEach(([cx, cy]) => {
          ctx.fillRect(b.x + (cx * s) / 2 - 2, b.y + (cy * s) / 2 - 2, 4, 4);
          ctx.strokeRect(b.x + (cx * s) / 2 - 2, b.y + (cy * s) / 2 - 2, 4, 4);
        });
      });

      // ---- click: burst of design icons around the cursor ----
      bursts.forEach((b) => {
        const age = now - b.t;
        if (age < 0) return;
        const p = age / BURST_LIFE;
        const e = easeOut(Math.min(1, p * 1.15));
        const r = 8 + b.dist * e;
        const x = b.x + Math.cos(b.ang) * r;
        const y = b.y + Math.sin(b.ang) * r - 6 * p;
        const scale = 0.45 + 0.55 * easeOut(Math.min(1, p * 2.2));
        const a = Math.min(1, age / 90) * (1 - Math.pow(p, 1.6)) * 0.85;
        drawIcon(b.k, x, y, b.size * scale, b.rot + b.vr * e, a);
      });

      ctx.globalAlpha = 1;
      if (points.length || nodes.length || drifts.length || bursts.length || boxes.length) ensureLoop();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="figma-trail" aria-hidden="true" data-testid={HOME.cursorTrail} />;
};

export default FigmaTrail;
