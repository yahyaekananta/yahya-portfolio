// The brief's draft coordinates are spaced for sculpted kiosks, pedestrian frontage,
// off-lane delivery pockets, and source bays. All world coordinates live here.
export const local = (p, x, z) => ({ x: p.x + Math.cos(p.yaw || 0) * x + Math.sin(p.yaw || 0) * z, z: p.z - Math.sin(p.yaw || 0) * x + Math.cos(p.yaw || 0) * z });
const row = [
  [-4.9,-0.35,-0.35,'blue'],[-3.55,1.25,-0.3,'terra'],[-1.85,2.65,-0.2,'teal'],
  [0.15,3.4,0,'terra'],[2.3,3.45,0.15,'teal'],[4.3,2.7,0.3,'terra'],
];
export const KIOSKS = row.map(([x,z,yaw,color],id) => {
  const k = { id, x,z,yaw,color, hero: id === 1 || id === 3 };
  k.owner = local(k, -0.48, 1.02);
  k.counter = local(k, 0.32, 1.6);
  k.queue = [local(k, 0.85,1.9),local(k, -0.65,1.9)];
  k.delivery = local(k, 0.45,-1.32);
  k.handover = local(k, -0.48,-0.88);
  return k;
});
export const SOURCES = {
  GROSIR: { x: -3.1, z: -5.75, yaw: 0, bay: {x:-3.6,z:-3.6}, worker: {x:-4.65,z:-4.2} },
  GUDANG: { x: 0.45, z: -6.2, yaw: 0, bay: {x:0.25,z:-4.2}, worker: {x:1.5,z:-3.4} },
  DEPOT: { x: 3.8,z:-5.85,yaw:-0.25,bay:{x:3.4,z:-4.2},worker:{x:4.65,z:-3.8} },
};
export const LOOP_POINTS = [ [-3.85,-1.8],[-2.6,-0.25],[-1,1.08],[0.9,1.7],[2.7,1.65],[4.15,0.8],[4.5,-0.65],[2.3,-1.55],[0,-1.7],[-2.2,-2.1] ];
export const L = {
  radius:7.8, kiosks:KIOSKS, sources:SOURCES,
  bench: {x:0,z:5.15,yaw:0},
  seats:[{x:-0.4,z:5.15},{x:0.4,z:5.15}],
  lamps:[{x:-5.8,z:1.2},{x:-1.4,z:5.7},{x:3.4,z:5.2}],
  signs:[{x:-4.9,z:-2.35,yaw:0.15},{x:4.8,z:0.7,yaw:0}],
  planner:{x:-1.05,z:-3.4},
  overflow:{x:6.2,z:-2.8},
  entries:[{x:-6.05,z:0.5},{x:5.35,z:4.25}],
};
