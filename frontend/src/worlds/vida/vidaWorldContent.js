// ALL case-study text for the VIDA world lives here. Edit freely.
// Anything Yahya still has to confirm is marked DRAFT or [PLACEHOLDER].
export const vidaWorldContent = {
  label: "VIDA, The Trust Gate",

  tour: {
    start: "Take the 60-second tour",
    prev: "Prev",
    next: "Next",
    finish: "Finish",
    stop: "Stop the tour",
    close: "Close",
  },

  // Order here is the order of the tour.
  hotspots: [
    {
      id: "what",
      label: "What",
      body: "VIDA checks that the person on the other side is real, and that their ID and device are genuine.",
    },
    {
      id: "who",
      label: "Who",
      body: "Banks, fintechs, marketplaces and clinics: anyone who needs to know who they're dealing with.",
    },
    {
      id: "how",
      label: "How it works",
      body: "Check the document, check the face is live, check the device. All in about a minute.",
      // labels for the three icon plaques floating in the 3D scene
      steps: [
        { icon: "id", label: "ID document" },
        { icon: "liveness", label: "Liveness" },
        { icon: "device", label: "Device" },
      ],
    },
    {
      id: "value",
      label: "Value",
      body: "Real customers get in fast. Fraud stops at the gate.",
    },
    {
      id: "mine",
      label: "My part",
      body: "I designed VIDA's verification experience, some of them including: document verification, zoom active-liveness, and color-flash liveness.",
      // shown only with ?debug=1
      draftNote: "[DRAFT, from CV, Yahya to edit]",
    },
  ],
};
