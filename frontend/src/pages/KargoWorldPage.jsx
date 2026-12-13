import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getLenis } from "@/lib/smoothScroll";
import { KARGO_WORLD } from "@/constants/testIds";
import { hasWebGL, pickTier, prefersReducedMotion } from "@/worlds/_shared/quality";
import { kargoWorldContent as content } from "@/worlds/kargo/kargoWorldContent";
import "@/worlds/kargo/kargo.css";

// three.js lives only in this lazy chunk, never in the homepage bundle
const KargoWorld = lazy(() => import("@/worlds/kargo/KargoWorld"));

const LOWER = { high: "medium", medium: "low" };

export default function KargoWorldPage() {
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const debug = params.get("debug") === "1";
  const forcedTier = ["high", "medium", "low"].includes(params.get("tier"));
  const webgl = useMemo(hasWebGL, []);
  const reduced = useMemo(prefersReducedMotion, []);
  const [tierName, setTierName] = useState(() => pickTier(params));
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // exit: the scene fades to black, then back to the companies section
  const exit = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => navigate("/#companies"), reduced ? 250 : 420);
  }, [leaving, navigate, reduced]);

  useEffect(() => {
    document.title = content.pageTitle;
    const lenis = getLenis();
    lenis?.stop();
    return () => lenis?.start();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exit]);

  // auto-downgrade one tier when the frame rate stays low; never back up within a session
  const downgrade = useCallback(() => setTierName((t) => LOWER[t] || t), []);

  return (
    <main className={`kargo-world ${leaving ? "is-leaving" : ""}`} data-lenis-prevent data-testid={KARGO_WORLD.page}>
      {webgl ? (
        <Suspense fallback={null}>
          <KargoWorld key={tierName} tierName={tierName} tierLocked={forcedTier} debug={debug} onReady={() => setReady(true)} onDowngrade={downgrade} />
        </Suspense>
      ) : (
        <p className="kargo-nogl" data-testid={KARGO_WORLD.noWebgl}>
          {content.noWebgl}
        </p>
      )}

      {webgl && (
        <div className={`kargo-loader ${ready ? "is-done" : ""}`} aria-hidden={ready} data-testid={KARGO_WORLD.loader}>
          <span className="kargo-loader-bar" />
          <span className="kargo-loader-text">{content.loader}</span>
        </div>
      )}

      <header className="kargo-chrome">
        <button type="button" className="kargo-back" onClick={exit} aria-label={content.back} data-testid={KARGO_WORLD.back}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{content.back}</span>
        </button>
        <p className="kargo-label" data-testid={KARGO_WORLD.label}>
          {content.label}
        </p>
      </header>
      <div className="kargo-fade" aria-hidden="true" />
    </main>
  );
}
