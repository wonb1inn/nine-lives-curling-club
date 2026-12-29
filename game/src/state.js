// Match state: ends, throwing order, hammer, and scoring.

import { MATCH, SHEET } from './config.js';

export function otherTeam(team) {
  return team === 'player' ? 'ai' : 'player';
}

export function createMatch() {
  return {
    end: 1,
    extraEnds: 0,
    scores: { player: 0, ai: 0 },
    endScores: [], // { end, player, ai } per finished end, for the scoreboard
    hammer: MATCH.firstHammer,
    stones: [],
    thrown: { player: 0, ai: 0 },
    lastEndSummary: null,
    matchOver: false,
    winner: null,
  };
}

export function stonesRemaining(match, team) {
  return MATCH.stonesPerTeam - match.thrown[team];
}

export function endComplete(match) {
  return (
    match.thrown.player >= MATCH.stonesPerTeam &&
    match.thrown.ai >= MATCH.stonesPerTeam
  );
}

// The team without the hammer throws first; then they alternate, so the
// hammer team always delivers the last stone of the end.
export function currentThrower(match) {
  const lead = otherTeam(match.hammer);
  const total = match.thrown.player + match.thrown.ai;
  return total % 2 === 0 ? lead : match.hammer;
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centerY);
}

// Stones counting toward the score: any part of the stone in the house.
export function stonesInHouse(stones) {
  return stones
    .filter((s) => !s.removed && distanceToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

export function shotStone(stones) {
  const inHouse = stonesInHouse(stones);
  return inHouse.length > 0 ? inHouse[0] : null;
}

// Score one finished end: the team with the closest stone counts every
// stone of theirs nearer than the opponents' best. No stones in the
// house is a blank end.
export function scoreEnd(stones) {
  const inHouse = stonesInHouse(stones);
  if (inHouse.length === 0) {
    return { winner: null, points: 0, counting: [] };
  }
  const winner = inHouse[0].team;
  const counting = [];
  for (const stone of inHouse) {
    if (stone.team !== winner) break;
    counting.push(stone);
  }
  return { winner, points: counting.length, counting };
}

// Apply the finished end to the match: update the score, pass or keep
// the hammer, and decide whether the match ends, continues, or needs an
// extra end. Returns a summary the UI can announce.
export function applyEndScore(match) {
  const result = scoreEnd(match.stones);
  const summary = {
    end: match.end,
    winner: result.winner,
    points: result.points,
    countingIds: result.counting.map((s) => s.id),
    blank: result.winner === null,
    hammerBefore: match.hammer,
    matchOver: false,
    extraEndNext: false,
  };

  match.endScores.push({
    end: match.end,
    player: result.winner === 'player' ? result.points : 0,
    ai: result.winner === 'ai' ? result.points : 0,
  });
  if (result.winner) {
    match.scores[result.winner] += result.points;
    // Scoring team hands the hammer over; a blank end keeps it.
    match.hammer = otherTeam(result.winner);
  }
  summary.hammerAfter = match.hammer;

  const regulationDone = match.end >= MATCH.ends;
  const tied = match.scores.player === match.scores.ai;
  if (regulationDone && !tied) {
    match.matchOver = true;
    match.winner = match.scores.player > match.scores.ai ? 'player' : 'ai';
    summary.matchOver = true;
  } else if (regulationDone && tied) {
    summary.extraEndNext = true;
  }

  match.lastEndSummary = summary;
  return summary;
}

// Clear the sheet and start the next end (or extra end).
export function startNextEnd(match) {
  match.end += 1;
  if (match.end > MATCH.ends) match.extraEnds += 1;
  match.stones = [];
  match.thrown = { player: 0, ai: 0 };
}

export function endLabel(match) {
  if (match.end <= MATCH.ends) return `End ${match.end} of ${MATCH.ends}`;
  return match.extraEnds <= 1 ? 'Extra end' : `Extra end ${match.extraEnds}`;
}
