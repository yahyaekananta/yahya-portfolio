// Every timing and speed of the Kargo simulation, in one place (seconds, units per second).
export const T = {
  step: 1 / 60,
  pauseEase: 0.3,

  // one job
  jobEvery: 21,
  jobJitter: 3,
  firstJob: 2.5,
  bidAt: 1.5,
  matchAt: 4.0,
  assignAt: 6.5,
  maxActiveJobs: 3, // never more than 3 trucks away from the bays

  // trucks
  accel: 1.3,
  brake: 1.8,
  vStraight: 2.0,
  vCurve: 1.2,
  vReverse: 0.9,
  pauseBeforeReverse: 0.35,
  evTripCharge: 35,
  evMinCharge: 40,
  evChargeSecs: 8,

  // people
  walk: 1.0,
  turn: 6,
  stepOut: 0.8,
  stepIn: 0.8,
  tapPhone: 2.0,
  tapTablet: 1.6,

  // forklift, loading, unloading, yard
  forkSpeed: 1.6,
  forkTurn: 4,
  forkLift: 0.6,
  forkPlace: 0.6,
  boxLift: 0.8,
  boxPlace: 0.6,
  unloadUnit: 1.3,
  replenishEvery: 3,

  // FX (read by the renderer)
  orderBeam: 1.2,
  holoFill: 1.6,
  holoLife: 4.2,
  pinLife: 5.0,
  glyph: 1.0,
  ping: 1.5,
  geofence: 0.8,

  watchdogReplan: 8,
  watchdogHome: 20,
};
