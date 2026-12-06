import Lenis from "lenis";

// Site-wide smooth (inertia) scrolling + tiny scroll-state helper used by the
// background canvases to skip redraws while the page is moving.

let lenis = null;
let scrolling = false;
let idleTimer = 0;

const markScrolling = () => {
  scrolling = true;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    scrolling = false;
  }, 160);
};

export const isScrolling = () => scrolling;

export const getLenis = () => lenis;

export function initSmoothScroll() {
  window.addEventListener("scroll", markScrolling, { passive: true });

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) {
    lenis = new Lenis({
      autoRaf: true,
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 1,
      anchors: { duration: 1.2 },
    });
  }

  return () => {
    window.removeEventListener("scroll", markScrolling);
    clearTimeout(idleTimer);
    if (lenis) {
      lenis.destroy();
      lenis = null;
    }
  };
}
