// Semaai world: "The Supply Road". Canvas, lights, camera and the simulation driver.
// Round 1: scene + simulation only (no tour, overlays or audio yet).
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
import { PAL, TIERS } from "./palette";
import { buildScene, buildUniverse } from "./scene/buildScene";
import { createDynamics } from "./scene/createDynamics";
import { Agents } from "./agents/Agents";
import { CAMERA_POSES, MOVE_SECONDS } from "./cameraPoses";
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
const overviewDistance = (aspect) => Math.max(Math.min(14.6 / (TAN * aspect), 66), 9.5 / TAN);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const SCENE_LABEL =
  "A clay diorama of a village road at golden hour. Farm supplies travel from a warehouse by an orange truck to a small farm-supply shop, and from the shop to farmers working three field plots.";

const SimDriver = ({ sim, debug, dynamics, universe, api }) => {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const stat = useRef({ fps: 60, calls: 0, tris: 0 });
  useEffect(() => {
    if (!debug) return undefined;
    gl.info.autoReset = false;
    window.__semaai = { sim, stats: stat.current, three: get, poses: Object.keys(CAMERA_POSES), ...api };
    return () => {
      gl.info.autoReset = true;
      delete window.__semaai;
    };
  }, [debug, gl, sim, api, get]);
  useFrame((_, dt) => {
    sim.advance(dt);
    dynamics.update(Math.min(dt, 0.1) * sim.timeScale);
    universe.material.uniforms.uTime.value = sim.time;
    if (debug) {
      const s = stat.current;
      s.fps += (1 / Math.max(dt, 1e-4) - s.fps) * 0.05;
      s.calls = gl.info.render.calls;
      s.tris = gl.info.render.triangles;
      gl.info.reset();
    }
  }, -1);
  return null;
};

// pose = null -> Overview (free orbit within limits). Otherwise an eased, slightly arced move.
const CameraRig = ({ pose, reduced }) => {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const controls = useRef();
  const st = useRef({ look: TARGET.clone(), tween: null, mounted: false, pose: undefined, since: 0, base: AZIMUTH, active: false, dragging: false });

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
  };

  useLayoutEffect(() => {
    const s = st.current;
    const c = controls.current;
    const aspect = size.width / Math.max(1, size.height);
    const d = overviewDistance(aspect);
    if (scene.fog) scene.fog.density = FOG_AT_36 * (36 / d);
    if (c) {
      c.minDistance = d * 0.88;
      c.maxDistance = d * 1.12;
      c.enabled = false;
    }
    const p1 = new THREE.Vector3();
    const l1 = new THREE.Vector3();
    if (pose) {
      l1.fromArray(pose.target);
      p1.fromArray(pose.position).sub(l1).multiplyScalar(Math.min(2.2, Math.max(1, 1.45 / aspect))).add(l1);
    } else {
      l1.copy(TARGET);
      p1.copy(TARGET).addScaledVector(DIR, d);
    }
    const resizeOnly = s.mounted && s.pose === pose;
    const dur = !s.mounted || resizeOnly || reduced ? 0 : MOVE_SECONDS;
    s.mounted = true;
    s.pose = pose;
    s.tween = { t: 0, dur, p0: camera.position.clone(), l0: s.look.clone(), p1, l1, free: !pose };
    if (dur === 0) settle();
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
      camera.position.y += Math.sin(k * Math.PI) * 1.2; // slight arc, never cuts through buildings
      s.look.lerpVectors(tw.l0, tw.l1, k);
      camera.lookAt(s.look);
      if (tw.t >= 1) settle();
      return;
    }
    if (!c || s.pose || s.dragging || reduced) return;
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

// Golden hour: cool dusk sky, one warm key from the upper left-front, a cool fill and a thin warm rim.
const Lights = ({ sim, tier }) => {
  const shop = useRef();
  useFrame(() => {
    if (!shop.current) return;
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
  return (
    <div className="semaai-debug" data-testid={SEMAAI_WORLD.debug}>
      <div>
        fps {stats.fps.toFixed(0)} · draw calls {stats.calls} · tris {stats.tris} · t {sim.time.toFixed(1)}s · x{sim.timeScale.toFixed(2)}
      </div>
      <div>
        loops {sim.stats.loops} · needs {sim.needs.map((n) => `${n.typeName}@P${n.plot + 1}`).join(", ") || "none"} · shelf {[0, 1, 2].map((c) => sim.shelfCount(c)).join("/")} · truck {tr.state} x{tr.x.toFixed(1)} v{tr.speed.toFixed(1)}
      </div>
      <div>plots {sim.plots.map((p) => p.state).join(" · ")} · watchdog {sim.stats.watchdog} · separations {sim.stats.separations}</div>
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
              <td>{a.carry ? (a.carry.item || `crate ${a.carry.crate}`) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default function SemaaiWorld({ tierName = "high", debug = false, onReady }) {
  const tier = TIERS[tierName] || TIERS.high;
  const reduced = useMemo(prefersReducedMotion, []);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const [poseName, setPoseName] = useState(() => (debug && CAMERA_POSES[params.get("pose")] ? params.get("pose") : "overview"));

  const sim = useMemo(() => {
    const s = createSimulation({ seed: 20250215 });
    // debug only: ?t=<seconds> fast-forwards the simulation before the first frame
    const skip = debug ? Math.min(1800, Number(params.get("t")) || 0) : 0;
    for (let i = 0; i < skip * 60; i++) s.tick();
    return s;
  }, [debug, params]);
  const scene = useMemo(() => buildScene(), []);
  const universe = useMemo(() => buildUniverse(tier.dust), [tier.dust]);
  const dynamics = useMemo(() => createDynamics(sim, scene, tier, reduced), [sim, scene, tier, reduced]);
  useEffect(() => dynamics.attach(), [dynamics]);
  const api = useMemo(() => ({ setPose: setPoseName }), []);

  return (
    <div className="semaai-stage">
      <div className="semaai-canvas" role="img" aria-label={SCENE_LABEL} data-testid={SEMAAI_WORLD.canvas}>
        <Canvas
          shadows={tier.shadows ? "soft" : false}
          flat={tier.bloom /* with the composer active, tone mapping happens once, in the composer */}
          dpr={[1, tier.dpr]}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          camera={{ fov: FOV, near: 1, far: 400, position: [-17, 15, 20] }}
          onCreated={({ gl, camera }) => {
            if (!tier.bloom) gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            camera.layers.enable(FX_LAYER);
            requestAnimationFrame(() => onReady && onReady());
          }}
        >
          <color attach="background" args={[PAL.bg]} />
          <fogExp2 attach="fog" args={[PAL.bg, FOG_AT_36]} />
          <SimDriver sim={sim} debug={debug} dynamics={dynamics} universe={universe} api={api} />
          <CameraRig pose={CAMERA_POSES[poseName]} reduced={reduced} />
          <Lights sim={sim} tier={tier} />
          <primitive object={universe.group} />
          <primitive object={scene.root} />
          <primitive object={dynamics.root} />
          <Agents sim={sim} tier={tier} />
          {tier.bloom && (
            <EffectComposer multisampling={4}>
              <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.15} intensity={0.5} radius={0.65} />
              <Vignette offset={0.25} darkness={0.6} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Canvas>
      </div>
      {debug && <DebugOverlay />}
    </div>
  );
}
