// Design tokens for the VIDA world. Teal and coral are the only accents.
export const PAL = {
  bg: "#05070F",
  platform: "#080C18",
  platformMid: "#0C1226",
  platformSide: "#060914",
  platformTop: "#080C18",
  teal: "#12B886",
  tealLight: "#2BD4C0",
  coral: "#FF6B5A",
  coralClay: "#E2604F",
  amber: "#FFB454",
  cream: "#EFE3CF",
  contour: "#8AA4B8",
  arch: "#1C2541",
  trim: "#222E50",
  archDark: "#121830",
  frame: "#0E1328",
  lane: "#171F3A",
  laneTeal: "#1C8576",
  laneCoral: "#CF5F4E",
  building: "#1C2541",
  buildingRoof: "#222E50",
};

// Visual scale of every clay figure (sim units stay as in the brief).
export const FIG = 1.45;

export const TIERS = {
  high: { dpr: 2, shadows: true, shadowMap: 2048, bloom: true, agents: 12, dust: 150 },
  medium: { dpr: 1.5, shadows: false, shadowMap: 1024, bloom: false, agents: 10, dust: 80 },
  low: { dpr: 1, shadows: false, shadowMap: 512, bloom: false, agents: 6, dust: 0 },
};
