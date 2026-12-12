// VIDA world: "The Trust Gate". Canvas, lights, camera and the simulation driver.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei/core/OrbitControls";
import { Environment } from "@react-three/drei/core/Environment";
import { Lightformer } from "@react-three/drei/core/Lightformer";
import { ContactShadows } from "@react-three/drei/core/ContactShadows";
import { EffectComposer, Bloom, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { createSimulation } from "./sim/simulation";
import { L } from "./sim/paths";
import { PAL, TIERS } from "./palette";
import { FX_LAYER } from "./materials/clay";
import { Platform, Universe } from "./scene/Platform";
import { Props } from "./scene/Props";
import { Agents } from "./agents/Agents";
import { FaceScanFX } from "./fx/FaceScanFX";
import { HowItWorksFX } from "./fx/HowItWorksFX";
import { HotspotLayer, PinProjector } from "./ui/Hotspots";
import { HOTSPOT_POSES, MOVE_SECONDS, TOUR_MOVE_SECONDS, TOUR_STEP_MS } from "./ui/hotspotPoses";
import { vidaWorldContent as content } from "./vidaWorldContent";

const FOV = 27;
const TARGET = new THREE.Vector3(1.0, 0.1, 1.0);
const DIR = new THREE.Vector3(14.5, 13.4, 15.5).normalize();
const AZIMUTH = Math.atan2(DIR.x, DIR.z);
const DEG = Math.PI / 180;
const TAN = Math.tan((FOV / 2) * DEG);

const FOG_AT_45 = 0.012;

// Tuned by eye against the references (the brief gives approximate values).
const LIGHT = { env: 1.4, hemi: 1.6, key: 2.6, spot: 2.5 };

const SCENE_LABEL =
  "A clay diorama of a night plaza where people queue one by one at an identity-verification gate. Real people pass through; a person wearing a mask is turned away to a side exit.";

// Runs first every frame: advances the simulation and collects render stats.
const SimDriver = ({ sim, debug }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const get = useThree((s) => s.get);
  const stat = useRef({ fps: 60, calls: 0, tris: 0 });
  useEffect(() => {
    if (!debug) return undefined;
    gl.info.autoReset = false;
    window.__vida = { sim, stats: stat.current, scene, three: get };
    return () => {
      gl.info.autoReset = true;
      delete window.__vida;
    };
  }, [debug, gl, sim, scene, get]);
  useFrame((_, dt) => {
    sim.step(dt);
    if (debug) {
      const s = stat.current;
      s.fps += (1 / Math.max(dt, 1e-4) - s.fps) * 0.05;
      s.calls = gl.info.render.calls;
      s.tris = gl.info.render.triangles;
      gl.info.reset();
    }
  });
  return null;
};

const RIGHT = new THREE.Vector3(DIR.z, 0, -DIR.x).normalize(); // screen-right on the ground plane
const overviewDistance = (aspect) => Math.max(Math.min(14.4 / (TAN * aspect), 62), 37);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// pose = null -> "Overview" (free orbit within limits). Otherwise an eased move to a hotspot pose.
const CameraRig = ({ pose, moveSeconds, reduced, onMoving }) => {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const controls = useRef();
  const st = useRef({ look: TARGET.clone(), tween: null, mounted: false, pose: null, since: 0, base: AZIMUTH, active: false, dragging: false });

  const settle = () => {
    const s = st.current;
    const tw = s.tween;
    const c = controls.current;
    camera.position.copy(tw.p1);
    s.look.copy(tw.l1);
    camera.lookAt(s.look);
    if (tw.free && c) {
      c.target.copy(TARGET);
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
    // fit the whole platform; on tall/narrow screens stop pulling back and frame the gate instead
    const d = overviewDistance(aspect);
    // exponential fog scaled to the framing distance: the platform edge melts into the dark
    if (scene.fog) scene.fog.density = FOG_AT_45 * (45 / d);
    if (c) {
      c.minDistance = d * 0.88;
      c.maxDistance = d * 1.12;
      c.enabled = false;
    }

    const p1 = new THREE.Vector3();
    const l1 = new THREE.Vector3();
    if (pose) {
      const dist = pose.dist * Math.min(2.2, Math.max(1, 1.25 / aspect));
      l1.fromArray(pose.focus);
      // keep the subject clear of the card: card sits left on wide screens, at the bottom on narrow ones
      if (aspect > 1) l1.addScaledVector(RIGHT, -dist * 0.1);
      else l1.y -= dist * 0.09;
      p1.copy(l1).addScaledVector(DIR, dist);
    } else {
      l1.copy(TARGET);
      p1.copy(TARGET).addScaledVector(DIR, d);
    }

    const resizeOnly = s.mounted && s.pose === pose;
    const dur = !s.mounted || resizeOnly || reduced ? 0 : moveSeconds.current;
    s.mounted = true;
    s.pose = pose;
    s.tween = { t: 0, dur, p0: camera.position.clone(), l0: s.look.clone(), p1, l1, free: !pose };
    if (dur === 0) settle();
    else onMoving(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, scene, size, pose, reduced]);

  useFrame((_, dt) => {
    const c = controls.current;
    const s = st.current;
    const tw = s.tween;
    if (tw) {
      tw.t = Math.min(1, tw.t + Math.min(dt, 0.1) / tw.dur);
      const k = ease(tw.t);
      camera.position.lerpVectors(tw.p0, tw.p1, k);
      s.look.lerpVectors(tw.l0, tw.l1, k);
      camera.lookAt(s.look);
      if (tw.t >= 1) settle();
      return;
    }
    // slow idle drift (about 1.5 degrees) in Overview only; pauses on user input
    if (!c || s.pose || s.dragging || reduced) return;
    const now = performance.now();
    if (!s.active) {
      if (now - s.since < 2500) return;
      s.active = true;
      s.base = c.getAzimuthalAngle();
      s.t0 = now;
    }
    c.setAzimuthalAngle(s.base + Math.sin((now - s.t0) * 0.00035) * 1.5 * DEG);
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
      minPolarAngle={45 * DEG}
      maxPolarAngle={65 * DEG}
      minAzimuthAngle={AZIMUTH - 20 * DEG}
      maxAzimuthAngle={AZIMUTH + 20 * DEG}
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

// Soft studio environment (rendered once) + one key light + a very low hemisphere.
// Emissive props spill onto the plaza through a few small point lights on the high tier;
// the other tiers rely on the baked light-pool decals instead.
const Lights = ({ sim, tier }) => {
  const scanner = useRef();
  const gate = useRef();
  const fx = useMemo(() => ({ s: 0, g: 0, fail: 0, last: 0, teal: new THREE.Color(PAL.tealLight), coral: new THREE.Color(PAL.coral) }), []);
  useEffect(() => {
    const offs = [
      sim.on("spawn", () => (fx.s = 1)),
      sim.on("pass", () => {
        fx.g = 1;
        fx.fail = 0;
      }),
      sim.on("fail", () => {
        fx.g = 1;
        fx.fail = 1;
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [sim, fx]);
  useFrame(() => {
    const dt = Math.max(0, Math.min(0.1, sim.time - fx.last));
    fx.last = sim.time;
    fx.s = Math.max(0, fx.s - dt / 1.5);
    fx.g = Math.max(0, fx.g - dt / 2.5);
    if (scanner.current) scanner.current.intensity = LIGHT.spot * (1 + fx.s * 1.2);
    if (gate.current) {
      gate.current.intensity = LIGHT.spot * (1 + fx.g * 2);
      gate.current.color.copy(fx.teal).lerp(fx.coral, fx.fail * Math.min(1, fx.g * 1.5));
    }
  });
  return (
    <>
      <Environment resolution={256} frames={1} environmentIntensity={LIGHT.env}>
        <Lightformer form="rect" color="#3A4A8C" intensity={1.4} position={[0, 6, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" color="#FFB454" intensity={2.2} position={[-6, 3, -4]} scale={[5, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#2BD4C0" intensity={1.2} position={[6, 2.5, -5]} scale={[4, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#FF6B5A" intensity={0.5} position={[-4, 0.6, 5]} scale={[4, 1, 1]} target={[0, 0, 0]} />
      </Environment>
      <hemisphereLight args={["#1B2442", "#05070F", LIGHT.hemi]} />
      <directionalLight
        color="#E4ECFF"
        intensity={LIGHT.key}
        position={[-7, 20, 9]}
        castShadow={tier.shadows}
        shadow-mapSize={[tier.shadowMap, tier.shadowMap]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-radius={5}
      />
      {tier.bloom && (
        <>
          <pointLight ref={scanner} color={PAL.tealLight} intensity={LIGHT.spot} distance={4} decay={2} position={[L.scannerX + 2.0, 1.3, 0]} />
          <pointLight ref={gate} color={PAL.tealLight} intensity={LIGHT.spot} distance={4} decay={2} position={[L.stopX + 1.2, 2.2, 0.2]} />
          <pointLight color={PAL.coral} intensity={LIGHT.spot * 0.8} distance={3.5} decay={2} position={[L.door[0], 1.1, L.door[1] - 1.0]} />
          <pointLight color={PAL.amber} intensity={LIGHT.spot} distance={3.5} decay={2} position={[-1.4, 1.0, -5.6]} />
          <pointLight color={PAL.amber} intensity={LIGHT.spot} distance={3.5} decay={2} position={[3.9, 1.1, -6.1]} />
          <ContactShadows position={[0, 0.064, 0]} scale={27} opacity={0.55} blur={2.6} far={2.2} resolution={512} frames={Infinity} color="#02040A" />
        </>
      )}
    </>
  );
};

const DebugOverlay = () => {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const v = window.__vida;
  if (!v) return null;
  const { sim, stats } = v;
  return (
    <div className="vida-debug" data-testid="vida-debug-overlay">
      <div>
        fps {stats.fps.toFixed(0)} · draw calls {stats.calls} · tris {stats.tris} · t {sim.time.toFixed(1)}s · x{sim.timeScale.toFixed(2)}
      </div>
      <div>
        spawned {sim.stats.spawned} · pass {sim.stats.passed} · fail {sim.stats.rejected} · barrier {sim.barrier.open.toFixed(2)} · staff {sim.staff.mode}
      </div>
      <table>
        <tbody>
          {sim.agents.map((a) => (
            <tr key={a.id} className={a.active ? "" : "off"}>
              <td>#{a.id}</td>
              <td>{a.state}</td>
              <td>{a.fraud || "real"}</td>
              <td>s {a.s.toFixed(1)}</td>
              <td>v {a.speed.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default function VidaWorld({ tierName = "high", debug = false, onReady }) {
  const tier = TIERS[tierName] || TIERS.high;
  const sim = useMemo(() => createSimulation({ seed: 20250117, maxActive: tier.agents }), [tier.agents]);
  const rigsRef = useRef(null);

  // ---- hotspots + tour ----
  const [active, setActive] = useState(null); // index into content.hotspots, or null = Overview
  const [tour, setTour] = useState(false);
  const [moving, setMoving] = useState(false);
  const pinEls = useRef([]);
  const moveSeconds = useRef(MOVE_SECONDS);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const last = content.hotspots.length - 1;
  const pose = active == null ? null : HOTSPOT_POSES[content.hotspots[active].id];
  const howActive = active != null && content.hotspots[active].id === "how";

  const close = useCallback(() => {
    moveSeconds.current = MOVE_SECONDS;
    setTour(false);
    setActive(null);
  }, []);
  const openPin = useCallback((i) => {
    moveSeconds.current = MOVE_SECONDS;
    setTour(false);
    setActive(i);
  }, []);
  const startTour = useCallback(() => {
    moveSeconds.current = TOUR_MOVE_SECONDS;
    setTour(true);
    setActive(0);
  }, []);
  const step = useCallback(
    (dir) => {
      if (active == null) return;
      const next = active + dir;
      if (next > last) close();
      else if (next >= 0) {
        moveSeconds.current = TOUR_MOVE_SECONDS;
        setActive(next);
      }
    },
    [active, last, close]
  );

  // the tour advances on its own; Prev / Next restart the clock
  useEffect(() => {
    if (!tour || active == null) return undefined;
    const id = setTimeout(() => step(1), TOUR_STEP_MS);
    return () => clearTimeout(id);
  }, [tour, active, step]);

  // Esc closes the card / stops the tour first (capture phase, so the page's
  // "Esc = back to the homepage" only fires when nothing is open). Arrows drive the tour.
  useEffect(() => {
    if (active == null) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      } else if (tour && e.key === "ArrowRight") step(1);
      else if (tour && e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active, tour, close, step]);

  return (
    <div className="vida-stage">
      <div className="vida-canvas" role="img" aria-label={SCENE_LABEL} data-testid="vida-world-canvas">
        <Canvas
          shadows={tier.shadows ? "soft" : false}
          flat={tier.bloom /* with the composer active, tone mapping happens once, in the composer */}
          dpr={[1, tier.dpr]}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          camera={{ fov: FOV, near: 1, far: 400, position: [18, 14, 18] }}
          onCreated={({ gl, camera }) => {
            if (!tier.bloom) gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            camera.layers.enable(FX_LAYER);
            requestAnimationFrame(() => onReady && onReady());
          }}
        >
          <color attach="background" args={[PAL.bg]} />
          <fogExp2 attach="fog" args={[PAL.bg, FOG_AT_45]} />
          <SimDriver sim={sim} debug={debug} />
          <CameraRig pose={pose} moveSeconds={moveSeconds} reduced={reduced} onMoving={setMoving} />
          <PinProjector pinEls={pinEls} />
          <Lights sim={sim} tier={tier} />
          <Universe dustCount={tier.dust} />
          <Platform sim={sim} ripples={tierName !== "low"} detail={tierName === "low" ? 512 : 1024} />
          <Props sim={sim} blobs={!tier.shadows} motes={tierName !== "low"} reduced={reduced} />
          <Agents sim={sim} tier={tier} rigsRef={rigsRef} />
          <FaceScanFX sim={sim} rigsRef={rigsRef} simple={tierName === "low"} />
          <HowItWorksFX active={howActive} reduced={reduced} />
          {tier.bloom && (
            <EffectComposer multisampling={4}>
              <Bloom mipmapBlur luminanceThreshold={0.62} luminanceSmoothing={0.2} intensity={0.45} radius={0.7} />
              <Vignette offset={0.25} darkness={0.7} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Canvas>
      </div>
      <HotspotLayer
        active={active}
        tour={tour}
        moving={moving}
        debug={debug}
        pinEls={pinEls}
        onOpen={openPin}
        onClose={close}
        onStep={step}
        onStartTour={startTour}
      />
      {debug && <DebugOverlay />}
    </div>
  );
}
