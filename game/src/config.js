// Aurora Stones — shared rink geometry, teams and tuning constants.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 56,
  right: 1224,
  top: 118,
  bottom: 612,
  centreY: 365,
  hackX: 148,
  hogX: 792,
  houseX: 1036,
  houseY: 365,
  houseR: 148,
  backX: 1184,
};

export const STONE_R = 17;

export const TEAMS = [
  {
    id: 0,
    name: "Amber",
    short: "AMB",
    colour: "#f5a623",
    dark: "#9a5b00",
    light: "#ffd98a",
    isHuman: true,
  },
  {
    id: 1,
    name: "Teal",
    short: "TEA",
    colour: "#12b5a5",
    dark: "#06665d",
    light: "#8ff2e6",
    isHuman: false,
  },
];

export const MATCH = {
  ends: 4,
  stonesPerEnd: 6,
};

export const PHYSICS = {
  friction: 96, // px/s^2 on unswept ice
  sweptFrictionScale: 0.86,
  restitution: 0.93,
  stopSpeed: 7,
  curlBase: 0.03, // rad/s of heading rotation at release
  curlLate: 0.085, // rad/s as the stone slows and grips
  sweptCurlScale: 0.3,
};

export const SHOT = {
  minPower: 235,
  maxPower: 810,
  maxAim: 0.24, // radians either side of the centre line
  chargeSeconds: 1.55,
};

// Weight bands shown on the meter. Power is release speed in px/s, tuned so
// a draw (about 410) dies on the button and a guard (about 315) stops short
// of the house with the friction above.
export const WEIGHT_BANDS = [
  { label: "Hogged", upTo: 350, colour: "#64748b" },
  { label: "Guard", upTo: 392, colour: "#7dd3fc" },
  { label: "Draw", upTo: 468, colour: "#34d399" },
  { label: "Hit", upTo: 628, colour: "#fbbf24" },
  { label: "Peel", upTo: SHOT.maxPower, colour: "#f87171" },
];

export function weightLabel(power) {
  for (const band of WEIGHT_BANDS) {
    if (power <= band.upTo) return band.label;
  }
  return "Peel";
}

export const DIFFICULTIES = {
  casual: { label: "Casual", aimError: 0.011, powerError: 17, sweepChance: 0.35 },
  club: { label: "Club", aimError: 0.006, powerError: 10, sweepChance: 0.65 },
  pro: { label: "Pro", aimError: 0.003, powerError: 6, sweepChance: 0.9 },
};
