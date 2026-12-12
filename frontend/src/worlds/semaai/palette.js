// Semaai world palette tokens (from the brief, tuned by eye against the references).
export const PAL = {
  bg: "#050505",
  platformSide: "#5A4C41",
  platformRim: "#8A7968",
  grass: "#587A30",
  grassDark: "#4A6626",
  grassLine: "#B9D36A",
  asphalt: "#6A625C",
  dash: "#E8DCC3",
  concrete: "#9A948C",
  soil: "#3A2112",
  soilLight: "#5A3A22",
  soilDry: "#7A5A3A",
  seedling: "#6FA83F",
  seedlingLight: "#9BCB5A",
  sick: "#C9A94A",
  leaf: "#2F6B4F",
  leafLight: "#4FB286",
  awningGreen: "#5C8A3C",
  awningCream: "#F1DDB8",
  orange: "#F28C28",
  orangeDark: "#C96A1B",
  cream: "#F4EBDD",
  sack: "#D8C7A3",
  wood: "#8B5A33",
  woodDark: "#5E3B22",
  wall: "#A89B8C",
  roof: "#8C8379",
  doorDark: "#3A332D",
  amber: "#FFB454",
  firefly: "#FFD27A",
  mint: "#5FE0A0",
  crateGreen: "#5C8A3C",
  board: "#2E3B33",
  glass: "#1E2422",
  tire: "#2A2623",
  skin: ["#E0A878", "#D49A6A", "#C98B5E", "#B26F45", "#8A5230"],
  hat: "#D9B27C",
  hatRim: "#B98B4E",
  cloth: {
    cream: "#EFE0C4", tan: "#C9A878", brown: "#8A5A34", olive: "#6B7A3A", sage: "#7FA060",
    sash: "#4F7F3A", terracotta: "#B5583A", mustard: "#D1A23A", indigo: "#3C4A6B",
  },
};

// crate colour by need type: 0 fertilizer (green), 1 pesticide (orange), 2 seeds (cream sack)
export const CRATE_COLORS = [PAL.crateGreen, PAL.orange, PAL.sack];

// Visual scale of the clay figures (sim units stay as in the brief).
export const FIG = 1.3;

export const TIERS = {
  high: { dpr: 2, shadows: true, shadowMap: 1024, bloom: true, fireflies: 56, dust: 120, ripples: true, lite: false },
  medium: { dpr: 1.5, shadows: false, shadowMap: 1024, bloom: false, fireflies: 44, dust: 70, ripples: true, lite: false },
  low: { dpr: 1, shadows: false, shadowMap: 512, bloom: false, fireflies: 40, dust: 0, ripples: false, lite: true },
};
