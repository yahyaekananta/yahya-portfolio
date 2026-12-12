// Design tokens for the VIDA world. Teal and coral are the only accents.
export const PAL = {
  bg: "#050505",
  platformSide: "#141B2D",
  platformTop: "#1A2238",
  teal: "#12B886",
  tealLight: "#5FE3C0",
  coral: "#FF6B57",
  amber: "#FFB454",
  contour: "#8AA4B8",
  arch: "#2B3660",
  archDark: "#0E1324",
  laneTeal: "#1C8576",
  laneCoral: "#CF5F4E",
  building: "#273259",
  buildingRoof: "#303C69",
};

// Visual scale of every clay figure (sim units stay as in the brief).
export const FIG = 1.45;

export const TIERS = {
  high: { dpr: 2, shadows: true, bloom: true, agents: 12, dust: 150 },
  medium: { dpr: 1.5, shadows: false, bloom: false, agents: 10, dust: 80 },
  low: { dpr: 1, shadows: false, bloom: false, agents: 6, dust: 0 },
};
