import { useEffect, useRef } from "react";
import { COMPANIES } from "@/constants/testIds";
import { isScrolling } from "@/lib/smoothScroll";

/**
 * Faint concentric rounded contour rings (like the reference) that slowly
 * "breathe". Only animates while the section is on screen.
 */
const ContourRings = ({ center = [0.74, 0.58], mobileCenter = [0.6, 0.3], testId = COMPANIES.rings }) => {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let visible = false;
    const start = performance.now();

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = 1; // faint lines: 1x backing store keeps scrolling smooth
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    const draw = (t) => {
      const s = t * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const mobile = w < 768;
      const c = mobile ? mobileCenter : center;
      const cx = w * c[0];
      const cy = h * c[1];
      const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.25;
      const gap = mobile ? 18 : 24;
      const rot = -0.28 + Math.sin(s * 0.05) * 0.04;
      const n = 3.2; // superellipse exponent -> rounded-square rings
      const steps = 140;
      ctx.lineWidth = 1;

      for (let r = 60, i = 0; r < maxR; r += gap, i++) {
        const fade = Math.min(1, (r - 40) / 200);
        ctx.strokeStyle = `rgba(255,255,255,${0.085 * fade})`;
        ctx.beginPath();
        for (let k = 0; k <= steps; k++) {
          const th = (k / steps) * Math.PI * 2;
          const co = Math.cos(th);
          const sn = Math.sin(th);
          let rr = 1 / Math.pow(Math.pow(Math.abs(co), n) + Math.pow(Math.abs(sn), n), 1 / n);
          rr *= 1 + 0.035 * Math.sin(3 * th + s * 0.18 + i * 0.12) + 0.02 * Math.sin(5 * th - s * 0.12 + i * 0.07);
          const R = (r + Math.sin(s * 0.35 - i * 0.22) * 3) * rr;
          const x = R * co * 1.12;
          const y = R * sn * 0.92;
          const px = cx + x * Math.cos(rot) - y * Math.sin(rot);
          const py = cy + x * Math.sin(rot) + y * Math.cos(rot);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    };

    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || isScrolling() || t - last < 50) return;
      last = t;
      draw(t - start);
    };

    resize();
    draw(0);
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now() - start);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);
    if (!reduce) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className="contour-rings" aria-hidden="true" data-testid={testId} />;
};

export default ContourRings;
