// Where each hotspot pin sits in the world and how the camera frames it.
// pin: world position of the ring. focus: what the camera looks at. dist: camera distance.
export const HOTSPOT_POSES = {
  what: { pin: [4.9, 3.85, 0], focus: [4.3, 1.7, 0.2], dist: 15 }, // verification gate arch
  who: { pin: [-2.4, 2.25, 0], focus: [-2.2, 0.9, 0], dist: 19 }, // over the queue
  how: { pin: [2.0, 3.5, 2.6], focus: [2.46, 2.4, 1.9], dist: 13.5 }, // the three verification-step holograms at the gate
  value: { pin: [2.5, 0.15, 1.6], focus: [2.6, 0.6, 2.4], dist: 17 }, // where the pass and reject lanes split
  mine: { pin: [3.95, 2.0, 1.3], focus: [3.3, 1.3, 0.8], dist: 11 }, // face-scan kiosk
};

export const MOVE_SECONDS = 0.9; // pin click, close
export const TOUR_MOVE_SECONDS = 2; // camera move between tour stops
export const TOUR_STEP_MS = 12000; // 2 s move + about 10 s reading, x5 = 60 s
