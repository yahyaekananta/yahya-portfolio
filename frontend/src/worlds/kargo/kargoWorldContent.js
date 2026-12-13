// ONE editable file for every word shown in the Kargo world.
// Anything Yahya must fill in or confirm is marked [PLACEHOLDER ...] or [DRAFT, Yahya to edit].
// How the markers render: with ?debug=1 they show as yellow badges. For visitors, a DRAFT
// marker is removed and its text shows plain; a PLACEHOLDER is hidden entirely.
// No company statistics here (truck, client or driver counts, funding, savings, NPS).

// Poster and still images (public asset URLs of kargo-1/2/3; swap for WebP under 200 KB when available).
const IMG = "https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts";

export const kargoWorldContent = {
  label: "Kargo, The Yard",
  pageTitle: "Kargo, The Yard — Yahya Ekananta",
  loader: "Building the yard",
  noWebgl: "This 3D world needs WebGL, which is not available in this browser.",

  images: {
    k1: { src: `${IMG}/a2bef57cb59061dd_kargo-1.png`, alt: "A clay diorama of a logistics yard: stacked cargo and containers on the left, a dispatch tower with a glowing map at the back, and five trucks parked on the right with workers in safety vests." },
    k2: { src: `${IMG}/891939154ea824ec_kargo-2.png`, alt: "A glowing ring with a check mark floats above a cargo cube on a truck, while a dispatcher with a headset and a loader in an orange vest stand beside it. Three other trucks carry pins." },
    k3: { src: `${IMG}/a5cecc4d8b900655_kargo-3.png`, alt: "A dispatcher with a headset and a tablet stands at the tower's map screen, which shows a glowing route and pins. A green truck drives along an amber route line." },
  },

  sceneLabel:
    "A clay diorama of a logistics yard at dusk. Cargo waits at a shipper dock on the left, a dispatch tower with a glowing map stands at the back, and five trucks are parked on the right. A matched truck loads at the dock, drives the route along the front and delivers to a receiver warehouse.",

  // ---- bottom bar, chip, pill, drawer ----
  roleLine: "[DRAFT, Yahya to edit] Product Designer at Kargo Tech, [PLACEHOLDER: years]",
  caseStudyLabel: "Case study coming soon",
  caseStudyLink: "Read the case study",
  caseStudyUrl: null, // set a URL to turn the pill into a link
  // from the CV draft: keeps "(estimated)" until Yahya confirms it. Do not add other numbers.
  chip: "[DRAFT, Yahya to edit] 2.5× faster matching (estimated)",
  drawer: {
    title: "Role, problem, impact",
    role: "Role",
    business: "Kargo is a tech-driven logistics company in Indonesia. It connects businesses that need to move goods with trucks that can carry them.",
    problem: "Problem",
    problemText: "[PLACEHOLDER: problem statement]",
    impact: "Impact",
    impactText: "[PLACEHOLDER: impact, add verified facts only]",
    source: "Source: kargo.tech",
    sourceUrl: "https://kargo.tech",
  },

  // ---- the 7 coachmark stops ----
  stops: [
    {
      id: "overview",
      short: "Overview",
      title: "Kargo, The Yard",
      body: "Kargo is a tech-driven logistics company in Indonesia. It connects businesses that need to move goods with trucks that can carry them, and keeps every trip visible.",
    },
    {
      id: "shipper",
      short: "Shippers",
      title: "Cargo that needs a truck",
      body: "Shippers like FMCG, electronics and e-commerce brands create delivery orders, one by one or in bulk. Each load has needs: size, weight, type and route.",
    },
    {
      id: "tower",
      short: "Kargo Nexus",
      title: "One platform for every party",
      body: "Kargo Nexus is Kargo's transport management system. Shippers, transporters and drivers work in one place instead of chasing each other by phone or email.",
    },
    {
      id: "fleet",
      short: "Transporters",
      title: "Trucks that fit the job",
      body: "Truck owners see available orders, bid transparently, and assign their trucks and drivers. Box, container and electric trucks each take the loads they fit.",
    },
    {
      id: "match",
      short: "The match",
      title: "The right truck for each load",
      body: "The system checks each load's needs against available trucks, picks the best fit, and the truck heads to the dock to load.",
    },
    {
      id: "route",
      short: "On the road",
      title: "Tracked every kilometer",
      body: "Every trip is tracked live with GPS. Geofences tell everyone when a truck arrives, so nobody has to call the driver to ask where they are.",
    },
    {
      id: "receiver",
      short: "Delivery and my part",
      title: "Proof in, invoice out, and my part",
      body: "Drivers confirm delivery with a digital proof of delivery, and transporters can invoice right away.",
      myPart: "[DRAFT, Yahya to edit] My part: I designed the matching engine inside Kargo's internal TMS.",
      showImpact: true,
    },
  ],

  tour: {
    take: "Take the tour",
    replay: "Replay tour",
    welcome: "New here? Take a 1-minute tour of Kargo's world.",
    welcomeStart: "Start",
    welcomeNotNow: "Not now",
    step: (n, m) => `Step ${n} of ${m}`,
    goTo: (n, name) => `Go to step ${n}: ${name}`,
    back: "Back",
    next: "Next",
    finish: "Finish",
    skip: "Skip tour",
    close: "Close",
    fullTour: "Take the full tour",
    pin: (name) => `Show: ${name}`,
    swipe: "Swipe or use the buttons to move between steps.",
  },

  controls: {
    back: "Back",
    soundOn: "Turn sound on",
    soundOff: "Turn sound off",
    pause: "Pause the scene",
    play: "Play the scene",
    paused: "Paused",
    tryIt: "Try it",
    info: "Role, problem and impact",
    readAsText: "Read as text",
    load3d: "Load 3D",
    playScene: "Play scene",
    backTo3d: "Back to the world",
    lowerQuality: "Switched to a lighter version to keep things smooth.",
  },

  // ---- click to inspect ----
  roles: {
    dispatcher: "Dispatcher",
    admin: "Shipper admin",
    loaderA: "Loader",
    loaderB: "Forklift operator",
    receiver: "Receiver",
    owner: "Fleet owner",
    checker: "Yard checker",
    driver: "Driver",
  },
  truckNames: { box: "Box truck", container: "Container truck", ev: "Electric truck" },
  bodyTypes: { box: "Box", container: "Container", ev: "Electric" },
  figureName: (role, n) => (n ? `${role} ${n}` : role),
  inspectList: "People and trucks in the scene",
  charge: "Charge",
  statusTrack: ["Matched", "Loading", "On the road", "Arrived", "Delivered"],
  doing: {
    truck: {
      PARKED: "Parked, ready for an order",
      CHARGING: "Charging at the post",
      MATCHED: "Matched to a load",
      TO_SHIPPER: "Heading to the shipper dock",
      DOCKING: "Backing into the dock",
      LOADING: "Loading at the dock",
      DEPARTING: "On the road, tracked live",
      ON_ROUTE: "On the road, tracked live",
      GEOFENCE: "Arriving at the receiver",
      DOCKING_RECV: "Backing into the receiver dock",
      UNLOADING: "Unloading at the receiver",
      EPOD: "Delivery confirmed",
      RETURNING: "Heading back to its bay",
      PARKING: "Parking",
    },
    dispatcher: { TAP_TABLET: "Matching a load to a truck", POINT: "Assigning the matched truck", NOD: "Assigning the matched truck", TALK_HEADSET: "Talking to a driver", default: "Watching every trip on the map" },
    admin: { TAP_TABLET: "Creating delivery orders", default: "Preparing the next orders" },
    loaderA: { LIFT: "Loading boxes", PLACE: "Loading boxes", WAVE_IN: "Guiding a truck into the dock", default: "Waiting for the next truck" },
    loaderB: { default: "Moving cargo with the forklift", IDLE: "Waiting for the next load" },
    receiver: { SIGN: "Signing for the delivery", WAVE_IN: "Guiding a truck to the dock", PUSH_JACK: "Unloading at the dock", default: "Waiting for the next delivery" },
    owner: { TAP_PHONE: "Bidding on an order", THUMBS_UP: "Assigning a truck and driver", default: "Watching for new orders" },
    checker: { default: "Checking cargo in the yard" },
    driver: { TAP_PHONE: "Checking the digital manifest", SIGN: "Confirming delivery (ePOD)", PLUG: "Plugging in the electric truck", SIT_DRIVE: "Driving", parked: "Waiting for an order", epod: "Confirming delivery (ePOD)", default: "With the truck" },
  },

  // ---- Try it ----
  tryIt: {
    title: "Try it",
    choose: "Pick something to try.",
    match: "Match the cargo",
    matchIntro: "Drag a load onto a truck.",
    matchIntroTouch: "Pick a load, then pick a truck.",
    track: "Track a shipment",
    trackIntro: "Follow one truck from the dock to the receiver.",
    loads: { pallet: "Pallet load", container_load: "Container load", chilled: "Chilled load" },
    needs: { pallet: "Needs a box or electric truck", container_load: "Needs a container truck", chilled: "Needs a refrigerated box truck" },
    fit: { best: "Best fit", good: "Good fit", no: "Doesn't fit" },
    pickLoad: (name) => `Pick up the ${name.toLowerCase()}`,
    pickTruck: (truck, fit) => `${truck}: ${fit}`,
    selected: (name) => `${name} picked. Now choose a truck.`,
    why: {
      pallet: "A pallet load needs a box truck or the electric truck.",
      container_load: "A container load needs a container truck.",
      chilled: "A chilled load needs a refrigerated box truck.",
      busy: "That truck is already on a job.",
      charge: "The electric truck needs to charge first.",
      gone: "That load just left the yard. Pick another one.",
    },
    auto: "Auto-match",
    steps: ["Order created", "Matched", "Loading", "On the road", "Delivered (ePOD)", "Invoiced"],
    queued: "Waiting for a free dock",
    failed: "That truck took another job. Try again.",
    done: "Done",
    stopTracking: "Stop tracking",
    trackWaiting: "Waiting for the next truck to leave the dock",
    mapLabel: "Mini map of the route with the truck's live position",
  },

  // ---- plain-text version (?plain=1) ----
  plain: {
    title: "Kargo, The Yard",
    intro: "A text version of the Kargo world: how a load finds a truck, how the trip is tracked, and my part in it.",
  },
};

// ---- what a clicked figure or truck is doing right now (mapped from the simulation state) ----
const C = kargoWorldContent;
export function describeAgent(sim, a) {
  const d = C.doing[a.kind];
  if (a.kind === "driver") {
    const t = sim.trucks[a.truck];
    if (a.seated && (t.state === "PARKED" || t.state === "CHARGING")) return d.parked;
    if (t.state === "EPOD") return d.epod;
    if (a.seated) return C.doing.truck[t.state] || d.SIT_DRIVE;
  }
  if (a.kind === "loaderB") return sim.forklift.state === "IDLE" ? d.IDLE : d.default;
  return d[a.pose] || d.default;
}
export const describeTruck = (t) => C.doing.truck[t.state] || C.doing.truck.PARKED;

// index of the current step on the 5-step status track (-1: no shipment yet)
const TRACK_EVENTS = ["MATCH", "LOAD", "DEPART", "GEOFENCE", "EPOD"];
export function trackStep(job) {
  if (!job) return -1;
  let k = -1;
  TRACK_EVENTS.forEach((e, i) => {
    if (job.events.includes(e)) k = i;
  });
  return k;
}
