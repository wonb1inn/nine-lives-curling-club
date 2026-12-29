// Canvas rendering: the sheet from above, house, stones, brush trail,
// scoreboard with end / hammer / score, aim preview and power meter.

import { HOUSE_RINGS, MATCH, SHEET, TEAMS, VIEW, WEIGHT_ZONES, powerForSpeed } from './config.js';
import { endLabel, stonesRemaining } from './state.js';

export const RESTART_BUTTON = { x: 1152, y: 682, w: 104, h: 30 };

const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// Deterministic ice pebbling so every frame (and screenshot) matches.
const PEBBLES = (() => {
  let seed = 987654321;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const dots = [];
  for (let i = 0; i < 900; i++) {
    dots.push({
      x: SHEET.left + rand() * (SHEET.right - SHEET.left),
      y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
      r: 0.8 + rand() * 1.7,
      a: 0.05 + rand() * 0.12,
    });
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPaw(ctx, x, y, size, color, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, size * 0.22, size * 0.52, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [tx, ty] of [[-0.62, -0.28], [-0.22, -0.52], [0.22, -0.52], [0.62, -0.28]]) {
    ctx.beginPath();
    ctx.ellipse(tx * size, ty * size, size * 0.2, size * 0.27, tx * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCatFace(ctx, x, y, r, fur, ink) {
  ctx.save();
  ctx.fillStyle = fur;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.82, y - r * 0.35);
    ctx.lineTo(x + side * r * 0.95, y - r * 1.05);
    ctx.lineTo(x + side * r * 0.25, y - r * 0.78);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ink;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * r * 0.36, y - r * 0.08, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.2, r * 0.06);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + side * r * 0.45, y + r * (0.18 + i * 0.14));
      ctx.lineTo(x + side * r * 1.05, y + r * (0.05 + i * 0.2));
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.moveTo(x - r * 0.12, y + r * 0.22);
  ctx.lineTo(x + r * 0.12, y + r * 0.22);
  ctx.lineTo(x, y + r * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSheet(ctx) {
  // Rink surround.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#17263d');
  bg.addColorStop(1, '#0d1626');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Ice.
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dceef8');
  ice.addColorStop(0.55, '#eef7fc');
  ice.addColorStop(1, '#d7ebf7');
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (const dot of PEBBLES) {
    ctx.globalAlpha = dot.a;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Faint club watermark and mowing stripes down the sheet.
  ctx.fillStyle = 'rgba(59,130,196,0.05)';
  for (let x = SHEET.left + 90; x < SHEET.hogX; x += 180) {
    ctx.fillRect(x, SHEET.top, 90, SHEET.bottom - SHEET.top);
  }
  drawPaw(ctx, 420, SHEET.centerY, 92, 'rgba(59,130,196,0.10)', -0.35);
  ctx.fillStyle = 'rgba(23,54,84,0.16)';
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('NINE LIVES', 420, SHEET.centerY + 148);

  // Guard zone tint between hog line and house.
  ctx.fillStyle = 'rgba(59,130,196,0.07)';
  ctx.fillRect(SHEET.hogX, SHEET.top, SHEET.teeX - SHEET.houseR - SHEET.hogX, SHEET.bottom - SHEET.top);

  // House rings.
  for (const ring of HOUSE_RINGS) {
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.centerY, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(23,54,84,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(SHEET.teeX, SHEET.centerY, SHEET.houseR, 0, Math.PI * 2);
  ctx.stroke();
  drawPaw(ctx, SHEET.teeX, SHEET.centerY, 13, 'rgba(216,74,74,0.85)');

  // Sheet lines.
  ctx.strokeStyle = 'rgba(23,54,84,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centerY);
  ctx.lineTo(SHEET.right, SHEET.centerY);
  ctx.stroke();
  ctx.strokeStyle = '#d84a4a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(SHEET.hogX, SHEET.top + 6);
  ctx.lineTo(SHEET.hogX, SHEET.bottom - 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(23,54,84,0.55)';
  ctx.lineWidth = 3;
  for (const x of [SHEET.teeX, SHEET.backX]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.top + 6);
    ctx.lineTo(x, SHEET.bottom - 6);
    ctx.stroke();
  }
  // Hack marks at the delivery end.
  ctx.fillStyle = '#33506e';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY - 34, 12, 24, 4);
  ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY + 10, 12, 24, 4);
  ctx.fill();

  ctx.fillStyle = 'rgba(23,54,84,0.55)';
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.top + 22);
  ctx.fillText('HOUSE', SHEET.teeX, SHEET.top + 22);
  ctx.fillText('BACK LINE', SHEET.backX, SHEET.top + 22);
  ctx.restore();

  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 18);
  ctx.strokeStyle = 'rgba(140,190,230,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawStone(ctx, stone, { ghost = false, counting = false, time = 0 } = {}) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneR;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.55;
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, r * 0.95, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,45,70,0.28)';
  ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, r);
  body.addColorStop(0, '#f2f4f6');
  body.addColorStop(0.65, '#c3ccd4');
  body.addColorStop(1, '#8d99a5');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,55,70,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Team-coloured running band and handle.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = team.stone;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle || 0);
  roundRect(ctx, -r * 0.52, -4.5, r * 1.04, 9, 4.5);
  ctx.fillStyle = team.stoneDark;
  ctx.fill();
  ctx.restore();
  drawPaw(ctx, stone.x, stone.y + 1, 7.5, team.ink, stone.angle || 0);
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 5 + Math.sin(time * 5) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTeamChip(ctx, match, teamId, x, alignRight) {
  const team = TEAMS[teamId];
  const w = 322;
  const y = 10;
  const h = 60;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = team.stone;
  ctx.lineWidth = 2;
  ctx.stroke();

  const faceX = alignRight ? x + w - 38 : x + 38;
  drawCatFace(ctx, faceX, y + 32, 21, team.stone, team.ink);

  ctx.textAlign = alignRight ? 'right' : 'left';
  const textX = alignRight ? x + w - 72 : x + 72;
  ctx.fillStyle = '#f3f7fb';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(team.name, textX, y + 27);
  ctx.fillStyle = 'rgba(220,235,248,0.75)';
  ctx.font = `600 12.5px ${FONT}`;
  ctx.fillText(teamId === 'player' ? 'Orange stones — you' : 'The computer skip', textX, y + 47);

  // Score, big and readable from across the rink.
  const scoreX = alignRight ? x + 44 : x + w - 44;
  ctx.textAlign = 'center';
  ctx.fillStyle = team.stoneLight;
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText(String(match.scores[teamId]), scoreX, y + 46);

  // Stones left this end, as pips.
  const left = stonesRemaining(match, teamId);
  for (let i = 0; i < MATCH.stonesPerTeam; i++) {
    const pipX = (alignRight ? x + 18 : x + w - 18 - (MATCH.stonesPerTeam - 1) * 13) + i * 13;
    ctx.beginPath();
    ctx.arc(pipX, y + h - 9, 4.4, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? team.stone : 'rgba(255,255,255,0.18)';
    ctx.fill();
  }

  if (match.hammer === teamId) {
    // Badge centred on the chip's bottom border, clear of name and pips.
    const pillW = 86;
    const pillX = x + (w - pillW) / 2;
    roundRect(ctx, pillX, y + h - 10, pillW, 20, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.fillStyle = '#451a03';
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HAMMER', pillX + pillW / 2, y + h + 4);
  }
}

function drawTopBar(ctx, view) {
  const { match } = view;
  drawTeamChip(ctx, match, 'player', 20, false);
  drawTeamChip(ctx, match, 'ai', VIEW.width - 342, true);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('Nine Lives Curling Club', VIEW.width / 2, 31);
  ctx.fillStyle = 'rgba(220,235,248,0.92)';
  ctx.font = `700 15.5px ${FONT}`;
  const hammerName = TEAMS[match.hammer].name;
  ctx.fillText(`${endLabel(match)}  ·  Hammer: ${hammerName}`, VIEW.width / 2, 53);
  // End-by-end scores, the way a rink scoreboard keeps them.
  if (match.endScores.length > 0) {
    const line = match.endScores
      .map((e) => `E${e.end} ${e.player}–${e.ai}`)
      .join('   ');
    ctx.fillStyle = 'rgba(220,235,248,0.62)';
    ctx.font = `600 12.5px ${FONT}`;
    ctx.fillText(line, VIEW.width / 2, 70);
  }
}

// The skip's call for the player's next stone, read from the house the
// same way the AI reads it. A hint, never an order.
function drawCallChip(ctx, view) {
  if (!view.callHint) return;
  const label = `Skip's call: ${view.callHint}`;
  ctx.font = `700 15px ${FONT}`;
  const w = ctx.measureText(label).width + 64;
  const x = (VIEW.width - w) / 2;
  const y = SHEET.top + 12;
  roundRect(ctx, x, y, w, 36, 18);
  ctx.fillStyle = 'rgba(13,28,48,0.88)';
  ctx.fill();
  ctx.strokeStyle = TEAMS.player.stone;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawPaw(ctx, x + 26, y + 19, 13, TEAMS.player.stone);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3f7fb';
  ctx.fillText(label, x + 48, y + 24);
}

function drawPreview(ctx, view) {
  if (!view.preview) return;
  const { points, end, hitStone } = view.preview;
  ctx.save();
  for (let i = 1; i < points.length; i++) {
    const t = i / points.length;
    ctx.beginPath();
    ctx.arc(points[i].x, points[i].y, 3.6 - t * 1.4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(23,54,84,${0.75 - t * 0.4})`;
    ctx.fill();
  }
  if (hitStone) {
    ctx.strokeStyle = '#d84a4a';
    ctx.lineWidth = 3.5;
    const s = 11;
    ctx.beginPath();
    ctx.moveTo(end.x - s, end.y - s);
    ctx.lineTo(end.x + s, end.y + s);
    ctx.moveTo(end.x + s, end.y - s);
    ctx.lineTo(end.x - s, end.y + s);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(end.x, end.y, SHEET.stoneR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(23,54,84,0.8)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawBrushTrail(ctx, view) {
  // Fading sweep streaks left on the ice.
  for (const mark of view.brushTrail) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.globalAlpha = Math.max(0, mark.life) * 0.5;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-16, i * 7);
      ctx.lineTo(16, i * 7 + (i % 2 === 0 ? 4 : -4));
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // The brush itself, working just ahead of the stone.
  const stone = view.activeStone;
  if (!view.sweeping || !stone || !stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const bx = stone.x + ux * (SHEET.stoneR + 20);
  const by = stone.y + uy * (SHEET.stoneR + 20);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux));
  const wiggle = Math.sin(view.time * 26) * 7;
  ctx.translate(0, wiggle);
  roundRect(ctx, -7, -30, 14, 60, 6);
  ctx.fillStyle = '#0ea5e9';
  ctx.fill();
  ctx.strokeStyle = '#075985';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(224,242,254,0.95)';
  ctx.lineWidth = 2.4;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-7, i * 6.5);
    ctx.lineTo(-17, i * 6.5 + 3);
    ctx.stroke();
  }
  // A paw on the brush handle.
  drawPaw(ctx, 12, 0, 11, TEAMS[stone.team].stone, Math.PI / 2);
  ctx.restore();
}

function drawStoneTrail(ctx, view) {
  for (const mark of view.stoneTrail) {
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(100,150,190,${Math.max(0, mark.life) * 0.35})`;
    ctx.fill();
  }
}

function drawBottomBar(ctx, view) {
  const y = 676;
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, y - 4, VIEW.width, VIEW.height - y + 4);

  // Message.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3f7fb';
  ctx.font = `700 ${view.message.length > 40 ? 14.5 : 17}px ${FONT}`;
  ctx.fillText(view.message, 22, y + 27);

  // Power meter with weight zones.
  const meterX = 470;
  const meterW = 340;
  const meterY = y + 9;
  roundRect(ctx, meterX, meterY, meterW, 16, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  if (view.power !== null) {
    const grad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.55, '#fbbf24');
    grad.addColorStop(1, '#ef4444');
    roundRect(ctx, meterX, meterY, Math.max(10, meterW * view.power), 16, 8);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.textAlign = 'center';
  WEIGHT_ZONES.forEach((zone, i) => {
    const zx = meterX + meterW * powerForSpeed(zone.speed);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(zx, meterY - 3);
    ctx.lineTo(zx, meterY + 19);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,235,248,0.9)';
    ctx.font = `700 11.5px ${FONT}`;
    // Guard and Draw ticks sit close together, so stagger their labels:
    // Guard above the meter, Draw and Hit below it.
    ctx.fillText(zone.label, zx, i === 0 ? meterY - 7 : meterY + 31);
  });
  ctx.fillStyle = 'rgba(220,235,248,0.9)';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('WEIGHT', meterX - 42, meterY + 13);

  // Turn (spin) indicator: five notches, centre is a straight stone.
  const spinX = 884;
  ctx.fillText('TURN', spinX, meterY + 31);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(spinX + i * 20, meterY + 8, i === view.spinSteps ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i === view.spinSteps ? '#fbbf24' : 'rgba(255,255,255,0.25)';
    ctx.fill();
  }
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = 'rgba(220,235,248,0.9)';
  ctx.fillText(view.spinSteps < 0 ? 'curls up' : view.spinSteps > 0 ? 'curls down' : 'straight', spinX + 92, meterY + 13);

  // Restart button.
  const btn = RESTART_BUTTON;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9);
  ctx.fillStyle = view.hoverRestart ? 'rgba(251,191,36,0.9)' : 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.fillStyle = view.hoverRestart ? '#451a03' : '#f3f7fb';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('Restart (R)', btn.x + btn.w / 2, btn.y + 20);
}

function drawBanner(ctx, view) {
  if (!view.banner) return;
  const w = 640;
  const h = 132;
  const x = (VIEW.width - w) / 2;
  const y = 252;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 24;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(13,28,48,0.92)';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  drawPaw(ctx, x + 54, y + h / 2, 26, 'rgba(251,191,36,0.9)');
  drawPaw(ctx, x + w - 54, y + h / 2, 26, 'rgba(251,191,36,0.9)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText(view.banner.title, VIEW.width / 2, y + 56);
  ctx.fillStyle = 'rgba(220,235,248,0.92)';
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText(view.banner.sub, VIEW.width / 2, y + 92);
}

function drawHelp(ctx) {
  const w = 700;
  const h = 492;
  const x = (VIEW.width - w) / 2;
  const y = 108;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(13,28,48,0.96)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText('How to play', VIEW.width / 2, y + 48);
  const lines = [
    'Mouse — aim. The dotted line previews the curl.',
    'Hold mouse or Space — charge the weight, release to throw.',
    'A / D or arrow keys — set the turn (spin) before throwing.',
    'Hold S, Shift or mouse while sliding — sweep: farther, straighter.',
    'Esc — cancel a charge.   R — restart.   M — sound.   H — help.',
    'Gold rings mark the stones counting right now; the skip’s',
    'call at the top suggests guard, draw or take-out.',
    '',
    'Six stones a side, four ends. Closest stone to the button',
    'scores one for every stone nearer than the other side’s best.',
    'The hammer throws last; score and you hand it over,',
    'blank the end and you keep it. Tied after four? Extra end.',
    'Stones short of the hog line or past the back line are out.',
  ];
  ctx.font = `600 17.5px ${FONT}`;
  ctx.fillStyle = 'rgba(230,242,252,0.95)';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 92 + i * 30);
  });
}

export function drawGame(ctx, view) {
  drawSheet(ctx);
  drawStoneTrail(ctx, view);
  drawPreview(ctx, view);
  const counting = new Set(view.countingIds || []);
  for (const stone of view.match.stones) {
    if (!stone.removed) {
      drawStone(ctx, stone, { counting: counting.has(stone.id), time: view.time });
    }
  }
  if (view.aimStone) drawStone(ctx, view.aimStone, { ghost: true });
  // The skip cat waiting at the hack: orange on your turn, teal on the AI's.
  if (view.phase === 'aim' || view.phase === 'charging') {
    drawCatFace(ctx, SHEET.startX - 54, SHEET.centerY - 52, 20, TEAMS.player.stone, TEAMS.player.ink);
  } else if (view.phase === 'aiWait') {
    drawCatFace(ctx, SHEET.startX - 54, SHEET.centerY - 52, 20, TEAMS.ai.stone, TEAMS.ai.ink);
  }
  drawBrushTrail(ctx, view);
  drawCallChip(ctx, view);
  drawTopBar(ctx, view);
  drawBottomBar(ctx, view);
  drawBanner(ctx, view);
  if (view.helpOpen) drawHelp(ctx);
}
