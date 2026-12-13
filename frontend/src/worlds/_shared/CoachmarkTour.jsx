// Reusable coachmark tour card for the 3D worlds. Driven by a steps array; knows nothing
// about three.js. The owner supplies `anchorRef` (a mutable { x, y, on } in screen pixels,
// refreshed every frame by whoever projects the 3D anchor) and the card positions itself
// with transforms in its own rAF loop: no React re-render per frame.
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import "./coachmark.css";

const MARGIN = 16;
const TOP_CHROME = 56;
const BOTTOM_BAR = 64;
const DEFAULT_GAP = 34;
const SHEET_BELOW = 640;

// Chooses the side with the most free room that fits, then clamps inside the safe area.
function place(ax, ay, w, h, vw, vh, GAP) {
  const minX = MARGIN;
  const maxX = Math.max(minX, vw - MARGIN - w);
  const minY = TOP_CHROME + 8;
  const maxY = Math.max(minY, vh - BOTTOM_BAR - 8 - h);
  const c = [
    { x: ax + GAP, y: ay - h / 2, room: (vw - MARGIN - ax - GAP) / w },
    { x: ax - GAP - w, y: ay - h / 2, room: (ax - GAP - MARGIN) / w },
    { x: ax - w / 2, y: ay + GAP, room: (vh - BOTTOM_BAR - 8 - ay - GAP) / h },
    { x: ax - w / 2, y: ay - GAP - h, room: (ay - GAP - minY) / h },
  ];
  let best = c[0];
  for (const k of c) if ((k.room >= 1 && best.room < 1) || (k.room >= 1 === best.room >= 1 && k.room > best.room)) best = k;
  return { x: Math.min(maxX, Math.max(minX, best.x)), y: Math.min(maxY, Math.max(minY, best.y)) };
}

export function CoachmarkTour({
  steps,
  index,
  mode = "tour", // "tour" (Back / Next / dots) or "single" (one card, with a link to the full tour)
  open = true, // false while the camera is moving: the card fades out, then back in
  anchorRef = null,
  labels,
  onNext,
  onBack,
  onGoto,
  onClose,
  onFullTour,
  restoreFocusRef,
  children,
  testId = "coachmark",
  sheetBelow = SHEET_BELOW, // viewport width under which the card becomes a bottom sheet
  gap = DEFAULT_GAP, // distance between the anchor and the card (larger when the target is big on screen)
}) {
  const card = useRef(null);
  const line = useRef(null);
  const dot = useRef(null);
  const primary = useRef(null);
  const titleId = useId();
  const step = steps[index];
  const total = steps.length;
  const last = index === total - 1;
  const tour = mode === "tour";

  // position loop (transform only)
  useLayoutEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = card.current;
      if (!el) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const sheet = vw < sheetBelow;
      el.classList.toggle("is-sheet", sheet);
      const a = anchorRef && anchorRef.current;
      const on = !!(a && a.on && a.x > -40 && a.x < vw + 40 && a.y > -40 && a.y < vh + 40);
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      let x;
      let y;
      if (sheet) {
        el.style.transform = "";
        const r = el.getBoundingClientRect();
        x = r.left;
        y = r.top;
      } else {
        if (on) ({ x, y } = place(a.x, a.y, w, h, vw, vh, gap));
        else {
          // no anchor, or it is off-screen / behind the camera: centre the card
          x = (vw - w) / 2;
          y = Math.max(TOP_CHROME + 8, Math.min(vh - BOTTOM_BAR - 8 - h, TOP_CHROME + 24));
        }
        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      }
      // connector: from the nearest point of the card edge to the anchor
      const show = on && !(a.x >= x && a.x <= x + w && a.y >= y && a.y <= y + h);
      const l = line.current;
      const d = dot.current;
      if (l && d) {
        l.style.opacity = d.style.opacity = show ? 1 : 0;
        if (show) {
          l.setAttribute("x1", Math.min(x + w, Math.max(x, a.x)));
          l.setAttribute("y1", Math.min(y + h, Math.max(y, a.y)));
          l.setAttribute("x2", a.x);
          l.setAttribute("y2", a.y);
          d.setAttribute("cx", a.x);
          d.setAttribute("cy", a.y);
        }
      }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [anchorRef, sheetBelow, gap]);

  // focus moves to the card when it opens / changes step, and goes back to the opener on close
  useEffect(() => {
    if (open && primary.current) primary.current.focus({ preventScroll: true });
  }, [open, index]);
  useEffect(() => {
    const back = restoreFocusRef;
    return () => {
      if (back && back.current && document.contains(back.current)) back.current.focus({ preventScroll: true });
    };
  }, [restoreFocusRef]);

  // keyboard: arrows, Home / End, Escape (capture phase, so the page's own Esc does not also fire)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      } else if (tour && e.key === "ArrowRight") onNext();
      else if (tour && e.key === "ArrowLeft") onBack();
      else if (tour && e.key === "Home") onGoto(0);
      else if (tour && e.key === "End") onGoto(total - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [tour, total, onNext, onBack, onGoto, onClose]);

  return (
    <div className={`cm-layer ${open ? "is-open" : ""}`} data-testid={`${testId}-layer`}>
      <svg className="cm-connector" aria-hidden="true">
        <line ref={line} />
        <circle ref={dot} r="4" />
      </svg>
      <div ref={card} className="cm-card" role="dialog" aria-modal="false" aria-labelledby={titleId} data-testid={`${testId}-card`}>
        <div className="cm-scroll">
          <div className="cm-head">
            <span className="cm-step" data-testid={`${testId}-step`}>
              {tour ? labels.step(index + 1, total) : step.short}
            </span>
            <button type="button" className="cm-close" onClick={onClose} aria-label={tour ? labels.skip : labels.close} data-testid={`${testId}-close`}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <h2 id={titleId} className="cm-title" data-testid={`${testId}-title`}>
            {step.title}
          </h2>
          <p className="cm-body" data-testid={`${testId}-body`}>
            {step.body}
          </p>
          {children}
          {tour && (
            <div className="cm-dots" role="group" aria-label={labels.step(index + 1, total)}>
              {steps.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={`cm-dot ${i === index ? "is-current" : ""}`}
                  aria-label={labels.goTo(i + 1, s.short)}
                  aria-current={i === index ? "step" : undefined}
                  onClick={() => onGoto(i)}
                  data-testid={`${testId}-dot-${i + 1}`}
                >
                  <span />
                </button>
              ))}
            </div>
          )}
        </div>
        {tour ? (
          <div className="cm-actions">
            <button type="button" className="cm-text" onClick={onClose} data-testid={`${testId}-skip`}>
              {labels.skip}
            </button>
            <span className="cm-spacer" />
            <button type="button" className="cm-btn" onClick={onBack} disabled={index === 0} data-testid={`${testId}-back`}>
              <ArrowLeft size={14} aria-hidden="true" />
              {labels.back}
            </button>
            <button ref={primary} type="button" className="cm-btn cm-btn-primary" onClick={onNext} data-testid={`${testId}-next`}>
              {last ? labels.finish : labels.next}
              {!last && <ArrowRight size={14} aria-hidden="true" />}
            </button>
          </div>
        ) : (
          <div className="cm-actions">
            <button ref={primary} type="button" className="cm-text cm-text-accent" onClick={onFullTour} data-testid={`${testId}-full-tour`}>
              {labels.fullTour}
            </button>
          </div>
        )}
      </div>
      <p className="cm-live" aria-live="polite" data-testid={`${testId}-live`}>
        {tour ? `${labels.step(index + 1, total)}: ${step.short}, ${step.title}` : `${step.short}: ${step.title}`}
      </p>
    </div>
  );
}
