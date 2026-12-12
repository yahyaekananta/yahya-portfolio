// HTML overlays of the live Semaai world: top-right controls, pins, the inspect tooltip,
// the Try it panel (Restock the kiosk + Pay later), the welcome coachmark and the hint.
import { useEffect, useRef, useState } from "react";
import { Bug, Check, Droplets, Pause, Play, Sprout, Volume2, VolumeX, X } from "lucide-react";
import { SEMAAI_WORLD as T } from "@/constants/testIds";
import { semaaiWorldContent as content, describeAgent } from "../semaaiWorldContent";

const C = content.controls;

export const TopControls = ({ sound, onSound, paused, onPause, onTryIt, tryOpen, onTour, tourLabel, tourRef, children }) => (
  <div className="semaai-top-right" data-testid={T.topControls}>
    <button type="button" className="semaai-icon-btn" onClick={onSound} aria-pressed={sound} aria-label={sound ? C.soundOff : C.soundOn} data-testid={T.soundToggle}>
      {sound ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
    </button>
    <button type="button" className="semaai-icon-btn" onClick={onPause} aria-pressed={paused} aria-label={paused ? C.play : C.pause} data-testid={T.pauseToggle}>
      {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
    </button>
    <button type="button" className="semaai-btn" onClick={onTryIt} aria-expanded={tryOpen} data-testid={T.tryItButton}>
      {C.tryIt}
    </button>
    <span className="semaai-tour-wrap">
      <button ref={tourRef} type="button" className="semaai-btn semaai-btn-accent" onClick={onTour} data-testid={T.tourButton}>
        {tourLabel}
      </button>
      {children}
    </span>
  </div>
);

// First visit only: a small coachmark next to the tour button. The tour never autostarts.
export const Welcome = ({ onStart, onDismiss }) => (
  <div className="semaai-welcome" role="dialog" aria-modal="false" aria-label={content.tour.welcome} data-testid={T.welcome}>
    <p>{content.tour.welcome}</p>
    <div className="semaai-welcome-actions">
      <button type="button" className="semaai-link" onClick={onDismiss} data-testid={T.welcomeDismiss}>
        {content.tour.welcomeNotNow}
      </button>
      <button type="button" className="semaai-btn semaai-btn-accent" onClick={onStart} data-testid={T.welcomeStart}>
        {content.tour.welcomeStart}
      </button>
    </div>
  </div>
);

export const ExploreHint = ({ show }) => (
  <p className={`semaai-hint ${show ? "is-on" : ""}`} role="status" data-testid={T.hint}>
    {show ? content.tour.exploreHint : ""}
  </p>
);

// Small pulsing pins over each tour zone. Positioned every frame by the in-canvas projector.
export const Pins = ({ stops, visible, overlay, onOpen }) => (
  <div className={`semaai-pins ${visible ? "is-on" : ""}`} data-testid={T.pins}>
    {stops.map((s, i) => (
      <button
        key={s.id}
        ref={(el) => {
          overlay.pins[i] = el;
        }}
        type="button"
        className="semaai-pin"
        tabIndex={visible ? 0 : -1}
        aria-label={content.tour.pin(s.short)}
        onClick={() => onOpen(s.index)}
        data-testid={`${T.pin}-${s.id}`}
      >
        <span />
      </button>
    ))}
  </div>
);

const figureName = (sim, a) => {
  if (a === "truck") return content.roles.truck;
  const same = sim.agents.filter((x) => x.kind === a.kind);
  return content.figureNames[a.kind](same.indexOf(a) + 1);
};

// What the clicked figure is doing right now. Follows the figure; the scene keeps running.
export const InspectTooltip = ({ sim, target, overlay, onClose }) => {
  const [, force] = useState(0);
  useEffect(() => {
    if (target == null) return undefined;
    const id = setInterval(() => force((n) => n + 1), 300);
    return () => clearInterval(id);
  }, [target]);
  const a = target == null ? null : target === "truck" ? "truck" : sim.agents[target];
  return (
    <div
      ref={(el) => {
        overlay.inspectEl = el;
      }}
      className={`semaai-inspect ${a ? "is-on" : ""}`}
      role="status"
      data-testid={T.inspect}
    >
      {a && (
        <>
          <span className="semaai-inspect-role" data-testid={T.inspectRole}>
            {a === "truck" ? content.roles.truck : content.roles[a.kind]}
          </span>
          <span className="semaai-inspect-doing" data-testid={T.inspectDoing}>
            {describeAgent(sim, a)}
          </span>
          <button type="button" className="semaai-inspect-close" onClick={onClose} aria-label={content.tour.close} data-testid={T.inspectClose}>
            <X size={12} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
};

// Keyboard path to the same inspect tooltips: an off-screen list that appears on focus.
export const FigureList = ({ sim, onInspect }) => (
  <ul className="semaai-figures" aria-label="People and vehicles in the scene" data-testid={T.figureList}>
    {[...sim.agents, "truck"].map((a) => (
      <li key={a === "truck" ? "truck" : a.id}>
        <button type="button" onClick={() => onInspect(a === "truck" ? "truck" : a.id)} aria-label={figureName(sim, a)} data-testid={`${T.figure}-${a === "truck" ? "truck" : a.id}`}>
          {figureName(sim, a)}
        </button>
      </li>
    ))}
  </ul>
);

const NEED_ICON = { pest: Bug, soil: Droplets, seed: Sprout };
const STEP_EVENTS = ["CONSULT", "CHECK_APP", "ORDER", "DEPART", "RESTOCK", "RECOVER"];

// "Restock the kiosk" (runs the whole loop, with a live stepper read from sim events)
// and the "Pay later" switch.
export const TryItPanel = ({ sim, open, onClose }) => {
  const t = content.tryIt;
  const [payLater, setPayLater] = useState(sim.payLater);
  const [run, setRun] = useState(null); // { need, busy }
  const [, force] = useState(0);
  const first = useRef(null);

  useEffect(() => {
    if (open && first.current) first.current.focus({ preventScroll: true });
  }, [open]);

  // poll the tracked need (4 times a second is plenty for a stepper)
  useEffect(() => {
    if (!run) return undefined;
    const id = setInterval(() => {
      if (!run.need && sim.needs.length) setRun((r) => (r && !r.need ? { ...r, need: sim.needs[sim.needs.length - 1] } : r));
      force((n) => n + 1);
    }, 250);
    return () => clearInterval(id);
  }, [run, sim]);

  const start = (type) => {
    if (sim.director.trigger(type)) setRun({ need: null, busy: false });
    else setRun({ need: sim.needs[0] || null, busy: true }); // already running: follow that one
  };

  const need = run && run.need;
  const ev = need ? need.events : [];
  const done = (i) => ev.includes(STEP_EVENTS[i]);
  const skipped = (i) => need && need.direct && i >= 2 && i <= 4;
  const current = STEP_EVENTS.findIndex((_, i) => !done(i) && !skipped(i));
  const finished = need && need.done;

  return (
    <section className={`semaai-panel ${open ? "is-open" : ""}`} aria-hidden={!open} aria-label={t.title} data-testid={T.tryPanel}>
      <div className="semaai-drawer-head">
        <h2 className="semaai-h">{t.restock}</h2>
        <button type="button" className="semaai-icon-btn" onClick={onClose} aria-label={content.tour.close} tabIndex={open ? 0 : -1} data-testid={T.tryClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <p className="semaai-panel-intro">{t.restockIntro}</p>
      <div className="semaai-needs">
        {t.needs.map((n, i) => {
          const Icon = NEED_ICON[n.type];
          return (
            <button key={n.type} ref={i === 0 ? first : null} type="button" className="semaai-need" onClick={() => start(n.type)} tabIndex={open ? 0 : -1} disabled={!!run && !finished} data-testid={`${T.tryNeed}-${n.type}`}>
              <Icon size={18} aria-hidden="true" />
              <span>{n.label}</span>
            </button>
          );
        })}
      </div>
      {run && run.busy && (
        <p className="semaai-busy" role="status" data-testid={T.tryBusy}>
          {t.busy}
        </p>
      )}
      {run && (
        <ol className="semaai-stepper" aria-live="polite" data-testid={T.tryStepper}>
          {t.steps.map((label, i) => (
            <li key={label} className={done(i) ? "is-done" : skipped(i) ? "is-skipped" : i === current ? "is-current" : ""} data-testid={`${T.tryStep}-${i + 1}`}>
              <span className="semaai-stepper-dot">{done(i) && <Check size={11} aria-hidden="true" />}</span>
              {label}
            </li>
          ))}
        </ol>
      )}
      {need && need.direct && <p className="semaai-note">{t.inStock}</p>}
      {run && (
        <button type="button" className="semaai-btn" onClick={() => setRun(null)} tabIndex={open ? 0 : -1} data-testid={T.tryDone}>
          {t.done}
        </button>
      )}
      <div className="semaai-switch-row">
        <button
          type="button"
          role="switch"
          aria-checked={payLater}
          className={`semaai-switch ${payLater ? "is-on" : ""}`}
          tabIndex={open ? 0 : -1}
          onClick={() => {
            sim.payLater = !payLater;
            setPayLater(!payLater);
          }}
          data-testid={T.payLater}
        >
          <span />
        </button>
        <div>
          <p className="semaai-switch-label">{t.payLater}</p>
          <p className="semaai-note">{t.payLaterCaption}</p>
        </div>
      </div>
    </section>
  );
};
