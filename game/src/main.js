// Nine Lives Curling Club — turn flow and the game loop.

import { MATCH, PHYSICS, SHEET, TEAMS, speedForDistance, speedForPower } from './config.js';
import { anyMoving, createStone, launchStone, simulatePath, stepStones } from './physics.js';
import {
  applyEndScore,
  createMatch,
  currentThrower,
  endComplete,
  endLabel,
  scoreEnd,
  startNextEnd,
  stonesRemaining,
} from './state.js';
import { callShot, chooseAiShot, shotCallLabel } from './ai.js';
import { RESTART_BUTTON, drawGame } from './render.js';
import { attachInput } from './input.js';
import {
  playEndChime,
  playRelease,
  playStoneClick,
  setMuted,
  setSweeping,
  unlockAudio,
} from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');

let match;
let phase; // aim | charging | sliding | aiWait | endBanner | matchOver
let phaseTimer = 0;
let message = '';
let aimAngle = 0;
let spinSteps = 1;
let power = null;
let activeStone = null;
let aiPlan = null;
let banner = null;
let countingIds = [];
let brushTrail = [];
let stoneTrail = [];
let helpOpen = false;
let sweepKeyDown = false;
let mouseSweepDown = false;
let sweepingNow = false;
let hoverRestart = false;
let muted = false;
let trailClock = 0;
let clickClock = 0;
let elapsed = 0;

function resetMatch() {
  match = createMatch();
  banner = null;
  countingIds = [];
  brushTrail = [];
  stoneTrail = [];
  activeStone = null;
  aiPlan = null;
  power = null;
  spinSteps = 1;
  aimAngle = 0;
  setSweeping(false);
  beginTurn(`${TEAMS.ai.name} lead off — you hold the hammer.`);
}

function beginTurn(prefix = '') {
  if (endComplete(match)) {
    finishEnd();
    return;
  }
  const thrower = currentThrower(match);
  if (thrower === 'ai') {
    phase = 'aiWait';
    phaseTimer = 0.95;
    message = prefix || `${TEAMS.ai.name} are reading the ice…`;
  } else {
    phase = 'aim';
    const left = stonesRemaining(match, 'player');
    const hammerNote = left === 1 && match.hammer === 'player' ? ' Last stone — the hammer!' : '';
    message = prefix || `Your stone — ${left} left this end.${hammerNote}`;
  }
}

function throwStone(team, angle, speed, spin) {
  const stone = createStone(team, SHEET.startX, SHEET.centerY);
  launchStone(stone, angle, speed, spin);
  match.stones.push(stone);
  match.thrown[team] += 1;
  activeStone = stone;
  stoneTrail = [];
  phase = 'sliding';
  playRelease();
}

function playerThrow() {
  const speed = speedForPower(power ?? 0);
  power = null;
  message = 'Away it goes — hold S or mouse to sweep!';
  throwStone('player', aimAngle, speed, spinSteps / 2);
}

function aiThrow() {
  aiPlan = chooseAiShot(match);
  message = aiPlan.line;
  throwStone('ai', aiPlan.angle, aiPlan.speed, aiPlan.spin);
}

// All stones have come to rest: clear hogged/out stones, then move on.
function settleStones() {
  setSweeping(false);
  sweepingNow = false;
  let note = '';
  if (
    activeStone &&
    !activeStone.removed &&
    !activeStone.touchedStone &&
    activeStone.x + SHEET.stoneR < SHEET.hogX
  ) {
    activeStone.removed = true;
    note = 'Hogged — short of the hog line, stone removed. ';
  } else if (activeStone && activeStone.removed) {
    note = 'Out of play. ';
  }
  activeStone = null;
  aiPlan = null;
  if (endComplete(match)) {
    finishEnd();
  } else {
    beginTurn(note);
  }
}

function finishEnd() {
  const summary = applyEndScore(match);
  countingIds = summary.countingIds;
  phase = 'endBanner';
  phaseTimer = 3.4;
  playEndChime(summary.winner === 'player');

  if (summary.blank) {
    banner = {
      title: `Blank end — no score`,
      sub: `${TEAMS[summary.hammerAfter].name} keep the hammer. Score ${match.scores.player}–${match.scores.ai}.`,
    };
  } else {
    banner = {
      title: `${TEAMS[summary.winner].name} score ${summary.points}`,
      sub: `Hammer passes to ${TEAMS[summary.hammerAfter].name}. Score ${match.scores.player}–${match.scores.ai}.`,
    };
  }
  if (summary.extraEndNext) {
    banner.sub += ' Tied — extra end coming up!';
  }
  message = `${endLabel(match)} complete.`;
}

function afterEndBanner() {
  banner = null;
  countingIds = [];
  brushTrail = [];
  stoneTrail = [];
  if (match.matchOver) {
    phase = 'matchOver';
    const winner = TEAMS[match.winner];
    banner = {
      title: match.winner === 'player' ? 'You win the bonspiel!' : `${winner.name} win`,
      sub: `Final score ${match.scores.player}–${match.scores.ai}. Press R or Restart to play again.`,
    };
    message = 'Match over.';
  } else {
    startNextEnd(match);
    beginTurn(`${endLabel(match)} — ${TEAMS[match.hammer].name} hold the hammer.`);
  }
}

function isSweeping() {
  if (phase !== 'sliding' || !activeStone || !activeStone.moving) return false;
  if (activeStone.team === 'player') return sweepKeyDown || mouseSweepDown;
  if (!aiPlan || !aiPlan.sweep) return false;
  // The AI sweepers only work when the stone is dying short of its mark.
  const speed = Math.hypot(activeStone.vx, activeStone.vy);
  const predictedStopX =
    activeStone.x + (activeStone.vx * speed) / (2 * PHYSICS.friction);
  return predictedStopX < aiPlan.targetX - 25;
}

function update(dt) {
  elapsed += dt;
  clickClock -= dt;

  if (phase === 'charging') {
    power = Math.min(1, (power ?? 0) + dt / 1.5);
  } else if (phase === 'aiWait') {
    phaseTimer -= dt;
    if (phaseTimer <= 0) aiThrow();
  } else if (phase === 'endBanner') {
    phaseTimer -= dt;
    if (phaseTimer <= 0) afterEndBanner();
  } else if (phase === 'sliding') {
    sweepingNow = isSweeping();
    setSweeping(sweepingNow);

    // Fixed small substeps keep collisions stable at hit weight.
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 240);
      const events = stepStones(match.stones, step, sweepingNow ? activeStone.id : null);
      for (const event of events) {
        if (clickClock <= 0) {
          playStoneClick(event.impact);
          clickClock = 0.05;
        }
      }
      remaining -= step;
    }

    trailClock -= dt;
    if (activeStone && activeStone.moving && trailClock <= 0) {
      trailClock = 0.045;
      stoneTrail.push({ x: activeStone.x, y: activeStone.y, life: 1 });
      if (sweepingNow) {
        const speed = Math.hypot(activeStone.vx, activeStone.vy) || 1;
        brushTrail.push({
          x: activeStone.x + (activeStone.vx / speed) * (SHEET.stoneR + 20),
          y: activeStone.y + (activeStone.vy / speed) * (SHEET.stoneR + 20),
          angle: Math.atan2(activeStone.vy, activeStone.vx),
          life: 1,
        });
      }
    }
    if (!anyMoving(match.stones)) settleStones();
  }

  for (const mark of brushTrail) mark.life -= dt * 0.55;
  brushTrail = brushTrail.filter((m) => m.life > 0);
  for (const mark of stoneTrail) mark.life -= dt * 0.8;
  stoneTrail = stoneTrail.filter((m) => m.life > 0);
}

function currentPreview() {
  if (phase !== 'aim' && phase !== 'charging') return null;
  const speed =
    phase === 'charging'
      ? speedForPower(power ?? 0)
      : speedForDistance(SHEET.teeX - SHEET.startX);
  return simulatePath(aimAngle, speed, spinSteps / 2, match.stones);
}

function render() {
  drawGame(ctx, {
    match,
    phase,
    message,
    time: elapsed,
    power: phase === 'charging' ? power : phase === 'aim' ? 0 : null,
    spinSteps,
    preview: currentPreview(),
    aimStone:
      phase === 'aim' || phase === 'charging'
        ? { team: 'player', x: SHEET.startX, y: SHEET.centerY, angle: spinSteps * 0.45 }
        : null,
    activeStone,
    sweeping: sweepingNow,
    brushTrail,
    stoneTrail,
    banner,
    // Live counting stones wear the gold ring between throws, so the
    // house reads at a glance; the end banner keeps its own set.
    countingIds:
      phase === 'sliding'
        ? []
        : countingIds.length > 0
          ? countingIds
          : scoreEnd(match.stones).counting.map((s) => s.id),
    callHint:
      phase === 'aim' || phase === 'charging'
        ? shotCallLabel(callShot(match, 'player'))
        : null,
    muted,
    helpOpen,
    hoverRestart,
  });
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.033, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (!helpOpen) update(dt);
  render();
  requestAnimationFrame(frame);
}

attachInput(canvas, {
  onAim(x, y) {
    hoverRestart =
      x >= RESTART_BUTTON.x &&
      x <= RESTART_BUTTON.x + RESTART_BUTTON.w &&
      y >= RESTART_BUTTON.y &&
      y <= RESTART_BUTTON.y + RESTART_BUTTON.h;
    if ((phase === 'aim' || phase === 'charging') && x > SHEET.startX + 40) {
      const angle = Math.atan2(y - SHEET.centerY, x - SHEET.startX);
      aimAngle = Math.max(-0.17, Math.min(0.17, angle));
    }
  },
  onPress(x, y) {
    unlockAudio();
    if (helpOpen) {
      helpOpen = false;
      return;
    }
    if (
      x !== null &&
      x >= RESTART_BUTTON.x &&
      x <= RESTART_BUTTON.x + RESTART_BUTTON.w &&
      y >= RESTART_BUTTON.y &&
      y <= RESTART_BUTTON.y + RESTART_BUTTON.h
    ) {
      resetMatch();
      return;
    }
    if (phase === 'aim') {
      phase = 'charging';
      power = 0;
      message = 'Charging… release to throw. Esc cancels.';
    } else if (phase === 'sliding') {
      mouseSweepDown = true;
    }
  },
  onRelease() {
    mouseSweepDown = false;
    if (phase === 'charging') playerThrow();
  },
  onSpin(delta) {
    if (phase === 'aim' || phase === 'charging') {
      spinSteps = Math.max(-2, Math.min(2, spinSteps + delta));
    }
  },
  onSweepKey(down) {
    sweepKeyDown = down;
  },
  onKey(action) {
    if (action === 'restart') resetMatch();
    if (action === 'help') helpOpen = !helpOpen;
    if (action === 'mute') {
      muted = !muted;
      setMuted(muted);
      message = muted ? 'Sound off. M turns it back on.' : 'Sound on.';
    }
    if (action === 'cancel' && phase === 'charging') {
      phase = 'aim';
      power = null;
      beginTurn();
    }
  },
});

// On-screen buttons for touch screens without a keyboard.
for (const [id, action] of [
  ['btn-spin-down', () => { spinSteps = Math.max(-2, spinSteps - 1); }],
  ['btn-spin-up', () => { spinSteps = Math.min(2, spinSteps + 1); }],
  ['btn-help', () => { helpOpen = !helpOpen; }],
  ['btn-restart', () => resetMatch()],
]) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', action);
}

resetMatch();
requestAnimationFrame(frame);

// A small handle for automated checks; harmless in play.
window.__nineLives = {
  get match() {
    return match;
  },
  get phase() {
    return phase;
  },
  get message() {
    return message;
  },
  get power() {
    return power;
  },
  get sweeping() {
    return sweepingNow;
  },
  get brushMarks() {
    return brushTrail.length;
  },
  ends: MATCH.ends,
};
