// HTML overlays of the live Kargo world: top-right controls, the bottom tour pill, the
// welcome coachmark, pins, the inspect tooltip with its shipment card, and Try it
// ("Match the cargo" and "Track a shipment"). Anything that follows a 3D object is moved
// by the in-canvas projector through refs (no React re-render per frame).
import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Check, Package, Pause, Play, Snowflake, Volume2, VolumeX, Wand2, X } from "lucide-react";
import { KARGO_WORLD as T } from "@/constants/testIds";
import { kargoWorldContent as content, describeAgent, describeTruck, trackStep } from "../kargoWorldContent";
import { L } from "../sim/layout";

const C = content.controls;
const TRY = content.tryIt;
const LOAD_ICON = { pallet: Package, container_load: Box, chilled: Snowflake };
const LOAD_TYPES = ["pallet", "container_load", "chilled"];

export const truckName = (sim, t) => {
  const same = sim.trucks.filter((x) => x.variant === t.variant);
  return content.figureName(content.truckNames[t.variant], same.length > 1 ? same.indexOf(t) + 1 : 0);
};
const agentName = (sim, a) => {
  const same = sim.agents.filter((x) => x.kind === a.kind);
  return content.figureName(content.roles[a.kind], same.length > 1 ? same.indexOf(a) + 1 : 0);
};

export const TopControls = ({ sound, onSound, paused, onPause, onTour, tourLabel, tourRef, children }) => (
  <div className="kargo-top-right" data-testid={T.topControls}>
    <button type="button" className="kargo-icon-btn" onClick={onSound} aria-pressed={sound} aria-label={sound ? C.soundOff : C.soundOn} data-testid={T.soundToggle}>
      {sound ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
    </button>
    <button type="button" className="kargo-icon-btn" onClick={onPause} aria-pressed={paused} aria-label={paused ? C.play : C.pause} data-testid={T.pauseToggle}>
      {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
    </button>
    <span className="kargo-tour-wrap">
      <button ref={tourRef} type="button" className="kargo-btn kargo-btn-accent" onClick={onTour} data-testid={T.tourButton}>
        {tourLabel}
      </button>
      {children}
    </span>
  </div>
);

// Bottom-centre pill: fades out (150 ms) while any card, coachmark or panel is open.
export const TourPill = ({ show, tourLabel, onTour, onTryIt }) => (
  <div className={`kargo-tour-pill ${show ? "is-on" : ""}`} aria-hidden={!show} data-testid={T.tourPill}>
    <button type="button" className="kargo-btn kargo-btn-accent" onClick={onTour} tabIndex={show ? 0 : -1} data-testid={`${T.tourPill}-tour`}>
      {tourLabel}
    </button>
    <button type="button" className="kargo-btn" onClick={onTryIt} tabIndex={show ? 0 : -1} data-testid={T.tryItButton}>
      {C.tryIt}
    </button>
  </div>
);

// First visit only: a small coachmark next to the tour button. The tour never autostarts.
export const Welcome = ({ onStart, onDismiss }) => (
  <div className="kargo-welcome" role="dialog" aria-modal="false" aria-label={content.tour.welcome} data-testid={T.welcome}>
    <p>{content.tour.welcome}</p>
    <div className="kargo-welcome-actions">
      <button type="button" className="kargo-link" onClick={onDismiss} data-testid={T.welcomeDismiss}>
        {content.tour.welcomeNotNow}
      </button>
      <button type="button" className="kargo-btn kargo-btn-accent" onClick={onStart} data-testid={T.welcomeStart}>
        {content.tour.welcomeStart}
      </button>
    </div>
  </div>
);

// Small pulsing pins over each tour zone.
export const Pins = ({ stops, visible, overlay, onOpen }) => (
  <div className={`kargo-pins ${visible ? "is-on" : ""}`} data-testid={T.pins}>
    {stops.map((s, i) => (
      <button
        key={s.id}
        ref={(el) => {
          overlay.pins[i] = el;
        }}
        type="button"
        className="kargo-pin"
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

// The 5-step status track: Matched, Loading, On the road, Arrived, Delivered.
export const StatusTrack = ({ step, testId }) => (
  <ol className="kargo-track" data-testid={testId}>
    {content.statusTrack.map((label, i) => (
      <li key={label} className={i < step ? "is-done" : i === step ? "is-current" : ""} aria-current={i === step ? "step" : undefined}>
        <span className="kargo-track-dot" />
        {label}
      </li>
    ))}
  </ol>
);

// What the clicked truck or figure is doing right now. Follows it; the scene keeps running.
// target: "t<index>" for a truck, "a<index>" for a figure.
export const InspectTooltip = ({ sim, target, overlay, onClose }) => {
  const [, force] = useState(0);
  useEffect(() => {
    if (target == null) return undefined;
    const id = setInterval(() => force((n) => n + 1), 300);
    return () => clearInterval(id);
  }, [target]);
  const truck = target && target[0] === "t" ? sim.trucks[+target.slice(1)] : null;
  const agent = target && target[0] === "a" ? sim.agents[+target.slice(1)] : null;
  return (
    <div
      ref={(el) => {
        overlay.inspectEl = el;
      }}
      className={`kargo-inspect ${target ? "is-on" : ""} ${truck ? "is-truck" : ""}`}
      role="status"
      data-testid={T.inspect}
    >
      {(truck || agent) && (
        <>
          <span className="kargo-inspect-role" data-testid={T.inspectRole}>
            {truck ? `${content.truckNames[truck.variant]} · ${content.bodyTypes[truck.variant]}` : content.roles[agent.kind]}
          </span>
          <span className="kargo-inspect-doing" data-testid={T.inspectDoing}>
            {truck ? describeTruck(truck) : describeAgent(sim, agent)}
          </span>
          {truck && <StatusTrack step={trackStep(truck.job)} testId={T.inspectTrack} />}
          {truck && truck.variant === "ev" && (
            <span className="kargo-charge" role="img" aria-label={content.charge} data-testid={T.inspectCharge}>
              <span style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, truck.charge / 100))})` }} />
            </span>
          )}
          <button type="button" className="kargo-inspect-close" onClick={onClose} aria-label={content.tour.close} data-testid={T.inspectClose}>
            <X size={12} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
};

// Keyboard path to the same tooltips: an off-screen list that appears on focus.
export const FigureList = ({ sim, onInspect }) => (
  <ul className="kargo-figures" aria-label={content.inspectList} data-testid={T.figureList}>
    {sim.trucks.map((t) => (
      <li key={`t${t.id}`}>
        <button type="button" onClick={() => onInspect(`t${t.id}`)} data-testid={`${T.figure}-t${t.id}`}>
          {truckName(sim, t)}
        </button>
      </li>
    ))}
    {sim.agents.map((a) => (
      <li key={`a${a.id}`}>
        <button type="button" onClick={() => onInspect(`a${a.id}`)} data-testid={`${T.figure}-a${a.id}`}>
          {agentName(sim, a)}
        </button>
      </li>
    ))}
  </ul>
);

const PanelHead = ({ title, onClose, open = true }) => (
  <div className="kargo-drawer-head">
    <h2 className="kargo-h">{title}</h2>
    <button type="button" className="kargo-icon-btn" onClick={onClose} aria-label={content.tour.close} tabIndex={open ? 0 : -1} data-testid={T.tryClose}>
      <X size={16} aria-hidden="true" />
    </button>
  </div>
);

// The Try it chooser: two things to try.
export const TryChooser = ({ onMatch, onTrack, onClose }) => {
  const first = useRef(null);
  useEffect(() => {
    if (first.current) first.current.focus({ preventScroll: true });
  }, []);
  return (
    <section className="kargo-panel is-open" aria-label={TRY.title} data-testid={T.tryPanel}>
      <PanelHead title={TRY.title} onClose={onClose} />
      <p className="kargo-panel-intro">{TRY.choose}</p>
      <div className="kargo-choices">
        <button ref={first} type="button" className="kargo-choice" onClick={onMatch} data-testid={T.tryMatch}>
          <strong>{TRY.match}</strong>
          <span>{TRY.matchIntro}</span>
        </button>
        <button type="button" className="kargo-choice" onClick={onTrack} data-testid={T.tryTrack}>
          <strong>{TRY.track}</strong>
          <span>{TRY.trackIntro}</span>
        </button>
      </div>
    </section>
  );
};

const STEP_EVENTS = ["ORDER", "MATCH", "LOAD", "DEPART", "EPOD", "INVOICE"];

// Live progress of one visitor job, read from the simulation events.
const JobProgress = ({ sim, run, index }) => {
  const job = run.req.job;
  const done = job ? STEP_EVENTS.filter((e) => job.events.includes(e)).length : 0;
  const label = run.req.status === "failed" ? TRY.failed : !job ? TRY.queued : TRY.steps[Math.max(0, done - 1)];
  const cur = Math.max(0, done - 1);
  return (
    <li className="kargo-run" data-testid={`${T.matchStepper}-${index + 1}`}>
      <p className="kargo-run-title">
        {TRY.loads[run.type]} <span aria-hidden="true">→</span> <span className="kargo-sr">to</span> {truckName(sim, sim.trucks[run.truck])}
      </p>
      <ol className="kargo-stepper">
        {TRY.steps.map((s, i) => (
          <li key={s} className={i < done ? "is-done" : ""} aria-current={job && i === cur ? "step" : undefined} data-testid={`${T.matchStep}-${index + 1}-${i + 1}`}>
            <span className="kargo-stepper-dot">{i < done && <Check size={11} aria-hidden="true" />}</span>
            <span className="kargo-sr">{s}</span>
          </li>
        ))}
      </ol>
      <p className="kargo-run-label" data-testid={`${T.matchStepper}-${index + 1}-label`}>
        {label}
      </p>
    </li>
  );
};

// "Match the cargo": drag a load onto a truck (desktop), or pick a load and then a truck
// (touch and keyboard). `game` is the bridge to the 3D side (drag ghost, load hitboxes).
export const MatchPanel = ({ sim, overlay, game, onClose }) => {
  const [loads, setLoads] = useState([]); // [{ type, unit, x, z, y }]
  const [selected, setSelected] = useState(null); // cargo type
  const [runs, setRuns] = useState([]); // [{ type, truck, req }]
  const [why, setWhy] = useState(null);
  const [, force] = useState(0);
  const first = useRef(null);
  const state = useRef({ loads: [], runs: [], selected: null });
  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

  // which loads are on offer: one of each type that is still waiting in the yard
  const refresh = useCallback(() => {
    const used = state.current.runs.map((r) => r.type);
    const next = LOAD_TYPES.filter((type) => !used.includes(type))
      .map((type) => {
        const prev = state.current.loads.find((l) => l.type === type);
        const ok = (u) => u && u.state === "YARD" && u.job == null && u.type === type;
        const u = prev && ok(sim.units[prev.unit]) ? sim.units[prev.unit] : sim.units.find(ok);
        if (!u) return null;
        const sl = L.slots[u.slot];
        return { type, unit: u.id, x: sl.x, z: sl.z, y: L.terraceH };
      })
      .filter(Boolean);
    const same = next.length === state.current.loads.length && next.every((l, i) => l.unit === state.current.loads[i].unit);
    state.current.loads = next;
    game.loads = next;
    if (!same) setLoads(next);
  }, [sim, game]);

  const taken = () => state.current.runs.filter((r) => r.req.status !== "failed" && !(r.req.job && r.req.job.events.includes("PARKED"))).map((r) => r.truck);

  const select = useCallback(
    (type) => {
      state.current.selected = type;
      game.selected = type;
      setSelected(type);
      if (type) setWhy(null);
    },
    [game]
  );

  // drop or pick: a fitting truck starts the job; anything else explains why, in words
  const assign = useCallback(
    (type, truckId) => {
      select(null);
      if (truckId == null) return false;
      const load = state.current.loads.find((l) => l.type === type);
      if (!load) {
        setWhy(TRY.why.gone);
        return false;
      }
      const f = sim.fitFor(type, taken())[truckId];
      if (f.fit === "no") {
        setWhy(f.reason === "type" ? TRY.why[type] : TRY.why[f.reason]);
        return false;
      }
      const req = sim.director.request({ type, unit: load.unit, truck: truckId });
      state.current.runs = [...state.current.runs, { type, truck: truckId, req }];
      setRuns(state.current.runs);
      refresh();
      return true;
    },
    [sim, select, refresh]
  );

  const autoMatch = () => {
    select(null);
    setWhy(null);
    // the loads with the fewest options choose first, so every load gets a truck
    for (const type of ["chilled", "container_load", "pallet"]) {
      if (!state.current.loads.some((l) => l.type === type)) continue;
      const fit = sim.fitFor(type, taken());
      const best = fit.findIndex((f) => f.fit === "best");
      if (best >= 0) assign(type, best);
    }
  };

  useEffect(() => {
    sim.director.hold = true; // no random jobs while the visitor plays
    game.active = true;
    game.onPick = (type) => select(type);
    game.onDrop = (type, truckId) => assign(type, truckId);
    refresh();
    const id = setInterval(() => {
      refresh();
      force((n) => n + 1);
    }, 300);
    if (first.current) first.current.focus({ preventScroll: true });
    return () => {
      clearInterval(id);
      sim.director.hold = false;
      game.active = false;
      game.selected = null;
      game.loads = [];
    };
  }, [sim, game, refresh, select, assign]);

  const fits = selected ? sim.fitFor(selected, taken()) : null;

  return (
    <>
      <section className="kargo-panel is-open" aria-label={TRY.match} data-testid={T.tryPanel}>
        <PanelHead title={TRY.match} onClose={onClose} />
        <p className="kargo-panel-intro">{coarse ? TRY.matchIntroTouch : `${TRY.matchIntro} ${TRY.matchIntroTouch}`}</p>
        <ul className="kargo-loads">
          {LOAD_TYPES.map((type, i) => {
            const Icon = LOAD_ICON[type];
            const there = loads.some((l) => l.type === type);
            return (
              <li key={type}>
                <button
                  ref={i === 0 ? first : null}
                  type="button"
                  className={`kargo-load ${selected === type ? "is-on" : ""}`}
                  aria-pressed={selected === type}
                  aria-label={TRY.pickLoad(TRY.loads[type])}
                  disabled={!there}
                  onClick={() => select(selected === type ? null : type)}
                  data-testid={`${T.matchLoad}-${type}`}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>
                    <strong>{TRY.loads[type]}</strong>
                    <em>{TRY.needs[type]}</em>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="kargo-why" role="status" data-testid={T.matchWhy}>
          {selected ? TRY.selected(TRY.loads[selected]) : why || ""}
        </p>
        {runs.length > 0 && (
          <ul className="kargo-runs" aria-live="polite" data-testid={T.matchStepper}>
            {runs.map((r, i) => (
              <JobProgress key={i} sim={sim} run={r} index={i} />
            ))}
          </ul>
        )}
        <div className="kargo-panel-actions">
          <button type="button" className="kargo-btn" onClick={autoMatch} disabled={!loads.length} data-testid={T.matchAuto}>
            <Wand2 size={14} aria-hidden="true" />
            {TRY.auto}
          </button>
          <button type="button" className="kargo-btn kargo-btn-accent" onClick={onClose} data-testid={T.matchDone}>
            {TRY.done}
          </button>
        </div>
      </section>

      {/* fit labels over every truck while a load is picked up: words, never scores */}
      <div className={`kargo-fits ${selected ? "is-on" : ""}`}>
        {sim.trucks.map((t, i) => {
          const f = fits ? fits[i].fit : "no";
          return (
            <button
              key={t.id}
              ref={(el) => {
                overlay.fitEls[i] = el;
              }}
              type="button"
              className={`kargo-fit is-${f}`}
              data-truck={t.id}
              tabIndex={selected ? 0 : -1}
              aria-label={TRY.pickTruck(truckName(sim, t), TRY.fit[f])}
              onClick={() => selected && assign(selected, t.id)}
              data-testid={`${T.matchTruck}-${t.id}`}
            >
              {TRY.fit[f]}
            </button>
          );
        })}
      </div>
    </>
  );
};

const TRIP = ["DEPARTING", "ON_ROUTE", "GEOFENCE", "DOCKING_RECV"];

// "Track a shipment": the camera follows one truck; its position is mirrored on a mini map.
export const TrackPanel = ({ sim, onFollow, onStop }) => {
  const [job, setJob] = useState(null);
  const [, force] = useState(0);
  const dot = useRef(null);
  const stop = useRef(null);
  const picked = useRef(null);

  useEffect(() => {
    if (stop.current) stop.current.focus({ preventScroll: true });
    const tick = () => {
      if (!picked.current) {
        // the truck that is on the road, else one that is about to be; else ask for a job
        const t = sim.trucks.find((x) => TRIP.includes(x.state) && x.job) || sim.trucks.find((x) => x.job);
        if (t) {
          picked.current = t.job;
          setJob(t.job);
          onFollow(t.id);
        } else sim.director.hint("route");
      }
      const j = picked.current;
      if (j && dot.current) {
        const t = sim.trucks[j.truck];
        dot.current.setAttribute("cx", t.x.toFixed(2));
        dot.current.setAttribute("cy", t.z.toFixed(2));
      }
      force((n) => n + 1);
    };
    tick();
    const id = setInterval(tick, 120);
    return () => clearInterval(id);
  }, [sim, onFollow]);

  const truck = job ? sim.trucks[job.truck] : null;
  const line = (path, from = 0) =>
    path.pts
      .filter((q, i) => q.s >= from && i % 5 === 0)
      .map((q) => `${q.x.toFixed(2)},${q.z.toFixed(2)}`)
      .join(" ");
  const P = sim.paths;

  return (
    <section className="kargo-panel is-open kargo-track-panel" aria-label={TRY.track} data-testid={T.tryPanel}>
      <PanelHead title={TRY.track} onClose={onStop} />
      <p className="kargo-panel-intro">{truck ? `${truckName(sim, truck)}: ${describeTruck(truck)}` : TRY.trackWaiting}</p>
      <svg className="kargo-map" viewBox="-7.4 -7.4 14.8 14.8" role="img" aria-label={TRY.mapLabel} data-testid={T.trackMap}>
        <circle className="kargo-map-base" r="7" />
        {truck && <polyline className="kargo-map-lane" points={line(P.toDock[truck.id])} />}
        <polyline className="kargo-map-route" points={line(P.fromDock[truck ? truck.dock : "B"][truck ? truck.len : 2.7])} />
        <circle className="kargo-map-stop" cx={L.docks[truck ? truck.dock : "B"].rearX + 0.6} cy={L.docks[truck ? truck.dock : "B"].z} r="0.42" />
        <rect className="kargo-map-stop" x={L.recv.rearX - 0.4} y={L.recv.z - 0.4} width="0.8" height="0.8" rx="0.15" />
        <circle ref={dot} className="kargo-map-dot" r="0.5" style={{ visibility: truck ? "visible" : "hidden" }} />
      </svg>
      <StatusTrack step={trackStep(job)} testId={T.trackStatus} />
      <div className="kargo-panel-actions">
        <button ref={stop} type="button" className="kargo-btn kargo-btn-accent" onClick={onStop} data-testid={T.trackStop}>
          {TRY.stopTracking}
        </button>
      </div>
    </section>
  );
};
