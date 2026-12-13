// Named camera poses (position, target) for the Kargo world. Round 2 (the coachmark tour)
// drives these; in Round 1 they are reachable with ?debug=1&pose=<name>.
export const CAMERA_POSES = {
  overview: null, // fitted to the platform, free orbit within limits
  shipper: { position: [-1.5, 5.2, 7.5], target: [-3.9, 0.5, -0.9] },
  tower: { position: [2.9, 2.5, 0.2], target: [-0.7, 1.3, -4.1] },
  match: { position: [3.4, 4.2, 6.6], target: [-2.9, 1.5, -1.2] },
  fleet: { position: [-2.5, 5.5, 8.5], target: [4.2, 0.5, -0.2] },
  route: { position: [4.5, 9.5, 12.5], target: [0.3, 0.2, 3.2] },
  receiver: { position: [2.6, 4.6, 9.6], target: [-2.6, 0.5, 3.6] },
  myPart: { position: [1.6, 2.3, -1.2], target: [-0.5, 1.5, -4.3] },
};

export const MOVE_SECONDS = 1.1;
