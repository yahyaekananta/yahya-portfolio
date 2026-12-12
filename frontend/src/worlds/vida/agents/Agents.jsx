// Pooled agent rigs + the staff member + exit dust. Reads sim state every frame;
// no React state and no mesh creation after mount.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createFigure, animateFigure } from "./createFigure";
import { OUTFITS, FRAUD, STAFF } from "./outfits";
import { ST } from "../sim/simulation";
import { L } from "../sim/paths";
import { FIG, PAL } from "../palette";

const STAFF_YAW = Math.atan2(L.stopX - L.staff[0], 0 - L.staff[1]);
const STAFF_POINT_YAW = 1.0;
const DUST = 48;

export const Agents = ({ sim, tier, rigsRef }) => {
  const world = useMemo(() => {
    const group = new THREE.Group();
    const rigs = sim.agents.map(() => {
      const rig = createFigure({ blobShadow: !tier.shadows });
      rig.root.visible = false;
      rig.gen = -1;
      group.add(rig.root);
      return rig;
    });

    const staff = createFigure({ blobShadow: !tier.shadows });
    staff.configure(STAFF);
    staff.root.position.set(L.staff[0], 0, L.staff[1]);
    staff.root.scale.setScalar(FIG);
    staff.root.rotation.y = STAFF_YAW;
    staff.pose = { x: 0, y: 0, z: -0.06 };
    group.add(staff.root);

    // exit dust: one Points object, particles recycled
    const pos = new Float32Array(DUST * 3).fill(-999);
    const col = new Float32Array(DUST * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const dust = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    dust.frustumCulled = false;
    dust.layers.set(1); // light FX layer: never casts contact shadows
    group.add(dust);
    const parts = Array.from({ length: DUST }, () => ({ life: 0, vx: 0, vy: 0, vz: 0 }));

    return { group, rigs, staff, dust, parts, cursor: 0, last: sim.time };
  }, [sim, tier.shadows]);

  useEffect(() => {
    if (rigsRef) rigsRef.current = world.rigs;
    const teal = new THREE.Color(PAL.tealLight);
    const coral = new THREE.Color(PAL.coral);
    return sim.on("exit", (a) => {
      const { parts, dust } = world;
      const pos = dust.geometry.attributes.position.array;
      const col = dust.geometry.attributes.color.array;
      const c = a.fraud ? coral : teal;
      for (let n = 0; n < 9; n++) {
        const i = world.cursor++ % DUST;
        const p = parts[i];
        p.life = 0.9 + Math.random() * 0.4;
        p.vx = (Math.random() - 0.5) * 0.7;
        p.vy = 0.5 + Math.random() * 0.9;
        p.vz = (Math.random() - 0.5) * 0.7;
        pos[i * 3] = a.x + (Math.random() - 0.5) * 0.4;
        pos[i * 3 + 1] = 0.3 + Math.random() * 1.0;
        pos[i * 3 + 2] = a.z + (Math.random() - 0.5) * 0.4;
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
    });
  }, [sim, world, rigsRef]);

  useFrame(() => {
    const { rigs, staff, dust, parts } = world;
    const time = sim.time;
    const dt = Math.max(0, Math.min(0.1, time - world.last));
    world.last = time;

    for (let i = 0; i < rigs.length; i++) {
      const a = sim.agents[i];
      const rig = rigs[i];
      if (!a.active) {
        rig.root.visible = false;
        continue;
      }
      if (rig.gen !== a.gen) {
        rig.gen = a.gen;
        rig.configure(a.fraud ? FRAUD[a.fraud] : OUTFITS[a.outfit]);
      }
      rig.root.visible = true;
      const sink = a.state === ST.EXIT ? (1 - a.scale) * 0.35 : 0;
      rig.root.position.set(a.x, L.laneY - sink, a.z);
      rig.root.rotation.y = a.yaw;
      rig.root.scale.setScalar(FIG * a.scale);

      let mode = "walk";
      if (a.state === ST.SCAN || (a.state === ST.APPROACH && a.arrived)) mode = "station";
      else if (a.state === ST.DECISION) mode = a.fraud ? "recoil" : "station";
      rig.crack.visible = a.fraud === "masker" && (a.state === ST.DECISION || a.state === ST.REJECT || a.state === ST.EXIT);
      animateFigure(rig, { speed: a.speed, phase: a.phase, seed: a.seed, t: a.t, maskRaise: a.maskRaise, mode }, time);
    }

    // staff: idle fidget, raise hand (stop), then point to the side exit
    const mode = sim.staff.mode;
    const k = 1 - Math.exp(-dt * 9);
    const tx = mode === "raise" ? -1.95 : mode === "point" ? -1.45 : 0;
    const ty = mode === "point" ? -0.8 : 0;
    const tz = mode === "raise" ? -0.12 : -0.06;
    staff.pose.x += (tx - staff.pose.x) * k;
    staff.pose.y += (ty - staff.pose.y) * k;
    staff.pose.z += (tz - staff.pose.z) * k;
    const yawT = mode === "point" ? STAFF_POINT_YAW : STAFF_YAW;
    staff.root.rotation.y += (yawT - staff.root.rotation.y) * (1 - Math.exp(-dt * 5));
    animateFigure(staff, { speed: 0, phase: 0, seed: 3.3, t: 0, maskRaise: 0, mode: mode === "idle" ? "walk" : "station" }, time);
    staff.armR.rotation.set(staff.pose.x, staff.pose.y, staff.pose.z);
    if (mode === "idle") staff.armL.rotation.x = Math.sin(time * 0.7) * 0.05;

    // dust
    const pos = dust.geometry.attributes.position.array;
    let dirty = false;
    for (let i = 0; i < DUST; i++) {
      const p = parts[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      dirty = true;
      if (p.life <= 0) {
        pos[i * 3 + 1] = -999;
        continue;
      }
      pos[i * 3] += p.vx * dt;
      pos[i * 3 + 1] += p.vy * dt;
      pos[i * 3 + 2] += p.vz * dt;
    }
    if (dirty) {
      dust.geometry.attributes.position.needsUpdate = true;
      dust.geometry.attributes.color.needsUpdate = true;
    }
  });

  return <primitive object={world.group} />;
};
