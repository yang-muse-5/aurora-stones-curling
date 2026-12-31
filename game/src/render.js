// Everything drawn on the canvas: the aurora rink, the sheet and house,
// granite stones with coloured handles, brush trails and brooms, the
// scoreboard in the sport's own spirit, and the weight meter.

import {
  MATCH,
  SHEET,
  SHOT,
  STONE_R,
  TEAMS,
  VIEW,
  WEIGHT_BANDS,
  weightLabel,
} from "./config.js?v=3";
import { houseRanking } from "./scoring.js?v=3";

// Deterministic ice pebble so the sheet looks the same every frame.
const PEBBLES = [];
{
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({
      x: SHEET.left + rand() * (SHEET.right - SHEET.left),
      y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
      r: 0.6 + rand() * 1.7,
      a: 0.05 + rand() * 0.13,
    });
  }
}

const STARS = [];
{
  let seed = 987654;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 130; i++) {
    STARS.push({ x: rand() * VIEW.width, y: rand() * 120, r: rand() * 1.4 + 0.4 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, "#071426");
  sky.addColorStop(0.55, "#0b2239");
  sky.addColorStop(1, "#081a2c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  for (const star of STARS) {
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time / 900 + star.x));
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons drifting over the rink roof line.
  const ribbons = [
    { colour: "rgba(52,255,190,0.20)", base: 26, amp: 15, speed: 0.00022 },
    { colour: "rgba(96,165,250,0.16)", base: 48, amp: 19, speed: 0.00016 },
    { colour: "rgba(192,132,252,0.12)", base: 70, amp: 13, speed: 0.00028 },
  ];
  for (const ribbon of ribbons) {
    ctx.fillStyle = ribbon.colour;
    ctx.beginPath();
    ctx.moveTo(0, ribbon.base + 34);
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y =
        ribbon.base +
        Math.sin(x / 210 + time * ribbon.speed) * ribbon.amp +
        Math.sin(x / 83 - time * ribbon.speed * 1.7) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW.width, ribbon.base + 44);
    ctx.lineTo(0, ribbon.base + 44);
    ctx.closePath();
    ctx.fill();
  }

  // Pine silhouettes along the bottom edge.
  ctx.fillStyle = "#05101e";
  for (let x = -10; x < VIEW.width + 20; x += 34) {
    const h = 26 + ((x * 37) % 23);
    ctx.beginPath();
    ctx.moveTo(x, VIEW.height);
    ctx.lineTo(x + 13, VIEW.height - h);
    ctx.lineTo(x + 26, VIEW.height);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, left, top, right - left, bottom - top, 26);
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, "#eaf6ff");
  ice.addColorStop(0.5, "#d9eefc");
  ice.addColorStop(1, "#c7e4f7");
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 26);
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  for (const p of PEBBLES) {
    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sheen sweeping down the sheet.
  const sheen = ctx.createLinearGradient(left, top, right, bottom);
  sheen.addColorStop(0.32, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.20)");
  sheen.addColorStop(0.68, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, right - left, bottom - top);

  // House rings.
  const rings = [
    [SHEET.houseR, "#2456a6"],
    [SHEET.houseR * 0.75, "#f4f9ff"],
    [SHEET.houseR * 0.5, "#d64545"],
    [SHEET.houseR * 0.25, "#f4f9ff"],
  ];
  for (const [r, colour] of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(SHEET.houseX, SHEET.houseY, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#2456a6";
  ctx.fill();

  // Lines: centre, hog, tee and back.
  ctx.strokeStyle = "rgba(36,86,166,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, SHEET.centreY);
  ctx.lineTo(right, SHEET.centreY);
  ctx.stroke();

  ctx.strokeStyle = "rgba(214,69,69,0.85)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(SHEET.hogX, top);
  ctx.lineTo(SHEET.hogX, bottom);
  ctx.stroke();
  ctx.fillStyle = "rgba(160,40,40,0.9)";
  ctx.font = "700 13px 'Trebuchet MS', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HOG LINE", SHEET.hogX, bottom - 12);

  ctx.strokeStyle = "rgba(36,86,166,0.55)";
  ctx.lineWidth = 2.5;
  for (const x of [SHEET.houseX, SHEET.backX]) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(36,86,166,0.85)";
  ctx.fillText("BACK LINE", SHEET.backX - 4, bottom - 12);

  // The hack the stones are delivered from.
  ctx.fillStyle = "#334155";
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 22, 12, 44, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(51,65,85,0.85)";
  ctx.font = "700 12px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillText("HACK", SHEET.hackX - 20, SHEET.centreY + 44);
  ctx.restore();

  roundRect(ctx, left, top, right - left, bottom - top, 26);
  ctx.strokeStyle = "rgba(148,197,255,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawStone(ctx, stone, opts = {}) {
  const team = TEAMS[stone.team] || TEAMS[0];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.globalAlpha = opts.alpha ?? 1;
  // Shadow and granite body.
  ctx.beginPath();
  ctx.ellipse(3, 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15,40,70,0.30)";
  ctx.fill();
  const granite = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  granite.addColorStop(0, "#f8fafc");
  granite.addColorStop(0.55, "#cbd5e1");
  granite.addColorStop(1, "#7c8aa0");
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = "rgba(51,65,85,0.55)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Striking band in the team colour.
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R - 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = team.colour;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  // Handle, turned with the stone's spin.
  ctx.rotate(stone.angle);
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(9, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fillStyle = team.colour;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  if (opts.countingRank) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 6 + Math.sin(opts.time / 240) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(250,204,21,0.95)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(stone.x + STONE_R - 2, stone.y - STONE_R + 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.fillStyle = "#422006";
    ctx.font = "800 12px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(opts.countingRank), stone.x + STONE_R - 2, stone.y - STONE_R + 3);
    ctx.restore();
  }
}

function drawBrushTrail(ctx, trail, time) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 1; i < trail.length; i++) {
    const age = i / trail.length;
    ctx.strokeStyle = `rgba(14,116,164,${0.12 + age * 0.45})`;
    ctx.lineWidth = 7 + age * 15;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  // Sparkles kicked up by the brush.
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < trail.length; i += 3) {
    const p = trail[i];
    const wobble = Math.sin(time / 90 + i * 1.7) * 7;
    ctx.globalAlpha = 0.25 + (i / trail.length) * 0.65;
    ctx.beginPath();
    ctx.arc(p.x + wobble, p.y - 12 - (i % 5) * 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBrooms(ctx, stone, time) {
  if (!stone) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 20) return;
  const heading = Math.atan2(stone.vy, stone.vx);
  ctx.save();
  for (const side of [-1, 1]) {
    const sweepPhase = Math.sin(time / 55 + side * 1.4) * 13;
    const bx = stone.x + Math.cos(heading) * (STONE_R + 17) - Math.sin(heading) * side * 13;
    const by =
      stone.y + Math.sin(heading) * (STONE_R + 17) + Math.cos(heading) * side * 13 + sweepPhase * 0.35;
    // Handle angling back to the sweeper.
    ctx.strokeStyle = "#8a5a2b";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - Math.cos(heading) * 52 + side * 16, by - Math.sin(heading) * 52 - 34);
    ctx.stroke();
    // Brush head working across the ice.
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(heading + Math.PI / 2 + Math.sin(time / 55 + side) * 0.35);
    roundRect(ctx, -17, -5, 34, 10, 4);
    ctx.fillStyle = side < 0 ? "#f5a623" : "#12b5a5";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,40,70,0.5)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawAimPreview(ctx, state) {
  const preview = state.preview;
  if (!preview) return;
  ctx.save();
  ctx.fillStyle = "rgba(15,60,110,0.75)";
  preview.points.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.28 + (i / preview.points.length) * 0.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  if (preview.contact) {
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 3.4;
    const { x, y } = preview.contact;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 9);
    ctx.lineTo(x + 9, y + 9);
    ctx.moveTo(x + 9, y - 9);
    ctx.lineTo(x - 9, y + 9);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(preview.rest.x, preview.rest.y, STONE_R, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(15,60,110,0.65)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  const x = 884;
  const y = 12;
  const colW = 44;
  const labelW = 92;
  const w = labelW + colW * (MATCH.ends + 1);
  ctx.save();
  roundRect(ctx, x, y, w, 86, 12);
  ctx.fillStyle = "rgba(6,24,44,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125,211,252,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 12px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#93c5fd";
  for (let e = 0; e < MATCH.ends; e++) {
    ctx.fillText(String(e + 1), x + labelW + colW * e + colW / 2, y + 15);
  }
  ctx.fillStyle = "#fde68a";
  ctx.fillText("TOTAL", x + labelW + colW * MATCH.ends + colW / 2, y + 15);

  TEAMS.forEach((team, t) => {
    const rowY = y + 40 + t * 30;
    ctx.textAlign = "left";
    ctx.font = "800 15px 'Trebuchet MS', system-ui, sans-serif";
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(x + 16, rowY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2f2ff";
    ctx.fillText(team.name.toUpperCase(), x + 29, rowY);
    if (state.hammer === t) {
      ctx.font = "15px system-ui, sans-serif";
      ctx.fillText("🔨", x + labelW - 24, rowY);
    }
    ctx.textAlign = "center";
    ctx.font = "700 16px 'Trebuchet MS', system-ui, sans-serif";
    for (let e = 0; e < MATCH.ends; e++) {
      const v = state.scores[t][e];
      ctx.fillStyle =
        e + 1 === state.end && state.phase !== "menu" ? "#ffffff" : "#b9d9f2";
      ctx.fillText(v === null ? "–" : String(v), x + labelW + colW * e + colW / 2, rowY);
    }
    ctx.font = "900 20px 'Trebuchet MS', system-ui, sans-serif";
    ctx.fillStyle = "#fde68a";
    ctx.fillText(
      String(state.totals[t]),
      x + labelW + colW * MATCH.ends + colW / 2,
      rowY,
    );
  });
  ctx.restore();
}

function drawHud(ctx, state, time) {
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = "900 30px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "#f0f9ff";
  ctx.fillText("AURORA STONES", 44, 34);
  ctx.font = "700 13px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#7dd3fc";
  ctx.fillText("C U R L I N G   C L U B", 46, 60);

  // End, hammer and whose stone it is — the three things a skip reads first.
  const panelX = 356;
  roundRect(ctx, panelX, 12, 500, 86, 12);
  ctx.fillStyle = "rgba(6,24,44,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125,211,252,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = "900 27px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`END ${state.end} of ${MATCH.ends}`, panelX + 118, 40);
  ctx.font = "700 14px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#fde68a";
  ctx.fillText(`🔨 ${TEAMS[state.hammer].name} has hammer`, panelX + 118, 72);

  const turnTeam = TEAMS[state.currentTeam];
  ctx.font = "800 19px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = turnTeam.colour;
  const turnText =
    state.phase === "menu"
      ? "Choose your match"
      : state.phase === "gameOver"
        ? "Match complete"
        : `${turnTeam.name} to throw`;
  ctx.fillText(turnText, panelX + 348, 36);

  // Stones remaining as pips for each team.
  TEAMS.forEach((team, t) => {
    const baseX = panelX + 252 + t * 118;
    ctx.font = "700 11px 'Trebuchet MS', system-ui, sans-serif";
    ctx.fillStyle = "#b9d9f2";
    ctx.fillText(team.short, baseX + 34, 58);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.beginPath();
      ctx.arc(baseX + 8 + i * 15, 76, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = i < state.stonesLeft[t] ? team.colour : "rgba(148,184,220,0.25)";
      ctx.fill();
    }
  });
  ctx.restore();

  drawScoreboard(ctx, state);

  const overlayUp =
    state.phase === "menu" ||
    state.phase === "endSummary" ||
    state.phase === "gameOver" ||
    state.paused;
  if (state.banner && time < state.banner.until && !overlayUp) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const w = Math.max(420, state.banner.title.length * 21);
    roundRect(ctx, VIEW.width / 2 - w / 2, 132, w, 74, 16);
    ctx.fillStyle = "rgba(6,24,44,0.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(253,230,138,0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = "900 30px 'Trebuchet MS', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(state.banner.title, VIEW.width / 2, 158);
    if (state.banner.sub) {
      ctx.font = "700 15px 'Trebuchet MS', system-ui, sans-serif";
      ctx.fillStyle = "#bae6fd";
      ctx.fillText(state.banner.sub, VIEW.width / 2, 186);
    }
    ctx.restore();
  }
}

function drawWeightMeter(ctx, state) {
  const x = 318;
  const y = 648;
  const w = 644;
  const h = 26;
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.font = "800 13px 'Trebuchet MS', system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillStyle = "#b9d9f2";
  ctx.fillText("WEIGHT", x - 12, y + h / 2);

  let cursor = SHOT.minPower;
  for (const band of WEIGHT_BANDS) {
    const x1 = x + ((cursor - SHOT.minPower) / (SHOT.maxPower - SHOT.minPower)) * w;
    const x2 = x + ((band.upTo - SHOT.minPower) / (SHOT.maxPower - SHOT.minPower)) * w;
    ctx.fillStyle = band.colour;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(x1, y, x2 - x1, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(6,24,44,0.9)";
    ctx.textAlign = "center";
    ctx.font = "800 13px 'Trebuchet MS', system-ui, sans-serif";
    if (x2 - x1 > 52) ctx.fillText(band.label.toUpperCase(), (x1 + x2) / 2, y + h / 2);
    cursor = band.upTo;
  }
  roundRect(ctx, x, y, w, h, 7);
  ctx.strokeStyle = "rgba(226,242,255,0.75)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const power = state.displayPower;
  const mx = x + ((power - SHOT.minPower) / (SHOT.maxPower - SHOT.minPower)) * w;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(mx, y - 9);
  ctx.lineTo(mx - 8, y - 20);
  ctx.lineTo(mx + 8, y - 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(mx - 2, y - 5, 4, 5);
  ctx.fillRect(mx - 2, y + h, 4, 5);

  ctx.textAlign = "left";
  ctx.font = "900 19px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(weightLabel(power), x + w + 16, y + h / 2 - 8);
  ctx.font = "700 12px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#93c5fd";
  ctx.fillText(state.phase === "charging" ? "release to throw" : "hold to charge", x + w + 16, y + h / 2 + 12);

  // Curl direction indicator.
  ctx.textAlign = "left";
  ctx.font = "800 13px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#b9d9f2";
  ctx.fillText("CURL", 52, y + 2);
  ctx.strokeStyle = TEAMS[state.currentTeam].colour;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  const dir = state.turn;
  ctx.moveTo(52, y + 30);
  ctx.quadraticCurveTo(120, y + 30, 168, y + 30 + dir * 15);
  ctx.stroke();
  ctx.fillStyle = TEAMS[state.currentTeam].colour;
  ctx.beginPath();
  ctx.moveTo(180, y + 30 + dir * 17);
  ctx.lineTo(162, y + 22 + dir * 13);
  ctx.lineTo(164, y + 38 + dir * 13);
  ctx.closePath();
  ctx.fill();
  ctx.font = "700 12px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#93c5fd";
  ctx.fillText(dir > 0 ? "in-turn ↘  (Q/E)" : "out-turn ↗  (Q/E)", 196, y + 30);

  ctx.textAlign = "center";
  ctx.font = "700 13.5px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#d7ecff";
  ctx.fillText(state.message || "", VIEW.width / 2, 700);
  ctx.restore();
}

export function drawButton(ctx, button, hovered) {
  ctx.save();
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fillStyle = button.primary
    ? hovered
      ? "#ffb63d"
      : "#f5a623"
    : hovered
      ? "rgba(56,130,190,0.95)"
      : "rgba(21,64,105,0.92)";
  ctx.fill();
  ctx.strokeStyle = button.selected ? "#fde68a" : "rgba(186,230,253,0.7)";
  ctx.lineWidth = button.selected ? 3 : 1.6;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${button.fontSize || 18}px 'Trebuchet MS', system-ui, sans-serif`;
  ctx.fillStyle = button.primary ? "#3a2400" : "#eaf6ff";
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2);
  ctx.restore();
}

function drawOverlayPanel(ctx, title, lines, buttons, hoverId) {
  ctx.save();
  ctx.fillStyle = "rgba(4,16,30,0.58)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 470;
  const x = (VIEW.width - w) / 2;
  const y = 128;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = "rgba(8,30,54,0.96)";
  ctx.fill();
  ctx.strokeStyle = "rgba(125,211,252,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 44px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "#f0f9ff";
  ctx.fillText(title, VIEW.width / 2, y + 52);
  ctx.font = "600 16.5px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillStyle = "#c7e6fb";
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 96 + i * 25);
  });
  for (const button of buttons) drawButton(ctx, button, button.id === hoverId);
  ctx.restore();
}

export function render(ctx, state, time) {
  drawBackdrop(ctx, time);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.brushTrail, time);

  const ranked = houseRanking(state.stones);
  const countingTeam = ranked.length ? ranked[0].stone.team : -1;
  const rankById = new Map();
  let rank = 0;
  for (const entry of ranked) {
    if (entry.stone.team !== countingTeam) break;
    rankById.set(entry.stone.id, ++rank);
  }

  if (state.phase === "aiming" || state.phase === "charging") {
    drawAimPreview(ctx, state);
    // The stone waiting in the hack, handle turned to the chosen curl.
    drawStone(ctx, {
      x: SHEET.hackX,
      y: SHEET.centreY,
      team: state.currentTeam,
      angle: state.turn * 0.65,
    });
  }
  for (const stone of state.stones) {
    if (stone.removed) continue;
    drawStone(ctx, stone, {
      countingRank: rankById.get(stone.id),
      time,
    });
  }
  if (state.sweeping) {
    const delivered = state.stones.find((s) => s.id === state.deliveredId);
    drawBrooms(ctx, delivered, time);
  }

  drawHud(ctx, state, time);
  drawWeightMeter(ctx, state);

  if (state.phase === "menu") {
    drawOverlayPanel(
      ctx,
      "Aurora Stones",
      [
        "Four ends against the Teal skip. Six stones each, hammer last.",
        "Aim with the mouse · hold to set the weight · release to throw.",
        "Q / E chooses the curl. Hold S (or the mouse) to sweep:",
        "sweeping stretches the slide and straightens the line.",
        "Closest stone scores — every stone nearer than theirs counts.",
      ],
      state.buttons,
      state.hoverId,
    );
  } else if (state.phase === "endSummary" || state.phase === "gameOver") {
    drawOverlayPanel(ctx, state.overlayTitle, state.overlayLines, state.buttons, state.hoverId);
  } else if (state.paused) {
    drawOverlayPanel(
      ctx,
      "Paused",
      ["Take a breath. The ice will keep."],
      state.buttons,
      state.hoverId,
    );
  }
}
