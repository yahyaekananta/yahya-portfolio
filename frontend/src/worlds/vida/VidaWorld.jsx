// VIDA world: "The Trust Gate". Canvas, lights, camera and the simulation driver.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei/core/OrbitControls";
import { EffectComposer, Bloom, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { createSimulation } from "./sim/simulation";
import { L } from "./sim/paths";
import { PAL, TIERS } from "./palette";
import { Platform, Universe } from "./scene/Platform";
import { Props } from "./scene/Props";
import { Agents } from "./agents/Agents";
import { FaceScanFX } from "./fx/FaceScanFX";

const FOV = 27;
const TARGET = new THREE.Vector3(1.0, 0.1, 1.0);
const DIR = new THREE.Vector3(14.5, 13.4, 15.5).normalize();
const AZIMUTH = Math.atan2(DIR.x, DIR.z);
const DEG = Math.PI / 180;
const TAN = Math.tan((FOV / 2) * DEG);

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

const CameraRig = () => {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const get = useThree((s) => s.get);
  const controls = useRef();
  const idle = useRef({ since: 0, base: AZIMUTH, active: false });

  useLayoutEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    // fit the whole platform; on tall/narrow screens stop pulling back and frame the gate instead
    const d = Math.max(Math.min(14.4 / (TAN * aspect), 62), 37);
    camera.position.copy(TARGET).addScaledVector(DIR, d);
    camera.lookAt(TARGET);
    if (scene.fog) {
      scene.fog.near = d + 10;
      scene.fog.far = d + 75;
    }
    const c = controls.current;
    if (c) {
      c.target.copy(TARGET);
      c.minDistance = d * 0.88;
      c.maxDistance = d * 1.12;
      c.update();
    }
    idle.current.active = false;
    idle.current.since = performance.now();
  }, [camera, scene, size]);

  // slow idle drift (about 1.5 degrees) that pauses on user input
  useFrame(() => {
    const c = controls.current;
    const st = idle.current;
    if (!c || st.dragging) return;
    const now = performance.now();
    if (!st.active) {
      if (now - st.since < 2500) return;
      st.active = true;
      st.base = c.getAzimuthalAngle();
      st.t0 = now;
    }
    c.setAzimuthalAngle(st.base + Math.sin((now - st.t0) * 0.00035) * 1.5 * DEG);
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
        idle.current.dragging = true;
        idle.current.active = false;
      }}
      onEnd={() => {
        idle.current.dragging = false;
        idle.current.since = performance.now();
      }}
    />
  );
};

const Lights = ({ sim, shadows }) => {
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
    if (scanner.current) scanner.current.intensity = 2.5 + fx.s * 3;
    if (gate.current) {
      gate.current.intensity = 4 + fx.g * 9;
      gate.current.color.copy(fx.teal).lerp(fx.coral, fx.fail * Math.min(1, fx.g * 1.5));
    }
  });
  return (
    <>
      <hemisphereLight args={["#4A5E9C", "#0A0E1C", 2.3]} />
      <directionalLight
        color="#FFD9B0"
        intensity={2.7}
        position={[-7, 20, 9]}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      <directionalLight color="#7C9BE0" intensity={1.4} position={[16, 9, 4]} />
      <directionalLight color="#A9DCFF" intensity={1.3} position={[-6, 7, -16]} />
      <pointLight ref={scanner} color={PAL.tealLight} intensity={2.5} distance={7} decay={2} position={[L.scannerX + 1.9, 2.7, 0]} />
      <pointLight ref={gate} color={PAL.tealLight} intensity={4} distance={7} decay={2} position={[L.stopX + 1.2, 2.6, 0.2]} />
      <pointLight color={PAL.amber} intensity={10} distance={7} decay={2} position={[1.2, 1.4, -5.8]} />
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

  return (
    <div className="vida-canvas" role="img" aria-label={SCENE_LABEL} data-testid="vida-world-canvas">
      <Canvas
        shadows={tier.shadows ? "soft" : false}
        dpr={[1, tier.dpr]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: FOV, near: 1, far: 400, position: [18, 14, 18] }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          requestAnimationFrame(() => onReady && onReady());
        }}
      >
        <color attach="background" args={[PAL.bg]} />
        <fog attach="fog" args={[PAL.bg, 44, 110]} />
        <SimDriver sim={sim} debug={debug} />
        <CameraRig />
        <Lights sim={sim} shadows={tier.shadows} />
        <Universe dustCount={tier.dust} />
        <Platform sim={sim} ripples={tierName !== "low"} />
        <Props sim={sim} />
        <Agents sim={sim} tier={tier} rigsRef={rigsRef} />
        <FaceScanFX sim={sim} rigsRef={rigsRef} simple={tierName === "low"} />
        {tier.bloom && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur luminanceThreshold={0.98} luminanceSmoothing={0.15} intensity={0.7} radius={0.7} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        )}
      </Canvas>
      {debug && <DebugOverlay />}
    </div>
  );
}
