// 12 hand-authored outfits. Farmers always keep the straw hat; nobody is plain.
import { PAL } from "../palette";

const C = PAL.cloth;
const S = PAL.skin;

export const FARMER_OUTFITS = [
  { top: C.cream, legs: C.brown, skin: S[1], tool: "hoe" },
  { top: C.tan, legs: C.olive, skin: S[3], tool: "can" },
  { top: C.olive, legs: C.tan, skin: S[0], tool: "jug" },
  { top: C.brown, legs: C.cream, skin: S[2], tool: "hoe" },
  { top: C.sage, legs: C.brown, skin: S[4], tool: "can" },
  { top: C.mustard, legs: C.indigo, skin: S[1], tool: "hoe" },
  { top: C.terracotta, legs: C.tan, skin: S[3], tool: "jug" },
].map((o) => ({ kind: "farmer", hat: "straw", sash: C.sash, tunic: true, ...o }));

export const OWNER_OUTFIT = { kind: "owner", top: C.cream, legs: C.tan, skin: S[2], hat: null, sash: C.sash, tunic: true, apron: PAL.leaf };

export const PICKER_OUTFITS = [
  { kind: "picker", top: C.tan, legs: C.indigo, skin: S[3], hat: "flat", hatColor: C.brown, vest: true },
  { kind: "picker", top: C.tan, legs: C.brown, skin: S[0], hat: "flat", hatColor: C.indigo, vest: true },
  { kind: "picker", top: C.cream, legs: C.olive, skin: S[4], hat: "flat", hatColor: C.olive, vest: true },
];

export const DRIVER_OUTFIT = { kind: "driver", top: C.tan, legs: C.indigo, skin: S[1], hat: "cap", hatColor: PAL.orange, bag: true };

// seeded shuffle so neighbours always differ but the scene is the same on every load
export function pickOutfits(seed = 7) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const bag = FARMER_OUTFITS.slice();
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return { farmers: bag.slice(0, 4), owner: OWNER_OUTFIT, pickers: PICKER_OUTFITS.slice(0, 2), driver: DRIVER_OUTFIT };
}
