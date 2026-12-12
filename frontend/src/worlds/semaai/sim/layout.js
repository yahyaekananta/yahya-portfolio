// Layout of the Semaai diorama. Pure data, no three.js. Every named point of interest
// lives here, in one place. Y is up, the road runs along +X.
export const L = {
  platformR: 13,
  road: { x0: -11.8, x1: 11.8, z0: -1.6, z1: 1.6, laneZ: -0.8 },
  crossingX: 5.6,

  warehouse: { x0: -10.4, x1: -5.6, z0: -6.4, z1: -2.8, h: 3.0, doorX: -8.0, doorW: 2.4, doorH: 2.2 },
  // colour-coded stacks: 0 green = fertilizer, 1 orange = pesticide, 2 cream sacks = seeds
  stacks: [
    { x: -11.7, z: -4.0 },
    { x: -11.7, z: -2.9 },
    { x: -10.0, z: -2.45 },
  ],
  inbound: { x: -11.75, z: -5.15 }, // the supplier inbound pile

  shop: { x0: 1.0, x1: 5.4, z0: -5.8, z1: -3.0, h: 2.6, counterZ: -2.8, counterH: 0.55 },
  shelfX: [1.9, 3.2, 4.5],
  shelfZ: -5.4,
  phone: { x: 3.2, z: -2.8 },
  ledger: { x: 2.2, z: -2.8 },
  sign: { x: 6.2, z: -2.75 },

  plots: [
    { x: 2.5, z: 4.4 },
    { x: 6.0, z: 4.4 },
    { x: 9.5, z: 4.4 },
  ],
  plotSize: { w: 3.0, d: 2.2, h: 0.18 },

  // truck
  DOCK_STOP: -8.0,
  SHOP_STOP: -1.0,
  EXIT_X: 11.8,
  ENTER_X: -11.8,
  REVERSE_FROM: -6.5,
  STOP_LINE: 2.4, // where the truck waits when someone is on the crossing
  truck: { len: 3.0, w: 1.4, h: 1.5, cabX: 0.8 },

  // warehouse crew. W1 (runner) owns the lane x = -10.75, W2 (loader) owns the apron.
  LANE_X: -10.75,
  PICK: [
    { x: -10.75, z: -4.0 },
    { x: -10.75, z: -2.95 },
    { x: -10.75, z: -2.4 },
  ],
  INBOUND_SPOT: { x: -10.75, z: -5.0 },
  PASS_POINT: { x: -10.75, z: -1.9 },
  LOAD_POINT: { x: -9.75, z: -1.85 },
  SACK_SPOT: { x: -9.25, z: -2.3 },
  DOOR_SPOT: { x: -8.0, z: -2.45 },
  W1_HOME: { x: -10.75, z: -3.5 },
  W2_HOME: { x: -6.7, z: -2.3 },

  // driver
  UNLOAD_POINT: { x: -2.7, z: -1.9 },
  HANDOFF_OUT: { x: 0.9, z: -2.3 },
  CAB_OUT_DX: 0.95, // cab door, relative to the truck centre

  // shop owner (never leaves the shop)
  HANDOFF_IN: { x: 1.3, z: -3.5 },
  OWNER_COUNTER: { x: 3.2, z: -3.55 },
  OWNER_Z: -3.55,
  OWNER_SHELF_Z: -4.6,
  OWNER_LEDGER: { x: 2.2, z: -3.55 },

  // farmers
  SERVE: [
    { x: 2.4, z: -2.0 },
    { x: 4.2, z: -2.0 },
  ],
  NORTH_Z: -2.0, // north sidewalk lane
  SOUTH_Z: 1.95, // south sidewalk lane
  CHAT: [
    { x: 7.2, z: -2.95 },
    { x: 8.3, z: -3.4 },
    { x: 9.4, z: -2.95 },
  ],
  // each farmer has a home plot and a work spot on the plot's road-side edge
  FARMERS: [
    { plot: 0, x: 1.9, z: 2.95 },
    { plot: 1, x: 5.1, z: 2.95, startChat: 0 },
    { plot: 2, x: 8.7, z: 2.95, startChat: 1 },
    { plot: 2, x: 10.3, z: 2.95 },
  ],
};

export const NEED_TYPES = ["soil", "pest", "seed"]; // index = shelf slot = crate colour
export const CRATE_COUNT = 12;
