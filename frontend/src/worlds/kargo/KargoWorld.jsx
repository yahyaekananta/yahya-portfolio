// Kargo world: "The Yard". Canvas, studio lighting, camera, simulation driver and the debug
// overlay. Round 1: scene, characters and simulation only (no tour, audio or interactions).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei/core/OrbitControls";
import { Environment } from "@react-three/drei/core/Environment";
import { Lightformer } from "@react-three/drei/core/Lightformer";
import { EffectComposer, Bloom, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { FX_LAYER } from "../_shared/clay";
import { prefersReducedMotion } from "../_shared/quality";
import { createSimulation } from "./sim/simulation";
import { L } from "./sim/layout";
import { PAL, TIERS } from "./palette";
import { buildScene, buildUniverse } from "./scene/buildScene";
import { createDynamics } from "./scene/createDynamics";
import { CAMERA_POSES, MOVE_SECONDS } from "./cameraPoses";
import { kargoWorldContent as content } from "./kargoWorldContent";
import { KARGO_WORLD } from "@/constants/testIds";

const FOV = 32;
const DEG = Math.PI / 180;
const TAN = Math.tan((FOV / 2) * DEG);
const TARGET = new THREE.Vector3(0, 0.75, 0.2);
const DIR = new THREE.Vector3(9.5, 8.5, 11.5).sub(new THREE.Vector3(0, 0.4, 0.4)).normalize();
const AZIMUTH = Math.atan2(DIR.x, DIR.z);
const FOG = 0.01;
// the brief's overview distance on wide screens; narrow screens step back until the platform fits
const overviewDistance = (aspect) => Math.min(70, Math.max(22.5, 8.8 / (TAN * aspect)));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Runs first every frame: simulation, dynamics, render stats and the fps watchdog.
const SimDriver = ({ sim, debug, dynamics, universe, api, tierName, locked, onDowngrade }) => {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const stat = useRef({ fps: 60, calls: 0, tris: 0 });
  const watch = useRef({ t0: 0, frames: 0, low: 0, started: 0 });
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
    sim.advance(dt);
    dynamics.update(Math.min(dt, 0.1) * sim.timeScale, camera);
    universe.material.uniforms.uTime.value = sim.time;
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

// pose = null: overview (orbit within limits, gentle idle drift). Otherwise an eased move to a named pose.
const CameraRig = ({ pose, reduced }) => {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const controls = useRef();
  const st = useRef({ look: TARGET.clone(), tween: null, mounted: false, pose: undefined, since: 0, base: AZIMUTH, active: false, dragging: false, d: 18 });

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
      } else {
        const off = tw.p1.clone().sub(tw.l1);
        const az = Math.atan2(off.x, off.z);
        const pol = Math.acos(off.y / off.length());
        c.minAzimuthAngle = az - 14 * DEG;
        c.maxAzimuthAngle = az + 14 * DEG;
        c.minPolarAngle = Math.max(0.15, pol - 8 * DEG);
        c.maxPolarAngle = Math.min(1.5, pol + 8 * DEG);
        c.minDistance = off.length() * 0.8;
        c.maxDistance = off.length() * 1.3;
      }
      c.update();
      c.enabled = true;
    }
    s.tween = null;
    s.active = false;
    s.since = performance.now();
  };

  useLayoutEffect(() => {
    const s = st.current;
    const c = controls.current;
    const aspect = size.width / Math.max(1, size.height);
    const d = overviewDistance(aspect);
    s.d = d;
    if (scene.fog) scene.fog.density = FOG * (22.5 / d);
    if (c) c.enabled = false;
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
    if (first && !reduced && !pose) camera.position.copy(TARGET).addScaledVector(DIR, d * 1.14); // a small dive in on entry
    const dur = reduced || resizeOnly || (first && pose) ? 0 : first ? 1.3 : MOVE_SECONDS;
    s.mounted = true;
    s.pose = pose;
    s.tween = { t: 0, dur, arc: first ? 0 : 0.8, p0: camera.position.clone(), l0: s.look.clone(), p1, l1, free: !pose };
    if (dur === 0) settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, scene, size, pose, reduced]);

  useFrame((_, dt) => {
    const c = controls.current;
    const s = st.current;
    const tw = s.tween;
    if (tw) {
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const k = ease(tw.t);
      camera.position.lerpVectors(tw.p0, tw.p1, k);
      camera.position.y += Math.sin(k * Math.PI) * tw.arc;
      s.look.lerpVectors(tw.l0, tw.l1, k);
      camera.lookAt(s.look);
      if (tw.t >= 1) settle();
      return;
    }
    if (!c || s.pose || s.dragging || reduced) return;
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
    {tier.pointLights && (
      <>
        <pointLight color={PAL.amber} intensity={2.2} distance={4.5} decay={2} position={[L.tower.x, 3.3, L.tower.z + 1.6]} />
        <pointLight color={PAL.signal} intensity={1.6} distance={4.5} decay={2} position={[L.tower.x + 0.4, 0.9, L.tower.z + 2.4]} />
        <pointLight color={PAL.amber} intensity={2.6} distance={4} decay={2} position={[L.terraceX + 0.1, 1.3, -0.9]} />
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

export default function KargoWorld({ tierName = "high", tierLocked = false, debug = false, onReady, onDowngrade }) {
  const tier = TIERS[tierName] || TIERS.high;
  const reduced = useMemo(prefersReducedMotion, []);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const [poseName, setPoseName] = useState(debug && CAMERA_POSES[params.get("pose")] ? params.get("pose") : "overview");
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(() => document.visibilityState !== "visible");

  const sim = useMemo(() => {
    return createSimulation({ seed: 20250301 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierName]);
  const scene = useMemo(() => buildScene(tier), [tier]);
  const universe = useMemo(() => buildUniverse(tier.dust), [tier.dust]);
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
  const api = useMemo(() => ({ setPose: setPoseName, setPaused }), []);

  useEffect(() => {
    sim.timeScaleTarget = paused ? 0 : 1;
  }, [paused, sim]);

  // Space pauses and resumes (the only control in Round 1)
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== "Space" || e.repeat) return;
      const tag = e.target && e.target.tagName;
      if (tag === "BUTTON" || tag === "A" || tag === "INPUT") return;
      e.preventDefault();
      setPaused((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // stop rendering while the tab is hidden
  useEffect(() => {
    const onVis = () => setHidden(document.visibilityState !== "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const pose = CAMERA_POSES[poseName] || null;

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
          <SimDriver sim={sim} debug={debug} dynamics={dynamics} universe={universe} api={api} tierName={tierName} locked={tierLocked} onDowngrade={onDowngrade} />
          <CameraRig pose={pose} reduced={reduced} />
          <Lights tier={tier} />
          <primitive object={universe.group} />
          <primitive object={scene.root} />
          <primitive object={dynamics.root} />
          {tier.bloom && (
            <EffectComposer multisampling={4}>
              <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.1} intensity={0.45} radius={0.7} />
              <Vignette offset={0.25} darkness={0.7} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Canvas>
      </div>

      <p className={`kargo-paused ${paused ? "is-on" : ""}`} role="status" data-testid={KARGO_WORLD.paused}>
        {paused ? content.paused : ""}
      </p>
      <p className="kargo-hint" data-testid={KARGO_WORLD.hint}>
        {content.pauseHint}
      </p>
      {debug && <DebugOverlay />}
    </div>
  );
}
