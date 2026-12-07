import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { getLenis } from "@/lib/smoothScroll";

/**
 * On page change: jump to the #hash target if there is one (e.g. /#companies
 * from the About page), otherwise start at the top. Same-page hash clicks are
 * left to Lenis' own smooth anchor handling.
 *
 * After the jump it fires a `page:scrolled` event so scroll-reveal sections
 * re-check visibility immediately (no extra scroll needed).
 */
const jumpTo = (hash) => {
  const lenis = getLenis();
  const el = hash ? document.querySelector(hash) : null;
  if (lenis) {
    lenis.resize(); // new page = new height; refresh Lenis' scroll limit first
    lenis.scrollTo(el || 0, { immediate: true, force: true });
  } else if (el) {
    el.scrollIntoView();
  } else {
    window.scrollTo(0, 0);
  }
  window.dispatchEvent(new Event("page:scrolled"));
  return el;
};

const ScrollManager = () => {
  const { pathname, hash } = useLocation();
  const prevPath = useRef(pathname);

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  useEffect(() => {
    const changedPage = prevPath.current !== pathname;
    prevPath.current = pathname;
    if (!changedPage) return undefined;

    getLenis()?.start();
    const timers = [];
    timers.push(
      setTimeout(() => {
        jumpTo(hash);
      }, 30)
    );
    // late layout (fonts / images) can shift the target: correct once more
    if (hash) {
      timers.push(
        setTimeout(() => {
          const el = document.querySelector(hash);
          if (el && Math.abs(el.getBoundingClientRect().top) > 2) jumpTo(hash);
          else window.dispatchEvent(new Event("page:scrolled"));
        }, 350)
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [pathname, hash]);

  return null;
};

export default ScrollManager;
