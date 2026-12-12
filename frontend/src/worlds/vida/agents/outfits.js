// Hand-authored outfits. Everyone is clothed and carries something; nobody is plain.
// Skin tones are warm browns (never grey).
const SKIN = ["#F0C8A0", "#E0A878", "#C98B5E", "#B26F45", "#8A5230"];

export const CLOTH = {
  navy: "#33426B",
  charcoal: "#3F434F",
  slate: "#5C6A85",
  olive: "#6B724C",
  tan: "#BC9A6E",
  cream: "#E8DEC9",
  brick: "#A64E3E",
  white: "#D9DDE3",
  grey: "#B9C0CC",
  brown: "#70492F",
  darkBrown: "#4B3323",
  black: "#23252D",
  teal: "#16A083",
};

const HAIR = { black: "#262322", brown: "#4D3222", auburn: "#8C4D2E", charcoal: "#3A3838" };

// top:      blazer | cardigan | hoodie | knit (sleeveless vest) | coat | none (shirt only)
// hair:     bald | crop | part | bob | bun
// headwear: cap | beanie | hood | staffCap
// bags:     backpack: colour | shoulderBag (messenger) | carry: briefcase | tote
// The list must keep 10 entries (the simulation draws outfit indices 0-9).
export const OUTFITS = [
  { name: "Office worker", skin: SKIN[0], hair: "crop", hairColor: HAIR.black, top: "blazer", jacket: CLOTH.navy, shirt: CLOTH.white, tie: CLOTH.brick, pants: CLOTH.charcoal, shoes: CLOTH.brown, lanyard: true, carry: "briefcase" },
  { name: "Office worker", skin: SKIN[2], hair: "part", hairColor: HAIR.black, top: "cardigan", jacket: CLOTH.charcoal, shirt: CLOTH.cream, pants: CLOTH.navy, shoes: CLOTH.darkBrown, lanyard: true, shoulderBag: true },
  { name: "Office worker", skin: SKIN[1], hair: "bob", hairColor: HAIR.auburn, top: "blazer", jacket: CLOTH.slate, shirt: CLOTH.white, pants: CLOTH.charcoal, shoes: CLOTH.black, lanyard: true, carry: "tote" },
  { name: "Commuter", skin: SKIN[3], hair: "crop", hairColor: HAIR.black, headwear: "beanie", headwearColor: CLOTH.olive, top: "hoodie", jacket: CLOTH.olive, shirt: CLOTH.cream, pants: CLOTH.charcoal, shoes: CLOTH.brown, lanyard: true, shoulderBag: true },
  { name: "Commuter", skin: SKIN[4], hair: "crop", hairColor: HAIR.black, top: "hoodie", jacket: CLOTH.brick, shirt: CLOTH.slate, pants: CLOTH.navy, shoes: CLOTH.black, lanyard: true, backpack: CLOTH.charcoal },
  { name: "Student", skin: SKIN[1], hair: "part", hairColor: HAIR.brown, headwear: "cap", headwearColor: CLOTH.slate, top: "knit", jacket: CLOTH.tan, shirt: CLOTH.cream, tie: CLOTH.navy, pants: CLOTH.slate, shoes: CLOTH.white, lanyard: true, backpack: CLOTH.olive },
  { name: "Woman in a tan coat", skin: SKIN[0], hair: "bun", hairColor: HAIR.auburn, top: "coat", jacket: CLOTH.tan, shirt: CLOTH.cream, pants: CLOTH.charcoal, shoes: CLOTH.darkBrown, lanyard: true, carry: "tote" },
  { name: "Office worker", skin: SKIN[3], hair: "bald", top: "none", shirt: CLOTH.white, tie: CLOTH.navy, pants: CLOTH.navy, shoes: CLOTH.brown, lanyard: true, carry: "briefcase" },
  { name: "Commuter", skin: SKIN[2], hair: "bun", hairColor: HAIR.brown, top: "cardigan", jacket: CLOTH.cream, shirt: CLOTH.olive, pants: CLOTH.olive, shoes: CLOTH.brown, lanyard: true, shoulderBag: true },
  { name: "Office worker", skin: SKIN[4], hair: "bob", hairColor: HAIR.charcoal, top: "blazer", jacket: CLOTH.charcoal, shirt: CLOTH.white, tie: CLOTH.teal, pants: CLOTH.slate, shoes: CLOTH.black, lanyard: true, backpack: CLOTH.navy },
];

export const FRAUD = {
  // "Mask spoof": looks like any office worker, but carries a face mask at their side.
  masker: { name: "Mask spoof", skin: SKIN[2], hair: "crop", hairColor: HAIR.black, top: "blazer", jacket: CLOTH.navy, shirt: CLOTH.white, pants: CLOTH.charcoal, shoes: CLOTH.brown, lanyard: true, shoulderBag: true, mask: true },
  // "Fake ID": hood up, cap, white eye mask, holds a card.
  faker: { name: "Fake ID", skin: SKIN[1], hair: "bald", headwear: "hood", headwearColor: CLOTH.black, top: "hoodie", jacket: CLOTH.charcoal, shirt: CLOTH.black, pants: CLOTH.black, shoes: CLOTH.black, lanyard: true, eyeMask: true, card: true },
};

export const STAFF = { name: "Staff", skin: SKIN[1], hair: "crop", hairColor: HAIR.black, headwear: "staffCap", headwearColor: CLOTH.navy, top: "none", shirt: CLOTH.grey, tie: CLOTH.navy, pants: CLOTH.navy, shoes: CLOTH.darkBrown, vest: true, belt: true, palm: true, lanyard: true };
