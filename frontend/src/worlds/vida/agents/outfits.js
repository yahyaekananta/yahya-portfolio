// Hand-authored outfits. Everyone is clothed and carries something; nobody is plain.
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
};

const HAIR = { black: "#262322", brown: "#4D3222", auburn: "#8C4D2E", tan: "#A57A4D" };

// hair: bald | short | bowl | bob. head wear: cap | beanie | hood | staffCap.
export const OUTFITS = [
  { name: "Office worker", skin: SKIN[0], hair: "short", hairColor: HAIR.black, jacket: CLOTH.navy, shirt: CLOTH.white, pants: CLOTH.charcoal, shoes: CLOTH.brown, lanyard: true, carry: "briefcase" },
  { name: "Office worker", skin: SKIN[2], hair: "bowl", hairColor: HAIR.black, jacket: CLOTH.charcoal, shirt: CLOTH.cream, pants: CLOTH.navy, shoes: CLOTH.darkBrown, lanyard: true, shoulderBag: true },
  { name: "Office worker", skin: SKIN[1], hair: "bob", hairColor: HAIR.auburn, jacket: CLOTH.slate, shirt: CLOTH.white, pants: CLOTH.charcoal, shoes: CLOTH.black, lanyard: true, carry: "tote" },
  { name: "Commuter", skin: SKIN[3], hair: "short", hairColor: HAIR.black, headwear: "beanie", headwearColor: CLOTH.olive, jacket: CLOTH.olive, shirt: CLOTH.cream, pants: CLOTH.charcoal, shoes: CLOTH.brown, shoulderBag: true },
  { name: "Commuter", skin: SKIN[4], hair: "short", hairColor: HAIR.black, jacket: CLOTH.brick, shirt: CLOTH.slate, pants: CLOTH.navy, shoes: CLOTH.black, backpack: CLOTH.charcoal },
  { name: "Student", skin: SKIN[1], hair: "bowl", hairColor: HAIR.brown, headwear: "cap", headwearColor: CLOTH.slate, shirt: CLOTH.cream, pants: CLOTH.slate, shoes: CLOTH.white, backpack: CLOTH.olive },
  { name: "Woman in a tan coat", skin: SKIN[0], hair: "bob", hairColor: HAIR.tan, jacket: CLOTH.tan, coat: true, shirt: CLOTH.cream, pants: CLOTH.charcoal, shoes: CLOTH.darkBrown, carry: "tote" },
  { name: "Office worker", skin: SKIN[3], hair: "bald", jacket: CLOTH.slate, shirt: CLOTH.white, pants: CLOTH.navy, shoes: CLOTH.brown, lanyard: true, carry: "briefcase" },
  { name: "Commuter", skin: SKIN[2], hair: "short", hairColor: HAIR.brown, jacket: CLOTH.cream, shirt: CLOTH.olive, pants: CLOTH.olive, shoes: CLOTH.brown, shoulderBag: true },
  { name: "Office worker", skin: SKIN[4], hair: "bob", hairColor: HAIR.black, jacket: CLOTH.charcoal, shirt: CLOTH.white, pants: CLOTH.slate, shoes: CLOTH.black, lanyard: true, backpack: CLOTH.navy },
];

export const FRAUD = {
  // "Mask spoof": looks like any office worker, but holds a full-face mask on a stick.
  masker: { name: "Mask spoof", skin: SKIN[2], hair: "short", hairColor: HAIR.black, jacket: CLOTH.navy, shirt: CLOTH.white, pants: CLOTH.charcoal, shoes: CLOTH.brown, lanyard: true, shoulderBag: true, mask: true },
  // "Fake ID": hood up, cap, white eye mask, holds a card.
  faker: { name: "Fake ID", skin: SKIN[1], hair: "bald", headwear: "hoodcap", headwearColor: CLOTH.black, jacket: CLOTH.charcoal, shirt: CLOTH.black, pants: CLOTH.black, shoes: CLOTH.black, lanyard: true, eyeMask: true, card: true },
};

export const STAFF = { name: "Staff", skin: SKIN[1], hair: "short", hairColor: HAIR.black, headwear: "staffCap", headwearColor: CLOTH.navy, shirt: CLOTH.grey, pants: CLOTH.navy, shoes: CLOTH.darkBrown, vest: true, lanyard: true };
