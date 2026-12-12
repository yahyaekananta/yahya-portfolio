// The pooled clay cast: 4 farmers, the shop owner, 2 pickers and the driver.
// Rigs are created once; the frame loop only reads the simulation.
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createFigure, animateFigure } from "./createFigure";
import { pickOutfits } from "./outfits";

export const Agents = ({ sim, tier }) => {
  const { group, rigs } = useMemo(() => {
    const g = new THREE.Group();
    const fits = pickOutfits(11);
    let f = 0;
    let p = 0;
    const list = sim.agents.map((a) => {
      const outfit = a.kind === "farmer" ? fits.farmers[f++] : a.kind === "owner" ? fits.owner : a.kind === "picker" ? fits.pickers[p++] : fits.driver;
      const rig = createFigure(outfit, { blobShadow: !tier.shadows });
      g.add(rig.root);
      return rig;
    });
    return { group: g, rigs: list };
  }, [sim, tier.shadows]);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.1) * sim.timeScale;
    for (let i = 0; i < rigs.length; i++) animateFigure(rigs[i], sim.agents[i], sim.time, d);
  });

  return <primitive object={group} />;
};
