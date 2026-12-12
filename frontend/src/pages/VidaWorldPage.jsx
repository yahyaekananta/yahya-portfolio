import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getLenis } from "@/lib/smoothScroll";
import { VIDA_WORLD } from "@/constants/testIds";
import { vidaWorldContent } from "@/worlds/vida/vidaWorldContent";
import "@/worlds/vida/vida.css";

// three.js lives only in this lazy chunk, never in the homepage bundle
const VidaWorld = lazy(() => import("@/worlds/vida/VidaWorld"));

const hasWebGL = () => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) {
    return false;
  }
};

const pickTier = (params) => {
  const forced = params.get("tier");
  if (["high", "medium", "low"].includes(forced)) return forced;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  return coarse || window.innerWidth < 768 ? "low" : "high";
};

export default function VidaWorldPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const debug = params.get("debug") === "1";
  const tierName = useMemo(() => pickTier(params), [params]);
  const webgl = useMemo(hasWebGL, []);

  useEffect(() => {
    document.title = "VIDA, The Trust Gate — Yahya Ekananta";
    const lenis = getLenis();
    lenis?.stop();
    const onKey = (e) => {
      if (e.key === "Escape") navigate("/#companies");
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lenis?.start();
    };
  }, [navigate]);

  return (
    <main className="vida-world" data-lenis-prevent data-testid={VIDA_WORLD.page}>
      {webgl ? (
        <Suspense fallback={null}>
          <VidaWorld tierName={tierName} debug={debug} onReady={() => setReady(true)} />
        </Suspense>
      ) : (
        <p className="vida-nogl" data-testid={VIDA_WORLD.noWebgl}>
          This 3D world needs WebGL, which is not available in this browser.
        </p>
      )}

      {webgl && (
        <div className={`vida-loader ${ready ? "is-done" : ""}`} aria-hidden={ready} data-testid={VIDA_WORLD.loader}>
          <span className="vida-loader-bar" />
          <span className="vida-loader-text">Building the plaza</span>
        </div>
      )}

      <header className="vida-chrome">
        <button type="button" className="vida-back" onClick={() => navigate("/#companies")} data-testid={VIDA_WORLD.back}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back</span>
        </button>
        <p className="vida-label" data-testid={VIDA_WORLD.label}>
          {vidaWorldContent.label}
        </p>
      </header>
    </main>
  );
}
