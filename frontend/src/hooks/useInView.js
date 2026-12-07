import { useEffect, useRef, useState } from "react";

/**
 * Returns [ref, inView]. Once visible it stays true (one-shot reveal).
 *
 * Uses IntersectionObserver plus a geometric fallback check (on mount, on
 * scroll and after page-change jumps) so sections reached by a programmatic
 * jump — e.g. About page -> "Work" -> /#companies — always reveal right away.
 */
export default function useInView(options = { threshold: 0.2 }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let done = false;
    let io = null;
    const timers = [];
    const threshold = Array.isArray(options.threshold) ? options.threshold[0] : options.threshold || 0;

    const reveal = () => {
      if (done) return;
      done = true;
      setInView(true);
      cleanup();
    };

    const check = () => {
      if (done) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      const needed = Math.min(r.height, vh) * threshold;
      if (visible > 0 && visible >= needed) reveal();
    };

    function cleanup() {
      if (io) io.disconnect();
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      window.removeEventListener("page:scrolled", check);
    }

    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) reveal();
      }, options);
      io.observe(el);
    }
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    window.addEventListener("page:scrolled", check);
    requestAnimationFrame(check);
    [120, 400, 900].forEach((ms) => timers.push(setTimeout(check, ms)));

    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [ref, inView];
}
