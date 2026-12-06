// Your products. `url` = site opened by "Visit site" (new tab; empty = disabled).
// `iconSrc` = logo in /public/images/products/; `icon` = letter fallback if iconSrc is missing.
export const PRODUCTS = [
  {
    key: "titipdoa",
    name: "TitipDoa",
    status: "Live",
    description:
      "Collects prayer requests from family and friends for umrah and hajj pilgrims in one place, and marks which have been recited.",
    note: "Used by ~20 people during umroh",
    url: "https://titipdoa.com/",
    iconSrc: "/images/products/titipdoa.svg",
    icon: { letter: "T", bg: "#2f6b5a", fg: "#e9d8a6" },
  },
  {
    key: "planpenguin",
    name: "PlanPenguin",
    status: "Live",
    description:
      "Turns group trip ideas into a real plan — everyone picks dates, votes on options, and leaves the group-chat chaos behind.",
    url: "https://planpenguin.com/",
    iconSrc: "/images/products/planpenguin.svg",
    icon: { letter: "P", bg: "#0f2140", fg: "#5b9cf5" },
  },
  {
    key: "istiqoma",
    name: "Istiqoma",
    status: "Live",
    description:
      "Helps Muslims build consistent daily worship — prayers, dzikir, Qur’an reading, and gentle streaks.",
    url: "https://istiqoma.com/",
    iconSrc: "/images/products/istiqoma.webp",
    icon: { letter: "I", bg: "#f4f4f2", fg: "#1f5a4c" },
  },
  {
    key: "tumbuhbaik",
    name: "TumbuhBaik",
    status: "Beta",
    description:
      "Helps parents build good habits in their kids — including Indonesia’s 7 KAIH — through activities, points, and family rewards.",
    url: "https://tumbuh-baik.replit.app/",
    iconSrc: "/images/products/tumbuhbaik.svg",
    icon: { letter: "T", bg: "#d6f1e4", fg: "#2e7a5a" },
  },
];
