import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getLenis } from "@/lib/smoothScroll";
import { SEMAAI_WORLD } from "@/constants/testIds";
import { hasWebGL, pickTier } from "@/worlds/_shared/quality";
import { semaaiWorldContent as content } from "@/worlds/semaai/semaaiWorldContent";
import "@/worlds/semaai/semaai.css";

// three.js lives only in this lazy chunk, never in the homepage bundle
const SemaaiWorld = lazy(() => import("@/worlds/semaai/SemaaiWorld"));

export default function SemaaiWorldPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const debug = params.get("debug") === "1";
  const tierName = useMemo(() => pickTier(params), [params]);
  const webgl = useMemo(hasWebGL, []);

  useEffect(() => {
    document.title = content.pageTitle;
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
    <main className="semaai-world" data-lenis-prevent data-testid={SEMAAI_WORLD.page}>
      {webgl ? (
        <Suspense fallback={null}>
          <SemaaiWorld tierName={tierName} debug={debug} onReady={() => setReady(true)} />
        </Suspense>
      ) : (
        <p className="semaai-nogl" data-testid={SEMAAI_WORLD.noWebgl}>
          This 3D world needs WebGL, which is not available in this browser.
        </p>
      )}

      {webgl && (
        <div className={`semaai-loader ${ready ? "is-done" : ""}`} aria-hidden={ready} data-testid={SEMAAI_WORLD.loader}>
          <span className="semaai-loader-bar" />
          <span className="semaai-loader-text">{content.loader}</span>
        </div>
      )}

      <header className="semaai-chrome">
        <button type="button" className="semaai-back" onClick={() => navigate("/#companies")} data-testid={SEMAAI_WORLD.back}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back</span>
        </button>
        <p className="semaai-label" data-testid={SEMAAI_WORLD.label}>
          {content.label}
        </p>
      </header>
    </main>
  );
}
