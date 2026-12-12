// Layout + lanes of the plaza. Pure data and math, no three.js.
export const L = {
  startX: -8.0, // spawn point, hidden inside the scanner booth
  stopX: 2.4, // gate stop-mark (scan station)
  endX: 12.5, // end of the pass lane (platform edge)
  barrierCloseX: 5.7,
  gap: 1.3,
  laneY: 0.045,
  scannerX: -7.2,
  gateX: 4.9,
  kiosk: [3.95, 1.47, 1.3], // lens position (kiosk hangs on a bracket off the near pillar)
  holo: [3.25, 1.08, 1.95],
  staff: [0.45, 3.1],
  door: [1.8, 10.0],
  reject: [
    [2.4, 0],
    [2.1, 0.7],
    [1.8, 1.5],
    [1.8, 9.5],
  ],
};

export const S_STOP = L.stopX - L.startX;
export const S_END = L.endX - L.startX;
export const S_BARRIER_CLOSE = L.barrierCloseX - L.startX;
export const MAIN_YAW = Math.PI / 2; // walking along +X (figures face +Z at yaw 0)
export const KIOSK_YAW = Math.atan2(L.kiosk[0] - L.stopX, L.kiosk[2]);

const cum = [0];
for (let i = 1; i < L.reject.length; i++) {
  const dx = L.reject[i][0] - L.reject[i - 1][0];
  const dz = L.reject[i][1] - L.reject[i - 1][1];
  cum.push(cum[i - 1] + Math.hypot(dx, dz));
}
export const REJECT_LEN = cum[cum.length - 1];

// Arc-length sample of the reject lane -> writes x, z, yaw into `out`.
export function sampleReject(s, out) {
  const pts = L.reject;
  const d = Math.max(0, Math.min(REJECT_LEN, s));
  let i = 1;
  while (i < pts.length - 1 && cum[i] < d) i++;
  const a = pts[i - 1];
  const b = pts[i];
  const seg = cum[i] - cum[i - 1];
  const k = seg > 0 ? (d - cum[i - 1]) / seg : 0;
  out.x = a[0] + (b[0] - a[0]) * k;
  out.z = a[1] + (b[1] - a[1]) * k;
  out.yawTarget = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return out;
}
