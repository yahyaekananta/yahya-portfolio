// The coachmark tour, as data: one entry per stop (text lives in semaaiWorldContent).
// anchor = world position the card points at; cameraPose = a name from cameraPoses.js;
// beacon = what glows in 3D; hint = director hint; mobile* = crop of the still image.
import { semaaiWorldContent as content } from "../semaaiWorldContent";

const CFG = {
  overview: { anchor: null, cameraPose: "overview", beacon: null, hint: null, mobileImage: "s1", mobileFocus: [50, 50, 1] },
  fields: { anchor: [6.0, 0.7, 4.4], cameraPose: "fields", beacon: { type: "area", x: 6.0, z: 4.4, rx: 5.5, rz: 1.9 }, hint: null, mobileImage: "s3", mobileFocus: [74, 50, 1.5], pin: [6.0, 1.3, 4.4] },
  shop: { anchor: [3.2, 2.75, -2.5], cameraPose: "shop", beacon: { type: "ring", x: 3.2, z: -4.2, r: 3.3 }, hint: null, mobileImage: "s2", mobileFocus: [33, 42, 1.5], pin: [3.2, 3.5, -4.4] },
  counter: { anchor: [3.2, 0.72, -2.8], cameraPose: "counter", beacon: { type: "ring", x: 3.2, z: -2.8, r: 0.55, y: 0.68 }, hint: "counter", mobileImage: "s3", mobileFocus: [36, 62, 1.7], pin: [2.0, 1.25, -2.6] },
  supply: { anchor: [-8.0, 2.5, -2.8], cameraPose: "supply", beacon: { type: "path", area: { x: -8.0, z: -4.6, rx: 3.3, rz: 2.7 } }, hint: "supply", mobileImage: "s1", mobileFocus: [34, 52, 1.6], pin: [-8.0, 3.7, -4.6] },
  value: { anchor: [0.5, 0.6, 0], cameraPose: "value", beacon: { type: "tracer" }, hint: null, mobileImage: "s1", mobileFocus: [50, 50, 1] },
  myPart: { anchor: [3.2, 0.72, -2.8], cameraPose: "myPart", beacon: { type: "ring", x: 3.2, z: -2.8, r: 0.4, y: 0.68 }, hint: null, mobileImage: "s2", mobileFocus: [37, 50, 2.0] },
};

export const TOUR_STOPS = content.stops.map((s) => ({ ...s, ...CFG[s.id] }));
export const PIN_STOPS = TOUR_STOPS.map((s, i) => ({ ...s, index: i })).filter((s) => s.pin);

// Clickable zones in 3D (invisible boxes): centre, size, and the stop they open.
export const ZONES = [
  { stop: "fields", pos: [6.0, 0.3, 4.4], size: [10.2, 0.6, 2.6] },
  { stop: "shop", pos: [3.2, 1.6, -4.7], size: [4.6, 3.2, 2.4] },
  { stop: "counter", pos: [3.2, 0.5, -2.8], size: [4.4, 1.0, 0.8] },
  { stop: "supply", pos: [-8.0, 1.5, -4.6], size: [4.9, 3.0, 3.7] },
  { stop: "supply", pos: [-4.5, 0.05, -0.8], size: [6.0, 0.1, 1.5] },
];
