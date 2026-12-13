// The coachmark tour, as data: one entry per stop (the words live in kargoWorldContent).
// anchor = world position the card points at, or a name resolved every frame (a moving
// truck, the hologram); cameraPose = a name from cameraPoses.js; beacon = what glows in 3D;
// hint = director hint; mobile* = which still image and where its ring sits (x%, y%, zoom).
import { kargoWorldContent as content } from "../kargoWorldContent";
import { L } from "../sim/layout";

const TW = L.tower;
const K = L.towerScale;

const CFG = {
  overview: { anchor: null, cameraPose: "overview", beacon: null, hint: null, mobileImage: "k1", mobileFocus: [50, 50, 1] },
  shipper: { anchor: [-4.75, 1.0, -1.0], cameraPose: "shipper", beacon: { type: "area", x: -4.6, z: -1.3, rx: 1.9, rz: 3.1, y: L.terraceH + 0.06 }, hint: null, mobileImage: "k1", mobileFocus: [31, 50, 1.6], pin: [-4.75, 1.45, -1.0] },
  tower: { anchor: [TW.x + 0.13 * K, 1.2 * K, TW.z + 0.56 * K], cameraPose: "tower", gap: 130, beacon: { type: "ring", x: TW.x, z: TW.z + 0.1, r: 1.55 }, hint: null, mobileImage: "k3", mobileFocus: [40, 44, 1.5], pin: [TW.x, 4.3, TW.z] },
  fleet: { anchor: [4.4, 1.5, -0.2], cameraPose: "fleet", beacon: { type: "area", x: 4.35, z: -0.2, rx: 2.3, rz: 4.9 }, hint: "fleet", mobileImage: "k2", mobileFocus: [70, 52, 1.5], pin: [4.6, 1.75, 1.65] },
  match: { anchor: "holo", cameraPose: "match", gap: 120, beacon: { type: "follow", target: "matched", r: 1.9, r2: 1.05 }, hint: "match", mobileImage: "k2", mobileFocus: [50, 24, 1.5] },
  route: { anchor: "road", cameraPose: "route", gap: 130, beacon: { type: "path", target: "road", r: 1.9, r2: 1.05 }, hint: "route", mobileImage: "k3", mobileFocus: [72, 62, 1.5], pin: [1.2, 0.7, 4.95] },
  receiver: { anchor: [-3.3, 0.9, L.recv.z], cameraPose: "receiver", gap: 90, beacon: { type: "tracer", ring: { x: -2.7, z: L.recv.z, r: 1.5 }, after: { x: TW.x, z: TW.z + 0.1, r: 1.55 } }, hint: "receiver", mobileImage: "k1", mobileFocus: [50, 50, 1], pin: [-4.3, 1.75, L.warehouse.z] },
};

export const TOUR_STOPS = content.stops.map((s) => ({ ...s, ...CFG[s.id] }));
export const PIN_STOPS = TOUR_STOPS.map((s, i) => ({ ...s, index: i })).filter((s) => s.pin);

// Clickable zones in 3D (invisible boxes): centre, size, and the stop they open.
export const ZONES = [
  { stop: "shipper", pos: [-4.9, 0.5, -1.4], size: [3.4, 1.0, 5.6] },
  { stop: "tower", pos: [TW.x, 1.8, TW.z], size: [2.2, 3.6, 1.8] },
  { stop: "fleet", pos: [5.6, 0.05, -0.4], size: [1.4, 0.1, 9.0] },
  { stop: "route", pos: [0.4, 0.03, 5.0], size: [3.2, 0.06, 1.9] },
  { stop: "receiver", pos: [-4.3, 0.6, L.warehouse.z], size: [1.7, 1.2, 1.5] },
];

// the whole business loop for the tracer: shipper -> tower -> fleet -> shipper dock -> route -> receiver -> tower
export const LOOP = [
  [-4.75, -1.0], [-3.0, -2.6], [TW.x, TW.z + 1.3], [2.4, -2.6], [4.0, -2.0], [L.spineX, -1.9], [-1.2, -1.9], [L.spineX, -0.9],
  ...L.long,
  [-2.6, L.recv.z], [-1.6, 1.5], [TW.x, TW.z + 1.3],
];
