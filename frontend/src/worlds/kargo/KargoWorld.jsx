// Kargo world: "The Yard". Canvas, studio lighting, camera, simulation driver, and the
// Round 2 layers: coachmark tour, pins and zones, click-to-inspect, Try it (Match the cargo,
// Track a shipment), sound, tiers and the debug overlay.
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
import { PAL, TIERS } from "./palette";
import { buildScene, buildUniverse, unitGeometry } from "./scene/buildScene";
import { createDynamics, groundY } from "./scene/createDynamics";
import { createBeacons } from "./fx/beacons";
import { CAMERA_POSES, MOVE_SECONDS } from "./cameraPoses";
import { TOUR_STOPS, PIN_STOPS, ZONES } from "./ui/tourConfig";
import { TopControls, TourPill, Welcome, Pins, InspectTooltip, FigureList, TryChooser, MatchPanel, TrackPanel } from "./ui/WorldUI";
import { BottomBar, InfoDrawer, MyPart } from "./ui/Chrome";
import { kargoWorldContent as content } from "./kargoWorldContent";
import { KARGO_WORLD } from "@/constants/testIds";

const FOV = 32;
const DEG = Math.PI / 180;
const TAN = Math.tan((FOV / 2) * DEG);
const TARGET = new THREE.Vector3(0, 0.75, 0.2);
const DIR = new THREE.Vector3(9.5, 8.5, 11.5).sub(new THREE.Vector3(0, 0.4, 0.4)).normalize();
const AZIMUTH = Math.atan2(DIR.x, DIR.z);
const FOG = 0.01;
const SHEET_BELOW = 900; // under this width cards and panels are bottom sheets
// the brief's overview distance on wide screens; narrow screens step back until the platform fits
const overviewDistance = (aspect) => Math.min(70, Math.max(22.5, 8.8 / (TAN * aspect)));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const TRIP = ["DEPARTING", "ON_ROUTE", "GEOFENCE", "DOCKING_RECV"];
const TO_DOCK = ["MATCHED", "TO_SHIPPER", "DOCKING", "LOADING"];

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

// Runs first every frame: simulation, dynamics, beacons, the entry draw-on of the route
// lines, render stats and the fps watchdog.
const SimDriver = ({ sim, scene, debug, dynamics, beacons, universe, game, api, still, reduced, tierName, locked, onDowngrade }) => {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const stat = useRef({ fps: 60, calls: 0, tris: 0 });
  const watch = useRef({ t0: 0, frames: 0, low: 0, started: 0 });
  const intro = useRef(reduced ? 1 : 0);
  useEffect(() => {
    if (!debug) return undefined;
    gl.info.autoReset = false;
    window.__kargo = { sim, stats: stat.current, three: get, poses: Object.keys(CAMERA_POSES), tier: tierName, ...api };
    return () => {
      gl.info.autoReset = true;
      delete window.__kargo;
    };
  }, [debug, gl, sim, api, get, tierName]);
  useFrame(({ camera }, dt) => {
    const d = Math.min(dt, 0.1);
    sim.advance(dt);
    dynamics.update(d * sim.timeScale, camera);
    beacons.setMarks(game.active ? game.loads.map((l) => ({ x: l.x, y: l.y, z: l.z, on: game.selected === l.type })) : null);
    beacons.update(d, still.current);
    universe.material.uniforms.uTime.value = sim.time;
    // entry: the amber route lines draw on in sequence
    if (intro.current < 1) {
      intro.current = Math.min(1, intro.current + Math.min(dt, 0.5) / 1.6); // wall clock, so a slow device still finishes the draw-on
      const n = scene.piping.geometry.attributes.position.count;
      scene.piping.geometry.setDrawRange(0, intro.current >= 1 ? Infinity : Math.floor((n * ease(intro.current)) / 3) * 3);
    }
    // real frames per second in one-second windows; below 45 for 2 s drops one tier (never back up)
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

// pose = null: overview (orbit within limits, gentle idle drift). Otherwise an eased, slightly
// arced move to a named pose; while a card is open the orbit is limited to +-12 degrees
// with no zoom. follow = a truck id: a soft follow view behind and above that truck.
const CameraRig = ({ sim, pose, shift, follow, reduced, onMoving }) => {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const controls = useRef();
  const st = useRef({ look: TARGET.clone(), tween: null, mounted: false, pose: undefined, since: 0, base: AZIMUTH, active: false, dragging: false, d: 22, follow: null });
  const want = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), []);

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
        c.minAzimuthAngle = AZIMUTH - 25 * DEG;
        c.maxAzimuthAngle = AZIMUTH + 25 * DEG;
        c.minPolarAngle = 45 * DEG;
        c.maxPolarAngle = 68 * DEG;
        c.minDistance = s.d * 0.5;
        c.maxDistance = s.d * 1.12;
        c.enableZoom = !tw.locked;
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
    if (scene.fog) scene.fog.density = FOG * (22.5 / d);
    if (c) c.enabled = false;
    // narrow screens: the card is a bottom sheet, so the target moves into the upper part of the screen
    if (shift && size.width < SHEET_BELOW) camera.setViewOffset(size.width, size.height, 0, Math.round(size.height * 0.2), size.width, size.height);
    else if (camera.view) camera.clearViewOffset();

    if (follow != null) {
      s.follow = follow;
      s.tween = null;
      return;
    }
    const wasFollowing = s.follow != null;
    s.follow = null;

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
    const resizeOnly = s.mounted && s.pose === pose && !wasFollowing;
    // entry: the camera dives in slightly while the poster cross-fades to the live scene
    if (first && !reduced && !pose) camera.position.copy(TARGET).addScaledVector(DIR, d * 1.14);
    const dur = reduced || resizeOnly || (first && pose) ? 0 : first ? 1.3 : MOVE_SECONDS;
    s.mounted = true;
    s.pose = pose;
    s.tween = { t: 0, dur, arc: first ? 0 : 0.8, p0: camera.position.clone(), l0: s.look.clone(), p1, l1, free: !pose, locked: shift };
    if (dur === 0) settle();
    else if (!first) onMoving(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, scene, size, pose, shift, follow, reduced]);

  useFrame((_, dt) => {
    const c = controls.current;
    const s = st.current;
    if (s.follow != null) {
      // soft follow: behind and above the truck, lerped (no shake)
      const t = sim.trucks[s.follow];
      want.l.set(t.x, 0.7, t.z);
      want.p.set(t.x - Math.sin(t.yaw) * 6.6, 5.4, t.z - Math.cos(t.yaw) * 6.6);
      const k = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 1.6);
      camera.position.lerp(want.p, k);
      s.look.lerp(want.l, reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 3));
      camera.lookAt(s.look);
      return;
    }
    const tw = s.tween;
    if (tw) {
      tw.t = Math.min(1, tw.t + dt / tw.dur); // real time, so a slow device still arrives on schedule
      const k = ease(tw.t);
      camera.position.lerpVectors(tw.p0, tw.p1, k);
      camera.position.y += Math.sin(k * Math.PI) * tw.arc;
      s.look.lerpVectors(tw.l0, tw.l1, k);
      camera.lookAt(s.look);
      if (tw.t >= 1) settle();
      return;
    }
    if (!c || s.pose || shift || s.dragging || reduced) return;
    const now = performance.now();
    if (!s.active) {
      if (now - s.since < 8000) return; // idle for 8 s: start a gentle drift of +-4 degrees
      s.active = true;
      s.base = c.getAzimuthalAngle();
      s.t0 = now;
    }
    c.setAzimuthalAngle(s.base + Math.sin((now - s.t0) * 0.00025) * 4 * DEG);
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.5}
      zoomSpeed={0.6}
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
// transforms (no React re-render per frame). Moving anchors are smoothed so cards do not jitter.
const Projector = ({ overlay, sim, dynamics, targets }) => {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const project = (x, y, z, out) => {
      v.set(x, y, z).project(camera);
      out.x = (v.x * 0.5 + 0.5) * size.width;
      out.y = (-v.y * 0.5 + 0.5) * size.height;
      out.on = v.z > -1 && v.z < 1;
    };
    const tmp = overlay.tmp;
    const a = overlay.anchor;
    const src = overlay.anchorSrc;
    if (!src) a.on = false;
    else if (Array.isArray(src)) project(src[0], src[1], src[2], a);
    else {
      if (src === "holo") {
        const h = dynamics.holo;
        if (h.visible) project(h.position.x, h.position.y, h.position.z, tmp);
        else project(L.hologram.x, L.hologram.y, L.hologram.z, tmp);
      } else {
        const t = targets.road();
        if (t) project(t.x, 1.2, t.z, tmp);
        else project(1.2, 0.5, 4.95, tmp);
      }
      const k = a.on && overlay.anchorKey === src ? 0.2 : 1; // lerp 0.2 once it is tracking
      a.x += (tmp.x - a.x) * k;
      a.y += (tmp.y - a.y) * k;
      a.on = tmp.on;
    }
    overlay.anchorKey = src;

    for (let i = 0; i < PIN_STOPS.length; i++) {
      const el = overlay.pins[i];
      if (!el) continue;
      const p = PIN_STOPS[i].pin;
      project(p[0], p[1], p[2], tmp);
      el.style.transform = `translate3d(${Math.round(tmp.x)}px, ${Math.round(tmp.y)}px, 0)`;
      el.style.visibility = tmp.on ? "" : "hidden";
    }
    for (let i = 0; i < sim.trucks.length; i++) {
      const el = overlay.fitEls[i];
      if (!el) continue;
      const t = sim.trucks[i];
      project(t.x, 1.6, t.z, tmp);
      el.style.transform = `translate3d(${Math.round(tmp.x)}px, ${Math.round(tmp.y)}px, 0) translate(-50%, -100%)`;
    }
    const el = overlay.inspectEl;
    const id = overlay.inspect;
    if (el && id != null) {
      if (id[0] === "t") {
        const t = sim.trucks[+id.slice(1)];
        project(t.x, 1.75, t.z, tmp);
      } else {
        const g = sim.agents[+id.slice(1)];
        project(g.x, (g.seated ? 0.4 : groundY(g.x, g.z)) + 1.5, g.z, tmp);
      }
      const x = Math.min(size.width - 150, Math.max(150, tmp.x));
      const y = Math.max(190, tmp.y);
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
    }
  });
  return null;
};

const setCursor = (on) => {
  document.body.style.cursor = on ? "pointer" : "";
};

// Invisible, slightly oversized hitboxes: one per truck and figure, plus the clickable tour
// zones. They follow the simulation; nothing here is ever rendered.
const Hitboxes = ({ sim, overlay, game, beacons, onInspect, onZone }) => {
  const figs = useRef([]);
  const trucks = useRef([]);
  useFrame(() => {
    for (let i = 0; i < sim.trucks.length; i++) {
      const m = trucks.current[i];
      const t = sim.trucks[i];
      if (!m) continue;
      m.position.set(t.x, 0.75, t.z);
      m.rotation.y = t.yaw;
    }
    for (let i = 0; i < sim.agents.length; i++) {
      const m = figs.current[i];
      const a = sim.agents[i];
      if (!m) continue;
      m.position.set(a.x, (a.riding ? 0.5 : groundY(a.x, a.z)) + 0.75, a.z);
      m.scale.setScalar(a.kind === "driver" && a.seated ? 0.0001 : 1); // a driver in the cab: the truck takes the click
    }
  });
  useEffect(() => () => setCursor(false), []);
  const props = (id, truckId) => ({
    visible: false,
    userData: { fig: id },
    onClick: (e) => {
      e.stopPropagation();
      if (e.delta > 6) return; // that was an orbit drag, not a click
      if (game.active) {
        if (truckId != null && game.selected) game.onDrop(game.selected, truckId); // tap a load, then tap a truck
        return;
      }
      onInspect(id);
    },
    onPointerOver: (e) => {
      e.stopPropagation();
      overlay.hover = id;
      setCursor(true);
    },
    onPointerOut: () => {
      if (overlay.hover === id) overlay.hover = null;
      setCursor(false);
    },
  });
  return (
    <>
      {sim.trucks.map((t, i) => (
        <mesh
          key={`t${t.id}`}
          ref={(m) => {
            trucks.current[i] = m;
          }}
          {...props(`t${t.id}`, t.id)}
        >
          <boxGeometry args={[1.3, 1.5, t.len + 0.3]} />
        </mesh>
      ))}
      {sim.agents.map((a, i) => (
        <mesh
          key={`a${a.id}`}
          ref={(m) => {
            figs.current[i] = m;
          }}
          {...props(`a${a.id}`, null)}
        >
          <boxGeometry args={[0.75, 1.5, 0.75]} />
        </mesh>
      ))}
      {ZONES.map((z, i) => {
        const index = TOUR_STOPS.findIndex((s) => s.id === z.stop);
        const b = TOUR_STOPS[index].beacon;
        const hover = b.type === "tracer" ? { type: "ring", ...b.ring } : b;
        return (
          <mesh
            key={i}
            position={z.pos}
            visible={false}
            onClick={(e) => {
              if (game.active || e.delta > 6 || e.intersections.some((h) => h.object.userData.fig != null)) return;
              e.stopPropagation();
              onZone(index);
            }}
            onPointerOver={() => {
              if (game.active) return;
              beacons.setHover(hover);
              setCursor(true);
            }}
            onPointerOut={() => {
              beacons.setHover(null);
              setCursor(false);
            }}
          >
            <boxGeometry args={z.size} />
          </mesh>
        );
      })}
    </>
  );
};

// "Match the cargo" on the 3D side: grab boxes on the three loads, a ghost copy that follows
// the pointer on a ground-plane raycast, and the drop (nearest truck within reach).
const MatchDrag = ({ sim, game }) => {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const gl = useThree((s) => s.gl);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const ghost = useRef();
  const boxes = useRef([]);
  const drag = useRef(null);
  const tools = useMemo(
    () => ({
      geo: { pallet: unitGeometry("pallet"), container_load: unitGeometry("container_load"), chilled: unitGeometry("chilled") },
      mat: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.82, roughness: 0.9, emissive: new THREE.Color(PAL.signal), emissiveIntensity: 0.35, depthWrite: false }),
      plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45),
      ray: new THREE.Raycaster(),
      hit: new THREE.Vector3(),
    }),
    []
  );

  useEffect(() => {
    const up = (e) => {
      const d = drag.current;
      if (!d || d.back != null) return;
      if (controls) controls.enabled = true;
      setCursor(false);
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) {
        drag.current = null; // a click, not a drag: the load stays picked, then click a truck
        return;
      }
      // dropped on a truck's fit label, or else on the nearest truck within reach
      const label = e.target && e.target.closest ? e.target.closest("[data-truck]") : null;
      let best = label ? +label.dataset.truck : null;
      let reach = 1.9;
      if (best == null) {
        for (const t of sim.trucks) {
          const dist = Math.hypot(t.x - d.x, t.z - d.z);
          if (dist < reach) {
            reach = dist;
            best = t.id;
          }
        }
      }
      if (game.onDrop(d.type, best)) drag.current = null;
      else Object.assign(d, { back: 0, bx: d.x, bz: d.z }); // no fit: the load slides back
    };
    // the pointer is tracked on the window: the fit labels sit above the canvas while dragging
    const move = (e) => {
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, [sim, game, controls, gl, ndc]);

  useFrame((_, dt) => {
    for (let i = 0; i < 3; i++) {
      const m = boxes.current[i];
      const l = game.active ? game.loads[i] : null;
      if (!m) continue;
      m.scale.setScalar(l ? 1 : 0.0001);
      if (l) m.position.set(l.x, l.y + 0.45, l.z);
    }
    const d = drag.current;
    const g = ghost.current;
    if (!d || !game.active) {
      drag.current = null;
      g.visible = false;
      return;
    }
    if (d.back == null) {
      tools.ray.setFromCamera(ndc, camera);
      if (tools.ray.ray.intersectPlane(tools.plane, tools.hit)) {
        d.x = tools.hit.x;
        d.z = tools.hit.z;
      }
    } else {
      d.back = Math.min(1, d.back + dt / 0.3);
      const k = ease(d.back);
      d.x = d.bx + (d.x0 - d.bx) * k;
      d.z = d.bz + (d.z0 - d.bz) * k;
      if (d.back >= 1) {
        drag.current = null;
        g.visible = false;
        return;
      }
    }
    g.visible = true;
    g.geometry = tools.geo[d.type];
    g.position.set(d.x, 0.45, d.z);
  });

  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            boxes.current[i] = m;
          }}
          visible={false}
          userData={{ fig: `load${i}` }}
          onPointerDown={(e) => {
            const l = game.active && game.loads[i];
            if (!l) return;
            e.stopPropagation();
            if (controls) controls.enabled = false;
            const r = gl.domElement.getBoundingClientRect();
            ndc.set(((e.nativeEvent.clientX - r.left) / r.width) * 2 - 1, -((e.nativeEvent.clientY - r.top) / r.height) * 2 + 1);
            drag.current = { type: l.type, x: l.x, z: l.z, x0: l.x, z0: l.z, sx: e.nativeEvent.clientX, sy: e.nativeEvent.clientY, back: null };
            game.onPick(l.type);
          }}
          onPointerOver={() => game.active && setCursor(true)}
          onPointerOut={() => !drag.current && setCursor(false)}
        >
          <boxGeometry args={[1.05, 1.0, 1.05]} />
        </mesh>
      ))}
      <mesh ref={ghost} visible={false} material={tools.mat} renderOrder={6} />
    </>
  );
};

// Blue hour: a cool key from the front-right, a warm amber wrap from the back-left, a
// signal-blue rim from the back-right, and small local lights that tint what is near them.
const Lights = ({ tier }) => (
  <>
    <Environment resolution={256} frames={1} environmentIntensity={0.75}>
      <Lightformer form="rect" color="#3A4A8C" intensity={1.6} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
      <Lightformer form="rect" color="#FFB454" intensity={2.2} position={[-6, 3, -4]} scale={[5, 3, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" color="#5AB4F5" intensity={1.1} position={[6, 2.5, -5]} scale={[4, 2, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" color="#FFC65A" intensity={0.45} position={[0, 0.6, 6]} scale={[6, 1, 1]} target={[0, 0, 0]} />
    </Environment>
    <hemisphereLight args={["#4155A0", "#0C1122", 1.5]} />
    <directionalLight
      color="#DDE6FF"
      intensity={2.7}
      position={[7, 12, 8]}
      castShadow={tier.shadows}
      shadow-mapSize={[tier.shadowMap, tier.shadowMap]}
      shadow-camera-left={-9}
      shadow-camera-right={9}
      shadow-camera-top={9}
      shadow-camera-bottom={-9}
      shadow-camera-near={1}
      shadow-camera-far={40}
      shadow-bias={-0.0006}
      shadow-normalBias={0.03}
      shadow-radius={5}
    />
    <directionalLight color="#FFB454" intensity={0.9} position={[-9, 5, -6]} />
    <directionalLight color="#5AB4F5" intensity={0.55} position={[8, 4, -8]} />
    {/* local lights: 2 on the medium tier, 5 on high (the brief allows up to 6), none on low */}
    {tier.pointLights >= 2 && (
      <>
        <pointLight color={PAL.amber} intensity={2.2} distance={4.5} decay={2} position={[L.tower.x, 3.3, L.tower.z + 1.6]} />
        <pointLight color={PAL.amber} intensity={2.6} distance={4} decay={2} position={[L.terraceX + 0.1, 1.3, -0.9]} />
      </>
    )}
    {tier.pointLights >= 5 && (
      <>
        <pointLight color={PAL.signal} intensity={1.6} distance={4.5} decay={2} position={[L.tower.x + 0.4, 0.9, L.tower.z + 2.4]} />
        <pointLight color={PAL.evGlow} intensity={1.6} distance={3} decay={2} position={[L.charger.x, 0.8, L.charger.z + 0.4]} />
        <pointLight color={PAL.amberGlow} intensity={2.0} distance={3.5} decay={2} position={[L.warehouse.doorX + 0.5, 0.7, L.recv.z]} />
      </>
    )}
  </>
);

const DebugOverlay = () => {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const v = window.__kargo;
  if (!v) return null;
  const { sim, stats } = v;
  const held = Object.entries(sim.res).filter(([, id]) => id != null);
  const cargo = sim.cargoCounts();
  return (
    <div className="kargo-debug" data-testid={KARGO_WORLD.debug}>
      <div>
        tier {v.tier} · fps {stats.fps.toFixed(0)} · draw calls {stats.calls} · tris {stats.tris} · t {sim.time.toFixed(1)}s · x{sim.timeScale.toFixed(2)}
      </div>
      <div>
        jobs done {sim.stats.jobsDone} · active {sim.jobs.map((j) => `#${j.id} ${j.type} > T${j.truck + 1} (${j.events[j.events.length - 1]})`).join(", ") || "none"}
      </div>
      <div>
        cargo yard {cargo.YARD} fork {cargo.FORK} truck {cargo.TRUCK} jack {cargo.JACK} pool {cargo.POOL} · forklift {sim.forklift.state} · watchdog {sim.stats.watchdog} · reservations{" "}
        {held.map(([k, id]) => `${k}:T${id + 1}`).join(" ") || "none"}
      </div>
      <table>
        <tbody>
          {sim.trucks.map((t) => (
            <tr key={`t${t.id}`}>
              <td>
                Truck {t.id + 1} ({t.variant})
              </td>
              <td>{t.state}</td>
              <td>v{t.speed.toFixed(1)}</td>
              <td>
                {t.x.toFixed(1)}, {t.z.toFixed(1)}
              </td>
              <td>{t.variant === "ev" ? `charge ${t.charge.toFixed(0)}` : `trips ${t.trips}`}</td>
            </tr>
          ))}
          {sim.agents.slice(0, 7).map((a) => (
            <tr key={a.id}>
              <td>{a.name}</td>
              <td>{a.pose}</td>
              <td />
              <td>
                {a.x.toFixed(1)}, {a.z.toFixed(1)}
              </td>
              <td />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default function KargoWorld({ tierName = "high", tierLocked = false, debug = false, autoTour = false, onReady, onDowngrade, onReadText }) {
  const tier = TIERS[tierName] || TIERS.high;
  const reduced = useMemo(prefersReducedMotion, []);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const debugPose = debug && CAMERA_POSES[params.get("pose")] ? params.get("pose") : null;

  const sim = useMemo(() => {
    return createSimulation({ seed: 20250301 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierName]);
  const scene = useMemo(() => buildScene(tier), [tier]);
  const universe = useMemo(() => buildUniverse(tier.dust), [tier.dust]);
  const beacons = useMemo(() => createBeacons(sim), [sim]);
  const dynamics = useMemo(() => {
    const d = createDynamics(sim, scene, tier, reduced);
    d.detach = d.attach();
    // debug only: ?t=<seconds> fast-forwards the simulation before the first frame
    const skip = debug && sim.time === 0 ? Math.min(1800, Number(params.get("t")) || 0) : 0;
    for (let i = 0; i < skip * 60; i++) sim.tick();
    return d;
  }, [sim, scene, tier, reduced, debug, params]);
  useEffect(() => {
    if (!dynamics.detach) dynamics.detach = dynamics.attach();
    return () => {
      dynamics.detach();
      dynamics.detach = null;
    };
  }, [dynamics]);

  // ---- UI state ----
  const [stop, setStop] = useState(null); // index into TOUR_STOPS, or null
  const [mode, setMode] = useState("tour"); // "tour" | "single"
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [panel, setPanel] = useState(null); // "try" | "match" | "track" | "info" | null
  const [follow, setFollow] = useState(null); // truck id while tracking a shipment
  const [inspect, setInspect] = useState(null); // "t<id>" | "a<id>" | null
  const [tourSeen, setTourSeen] = useState(() => !!ls.get("kargoTourSeen"));
  const [welcome, setWelcome] = useState(() => !autoTour && !ls.get("kargoTourSeen"));
  const [hidden, setHidden] = useState(() => document.visibilityState !== "visible");
  const [poseOverride, setPoseOverride] = useState(debugPose);

  const overlay = useRef({ anchor: { x: 0, y: 0, on: false }, anchorSrc: null, anchorKey: null, pins: [], fitEls: [], inspectEl: null, inspect: null, hover: null, tmp: { x: 0, y: 0, on: false } }).current;
  const game = useRef({ active: false, loads: [], selected: null, onPick: () => {}, onDrop: () => false }).current;
  const anchorRef = useMemo(() => ({ current: overlay.anchor }), [overlay]);
  const tourBtn = useRef(null);
  const infoBtn = useRef(null);
  const opener = useRef(null);
  const soundRef = useRef(null);
  const still = useRef(reduced);
  const api = useMemo(() => ({ setPose: setPoseOverride, setPaused, setStop, setPanel }), []);

  // moving targets: the truck on the road, and the truck that was just matched
  const targets = useMemo(() => {
    const out = { x: 0, z: 0, yaw: 0 };
    const give = (t) => {
      out.x = t.x;
      out.z = t.z;
      out.yaw = t.yaw;
      return out;
    };
    return {
      road: () => {
        const t = sim.trucks.find((x) => TRIP.includes(x.state)); // none on the road: the card points at the lane
        return t ? give(t) : null;
      },
      matched: () => {
        const t = sim.trucks.find((x) => TO_DOCK.includes(x.state));
        if (t) return give(t);
        out.x = L.docks.A.rearX + 1.35; // nobody matched right now: the ring waits at the dock
        out.z = L.docks.A.z;
        out.yaw = Math.PI / 2;
        return out;
      },
    };
  }, [sim]);
  useEffect(() => beacons.setTargets(targets), [beacons, targets]);

  const cur = stop == null ? null : TOUR_STOPS[stop];
  const poseName = cur ? cur.cameraPose : poseOverride || "overview";
  const pose = CAMERA_POSES[poseName] || null;

  // the active stop drives the anchor, the beacon and the director hint
  useEffect(() => {
    overlay.anchorSrc = cur ? cur.anchor : null;
    beacons.set(cur ? cur.beacon : null);
    if (cur && cur.hint) sim.director.hint(cur.hint);
  }, [cur, overlay, beacons, sim]);

  useEffect(() => {
    overlay.inspect = inspect;
    beacons.setInspect(() => {
      const id = overlay.inspect != null ? overlay.inspect : overlay.hover;
      if (id == null || id[0] === "l") return null;
      if (id[0] === "t") {
        const t = sim.trucks[+id.slice(1)];
        return { x: t.x, z: t.z, r: t.hl + 0.45, r2: 0.95, yaw: t.yaw };
      }
      const a = sim.agents[+id.slice(1)];
      if (a.kind === "driver" && a.seated) return null;
      return { x: a.x, z: a.z, r: 0.5, y: groundY(a.x, a.z) };
    });
  }, [inspect, overlay, beacons, sim]);

  useEffect(() => {
    sim.timeScaleTarget = paused ? 0 : reduced ? 0.5 : 1; // reduced motion: the scene runs at half speed
    still.current = reduced || paused; // beacons hold still while the scene is paused
    if (soundRef.current) soundRef.current.setPaused(paused);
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

  const closePanel = useCallback(() => {
    setPanel(null);
    setFollow(null);
  }, []);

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
      ls.set("kargoTourSeen");
    }
  }, [mode, pose, reduced]);

  const startTour = useCallback(() => {
    opener.current = tourBtn.current;
    setWelcome(false);
    setInspect(null);
    closePanel();
    setMode("tour");
    goTo(0);
  }, [goTo, closePanel]);

  const openSingle = useCallback(
    (i) => {
      setInspect(null);
      if (stop != null && mode === "tour") {
        goTo(i); // during the tour a zone click jumps to its step
        return;
      }
      closePanel();
      opener.current = tourBtn.current; // pins hide while a card is open, so focus returns to the tour button
      setMode("single");
      goTo(i);
    },
    [stop, mode, goTo, closePanel]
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

  // Esc closes the topmost overlay first (capture phase: the page's "Esc = back" comes last).
  // Space pauses and resumes when no button has the focus.
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === "Space" && !e.repeat) {
        const tag = e.target && e.target.tagName;
        if (tag === "BUTTON" || tag === "A" || tag === "INPUT") return;
        e.preventDefault();
        setPaused((v) => !v);
        return;
      }
      if (e.key !== "Escape" || stop != null) return; // the tour card handles its own Esc
      if (inspect == null && !panel && !welcome) return;
      e.stopPropagation();
      if (inspect != null) setInspect(null);
      else if (panel) closePanel();
      else setWelcome(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [stop, inspect, panel, welcome, closePanel]);

  const toggleSound = async () => {
    const on = !sound;
    setSound(on);
    if (on && !soundRef.current) {
      // nothing audio-related is loaded before this first click
      const mod = await import("./audio/sound");
      soundRef.current = mod.createSound(sim);
      if (soundRef.current) soundRef.current.setPaused(paused);
    }
    if (soundRef.current) soundRef.current.setOn(on);
  };

  const dismissWelcome = () => {
    setWelcome(false);
    setTourSeen(true);
    ls.set("kargoTourSeen");
  };

  const openPanel = (name) => {
    setInspect(null);
    setWelcome(false);
    setFollow(null);
    setPanel((p) => (p === name ? null : name));
  };

  const cardOpen = cur != null && !moving;
  const pinsOn = cur == null && !moving && !panel;
  const pillOn = cur == null && !panel && inspect == null && !welcome && !moving;
  const tourLabel = tourSeen ? content.tour.replay : content.tour.take;

  return (
    <div className="kargo-stage">
      <div className="kargo-canvas" role="img" aria-label={content.sceneLabel} data-testid={KARGO_WORLD.canvas}>
        <Canvas
          shadows={tier.shadows ? "soft" : false}
          flat={tier.bloom /* with the composer active, tone mapping happens once, in the composer */}
          dpr={[1, tier.dpr]}
          frameloop={hidden ? "never" : "always"}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          camera={{ fov: FOV, near: 0.5, far: 220, position: [11, 10, 13] }}
          onPointerMissed={() => setInspect(null)}
          onCreated={({ gl, camera }) => {
            if (!tier.bloom) gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.15;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            camera.layers.enable(FX_LAYER);
            requestAnimationFrame(() => onReady && onReady());
          }}
        >
          <color attach="background" args={[PAL.bg]} />
          <fogExp2 attach="fog" args={[PAL.bg, FOG]} />
          <SimDriver sim={sim} scene={scene} debug={debug} dynamics={dynamics} beacons={beacons} universe={universe} game={game} api={api} still={still} reduced={reduced} tierName={tierName} locked={tierLocked} onDowngrade={onDowngrade} />
          <CameraRig sim={sim} pose={pose} shift={cur != null} follow={follow} reduced={reduced} onMoving={setMoving} />
          <Projector overlay={overlay} sim={sim} dynamics={dynamics} targets={targets} />
          <Lights tier={tier} />
          <primitive object={universe.group} />
          <primitive object={scene.root} />
          <primitive object={dynamics.root} />
          <primitive object={beacons.root} />
          <Hitboxes sim={sim} overlay={overlay} game={game} beacons={beacons} onInspect={(id) => setInspect((v) => (v === id ? null : id))} onZone={openSingle} />
          <MatchDrag sim={sim} game={game} />
          {tier.bloom && (
            <EffectComposer multisampling={4}>
              <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.1} intensity={0.45} radius={0.7} />
              <Vignette offset={0.25} darkness={0.7} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Canvas>
      </div>

      {/* a visually hidden text version of all 7 stops, for screen readers */}
      <ol className="kargo-sr" aria-label={content.plain.intro}>
        {content.stops.map((s) => (
          <li key={s.id}>
            {s.title}. {s.body}
          </li>
        ))}
      </ol>

      <Pins stops={PIN_STOPS} visible={pinsOn} overlay={overlay} onOpen={openSingle} />
      <InspectTooltip sim={sim} target={inspect} overlay={overlay} onClose={() => setInspect(null)} />
      <FigureList sim={sim} onInspect={setInspect} />

      <TopControls sound={sound} onSound={toggleSound} paused={paused} onPause={() => setPaused((v) => !v)} onTour={startTour} tourLabel={tourLabel} tourRef={tourBtn}>
        {welcome && cur == null && !panel && <Welcome onStart={startTour} onDismiss={dismissWelcome} />}
      </TopControls>

      <p className={`kargo-paused ${paused ? "is-on" : ""}`} role="status" data-testid={KARGO_WORLD.paused}>
        {paused ? content.controls.paused : ""}
      </p>

      <TourPill show={pillOn} tourLabel={tourLabel} onTour={startTour} onTryIt={() => openPanel("try")} />

      {panel === "try" && <TryChooser onMatch={() => setPanel("match")} onTrack={() => setPanel("track")} onClose={closePanel} />}
      {panel === "match" && <MatchPanel sim={sim} overlay={overlay} game={game} onClose={closePanel} />}
      {panel === "track" && <TrackPanel sim={sim} onFollow={setFollow} onStop={closePanel} />}
      <InfoDrawer open={panel === "info"} onClose={closePanel} />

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
          sheetBelow={SHEET_BELOW}
          gap={cur.gap || 34}
          testId="kargo-coachmark"
        >
          <MyPart stop={cur} />
        </CoachmarkTour>
      )}

      <BottomBar infoRef={infoBtn} onInfo={() => openPanel("info")} onReadText={onReadText} />
      {debug && <DebugOverlay />}
    </div>
  );
}
