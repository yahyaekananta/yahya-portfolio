// Small seeded RNG (mulberry32). Deterministic, no dependencies.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A shuffled bag that refills itself. `avoidRepeat(v)` says which values may
// never be drawn twice in a row (across refills too).
export function makeBag(rng, items, avoidRepeat = () => true) {
  let bag = [];
  let last;
  return function draw() {
    if (!bag.length) {
      bag = items.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      const top = bag.length - 1;
      if (bag[top] === last && avoidRepeat(last)) {
        const k = bag.findIndex((v) => v !== last);
        if (k >= 0) [bag[top], bag[k]] = [bag[k], bag[top]];
      }
    }
    last = bag.pop();
    return last;
  };
}
