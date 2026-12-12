// Still-image version of the Semaai world: the default on phones and with reduced motion.
// No three.js here. The same 7 coachmark stops run over the reference stills, cropped toward
// each zone, plus a 3-card "Restock the kiosk" sequence and the plain-text article.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CoachmarkTour } from "../../_shared/CoachmarkTour";
import { SEMAAI_WORLD as T } from "@/constants/testIds";
import { semaaiWorldContent as content } from "../semaaiWorldContent";
import { TOUR_STOPS } from "./tourConfig";
import { BottomBar, ImpactChips, CaseStudyPill, InfoDrawer } from "./Chrome";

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
  const [seq, setSeq] = useState(null); // index into the restock still cards
  const [info, setInfo] = useState(false);
  const [seen, setSeen] = useState(() => !!ls.get("semaaiTourSeen"));
  const ring = useRef(null);
  const tourBtn = useRef(null);
  const anchor = useMemo(() => ({ current: { x: 0, y: 0, on: false } }), []);
  const cards = content.tryIt.stillCards;

  const view = stop != null ? { image: TOUR_STOPS[stop].mobileImage, focus: TOUR_STOPS[stop].mobileFocus, mark: stop !== 0 && TOUR_STOPS[stop].mobileFocus[2] > 1 } : seq != null ? { image: cards[seq].image, focus: cards[seq].focus, mark: false } : { image: "s1", focus: [50, 50, 1], mark: false };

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
    ls.set("semaaiTourSeen");
  }, []);
  const next = useCallback(() => setStop((s) => (s == null ? s : s + 1 >= TOUR_STOPS.length ? (end(), null) : s + 1)), [end]);
  const back = useCallback(() => setStop((s) => (s == null ? s : Math.max(0, s - 1))), []);

  useEffect(() => {
    if (seq == null && !info) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setSeq(null);
      setInfo(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [seq, info]);

  return (
    <div className="semaai-still" data-testid={T.still}>
      <div className="semaai-still-frame">
        {Object.entries(content.images).map(([key, img]) => {
          const on = key === view.image;
          const [x, y, z] = on ? view.focus : [50, 50, 1];
          return (
            <img
              key={key}
              className={`semaai-still-img ${on ? "is-on" : ""}`}
              src={img.src}
              alt={on ? img.alt : ""}
              aria-hidden={!on}
              loading={key === "s1" ? "eager" : "lazy"}
              fetchPriority={key === "s1" ? "high" : "auto"}
              style={{ transformOrigin: `${x}% ${y}%`, transform: `scale(${z})` }}
              data-testid={`${T.stillImage}-${key}`}
            />
          );
        })}
        <span ref={ring} className={`semaai-still-ring ${view.mark ? "is-on" : ""}`} style={{ left: `${view.focus[0]}%`, top: `${view.focus[1]}%` }} aria-hidden="true" />
      </div>

      {loadLabel && (
        <div className="semaai-top-right">
          <button type="button" className="semaai-btn" onClick={onLoad3d} data-testid={T.load3d}>
            {loadLabel}
          </button>
        </div>
      )}

      {stop == null && seq == null && (
        <div className="semaai-still-actions">
          <button ref={tourBtn} type="button" className="semaai-btn semaai-btn-accent" onClick={() => setStop(0)} data-testid={T.tourButton}>
            {seen ? content.tour.replay : content.tour.take}
          </button>
          <button type="button" className="semaai-btn" onClick={() => setSeq(0)} data-testid={T.stillRestock}>
            {content.tryIt.restock}
          </button>
        </div>
      )}

      {seq != null && (
        <div className="semaai-seq" role="dialog" aria-modal="false" aria-label={content.tryIt.restock} data-testid={T.stillSeq}>
          <p className="cm-step">{content.tour.step(seq + 1, cards.length)}</p>
          <p className="semaai-seq-text" aria-live="polite">
            {cards[seq].text}
          </p>
          <div className="cm-actions">
            <span className="cm-spacer" />
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => setSeq(seq + 1 >= cards.length ? null : seq + 1)} data-testid={T.stillSeqNext}>
              {seq + 1 >= cards.length ? content.tryIt.done : content.tour.next}
            </button>
          </div>
        </div>
      )}

      {stop != null && (
        <CoachmarkTour
          steps={TOUR_STOPS}
          index={stop}
          mode="tour"
          open
          anchorRef={anchor}
          labels={content.tour}
          onNext={next}
          onBack={back}
          onGoto={setStop}
          onClose={end}
          restoreFocusRef={tourBtn}
          testId="semaai-coachmark"
        >
          {TOUR_STOPS[stop].showImpact && (
            <div className="semaai-impact">
              <ImpactChips />
              <CaseStudyPill />
            </div>
          )}
        </CoachmarkTour>
      )}

      <BottomBar onInfo={() => setInfo((v) => !v)} onReadText={onReadText} />
      <InfoDrawer open={info} onClose={() => setInfo(false)} />
    </div>
  );
}

// "Read as text" / ?plain=1: the seven stops as a normal accessible article, no 3D.
export function PlainArticle({ onBack }) {
  const d = content.drawer;
  return (
    <article className="semaai-plain" data-testid={T.plain}>
      <h1>{content.plain.title}</h1>
      <p className="semaai-plain-intro">{content.plain.intro}</p>
      <ol>
        {content.stops.map((s) => (
          <li key={s.id}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </li>
        ))}
      </ol>
      <p>{content.roleLine}</p>
      <ImpactChips />
      <p>
        <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer">
          {d.source}
        </a>
      </p>
      <button type="button" className="semaai-btn semaai-btn-accent" onClick={onBack} data-testid={T.plainBack}>
        {content.controls.backTo3d}
      </button>
    </article>
  );
}
