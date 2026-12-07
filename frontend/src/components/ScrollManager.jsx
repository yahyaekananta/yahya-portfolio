import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { getLenis } from "@/lib/smoothScroll";

/**
 * On page change: jump to the #hash target if there is one (e.g. /#companies
 * from the About page), otherwise start at the top. Same-page hash clicks are
 * left to Lenis' own smooth anchor handling.
 */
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

    const lenis = getLenis();
    lenis?.start();
    const t = setTimeout(() => {
      const el = hash ? document.querySelector(hash) : null;
      if (el) {
        if (lenis) lenis.scrollTo(el, { immediate: true, force: true });
        else el.scrollIntoView();
      } else if (lenis) {
        lenis.scrollTo(0, { immediate: true, force: true });
      } else {
        window.scrollTo(0, 0);
      }
    }, 30);
    return () => clearTimeout(t);
  }, [pathname, hash]);

  return null;
};

export default ScrollManager;
