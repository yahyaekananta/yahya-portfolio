// Named camera poses (position, target). Starting values from the brief, tuned by eye.
// Round 2 (the coachmark tour) drives these; in Round 1 they are reachable with ?pose=<name>.
export const CAMERA_POSES = {
  overview: null, // fitted to the platform, free orbit within limits
  fields: { position: [-6, 7.5, 14], target: [5.0, 0.5, 2.8] },
  shop: { position: [-4, 5.8, 8], target: [3.2, 1.3, -4.0] },
  counter: { position: [0.2, 2.5, 2.9], target: [3.2, 1.1, -3.9] },
  supply: { position: [-14, 8, 9], target: [-5.5, 0.8, -2.5] },
  value: { position: [-15, 14.5, 18], target: [0.5, 0.4, 0] },
  myPart: { position: [-5, 5.5, 8.5], target: [3.2, 1.5, -3.6] },
};

export const MOVE_SECONDS = 1.1;
