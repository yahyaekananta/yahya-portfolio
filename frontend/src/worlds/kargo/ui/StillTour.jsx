// Still-image version of the Kargo world: the default on phones and with reduced motion,
// and the fallback when WebGL is missing. No three.js here. The same 7 coachmark stops run
// over the reference stills, each zoomed toward its focus point with a pulsing ring.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CoachmarkTour } from "../../_shared/CoachmarkTour";
import { KARGO_WORLD as T } from "@/constants/testIds";
import { kargoWorldContent as content } from "../kargoWorldContent";
import { TOUR_STOPS } from "./tourConfig";
import { BottomBar, ImpactChip, CaseStudyPill, InfoDrawer, MyPart, Draft } from "./Chrome";

const ls = {
  get: (k) => {
    try {
      return window.localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set: (k) => {
    try {
      window.localStorage.setItem(k, "1");
    } catch (e) {
      /* private mode */
    }
  },
};

export function StillTour({ loadLabel, onLoad3d, onReadText, autoTour }) {
  const [stop, setStop] = useState(autoTour ? 0 : null);
  const [info, setInfo] = useState(false);
  const [seen, setSeen] = useState(() => !!ls.get("kargoTourSeen"));
  const ring = useRef(null);
  const tourBtn = useRef(null);
  const touch = useRef(null);
  const anchor = useMemo(() => ({ current: { x: 0, y: 0, on: false } }), []);

  const cur = stop != null ? TOUR_STOPS[stop] : null;
  const view = cur ? { image: cur.mobileImage, focus: cur.mobileFocus, mark: cur.mobileFocus[2] > 1 } : { image: "k1", focus: [50, 50, 1], mark: false };

  // the coachmark card points at the CSS ring
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = ring.current;
      if (!el || !view.mark) {
        anchor.current.on = false;
        return;
      }
      const r = el.getBoundingClientRect();
      anchor.current.x = r.left + r.width / 2;
      anchor.current.y = r.top + r.height / 2;
      anchor.current.on = true;
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [anchor, view.mark]);

  const end = useCallback(() => {
    setStop(null);
    setSeen(true);
    ls.set("kargoTourSeen");
  }, []);
  const next = useCallback(() => setStop((s) => (s == null ? s : s + 1 >= TOUR_STOPS.length ? (end(), null) : s + 1)), [end]);
  const back = useCallback(() => setStop((s) => (s == null ? s : Math.max(0, s - 1))), []);

  useEffect(() => {
    if (!info) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setInfo(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [info]);

  // swipe left / right on the picture moves between steps
  const onTouchStart = (e) => {
    const p = e.touches[0];
    touch.current = { x: p.clientX, y: p.clientY };
  };
  const onTouchEnd = (e) => {
    const s = touch.current;
    touch.current = null;
    if (!s || stop == null) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - s.x;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(p.clientY - s.y) * 1.5) return;
    if (dx < 0) next();
    else back();
  };

  return (
    <div className="kargo-still" data-testid={T.still}>
      <div className="kargo-still-frame" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {Object.entries(content.images).map(([key, img]) => {
          const on = key === view.image;
          const [x, y, z] = on ? view.focus : [50, 50, 1];
          return (
            <img
              key={key}
              className={`kargo-still-img ${on ? "is-on" : ""}`}
              src={img.src}
              alt={on ? img.alt : ""}
              aria-hidden={!on}
              loading={key === "k1" ? "eager" : "lazy"}
              fetchPriority={key === "k1" ? "high" : "auto"}
              style={{ transformOrigin: `${x}% ${y}%`, transform: `scale(${z})` }}
              data-testid={`${T.stillImage}-${key}`}
            />
          );
        })}
        <span ref={ring} className={`kargo-still-ring ${view.mark ? "is-on" : ""}`} style={{ left: `${view.focus[0]}%`, top: `${view.focus[1]}%` }} aria-hidden="true" />
      </div>

      {loadLabel && (
        <div className="kargo-top-right">
          <button type="button" className="kargo-btn" onClick={onLoad3d} data-testid={T.load3d}>
            {loadLabel}
          </button>
        </div>
      )}

      {stop == null && (
        <div className="kargo-still-actions">
          <button ref={tourBtn} type="button" className="kargo-btn kargo-btn-accent" onClick={() => setStop(0)} data-testid={T.tourButton}>
            {seen ? content.tour.replay : content.tour.take}
          </button>
        </div>
      )}

      {cur && (
        <CoachmarkTour steps={TOUR_STOPS} index={stop} mode="tour" open anchorRef={anchor} labels={content.tour} onNext={next} onBack={back} onGoto={setStop} onClose={end} restoreFocusRef={tourBtn} sheetBelow={900} testId="kargo-coachmark">
          <MyPart stop={cur} />
        </CoachmarkTour>
      )}

      <BottomBar onInfo={() => setInfo((v) => !v)} onReadText={onReadText} />
      <InfoDrawer open={info} onClose={() => setInfo(false)} />
    </div>
  );
}

// "Read as text" / ?plain=1: the seven stops as a normal accessible article, no 3D at all.
export function PlainArticle({ onBack, backLabel }) {
  const d = content.drawer;
  const last = content.stops[content.stops.length - 1];
  return (
    <article className="kargo-plain" data-testid={T.plain}>
      <img className="kargo-plain-img" src={content.images.k1.src} alt={content.images.k1.alt} />
      <h1>{content.plain.title}</h1>
      <p className="kargo-plain-intro">{content.plain.intro}</p>
      <ol>
        {content.stops.map((s) => (
          <li key={s.id}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </li>
        ))}
      </ol>
      <Draft as="p" text={last.myPart} />
      <Draft as="p" text={content.roleLine} />
      <ImpactChip />
      <p>
        <CaseStudyPill />
      </p>
      <p>
        <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer">
          {d.source}
        </a>
      </p>
      <button type="button" className="kargo-btn kargo-btn-accent" onClick={onBack} data-testid={T.plainBack}>
        {backLabel}
      </button>
    </article>
  );
}
