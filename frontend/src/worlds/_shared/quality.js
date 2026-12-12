// Shared by every 3D world page: WebGL detection and the quality tier pick.
export const hasWebGL = () => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) {
    return false;
  }
};

// ?tier=high|medium|low forces a tier; otherwise touch / narrow screens get "low".
export const pickTier = (params) => {
  const forced = params.get("tier");
  if (["high", "medium", "low"].includes(forced)) return forced;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  return coarse || window.innerWidth < 768 ? "low" : "high";
};

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
