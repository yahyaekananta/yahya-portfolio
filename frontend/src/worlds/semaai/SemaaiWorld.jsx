// Semaai world: "The Supply Road". Canvas, lights, camera, simulation driver and the
// Round 2 layers: coachmark tour, pins and zones, click-to-inspect, Try it, sound, tiers.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei/core/OrbitControls";
import { Environment } from "@react-three/drei/core/Environment";
import { Lightformer } from "@react-three/drei/core/Lightformer";
import { EffectComposer, Bloom, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { FX_LAYER } from "../_shared/clay";
import { prefersReducedMotion } from "../_shared/quality";
import { CoachmarkTour } from "../_shared/CoachmarkTour";
import { createSimulation } from "./sim/simulation";
import { L } from "./sim/layout";
import { PAL, TIERS, FIG } from "./palette";
import { buildScene, buildUniverse } from "./scene/buildScene";
import { createDynamics } from "./scene/createDynamics";
import { createBeacons } from "./fx/beacons";
import { Agents } from "./agents/Agents";
import { CAMERA_POSES, MOVE_SECONDS } from "./cameraPoses";
import { TOUR_STOPS, PIN_STOPS, ZONES } from "./ui/tourConfig";
import { TopControls, Welcome, ExploreHint, Pins, InspectTooltip, FigureList, TryItPanel } from "./ui/WorldUI";
import { BottomBar, InfoDrawer, ImpactChips, CaseStudyPill } from "./ui/Chrome";
import { semaaiWorldContent as content } from "./semaaiWorldContent";
import { SEMAAI_WORLD } from "@/constants/testIds";

const FOV = 27;
const DEG = Math.PI / 180;
const TAN = Math.tan((FOV / 2) * DEG);
// direction from the brief's overview pose; the look-at point sits a little low so the diorama is centred on screen
const DIR = new THREE.Vector3(-15, 13.5, 17.5).sub(new THREE.Vector3(0.5, 0.4, 0)).normalize();
const TARGET = new THREE.Vector3(0.5, -1.4, 0);
const AZIMUTH = Math.atan2(DIR.x, DIR.z);
const FOG_AT_36 = 0.009;
// fit the platform width on narrow screens and its height on wide ones
const overviewDistance = (aspect) => Math.max(Math.min(14.6 / (TAN * aspect), 125), 9.5 / TAN);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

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

// Runs first every frame: simulation, dynamics, beacons, render stats and the fps watchdog.
const SimDriver = ({ sim, debug, dynamics, beacons, universe, api, still, tierName, locked, onDowngrade }) => {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const stat = useRef({ fps: 60, calls: 0, tris: 0 });
  const watch = useRef({ t0: 0, frames: 0, low: 0, started: 0 });
  useEffect(() => {
    if (!debug) return undefined;
    gl.info.autoReset = false;
    window.__semaai = { sim, stats: stat.current, three: get, poses: Object.keys(CAMERA_POSES), tier: tierName, ...api };
    return () => {
      gl.info.autoReset = true;
      delete window.__semaai;
    };
  }, [debug, gl, sim, api, get, tierName]);
  useFrame((_, dt) => {
    sim.advance(dt);
    dynamics.update(Math.min(dt, 0.1) * sim.timeScale);
    beacons.update(Math.min(dt, 0.1), still.current);
    universe.material.uniforms.uTime.value = sim.time;
    // real frames per second, one-second windows; below 45 for 2 s -> drop one tier (never back up)
    const now = performance.now();
    const w = watch.current;
    if (!w.started) w.started = w.t0 = now;
    w.frames++;
    if (now - w.t0 >= 1000) {
      const fps = (w.frames * 1000) / (now - w.t0);
      stat.current.fps = fps;
      w.frames = 0;
      w.t0 = now;
      if (now - w.started > 3000 && !locked && tierName !== "low" && document.visibilityState === "visible") {
        w.low = fps < 45 ? w.low + 1 : 0;
        if (w.low >= 2) {
          w.low = -999;
          onDowngrade();
        }
      }
    }
    if (debug) {
      stat.current.calls = gl.info.render.calls;
      stat.current.tris = gl.info.render.triangles;
      gl.info.reset();
    }
  }, -1);
  return null;
};

// pose = null -> Overview (free orbit within limits). Otherwise an eased, slightly arced move
// to a named pose; while a card is open the orbit is limited to +-12 degrees around it.
const CameraRig = ({ pose, shift, reduced, onMoving }) => {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const controls = useRef();
  const st = useRef({ look: TARGET.clone(), tween: null, mounted: false, pose: undefined, since: 0, base: AZIMUTH, active: false, dragging: false, d: 40 });

  const settle = () => {
    const s = st.current;
    const tw = s.tween;
    const c = controls.current;
    camera.position.copy(tw.p1);
    s.look.copy(tw.l1);
    camera.lookAt(s.look);
    if (c) {
      c.target.copy(tw.l1);
      if (tw.free) {
        c.minAzimuthAngle = AZIMUTH - 20 * DEG;
        c.maxAzimuthAngle = AZIMUTH + 20 * DEG;
        c.minPolarAngle = 45 * DEG;
        c.maxPolarAngle = 65 * DEG;
        c.minDistance = s.d * 0.88;
        c.maxDistance = s.d * 1.12;
        c.enableZoom = true;
      } else {
        const off = tw.p1.clone().sub(tw.l1);
        const az = Math.atan2(off.x, off.z);
        const pol = Math.acos(off.y / off.length());
        c.minAzimuthAngle = az - 12 * DEG;
        c.maxAzimuthAngle = az + 12 * DEG;
        c.minPolarAngle = Math.max(0.15, pol - 6 * DEG);
        c.maxPolarAngle = Math.min(1.5, pol + 6 * DEG);
        c.minDistance = 0;
        c.maxDistance = Infinity;
        c.enableZoom = false;
      }
      c.update();
      c.enabled = true;
    }
    s.tween = null;
    s.active = false;
    s.since = performance.now();
    onMoving(false);
  };

  useLayoutEffect(() => {
    const s = st.current;
    const c = controls.current;
    const aspect = size.width / Math.max(1, size.height);
    const d = overviewDistance(aspect);
    s.d = d;
    if (scene.fog) scene.fog.density = FOG_AT_36 * (36 / d);
    if (c) c.enabled = false;
    // narrow screens: the card is a bottom sheet, so the target moves into the upper part of the screen
    if (shift && aspect < 0.8) camera.setViewOffset(size.width, size.height, 0, Math.round(size.height * 0.2), size.width, size.height);
    else if (camera.view) camera.clearViewOffset();

    const p1 = new THREE.Vector3();
    const l1 = new THREE.Vector3();
    if (pose) {
      l1.fromArray(pose.target);
      p1.fromArray(pose.position).sub(l1).multiplyScalar(Math.min(2.2, Math.max(1, 1.45 / aspect))).add(l1);
    } else {
      l1.copy(TARGET);
      p1.copy(TARGET).addScaledVector(DIR, d);
    }
    const first = !s.mounted;
    const resizeOnly = s.mounted && s.pose === pose;
    // entry: the camera dives in slightly while the poster cross-fades to the live scene
    if (first && !reduced && !pose) camera.position.copy(TARGET).addScaledVector(DIR, d * 1.16);
    const dur = reduced || resizeOnly || (first && pose) ? 0 : first ? 1.3 : MOVE_SECONDS;
    s.mounted = true;
    s.pose = pose;
    s.tween = { t: 0, dur, arc: first ? 0 : 1.2, p0: camera.position.clone(), l0: s.look.clone(), p1, l1, free: !pose };
    if (dur === 0) settle();
    else if (!first) onMoving(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, scene, size, pose, shift, reduced]);

  useFrame((_, dt) => {
    const c = controls.current;
    const s = st.current;
    const tw = s.tween;
    if (tw) {
      tw.t = Math.min(1, tw.t + dt / tw.dur); // real time, so a slow device still arrives on schedule
      const k = ease(tw.t);
      camera.position.lerpVectors(tw.p0, tw.p1, k);
      camera.position.y += Math.sin(k * Math.PI) * tw.arc; // slight arc, never cuts through buildings
      s.look.lerpVectors(tw.l0, tw.l1, k);
      camera.lookAt(s.look);
      if (tw.t >= 1) settle();
      return;
    }
    if (!c || s.pose || shift || s.dragging || reduced) return;
    const now = performance.now();
    if (!s.active) {
      if (now - s.since < 2500) return;
      s.active = true;
      s.base = c.getAzimuthalAngle();
      s.t0 = now;
    }
    c.setAzimuthalAngle(s.base + Math.sin((now - s.t0) * 0.00035) * 1.5 * DEG); // slow idle drift
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.5}
      zoomSpeed={0.5}
      onStart={() => {
        st.current.dragging = true;
        st.current.active = false;
      }}
      onEnd={() => {
        st.current.dragging = false;
        st.current.since = performance.now();
      }}
    />
  );
};

// Projects the 3D anchors to screen pixels every frame and moves the HTML overlays with
// transforms (no React re-render per frame).
const Projector = ({ overlay, sim }) => {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const project = (x, y, z, out) => {
      v.set(x, y, z).project(camera);
      out.x = (v.x * 0.5 + 0.5) * size.width;
      out.y = (-v.y * 0.5 + 0.5) * size.height;
      out.on = v.z > -1 && v.z < 1;
    };
    const a = overlay.anchor;
    if (overlay.anchorPos) project(overlay.anchorPos[0], overlay.anchorPos[1], overlay.anchorPos[2], a);
    else a.on = false;
    const tmp = overlay.tmp;
    for (let i = 0; i < PIN_STOPS.length; i++) {
      const el = overlay.pins[i];
      if (!el) continue;
      const p = PIN_STOPS[i].pin;
      project(p[0], p[1], p[2], tmp);
      el.style.transform = `translate3d(${Math.round(tmp.x)}px, ${Math.round(tmp.y)}px, 0)`;
      el.style.visibility = tmp.on ? "" : "hidden";
    }
    const el = overlay.inspectEl;
    const id = overlay.inspect;
    if (el && id != null) {
      if (id === "truck") project(sim.truck.x, 2.15, sim.truck.z, tmp);
      else project(sim.agents[id].x, sim.agents[id].seated ? 2.0 : 1.9 * (FIG / 1.3) + 0.25, sim.agents[id].z, tmp);
      const x = Math.min(size.width - 130, Math.max(130, tmp.x));
      const y = Math.max(96, tmp.y);
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
    }
  });
  return null;
};

// Invisible, slightly oversized hitboxes: one per figure and one for the truck, plus the
// clickable tour zones. They follow the simulation; nothing here is ever rendered.
const Hitboxes = ({ sim, overlay, onInspect, onZone, beacons }) => {
  const figs = useRef([]);
  const truck = useRef();
  useFrame(() => {
    for (let i = 0; i < sim.agents.length; i++) {
      const m = figs.current[i];
      if (m) m.position.set(sim.agents[i].x, sim.agents[i].seated ? 1.2 : 0.95, sim.agents[i].z);
    }
    if (truck.current) {
      truck.current.position.set(sim.truck.x, 0.85, sim.truck.z);
      truck.current.scale.setScalar(sim.truck.scale > 0.5 ? 1 : 0.0001);
    }
  });
  const cursor = (on) => {
    document.body.style.cursor = on ? "pointer" : "";
  };
  useEffect(() => () => cursor(false), []);
  const figProps = (id) => ({
    visible: false,
    userData: { fig: id },
    onClick: (e) => {
      e.stopPropagation();
      if (e.delta > 6) return; // that was an orbit drag, not a click
      onInspect(id);
    },
    onPointerOver: (e) => {
      e.stopPropagation();
      overlay.hover = id;
      cursor(true);
    },
    onPointerOut: () => {
      if (overlay.hover === id) overlay.hover = null;
      cursor(false);
    },
  });
  return (
    <>
      {sim.agents.map((a, i) => (
        <mesh
          key={a.id}
          ref={(m) => {
            figs.current[i] = m;
          }}
          {...figProps(a.id)}
        >
          <boxGeometry args={[0.95, 1.9, 0.95]} />
        </mesh>
      ))}
      <mesh ref={truck} {...figProps("truck")}>
        <boxGeometry args={[3.3, 1.7, 1.7]} />
      </mesh>
      {ZONES.map((z, i) => {
        const index = TOUR_STOPS.findIndex((s) => s.id === z.stop);
        return (
          <mesh
            key={i}
            position={z.pos}
            visible={false}
            onClick={(e) => {
              if (e.delta > 6 || e.intersections.some((h) => h.object.userData.fig != null)) return;
              e.stopPropagation();
              onZone(index);
            }}
            onPointerOver={() => {
              beacons.setHover(TOUR_STOPS[index].beacon);
              cursor(true);
            }}
            onPointerOut={() => {
              beacons.setHover(null);
              cursor(false);
            }}
          >
            <boxGeometry args={z.size} />
          </mesh>
        );
      })}
    </>
  );
};

// Golden hour: cool dusk sky, one warm key from the upper left-front, a cool fill and a thin warm rim.
const Lights = ({ sim, tier, reduced }) => {
  const shop = useRef();
  useFrame(() => {
    if (!shop.current || reduced) return;
    const age = sim.time - sim.phone.t;
    const pulse = sim.phone.mode !== "idle" && age < 1.6 ? Math.max(0, Math.sin(age * 7)) * (1 - age / 1.6) : 0;
    shop.current.intensity = 2.2 + pulse * 4;
  });
  return (
    <>
      <Environment resolution={128} frames={1} environmentIntensity={0.4}>
        <Lightformer form="rect" color="#8FA8C8" intensity={0.9} position={[0, 6, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" color="#FFC98A" intensity={2.4} position={[-6, 3, 5]} scale={[6, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#FFB454" intensity={1.0} position={[6, 2, -6]} scale={[5, 2, 1]} target={[0, 0, 0]} />
      </Environment>
      <hemisphereLight args={["#8FA8C8", "#4A3A22", 0.35]} />
      <directionalLight
        color="#FFC98A"
        intensity={2.5}
        position={[-14, 12, 8]}
        castShadow={tier.shadows}
        shadow-mapSize={[tier.shadowMap, tier.shadowMap]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
        shadow-radius={4}
      />
      <directionalLight color="#7F97C4" intensity={0.4} position={[12, 8, 10]} />
      <directionalLight color="#FFB070" intensity={0.7} position={[8, 7, -14]} />
      <pointLight ref={shop} color={PAL.amber} intensity={2.2} distance={5.5} decay={2} position={[3.2, 2.25, -2.7]} />
    </>
  );
};

const DebugOverlay = () => {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const v = window.__semaai;
  if (!v) return null;
  const { sim, stats } = v;
  const tr = sim.truck;
  const held = Object.entries(sim.res).filter(([, id]) => id != null);
  return (
    <div className="semaai-debug" data-testid={SEMAAI_WORLD.debug}>
      <div>
        tier {v.tier} · fps {stats.fps.toFixed(0)} · draw calls {stats.calls} · tris {stats.tris} · t {sim.time.toFixed(1)}s · x{sim.timeScale.toFixed(2)}
      </div>
      <div>
        loops {sim.stats.loops} · needs {sim.needs.map((n) => `${n.typeName}@P${n.plot + 1} (${n.events[n.events.length - 1]})`).join(", ") || "none"} · shelf {[0, 1, 2].map((c) => sim.shelfCount(c)).join("/")} · truck {tr.state} x{tr.x.toFixed(1)} v{tr.speed.toFixed(1)}
      </div>
      <div>plots {sim.plots.map((p) => p.state).join(" · ")} · watchdog {sim.stats.watchdog} · separations {sim.stats.separations}</div>
      <div>reservations {held.map(([k, id]) => `${k}:${sim.agents[id].name}`).join(" · ") || "none"}</div>
      <table>
        <tbody>
          {sim.agents.map((a) => (
            <tr key={a.id}>
              <td>{a.name}</td>
              <td>{a.state}</td>
              <td>{a.pose}</td>
              <td>
                {a.x.toFixed(1)}, {a.z.toFixed(1)}
              </td>
              <td>{a.carry ? a.carry.item || `crate ${a.carry.crate}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default function SemaaiWorld({ tierName = "high", tierLocked = false, debug = false, autoTour = false, onReady, onDowngrade, onReadText }) {
  const tier = TIERS[tierName] || TIERS.high;
  const reduced = useMemo(prefersReducedMotion, []);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const debugPose = debug && CAMERA_POSES[params.get("pose")] ? params.get("pose") : null;

  const sim = useMemo(() => {
    const s = createSimulation({ seed: 20250215, lite: !!tier.lite });
    // debug only: ?t=<seconds> fast-forwards the simulation before the first frame
    const skip = debug ? Math.min(1800, Number(params.get("t")) || 0) : 0;
    for (let i = 0; i < skip * 60; i++) s.tick();
    return s;
  }, [debug, params, tier.lite]);
  const scene = useMemo(() => buildScene(), []);
  const universe = useMemo(() => buildUniverse(tier.dust), [tier.dust]);
  const dynamics = useMemo(() => createDynamics(sim, scene, tier, reduced), [sim, scene, tier, reduced]);
  const beacons = useMemo(() => createBeacons(), []);
  useEffect(() => dynamics.attach(), [dynamics]);

  // ---- UI state ----
  const [stop, setStop] = useState(null); // index into TOUR_STOPS, or null
  const [mode, setMode] = useState("tour"); // "tour" | "single"
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [panel, setPanel] = useState(null); // "try" | "info" | null
  const [inspect, setInspect] = useState(null);
  const [tourSeen, setTourSeen] = useState(() => !!ls.get("semaaiTourSeen"));
  const [welcome, setWelcome] = useState(() => !autoTour && !ls.get("semaaiTourSeen"));
  const [hint, setHint] = useState(false);
  const [hidden, setHidden] = useState(() => document.visibilityState !== "visible");
  const [poseOverride, setPoseOverride] = useState(debugPose);

  const overlay = useRef({ anchor: { x: 0, y: 0, on: false }, anchorPos: null, pins: [], inspectEl: null, inspect: null, hover: null, tmp: { x: 0, y: 0, on: false } }).current;
  const anchorRef = useMemo(() => ({ current: overlay.anchor }), [overlay]);
  const tourBtn = useRef(null);
  const infoBtn = useRef(null);
  const opener = useRef(null);
  const soundRef = useRef(null);
  const still = useRef(reduced);
  const api = useMemo(() => ({ setPose: setPoseOverride, setStop }), []);

  const cur = stop == null ? null : TOUR_STOPS[stop];
  const poseName = cur ? cur.cameraPose : poseOverride || "overview";
  const pose = CAMERA_POSES[poseName] || null;

  // the active stop drives the anchor, the beacon and the director hint
  useEffect(() => {
    overlay.anchorPos = cur ? cur.anchor : null;
    beacons.set(cur ? cur.beacon : null);
    if (cur && cur.hint) sim.director.hint(cur.hint);
  }, [cur, overlay, beacons, sim]);

  useEffect(() => {
    overlay.inspect = inspect;
    beacons.setInspect(() => {
      const id = overlay.inspect != null ? overlay.inspect : overlay.hover;
      if (id == null) return null;
      if (id === "truck") return sim.truck.scale > 0.5 ? { x: sim.truck.x, z: sim.truck.z, r: 3.6, r2: 2.2 } : null;
      return { x: sim.agents[id].x, z: sim.agents[id].z, r: 1.0 };
    });
  }, [inspect, overlay, beacons, sim]);

  useEffect(() => {
    sim.timeScaleTarget = paused ? 0 : 1;
    still.current = reduced || paused; // beacons hold still while the scene is paused
  }, [paused, sim, reduced]);

  // stop rendering while the tab is hidden
  useEffect(() => {
    const onVis = () => setHidden(document.visibilityState !== "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(
    () => () => {
      if (soundRef.current) soundRef.current.dispose();
    },
    []
  );

  const goTo = useCallback(
    (i) => {
      const next = CAMERA_POSES[TOUR_STOPS[i].cameraPose] || null;
      if (next !== pose && !reduced) setMoving(true); // hide the card before the camera starts
      setStop(i);
    },
    [pose, reduced]
  );

  const endTour = useCallback(() => {
    if (pose && !reduced) setMoving(true);
    setStop(null);
    if (mode === "tour") {
      setTourSeen(true);
      ls.set("semaaiTourSeen");
      if (!ls.get("semaaiHintSeen")) {
        ls.set("semaaiHintSeen");
        setHint(true);
      }
    }
  }, [mode, pose, reduced]);

  // the free-explore hint fades after 6 s and never returns
  useEffect(() => {
    if (!hint) return undefined;
    const id = setTimeout(() => setHint(false), 6000);
    return () => clearTimeout(id);
  }, [hint]);

  const startTour = useCallback(() => {
    opener.current = tourBtn.current;
    setWelcome(false);
    setInspect(null);
    setPanel(null);
    setMode("tour");
    goTo(0);
  }, [goTo]);

  const openSingle = useCallback(
    (i) => {
      setInspect(null);
      if (stop != null && mode === "tour") {
        goTo(i); // during the tour a zone click jumps to its step
        return;
      }
      opener.current = tourBtn.current; // pins hide while a card is open, so focus returns to the tour button
      setMode("single");
      goTo(i);
    },
    [stop, mode, goTo]
  );

  const next = useCallback(() => {
    if (stop == null) return;
    if (soundRef.current) soundRef.current.chime("next");
    if (stop >= TOUR_STOPS.length - 1) endTour();
    else goTo(stop + 1);
  }, [stop, goTo, endTour]);
  const back = useCallback(() => {
    if (stop == null || stop === 0) return;
    if (soundRef.current) soundRef.current.chime("back");
    goTo(stop - 1);
  }, [stop, goTo]);

  // ?tour=1 starts the tour (for review). Otherwise it never autostarts.
  useEffect(() => {
    if (autoTour) startTour();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Esc closes the topmost overlay first (capture phase: the page's "Esc = back" comes last)
  useEffect(() => {
    if (stop != null || (inspect == null && !panel && !welcome)) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (inspect != null) setInspect(null);
      else if (panel) setPanel(null);
      else setWelcome(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [stop, inspect, panel, welcome]);

  const toggleSound = async () => {
    const on = !sound;
    setSound(on);
    if (on && !soundRef.current) {
      // nothing audio-related is loaded before this first click
      const mod = await import("./audio/sound");
      soundRef.current = mod.createSound(sim);
    }
    if (soundRef.current) soundRef.current.setOn(on);
  };

  const dismissWelcome = () => {
    setWelcome(false);
    setTourSeen(true);
    ls.set("semaaiTourSeen");
  };

  const cardOpen = cur != null && !moving;
  const pinsOn = cur == null && !moving && !panel;

  return (
    <div className="semaai-stage">
      <div className="semaai-canvas" role="img" aria-label={content.sceneLabel} data-testid={SEMAAI_WORLD.canvas}>
        <Canvas
          shadows={tier.shadows ? "soft" : false}
          flat={tier.bloom /* with the composer active, tone mapping happens once, in the composer */}
          dpr={[1, tier.dpr]}
          frameloop={hidden ? "never" : "always"}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          camera={{ fov: FOV, near: 1, far: 400, position: [-17, 15, 20] }}
          onPointerMissed={() => setInspect(null)}
          onCreated={({ gl, camera }) => {
            if (!tier.bloom) gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            camera.layers.enable(FX_LAYER);
            requestAnimationFrame(() => {
              if (tier.ripples && !reduced) scene.grass.ripple(L.phone.x, -1, sim.time); // the contour lines ripple once on entry
              if (onReady) onReady();
            });
          }}
        >
          <color attach="background" args={[PAL.bg]} />
          <fogExp2 attach="fog" args={[PAL.bg, FOG_AT_36]} />
          <SimDriver sim={sim} debug={debug} dynamics={dynamics} beacons={beacons} universe={universe} api={api} still={still} tierName={tierName} locked={tierLocked} onDowngrade={onDowngrade} />
          <CameraRig pose={pose} shift={cur != null} reduced={reduced} onMoving={setMoving} />
          <Projector overlay={overlay} sim={sim} />
          <Lights sim={sim} tier={tier} reduced={reduced} />
          <primitive object={universe.group} />
          <primitive object={scene.root} />
          <primitive object={dynamics.root} />
          <primitive object={beacons.root} />
          <Agents sim={sim} tier={tier} />
          <Hitboxes sim={sim} overlay={overlay} beacons={beacons} onInspect={(id) => setInspect((v) => (v === id ? null : id))} onZone={openSingle} />
          {tier.bloom && (
            <EffectComposer multisampling={4}>
              <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.15} intensity={0.5} radius={0.65} />
              <Vignette offset={0.25} darkness={0.6} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Canvas>
      </div>

      <Pins stops={PIN_STOPS} visible={pinsOn} overlay={overlay} onOpen={openSingle} />
      <InspectTooltip sim={sim} target={inspect} overlay={overlay} onClose={() => setInspect(null)} />
      <FigureList sim={sim} onInspect={setInspect} />

      <TopControls
        sound={sound}
        onSound={toggleSound}
        paused={paused}
        onPause={() => setPaused((v) => !v)}
        onTryIt={() => setPanel((p) => (p === "try" ? null : "try"))}
        tryOpen={panel === "try"}
        onTour={startTour}
        tourLabel={tourSeen ? content.tour.replay : content.tour.take}
        tourRef={tourBtn}
      >
        {welcome && cur == null && <Welcome onStart={startTour} onDismiss={dismissWelcome} />}
      </TopControls>

      <TryItPanel sim={sim} open={panel === "try"} onClose={() => setPanel(null)} />
      <InfoDrawer open={panel === "info"} onClose={() => setPanel(null)} />
      <ExploreHint show={hint} />

      {cur != null && (
        <CoachmarkTour
          steps={TOUR_STOPS}
          index={stop}
          mode={mode}
          open={cardOpen}
          anchorRef={anchorRef}
          labels={content.tour}
          onNext={next}
          onBack={back}
          onGoto={goTo}
          onClose={endTour}
          onFullTour={startTour}
          restoreFocusRef={opener}
          testId="semaai-coachmark"
        >
          {cur.showImpact && (
            <div className="semaai-impact">
              <ImpactChips />
              <CaseStudyPill />
            </div>
          )}
        </CoachmarkTour>
      )}

      <BottomBar infoRef={infoBtn} onInfo={() => setPanel((p) => (p === "info" ? null : "info"))} onReadText={onReadText} />
      {debug && <DebugOverlay />}
    </div>
  );
}
