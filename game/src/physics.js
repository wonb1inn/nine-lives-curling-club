// Stone motion: ice drag, curl from rotation, sweeping, and collisions.

import { PHYSICS, SHEET } from './config.js';

let nextStoneId = 1;

export function createStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1..1; positive curls toward the bottom of the sheet
    angle: 0, // handle rotation, for drawing
    moving: false,
    removed: false,
    touchedStone: false,
  };
}

export function launchStone(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.touchedStone = false;
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}

// Advance every stone by dt seconds. `sweepingId` is the stone being swept
// (or null). Returns collision events: { impact } with impact in px/s.
export function stepStones(stones, dt, sweepingId = null) {
  const events = [];
  const live = stones.filter((s) => !s.removed);

  for (const stone of live) {
    if (!stone.moving) continue;
    const swept = stone.id === sweepingId;
    let speed = stoneSpeed(stone);
    if (speed <= PHYSICS.stopSpeed) {
      stopStone(stone);
      continue;
    }

    // Curl: rotation bends the path sideways, more as the stone slows.
    const curlAccel =
      (stone.spin * PHYSICS.curlK) / Math.max(speed, 95) *
      (swept ? PHYSICS.sweepCurlFactor : 1);
    const perpX = -stone.vy / speed;
    const perpY = stone.vx / speed;
    stone.vx += perpX * curlAccel * dt;
    stone.vy += perpY * curlAccel * dt;

    // Ice drag opposes travel; a swept path is slicker.
    speed = stoneSpeed(stone);
    const drag =
      PHYSICS.friction * (swept ? PHYSICS.sweepFrictionFactor : 1) * dt;
    const newSpeed = Math.max(0, speed - drag);
    if (newSpeed <= PHYSICS.stopSpeed) {
      // Glide the last few pixels, then rest.
      stone.x += stone.vx * dt * 0.5;
      stone.y += stone.vy * dt * 0.5;
      stopStone(stone);
    } else {
      stone.vx *= newSpeed / speed;
      stone.vy *= newSpeed / speed;
      stone.x += stone.vx * dt;
      stone.y += stone.vy * dt;
    }
    stone.angle += stone.spin * dt * 1.6;
    markOutOfPlay(stone);
  }

  // Pairwise collisions: equal masses swap the velocity component along
  // the line of centres, losing a little energy to the click.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      if (a.removed || b.removed) continue;
      if (!a.moving && !b.moving) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = SHEET.stoneR * 2;
      if (dist === 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal < 0) {
        const impulse = (-(1 + PHYSICS.restitution) * relNormal) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        a.moving = stoneSpeed(a) > PHYSICS.stopSpeed;
        b.moving = stoneSpeed(b) > PHYSICS.stopSpeed;
        // A struck stone picks up a whisper of the striker's turn.
        const spinShare = (a.spin - b.spin) * 0.18;
        a.spin -= spinShare;
        b.spin += spinShare;
        a.touchedStone = true;
        b.touchedStone = true;
        events.push({ impact: -relNormal, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
  return events;
}

function stopStone(stone) {
  stone.vx = 0;
  stone.vy = 0;
  stone.moving = false;
}

// A stone fully past the back line or off the side of the sheet is out.
export function markOutOfPlay(stone) {
  const r = SHEET.stoneR;
  if (
    stone.x - r > SHEET.backX ||
    stone.y + r < SHEET.top ||
    stone.y - r > SHEET.bottom ||
    stone.x + r < SHEET.left
  ) {
    stone.removed = true;
    stone.moving = false;
    stone.vx = 0;
    stone.vy = 0;
  }
}

// Simulate a throw on clean ice (no collisions) for the aim preview and
// the AI's shot search. Stops early if the path reaches another stone.
export function simulatePath(angle, speed, spin, stones = []) {
  const ghost = createStone('ghost', SHEET.startX, SHEET.centerY);
  launchStone(ghost, angle, speed, spin);
  const points = [{ x: ghost.x, y: ghost.y }];
  const others = stones.filter((s) => !s.removed);
  let hitStone = null;
  const dt = 1 / 90;
  for (let t = 0; t < 14 && ghost.moving; t += dt) {
    stepStones([ghost], dt, null);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 14) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    for (const other of others) {
      if (Math.hypot(ghost.x - other.x, ghost.y - other.y) < SHEET.stoneR * 2) {
        hitStone = other;
        ghost.moving = false;
        break;
      }
    }
    if (ghost.removed) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, end: { x: ghost.x, y: ghost.y }, hitStone };
}
