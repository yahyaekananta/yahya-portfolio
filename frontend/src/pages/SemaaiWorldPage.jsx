import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getLenis } from "@/lib/smoothScroll";
import { SEMAAI_WORLD } from "@/constants/testIds";
import { hasWebGL, pickTier, prefersReducedMotion } from "@/worlds/_shared/quality";
import { semaaiWorldContent as content } from "@/worlds/semaai/semaaiWorldContent";
import { StillTour, PlainArticle } from "@/worlds/semaai/ui/StillTour";
import "@/worlds/semaai/semaai.css";

// three.js lives only in this lazy chunk, never in the homepage bundle
const SemaaiWorld = lazy(() => import("@/worlds/semaai/SemaaiWorld"));

const LOWER = { high: "medium", medium: "low" };

export default function SemaaiWorldPage() {
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const debug = params.get("debug") === "1";
  const forcedTier = ["high", "medium", "low"].includes(params.get("tier"));
  const webgl = useMemo(hasWebGL, []);
  const reduced = useMemo(prefersReducedMotion, []);
  const mobile = useMemo(() => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768, []);

  // "3d" (live world), "still" (image + coachmark tour: phones, reduced motion, no WebGL) or "plain" (text)
  const [mode, setMode] = useState(() => {
    if (params.get("plain") === "1") return "plain";
    if (!webgl) return "still";
    if ((mobile || reduced) && !forcedTier) return "still";
    return "3d";
  });
  const [tierName, setTierName] = useState(() => (mobile && !forcedTier ? "low" : pickTier(params)));
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [notice, setNotice] = useState(false);

  // exit: the scene fades to black, then history takes us back to the companies section
  const exit = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => navigate("/#companies"), reduced || mobile ? 250 : 420);
  }, [leaving, navigate, reduced, mobile]);

  useEffect(() => {
    document.title = content.pageTitle;
    const lenis = getLenis();
    lenis?.stop();
    return () => lenis?.start();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") exit(); // overlays and the tour catch Esc first, in the capture phase
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exit]);

  // auto-downgrade one tier when the frame rate stays low; never back up within a session
  const downgrade = useCallback(() => {
    setTierName((t) => LOWER[t] || t);
    setNotice(true);
    setTimeout(() => setNotice(false), 5000);
  }, []);

  const showPoster = mode === "3d" && !ready;

  return (
    <main className={`semaai-world ${leaving ? "is-leaving" : ""}`} data-lenis-prevent data-testid={SEMAAI_WORLD.page}>
      {mode === "3d" && (
        <Suspense fallback={null}>
          <SemaaiWorld
            key={tierName}
            tierName={tierName}
            tierLocked={forcedTier}
            debug={debug}
            autoTour={params.get("tour") === "1"}
            onReady={() => setReady(true)}
            onDowngrade={downgrade}
            onReadText={() => setMode("plain")}
          />
        </Suspense>
      )}

      {mode === "still" && (
        <StillTour
          autoTour={params.get("tour") === "1"}
          loadLabel={!webgl ? null : reduced && !mobile ? content.controls.playAnimation : content.controls.load3d}
          onLoad3d={() => setMode("3d")}
          onReadText={() => setMode("plain")}
        />
      )}

      {mode === "plain" && <PlainArticle onBack={() => setMode(webgl && !mobile && !reduced ? "3d" : "still")} />}

      {/* poster first (the LCP element), cross-faded to the live scene once the first frame is drawn */}
      {mode === "3d" && (
        <div className={`semaai-loader ${showPoster ? "" : "is-done"}`} aria-hidden={!showPoster} onClick={() => setReady(true)} data-testid={SEMAAI_WORLD.loader}>
          <img className="semaai-poster" src={content.images.s1.src} alt="" fetchPriority="high" data-testid={SEMAAI_WORLD.poster} />
          <span className="semaai-loader-bar" />
          <span className="semaai-loader-text">{content.loader}</span>
        </div>
      )}

      <header className="semaai-chrome">
        <button type="button" className="semaai-back" onClick={exit} aria-label={content.controls.back} data-testid={SEMAAI_WORLD.back}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{content.controls.back}</span>
        </button>
        <p className="semaai-label" data-testid={SEMAAI_WORLD.label}>
          {content.label}
        </p>
      </header>

      <p className={`semaai-notice ${notice ? "is-on" : ""}`} role="status" data-testid={SEMAAI_WORLD.notice}>
        {notice ? content.controls.lowerQuality : ""}
      </p>
      <div className="semaai-fade" aria-hidden="true" />
    </main>
  );
}
