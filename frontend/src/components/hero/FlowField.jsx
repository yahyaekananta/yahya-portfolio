import { useEffect, useRef } from "react";
import { HOME } from "@/constants/testIds";
import { isScrolling } from "@/lib/smoothScroll";

/**
 * Faint, slowly drifting contour lines (like a topographic / fingerprint
 * texture) that only show up in two soft pools of light — top-left and
 * bottom-right — exactly like the reference design.
 */
const FlowField = () => {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const mask = document.createElement("canvas");
    const mctx = mask.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let running = true;
    let onScreen = true;
    const start = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = 1; // faint texture: 1x backing store is plenty and much cheaper
      w = rect.width;
      h = rect.height;
      canvas.width = mask.width = Math.round(w * dpr);
      canvas.height = mask.height = Math.round(h * dpr);
    };

    const blob = (cx, cy, r, a) => {
      const g = mctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      mctx.fillStyle = g;
      mctx.fillRect(0, 0, w, h);
    };

    const draw = (t) => {
      // the canvas can briefly measure 0x0 while the page is being swapped out
      if (canvas.width < 1 || canvas.height < 1) return;
      const s = t * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);

      const mobile = w < 640;
      const rowGap = mobile ? 6 : 7;
      const step = mobile ? 7 : 8;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let y = -20; y < h + 20; y += rowGap) {
        for (let x = -10; x <= w + 10; x += step) {
          const sw = Math.sin(y * 0.024 + s * 0.16) * 2.6 + Math.cos(x * 0.006 - s * 0.1) * 1.8;
          const warp =
            Math.sin(x * 0.017 + sw + s * 0.22) * 9 +
            Math.sin(y * 0.019 + x * 0.011 - s * 0.14 + Math.sin(x * 0.004) * 3) * 7 +
            Math.sin((x - y) * 0.031 + s * 0.1) * 2.5;
          const yy = y + warp;
          if (x === -10) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
      }
      ctx.stroke();

      // light pools that slowly drift
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mctx.globalCompositeOperation = "source-over";
      mctx.clearRect(0, 0, w, h);
      mctx.globalCompositeOperation = "lighter";
      const r1 = Math.max(w, h) * (mobile ? 0.42 : 0.3);
      blob(
        w * (mobile ? 0.12 : 0.2) + Math.sin(s * 0.11) * w * 0.04,
        h * 0.3 + Math.cos(s * 0.09) * h * 0.05,
        r1,
        0.55
      );
      blob(
        w * 0.95 + Math.cos(s * 0.08) * w * 0.03,
        h * 0.9 + Math.sin(s * 0.1) * h * 0.04,
        r1 * 0.7,
        0.35
      );

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask, 0, 0);
    };

    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      // ~25fps is plenty for slow drift; skip while hidden, offscreen or scrolling
      if (!running || !onScreen || isScrolling() || t - last < 40) return;
      last = t;
      draw(t - start);
    };

    const onVis = () => {
      running = document.visibilityState === "visible";
    };

    resize();
    draw(0);
    if (!reduce) raf = requestAnimationFrame(loop);

    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now() - start);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} className="flow-field" aria-hidden="true" data-testid={HOME.flowField} />;
};

export default FlowField;
