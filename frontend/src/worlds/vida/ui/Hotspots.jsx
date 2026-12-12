// HTML layer over the canvas: five hotspot pins, the info card and the guided tour.
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ChevronLeft, ChevronRight, IdCard, Play, ScanFace, Smartphone, X } from "lucide-react";
import { VIDA_WORLD } from "@/constants/testIds";
import { vidaWorldContent as content } from "../vidaWorldContent";
import { HOTSPOT_POSES, TOUR_STEP_MS } from "./hotspotPoses";

const v = new THREE.Vector3();
const STEP_ICONS = { id: IdCard, liveness: ScanFace, device: Smartphone };

// Lives inside the Canvas: keeps the HTML pins glued to their world positions.
export const PinProjector = ({ pinEls }) => {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useFrame(() => {
    content.hotspots.forEach((h, i) => {
      const el = pinEls.current[i];
      if (!el) return;
      v.fromArray(HOTSPOT_POSES[h.id].pin).project(camera);
      const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
      el.dataset.off = off ? "1" : "0";
      if (off) return;
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    });
  });
  return null;
};

export const HotspotLayer = ({ active, tour, moving, debug, pinEls, onOpen, onClose, onStep, onStartTour }) => {
  const cardRef = useRef(null);
  const returnFocus = useRef(null);
  const open = active != null;
  const total = content.hotspots.length;
  const spot = open ? content.hotspots[active] : null;

  // move focus into the card when it opens, give it back when it closes
  useEffect(() => {
    if (open) {
      returnFocus.current = document.activeElement;
      cardRef.current?.focus({ preventScroll: true });
      return undefined;
    }
    const el = returnFocus.current;
    returnFocus.current = null;
    if (el && el.isConnected) el.focus({ preventScroll: true });
    return undefined;
  }, [open]);

  // keep Tab inside the card while it is open
  const trapTab = (e) => {
    if (e.key !== "Tab") return;
    const items = cardRef.current.querySelectorAll("button:not([disabled])");
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === cardRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="vida-ui">
      <div className={`vida-pins ${moving ? "is-moving" : ""}`} data-testid={VIDA_WORLD.pins}>
        {content.hotspots.map((h, i) => (
          <button
            key={h.id}
            type="button"
            ref={(el) => {
              pinEls.current[i] = el;
            }}
            className={`vida-pin ${active === i ? "is-active" : ""} ${open && active !== i ? "is-hidden" : ""}`}
            aria-label={`${h.label}: show info`}
            aria-expanded={active === i}
            onClick={() => onOpen(i)}
            data-testid={`${VIDA_WORLD.pin}-${h.id}`}
          >
            <span className="vida-pin-ring" aria-hidden="true" />
            <span className="vida-pin-tip" aria-hidden="true">
              {h.label}
            </span>
          </button>
        ))}
      </div>

      {open && (
        <section
          ref={cardRef}
          className="vida-card"
          role="dialog"
          aria-modal="false"
          aria-labelledby="vida-card-title"
          tabIndex={-1}
          onKeyDown={trapTab}
          data-testid={VIDA_WORLD.card}
        >
          <div className="vida-card-top">
            <span className="vida-card-step" data-testid={VIDA_WORLD.cardStep}>
              {active + 1} / {total}
            </span>
            {debug && spot.draftNote && (
              <span className="vida-card-draft" data-testid={VIDA_WORLD.cardDraft}>
                {spot.draftNote}
              </span>
            )}
            <button
              type="button"
              className="vida-icon-btn"
              onClick={onClose}
              aria-label={tour ? content.tour.stop : content.tour.close}
              data-testid={VIDA_WORLD.cardClose}
            >
              <X size={18} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          <div aria-live="polite">
            <h2 id="vida-card-title" className="vida-card-title" data-testid={VIDA_WORLD.cardTitle}>
              {spot.label}
            </h2>
            <p className="vida-card-body" data-testid={VIDA_WORLD.cardBody}>
              {spot.body}
            </p>
            {spot.steps && (
              <ul className="vida-card-steps" data-testid={`${VIDA_WORLD.card}-steps`}>
                {spot.steps.map((st) => {
                  const Icon = STEP_ICONS[st.icon];
                  return (
                    <li key={st.icon} className="vida-card-chip" data-testid={`${VIDA_WORLD.card}-step-${st.icon}`}>
                      {Icon && <Icon size={15} strokeWidth={2} aria-hidden="true" />}
                      {st.label}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {tour && (
            <div className="vida-tour" data-testid={VIDA_WORLD.tourControls}>
              <span className="vida-tour-track" aria-hidden="true">
                <span key={active} className="vida-tour-fill" style={{ animationDuration: `${TOUR_STEP_MS}ms` }} />
              </span>
              <div className="vida-tour-btns">
                <button
                  type="button"
                  className="vida-btn"
                  onClick={() => onStep(-1)}
                  disabled={active === 0}
                  data-testid={VIDA_WORLD.tourPrev}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  {content.tour.prev}
                </button>
                <button type="button" className="vida-btn is-primary" onClick={() => onStep(1)} data-testid={VIDA_WORLD.tourNext}>
                  {active === total - 1 ? content.tour.finish : content.tour.next}
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        className={`vida-btn vida-tour-start ${tour ? "is-hidden" : ""} ${open ? "is-card-open" : ""}`}
        onClick={onStartTour}
        data-testid={VIDA_WORLD.tourStart}
      >
        <Play size={14} aria-hidden="true" />
        {content.tour.start}
      </button>
    </div>
  );
};
