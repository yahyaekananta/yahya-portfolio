// Every timing of the Semaai simulation, in seconds (speeds in units per second).
// Tune here; nothing else hard-codes a duration.
export const T = {
  step: 1 / 60,

  firstNeed: 6,
  needEvery: [30, 45],
  maxActiveNeeds: 2,

  notice: 1.4,
  needRing: 1.2,
  consult: 5,
  checkApp: 1.5,
  orderTap: 1.2,
  orderBeam: 1.6,
  collect: 2,
  apply: 4,
  celebrate: 1.2,
  recover: 2,
  recoverSettle: 1,

  lift: 0.8,
  place: 0.7,
  handoff: 0.6,
  slap: 0.9,
  ledger: 2.5,
  hourglass: 2,
  slotGlow: 1,
  wave: 1,

  driverExit: 1.2,
  driverEnter: 1.0,
  truckDissolve: 0.6,
  truckAway: 3,

  farmerSpeed: 0.85,
  workerSpeed: 1.0,
  driverSpeed: 1.3,
  ownerSpeed: 0.9,
  speedJitter: 0.08,
  truckCruise: 2.6,
  truckAccel: 2.2,
  truckBrake: 2.6,
  truckReverse: 0.7,

  work: { HOE: 8, PLANT: 6, WATER: 7, WEED: 6 },
  rest: 3,
  chat: [6, 10],

  stuckReplan: 8,
  stuckRecover: 20,
};
