// Nine Lives Curling Club — sheet geometry, teams and tuning constants.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 28,
  right: 1252,
  top: 82,
  bottom: 664,
  centerY: 373,
  hackX: 112,
  startX: 156,
  hogX: 738,
  teeX: 1028,
  backX: 1158,
  houseR: 116,
  stoneR: 17,
};

export const HOUSE_RINGS = [
  { r: 116, fill: '#3b82c4' },
  { r: 80, fill: '#f4f8fb' },
  { r: 44, fill: '#d84a4a' },
  { r: 15, fill: '#f4f8fb' },
];

export const TEAMS = {
  player: {
    id: 'player',
    name: 'Marmalade Paws',
    short: 'MAR',
    stone: '#f59e0b',
    stoneDark: '#b45309',
    stoneLight: '#fcd34d',
    ink: '#7c2d12',
  },
  ai: {
    id: 'ai',
    name: 'Midnight Whiskers',
    short: 'MID',
    stone: '#14b8a6',
    stoneDark: '#0f766e',
    stoneLight: '#5eead4',
    ink: '#134e4a',
  },
};

export const MATCH = {
  ends: 4,
  stonesPerTeam: 6,
  firstHammer: 'player',
};

export const PHYSICS = {
  friction: 56, // px/s^2 of ice drag on a sliding stone
  curlK: 1350, // lateral curl grows as the stone slows: accel = curlK / speed
  restitution: 0.92,
  stopSpeed: 7,
  sweepFrictionFactor: 0.78, // sweeping cuts drag, so the stone runs farther
  sweepCurlFactor: 0.35, // ...and holds a straighter line
};

// Charge power 0..1 maps to release speed with a curve that spreads the
// useful weights (guard / draw / hit) across the meter.
export function speedForPower(power) {
  const p = Math.min(1, Math.max(0, power));
  return 150 + 520 * Math.pow(p, 1.35);
}

export function powerForSpeed(speed) {
  const t = Math.min(1, Math.max(0, (speed - 150) / 520));
  return Math.pow(t, 1 / 1.35);
}

// Release speed that stops after travelling `distance` px on clean ice.
export function speedForDistance(distance) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, distance));
}

export const WEIGHT_ZONES = [
  { label: 'Guard', speed: speedForDistance(700) },
  { label: 'Draw', speed: speedForDistance(SHEET.teeX - SHEET.startX) },
  { label: 'Hit', speed: 520 },
];
