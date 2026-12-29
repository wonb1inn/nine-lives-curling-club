// The Midnight Whiskers skip: reads the house and calls a guard, a draw,
// or a take-out, then searches aim/spin/weight combinations against the
// same physics the player throws with.

import { SHEET, speedForDistance } from './config.js';
import { simulatePath } from './physics.js';
import { distanceToButton, stonesInHouse, stonesRemaining } from './state.js';

function gauss() {
  // Rough bell curve in [-1, 1] for human-ish execution error.
  return (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
}

function bestStoneOf(stones, team) {
  const mine = stonesInHouse(stones).filter((s) => s.team === team);
  return mine.length > 0 ? mine[0] : null;
}

function guardInLane(stones, team) {
  return stones.some(
    (s) =>
      !s.removed &&
      s.team === team &&
      s.x > SHEET.hogX &&
      s.x < SHEET.teeX - SHEET.houseR &&
      Math.abs(s.y - SHEET.centerY) < 70,
  );
}

// Pick the shot kind from the position, the way a skip would call it.
// The same read serves the AI's own stones and the hint shown to the
// player, so both skips judge the house by one set of eyes.
export function callShot(match, team) {
  const stones = match.stones;
  const other = team === 'ai' ? 'player' : 'ai';
  const myBest = bestStoneOf(stones, team);
  const theirBest = bestStoneOf(stones, other);
  const myLeft = stonesRemaining(match, team);
  const thrownTotal = match.thrown.player + match.thrown.ai;

  if (theirBest && (!myBest || distanceToButton(theirBest) < distanceToButton(myBest))) {
    // Early in the end, drawing around a stone that is not buried is
    // better than trading take-outs.
    const buried = distanceToButton(theirBest) < 52;
    if (thrownTotal >= 4 || buried || myLeft <= 2) {
      return { kind: 'takeout', target: theirBest };
    }
    return { kind: 'draw', target: null };
  }

  if (myBest && myLeft > 1 && !guardInLane(stones, team)) {
    // Sitting shot stone with stones in hand: protect it.
    return { kind: 'guard', target: myBest };
  }
  if (myBest && myLeft === 1 && theirBest) {
    // Last stone, already counting: guard the house rather than risk it.
    return { kind: 'guard', target: myBest };
  }
  return { kind: 'draw', target: null };
}

export function callAiShot(match) {
  return callShot(match, 'ai');
}

// The call in words, for the player's skip hint and the AI's line.
export function shotCallLabel(call) {
  if (call.kind === 'takeout') return 'Take-out — clear their shot stone';
  if (call.kind === 'guard') return 'Guard — protect your shot stone';
  return 'Draw — settle on the button';
}

function desiredPoint(match, call) {
  if (call.kind === 'takeout') {
    return { x: call.target.x, y: call.target.y };
  }
  if (call.kind === 'guard') {
    const laneY = call.target
      ? SHEET.centerY + (call.target.y - SHEET.centerY) * 0.55
      : SHEET.centerY;
    return { x: SHEET.hogX + 118, y: laneY };
  }
  // Draw: to the button, shaded away from any stone already near it.
  const near = stonesInHouse(match.stones)[0];
  let y = SHEET.centerY;
  if (near && Math.abs(near.y - SHEET.centerY) < 46) {
    y = SHEET.centerY + (near.y <= SHEET.centerY ? 44 : -44);
  }
  return { x: SHEET.teeX - 6, y };
}

// Search a small grid of aim offsets, spins and weights, scoring each by
// where the simulated stone finishes (or how squarely it meets the
// take-out target).
function searchShot(match, call, desired) {
  const baseAngle = Math.atan2(desired.y - SHEET.centerY, desired.x - SHEET.startX);
  const baseSpeed =
    call.kind === 'takeout'
      ? 535
      : speedForDistance(desired.x - SHEET.startX + 14);
  let best = null;

  for (const spin of [-1, -0.55, 0.55, 1]) {
    for (let aimStep = -6; aimStep <= 6; aimStep++) {
      const angle = baseAngle + aimStep * 0.011;
      for (const speedScale of [0.97, 1, 1.03]) {
        const speed = baseSpeed * speedScale;
        const sim = simulatePath(angle, speed, spin, match.stones);
        let cost;
        if (call.kind === 'takeout') {
          const closest = Math.min(
            ...sim.points.map((p) => Math.hypot(p.x - desired.x, p.y - desired.y)),
          );
          cost = closest + (sim.hitStone === call.target ? 0 : 260);
        } else {
          cost = Math.hypot(sim.end.x - desired.x, sim.end.y - desired.y);
          if (sim.hitStone) cost += 190; // clipping a guard ruins the shot
        }
        if (!best || cost < best.cost) {
          best = { angle, speed, spin, cost };
        }
      }
    }
  }
  return best;
}

const CALL_LINES = {
  guard: 'Midnight Whiskers call a guard.',
  draw: 'Midnight Whiskers draw to the button.',
  takeout: 'Midnight Whiskers call the take-out!',
};

// Full AI decision: kind, release angle/speed/spin, and whether the
// sweepers will work on it.
export function chooseAiShot(match) {
  const call = callAiShot(match);
  const desired = desiredPoint(match, call);
  const found = searchShot(match, call, desired);

  // Execution error keeps the cat beatable: a whisker of aim and weight.
  const angle = found.angle + gauss() * 0.0045;
  const speed = found.speed * (1 + gauss() * 0.016);

  return {
    kind: call.kind,
    angle,
    speed,
    spin: found.spin,
    targetX: desired.x,
    sweep: call.kind !== 'takeout' && Math.random() < 0.75,
    line: CALL_LINES[call.kind],
  };
}
