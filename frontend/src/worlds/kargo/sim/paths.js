// Lane geometry for the Kargo yard (pure maths, no three.js). A path is a list of samples
// { x, z, yaw, s } about 4 cm apart; corners are true arcs or centripetal Catmull-Rom
// curves, never hard polyline corners. yaw 0 looks along +z, yaw PI/2 along +x.
import { L } from "./layout";

const STEP = 0.04;
const n = (yaw) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) }); // left-turn normal of a heading

function builder(x, z, yaw) {
  const pts = [{ x, z, yaw, s: 0 }];
  const last = () => pts[pts.length - 1];
  const push = (px, pz, pyaw) => {
    const q = last();
    const d = Math.hypot(px - q.x, pz - q.z);
    if (d < 1e-6) return;
    pts.push({ x: px, z: pz, yaw: pyaw, s: q.s + d });
  };
  const api = {
    line(len) {
      const q = last();
      const k = Math.max(1, Math.ceil(len / STEP));
      for (let i = 1; i <= k; i++) push(q.x + Math.sin(q.yaw) * ((len * i) / k), q.z + Math.cos(q.yaw) * ((len * i) / k), q.yaw);
      return api;
    },
    // signed turn: a positive angle swings the heading from +z toward +x
    arc(R, angle) {
      const q = last();
      const sg = Math.sign(angle);
      const c = { x: q.x + sg * R * n(q.yaw).x, z: q.z + sg * R * n(q.yaw).z };
      const k = Math.max(2, Math.ceil((Math.abs(angle) * R) / STEP));
      for (let i = 1; i <= k; i++) {
        const y = q.yaw + (angle * i) / k;
        push(c.x - sg * R * n(y).x, c.z - sg * R * n(y).z, y);
      }
      return api;
    },
    // centripetal Catmull-Rom through the given points; the current point is the first knot
    through(list, endDir) {
      const q = last();
      const P = [{ x: q.x - Math.sin(q.yaw), z: q.z - Math.cos(q.yaw) }, { x: q.x, z: q.z }, ...list.map(([px, pz]) => ({ x: px, z: pz }))];
      const e = P[P.length - 1];
      P.push({ x: e.x + endDir[0], z: e.z + endDir[1] });
      let yaw = q.yaw;
      for (let i = 1; i < P.length - 2; i++) {
        const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
        const t0 = 0;
        const t1 = t0 + Math.sqrt(Math.hypot(p1.x - p0.x, p1.z - p0.z));
        const t2 = t1 + Math.sqrt(Math.hypot(p2.x - p1.x, p2.z - p1.z));
        const t3 = t2 + Math.sqrt(Math.hypot(p3.x - p2.x, p3.z - p2.z));
        const k = Math.max(4, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / STEP));
        for (let j = 1; j <= k; j++) {
          const t = t1 + ((t2 - t1) * j) / k;
          const mix = (a, b, ta, tb) => ({ x: (a.x * (tb - t) + b.x * (t - ta)) / (tb - ta), z: (a.z * (tb - t) + b.z * (t - ta)) / (tb - ta) });
          const a1 = mix(p0, p1, t0, t1);
          const a2 = mix(p1, p2, t1, t2);
          const a3 = mix(p2, p3, t2, t3);
          const b1 = mix(a1, a2, t0, t2);
          const b2 = mix(a2, a3, t1, t3);
          const c = mix(b1, b2, t1, t2);
          const prev = last();
          let y = Math.atan2(c.x - prev.x, c.z - prev.z);
          while (y - yaw > Math.PI) y -= Math.PI * 2;
          while (y - yaw < -Math.PI) y += Math.PI * 2;
          yaw = y;
          push(c.x, c.z, y);
        }
      }
      return api;
    },
    done() {
      const len = last().s;
      // signed curvature (1 / radius), smoothed over a few samples
      const curv = pts.map((p, i) => {
        const a = pts[Math.max(0, i - 3)];
        const b = pts[Math.min(pts.length - 1, i + 3)];
        return b.s - a.s > 1e-6 ? (b.yaw - a.yaw) / (b.s - a.s) : 0;
      });
      const find = (s) => {
        let lo = 0;
        let hi = pts.length - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (pts[mid].s <= s) lo = mid;
          else hi = mid;
        }
        return lo;
      };
      return {
        pts,
        len,
        at(s, out) {
          const c = Math.max(0, Math.min(len, s));
          const i = find(c);
          const a = pts[i];
          const b = pts[Math.min(pts.length - 1, i + 1)];
          const k = b.s > a.s ? (c - a.s) / (b.s - a.s) : 0;
          out.x = a.x + (b.x - a.x) * k;
          out.z = a.z + (b.z - a.z) * k;
          out.yaw = a.yaw + (b.yaw - a.yaw) * k;
          out.curv = curv[i];
          return out;
        },
        // the tightest curvature over the next `ahead` units
        maxCurv(s, ahead) {
          let m = 0;
          for (let i = find(Math.max(0, s)); i < pts.length && pts[i].s <= s + ahead; i++) m = Math.max(m, Math.abs(curv[i]));
          return m;
        },
        // first arc length (at or after `from`) where test(point) holds
        firstS(test, from = 0) {
          for (let i = find(from); i < pts.length; i++) if (test(pts[i])) return pts[i].s;
          return len;
        },
      };
    },
  };
  return api;
}

const H = Math.PI / 2;

// Every path a truck can ever drive, built once. Reverse paths describe the direction of
// motion; the truck body faces the other way.
export function buildPaths() {
  const R = L.turnR;
  const DR = L.dockR;
  const sx = L.spineX;
  const bayArcX = sx + R;
  const RO = L.recvOutR;
  const recvArcX = sx - RO;
  const noseX = sx - DR;
  const P = { toDock: [], dockRev: {}, fromDock: {}, recvRev: [], toBay: [], bayRev: [] };

  L.trucks.forEach((tr, i) => {
    const bay = L.bays[i];
    const dock = L.docks[bay.dock];
    // bay -> spine -> the stop point one arc radius past the dock
    const b = builder(bay.x, bay.z, -H).line(bay.x - bayArcX);
    if (bay.dock === "A") b.arc(R, H).line(dock.z + DR - (bay.z + R)); // heading +z, dock A is entered from the back
    else b.arc(R, -H).line(bay.z - R - (dock.z - DR)); // heading -z, dock B is entered from the front
    P.toDock[i] = b.done();

    // receiver -> spine (heading -z) -> the stop point one arc radius past the bay
    const rc = L.recv.rearX + tr.len / 2;
    P.toBay[i] = builder(rc, L.recv.z, H)
      .line(recvArcX - rc)
      .arc(RO, H)
      .line(L.recv.z - RO - (bay.z - R))
      .done();
    P.toBay[i].recvClearS = recvArcX - rc + RO * H;
    // reverse arc into the bay
    P.bayRev[i] = builder(sx, bay.z - R, 0)
      .arc(R, H)
      .line(bay.x - bayArcX)
      .done();
    // reverse arc into the receiver dock
    P.recvRev[i] = builder(L.recv.colX, L.recv.z - L.recv.R, 0)
      .arc(L.recv.R, -H)
      .line(L.recv.colX - L.recv.R - rc)
      .done();
  });

  for (const key of ["A", "B"]) {
    const dock = L.docks[key];
    P.dockRev[key] = {};
    P.fromDock[key] = {};
    for (const len of [2.4, 2.7]) {
      const c = dock.rearX + len / 2;
      // reverse: A from the back (moving -z, then -x), B from the front (moving +z, then -x)
      P.dockRev[key][len] = (key === "A" ? builder(sx, dock.z + DR, Math.PI).arc(DR, H) : builder(sx, dock.z - DR, 0).arc(DR, -H)).line(noseX - c).done();
      // dock -> spine -> the long lane -> the receiver column
      const out = builder(c, dock.z, H)
        .line(bayArcX - 2 * R - c) // straight out first, so the tail swings clear of the other dock
        .arc(R, -H)
        .line(L.long[0][1] - (dock.z + R))
        .through(L.long.slice(1), [0, -1])
        .done();
      // the centre is clear, and the truck may have to hold here for the receiver dock
      out.holdS = out.firstS((p) => p.x <= -0.15 && p.z >= 5.6, 3);
      out.longS = out.firstS((p) => p.z >= L.long[0][1], 1);
      out.geoS = out.firstS((p) => Math.hypot(p.x - L.geofence.x, p.z - L.geofence.z) <= L.geofence.r, out.holdS);
      P.fromDock[key][len] = out;
    }
  }
  return P;
}

// ---- oriented boxes (used by the simulation's safety checks and by the test) ----
export function pointBoxDist(px, pz, box) {
  const dx = px - box.x;
  const dz = pz - box.z;
  const f = dx * Math.sin(box.yaw) + dz * Math.cos(box.yaw);
  const s = dx * Math.cos(box.yaw) - dz * Math.sin(box.yaw);
  return Math.hypot(Math.max(0, Math.abs(f) - box.hl), Math.max(0, Math.abs(s) - box.hw));
}

function corners(b) {
  const fx = Math.sin(b.yaw);
  const fz = Math.cos(b.yaw);
  const sx = Math.cos(b.yaw);
  const sz = -Math.sin(b.yaw);
  return [
    [1, 1], [1, -1], [-1, -1], [-1, 1],
  ].map(([a, c]) => ({ x: b.x + fx * b.hl * a + sx * b.hw * c, z: b.z + fz * b.hl * a + sz * b.hw * c }));
}

function segDist(p, a, b) {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(p.x - a.x - vx * t, p.z - a.z - vz * t);
}

// Gap between two oriented boxes (0 when they touch or overlap).
export function boxGap(a, b) {
  const ca = corners(a);
  const cb = corners(b);
  let m = Infinity;
  for (let i = 0; i < 4; i++) {
    if (pointBoxDist(ca[i].x, ca[i].z, b) === 0 || pointBoxDist(cb[i].x, cb[i].z, a) === 0) return 0;
    for (let j = 0; j < 4; j++) {
      m = Math.min(m, segDist(ca[i], cb[j], cb[(j + 1) % 4]), segDist(cb[i], ca[j], ca[(j + 1) % 4]));
    }
  }
  return m;
}

// ---- manoeuvres: a truck only ever stops at a bay, a dock, the receiver or the hold point.
// Each move between two of those is one manoeuvre with a footprint (the truck's body sampled
// along the way). A manoeuvre may start only once every running one has passed the last of
// its own samples that comes close to the new one, so trucks never meet mid-lane.
const SAMPLE = 0.2;
const MARGIN = 0.55;
let PLAN = null;
export function buildPlan() {
  if (PLAN) return PLAN;
  const P = buildPaths();
  const tmp = { x: 0, z: 0, yaw: 0, curv: 0 };
  const mans = [];
  const make = (truck, kind, segs) => {
    const tr = L.trucks[truck];
    const samples = [];
    const offs = [];
    segs.forEach(({ path, reverse, to }) => {
      offs.push(samples.length);
      const end = to == null ? path.len : to;
      const n = Math.ceil(end / SAMPLE);
      for (let i = 0; i <= n; i++) {
        path.at(Math.min(end, i * SAMPLE), tmp);
        samples.push({ x: tmp.x, z: tmp.z, yaw: reverse ? tmp.yaw + Math.PI : tmp.yaw, hl: tr.len / 2, hw: L.truckW / 2 });
      }
    });
    const m = { id: mans.length, truck, kind, samples, offs };
    mans.push(m);
    return m;
  };
  const byTruck = L.trucks.map((tr, i) => {
    const dock = L.bays[i].dock;
    const dep = P.fromDock[dock][tr.len];
    return {
      TO_SHIPPER: make(i, "TO_SHIPPER", [{ path: P.toDock[i] }, { path: P.dockRev[dock][tr.len], reverse: true }]),
      DEPART: make(i, "DEPART", [{ path: dep, to: dep.holdS }]),
      RETURN: make(i, "RETURN", [{ path: P.toBay[i] }, { path: P.bayRev[i], reverse: true }]),
    };
  });
  // last[a][b]: the last sample of a that comes within the margin of any sample of b (-1: never)
  const last = mans.map((a) =>
    mans.map((b) => {
      if (a.truck === b.truck) return -1;
      for (let i = a.samples.length - 1; i >= 0; i--) {
        const sa = a.samples[i];
        for (let j = 0; j < b.samples.length; j++) {
          const sb = b.samples[j];
          if (Math.hypot(sa.x - sb.x, sa.z - sb.z) > sa.hl + sb.hl + 1.2) continue;
          if (boxGap(sa, sb) < MARGIN) return i;
        }
      }
      return -1;
    })
  );
  PLAN = { paths: P, byTruck, last, SAMPLE };
  return PLAN;
}
