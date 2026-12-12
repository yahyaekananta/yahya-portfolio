// ONE editable file for every word shown in the Semaai world.
// Anything Yahya must fill in or confirm is marked [PLACEHOLDER ...] or [DRAFT, Yahya to edit].
// Do not add statistics here unless they are verified.

// Poster and still images (public asset URLs; replace with WebP under 200 KB each when available).
const IMG = "https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts";

export const semaaiWorldContent = {
  label: "Semaai, The Supply Road",
  pageTitle: "Semaai, The Supply Road — Yahya Ekananta",
  loader: "Building the village",

  images: {
    s1: { src: `${IMG}/d02b9c223af95faf_semaai-1.png`, alt: "A clay diorama of a village: a warehouse with stacked crates, an orange truck on the road, a small farm-supply shop and farmers in straw hats beside three field plots." },
    s2: { src: `${IMG}/0a4ff536e57b5c76_semaai-2.png`, alt: "A farmer in a straw hat shows a leaf to a small shop with a glowing phone on the counter, while an orange truck arrives with crates." },
    s3: { src: `${IMG}/0aa9368050eff2a0_semaai-3.png`, alt: "A farmer carries a sack away from a shop with full shelves and a notebook with a green check, next to a field of healthy seedlings." },
  },

  sceneLabel:
    "A clay diorama of a Semaai village. A warehouse on one side, a farm-supply shop in the middle and farm fields on the other side. A truck delivers stock along the road while farmers ask the shop for help.",

  // ---- bottom bar, drawer ----
  roleLine: "Senior UI/UX Designer at Semaai, 2023 to 2024 [DRAFT, Yahya to edit]",
  caseStudyLabel: "Case study coming soon",
  caseStudyUrl: null, // set a URL to turn the pill into a link
  caseStudies: [
    { label: "Search", url: null },
    { label: "Self Pick-Up", url: null },
  ],
  // DRAFT impact chips: stay marked until Yahya sets draft: false
  chips: [
    { text: "Search to Product Detail +6% (estimated)", draft: true },
    { text: "Self Pick-Up: up to 3% lower variable cost (estimated)", draft: true },
  ],
  draftTag: "[DRAFT, Yahya to edit]",
  drawer: {
    title: "Role, problem, impact",
    role: "Role",
    problem: "Problem",
    problemText: "[PLACEHOLDER: problem statement]",
    impact: "Impact",
    impactText: "[PLACEHOLDER: impact, add verified facts only]",
    source: "Source: semaai.com",
    sourceUrl: "https://semaai.com",
  },

  // ---- the 7 coachmark stops ----
  stops: [
    {
      id: "overview",
      title: "Semaai, The Supply Road",
      short: "Overview",
      body: "Semaai is a farmer-first agritech company in Indonesia. Its app helps local farm-supply shops stock up, so farmers can find what they need close to home.",
    },
    {
      id: "fields",
      title: "Farmers need it now",
      short: "Farmers and fields",
      body: "Farmers buy fertilizer, seeds and crop protection when their stock is running low and they need it right away. The nearest place to get it is their local shop.",
    },
    {
      id: "shop",
      title: "The local hub",
      short: "Toko Tani",
      body: "Toko Tani are small farm-supply shops. The owner orders fertilizer, seeds, pesticides and more from Semaai's marketplace in the app, instead of calling suppliers one by one.",
    },
    {
      id: "counter",
      title: "Advice and pay-later",
      short: "At the counter",
      body: "Klinik, Semaai's agri advice, helps shops learn about pests and crop diseases and what to use against them. Semaai Tempo lets a shop buy now and pay later, and the limit can grow when it pays on time.",
    },
    {
      id: "supply",
      title: "From warehouse to shop",
      short: "Warehouse and delivery",
      body: "Producers and distributors reach new markets through Semaai. Orders are stored, packed and delivered to the shop, or the shop can pick them up at a warehouse.",
    },
    {
      id: "value",
      title: "Everyone is connected",
      short: "The whole loop",
      body: "Shops restock fast and can pay later. Farmers find what they need nearby. Suppliers reach shops they could not reach before.",
    },
    {
      id: "myPart",
      title: "What I worked on",
      short: "My part",
      body: "[DRAFT, Yahya to edit] As Senior UI/UX Designer at Semaai (2023 to 2024), I designed marketplace features, including Search and Self Pick-Up.",
      showImpact: true,
    },
  ],

  tour: {
    take: "Take the tour",
    replay: "Replay tour",
    step: (n, total) => `Step ${n} of ${total}`,
    back: "Back",
    next: "Next",
    finish: "Finish",
    skip: "Skip tour",
    close: "Close",
    fullTour: "Take the full tour",
    goTo: (n, short) => `Go to step ${n}: ${short}`,
    welcome: "New here? Take a 1-minute tour of Semaai's world.",
    welcomeStart: "Start",
    welcomeNotNow: "Not now",
    exploreHint: "Click any person or place to see what is going on",
    pin: (short) => `Open: ${short}`,
  },

  controls: {
    back: "Back",
    pause: "Pause scene",
    play: "Play scene",
    soundOn: "Turn sound on",
    soundOff: "Turn sound off",
    tryIt: "Try it",
    info: "Role, problem, impact",
    readAsText: "Read as text",
    backTo3d: "Back to the 3D world",
    load3d: "Load 3D",
    playAnimation: "Play animation",
    lowerQuality: "Switched to a lighter version to keep things smooth.",
  },

  // ---- Try it ----
  tryIt: {
    title: "Try it",
    restock: "Restock the kiosk",
    restockIntro: "Pick what a farmer needs and watch the whole supply road respond.",
    needs: [
      { type: "pest", label: "Pests on the leaves" },
      { type: "soil", label: "Tired soil" },
      { type: "seed", label: "Empty plot needs seeds" },
    ],
    busy: "A restock is already running",
    steps: ["Farmer asks", "Shop checks the app", "Order sent", "Warehouse ships", "Shelf restocked", "Field turns green"],
    inStock: "The shelf already had this in stock, so no order was needed.",
    done: "Done",
    payLater: "Pay later",
    payLaterCaption: "Pay later lets a shop restock now and pay afterwards.",
    // mobile still sequence
    stillCards: [
      { image: "s2", focus: [40, 50, 1.25], text: "A farmer asks the shop for help" },
      { image: "s2", focus: [74, 46, 1.7], text: "The truck brings the stock" },
      { image: "s3", focus: [50, 50, 1.1], text: "The shelf is full again, and the crop recovers" },
    ],
  },

  // ---- click-to-inspect: what each figure is doing, in plain English ----
  roles: { farmer: "Farmer", owner: "Shop owner", picker: "Picker", driver: "Driver", truck: "Delivery truck" },
  doing: {
    farmer: {
      NOTICE: { pest: "Spotting pests on a leaf", soil: "Checking tired soil", seed: "Finding an empty plot" },
      WAIT_HOLD: "Waiting for the path to the shop to clear",
      WALK_TO_SHOP: "Walking to the shop for help",
      SERVE: "Asking the shop owner for help",
      WAIT_FOR_STOCK: "Waiting for the delivery to arrive",
      COLLECT: "Collecting the product at the counter",
      WALK_BACK: "Carrying the product back to the field",
      APPLY: { pest: "Spraying the plot", soil: "Spreading fertilizer", seed: "Planting new seeds" },
      CELEBRATE: "Happy with a healthy plot",
      CHAT_TRIP: "Chatting by the roadside",
      pose: { HOE: "Hoeing the soil", PLANT: "Planting seedlings", WATER: "Watering the crops", WEED: "Weeding the plot", REST_DRINK: "Taking a water break", CHAT: "Chatting by the roadside" },
      fallback: "Working the field",
    },
    owner: {
      SERVE_FARMER: "Listening to a farmer",
      CHECK_APP: "Checking advice in the app",
      ORDER_IN_APP: "Ordering stock in the app",
      WAIT_DELIVERY: "Waiting for the delivery",
      RECEIVE_DELIVERY: "Receiving the delivery",
      RESTOCK_SHELF: "Restocking the shelf",
      LEDGER: "Writing it in the pay-later book",
      HAND_OVER: "Handing the product to a farmer",
      fallback: "Tidying the shop",
    },
    picker: {
      PICK: "Packing an order",
      CARRY_TO_TRUCK: "Carrying a crate to the truck",
      LOAD: "Loading the truck",
      fallback: "Sorting stock at the warehouse",
    },
    driver: {
      UNLOAD: "Carrying crates to the shop",
      fallback: "Waiting at the warehouse",
    },
    truck: {
      IDLE: "Waiting at the warehouse dock",
      LOADING: "Being loaded with an order",
      DRIVE: "On its way with an order",
      UNLOAD: "Unloading at the shop",
      EXIT: "Heading out for the next run",
      RETURN: "Coming back to the warehouse",
      REVERSE_IN: "Reversing into the dock",
      fallback: "Out on the road",
    },
  },
  figureNames: { farmer: (n) => `Farmer ${n}`, owner: () => "Shop owner", picker: (n) => `Picker ${n}`, driver: () => "Driver" },

  plain: {
    title: "Semaai, The Supply Road",
    intro: "A text version of the 3D world, in seven short parts.",
  },
};

// Plain-English line for one agent (or the truck), mapped from the live sim state.
export function describeAgent(sim, a) {
  const d = semaaiWorldContent.doing;
  if (a === "truck") return d.truck[sim.truck.state] || d.truck.fallback;
  const table = d[a.kind];
  let line = table[a.state];
  if (a.kind === "driver") {
    if (a.state !== "UNLOAD") line = sim.truck.state === "DRIVE" || sim.truck.state === "UNLOAD" ? "Delivering to the shop" : sim.truck.state === "IDLE" || sim.truck.state === "LOADING" ? table.fallback : "Driving back to the warehouse";
  }
  if (line && typeof line === "object") line = line[a.errand ? a.errand.typeName : "pest"];
  if (!line && table.pose) line = table.pose[a.pose];
  return line || table.fallback;
}
