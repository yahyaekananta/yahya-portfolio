// Every layout point of the Kargo yard, in one place (world units, 1 unit is about 1 m;
// x to the right, z toward the default camera). Pure data: no three.js here.
//
// The brief's draft coordinates overlapped (the dispatcher stood inside a docked truck and the
// STAGE spot sat inside the parked row), so the yard is laid out around one central "spine"
// lane: trucks leave a bay, drive onto the spine, and reverse through a quarter arc into a
// dock; they come back down the spine and reverse into their bay the same way.
export const L = {
  platformR: 7.0,
  truckW: 0.95,

  spineX: 1.7, // the central north-south lane
  turnR: 1.0, // radius of the turns between the spine and a bay or the receiver lane
  dockR: 1.5, // radius of the reverse arcs from the spine into a shipper dock
  recvOutR: 1.4, // radius of the turn from the receiver lane onto the spine

  // shipper docks: the truck stands nose toward +x, rear against the dock edge
  docks: {
    A: { z: -1.9, rearX: -2.45, side: -1 }, // side: which side the driver steps out on (z sign)
    B: { z: 0.1, rearX: -2.45, side: 1 },
  },

  // receiver dock (front-left)
  recv: { z: 3.95, rearX: -3.0, colX: -0.8, R: 0.8, side: -1 },
  geofence: { x: -0.8, z: 3.95, r: 1.6 },

  // the long delivery lane: spine, a bend to the front rim, then left to the receiver column
  long: [
    [1.7, 1.6], [1.65, 2.8], [1.45, 4.0], [1.2, 4.95], [0.5, 5.7], [-0.3, 5.85], [-0.75, 5.25], [-0.8, 4.5], [-0.8, 3.15],
  ],

  // five bays in a row on the right, nose toward the centre (the fifth replaces the STAGE spot)
  bays: [
    { x: 3.9, z: -3.9, dock: "A" }, // EV bay, charger beside it
    { x: 4.6, z: -2.0, dock: "A" },
    { x: 4.6, z: -0.15, dock: "B" },
    { x: 4.6, z: 1.65, dock: "B" },
    { x: 4.2, z: 3.5, dock: "B" },
  ],
  trucks: [
    { variant: "ev", len: 2.4 },
    { variant: "container", len: 2.7 },
    { variant: "container", len: 2.7 },
    { variant: "box", len: 2.4 },
    { variant: "box", len: 2.4 },
  ],
  charger: { x: 3.75, z: -5.5 },

  // shipper yard (a low raised terrace left of x = terraceX)
  terraceX: -2.6,
  terraceH: 0.1,
  terraceZ: 2.65, // the terrace ends here toward the front
  terraceR: 6.8,
  slots: [
    { x: -4.75, z: -3.0 }, { x: -4.75, z: -2.0 }, { x: -4.75, z: -1.0 }, { x: -4.75, z: 0.0 }, { x: -4.75, z: 1.0 },
    { x: -5.75, z: -2.0 }, { x: -5.75, z: -1.0 }, { x: -5.75, z: 0.0 },
  ],
  forkLaneX: -3.8,
  forkPark: -3.7,
  kiosk: { x: -5.6, z: 2.25 },
  containers: { x: -3.65, z: -4.4 },

  tower: { x: -0.6, z: -4.85 },
  towerScale: 1.25,
  warehouse: { x: -4.3, z: 3.9, w: 1.4, d: 1.2, doorX: -3.6 },
  jack: { outX: -3.3, inX: -4.3, z: 3.95 },

  // home spots of the walking cast
  spots: {
    dispatcher: { x: -0.6, z: -3.75 },
    adminKiosk: { x: -4.7, z: 2.2 },
    adminWork: { x: -4.0, z: 1.9 },
    loaderA: { x: -3.0, z: -0.9 },
    receiver: { x: -3.4, z: 2.9 },
    owner: { x: 3.6, z: 5.3 },
    ownerInspect: { x: 4.2, z: 5.0 },
    checker: { x: -5.75, z: 0.95 },
    checkerB: { x: -5.3, z: 1.45 },
  },

  hologram: { x: -1.2, y: 2.9, z: -0.9 },
};

export const CARGO_COUNT = 24;
export const CARGO_TYPES = ["pallet", "container_load", "chilled"];
// which truck body carries which cargo
export const FITS = { pallet: ["box", "ev"], container_load: ["container"], chilled: ["box"] };
