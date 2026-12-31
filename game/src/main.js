// Aurora Stones — match flow and input.
//
// Four ends, six stones a side, hammer throws last. You skip Amber against
// the Teal AI: aim with the mouse, hold to set the weight, release to
// deliver, choose the curl with Q/E, and sweep with S to stretch the slide
// and straighten the line.

import {
  DIFFICULTIES,
  MATCH,
  SHEET,
  SHOT,
  TEAMS,
  weightLabel,
} from "./config.js?v=3";
import {
  anyMoving,
  applyOutOfPlay,
  makeStone,
  previewPath,
  releaseStone,
  speedOf,
  stepWorld,
} from "./physics.js?v=3";
import { scoreEnd, shotStone } from "./scoring.js?v=3";
import { chooseAiShot } from "./ai.js?v=3";
import { RinkAudio } from "./audio.js?v=3";
import { render } from "./render.js?v=3";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const audio = new RinkAudio();

const state = {
  phase: "menu", // menu | aiming | charging | aiThinking | sliding | endSummary | gameOver
  paused: false,
  stones: [],
  currentTeam: 0,
  hammer: 1,
  end: 1,
  scores: [Array(MATCH.ends).fill(null), Array(MATCH.ends).fill(null)],
  totals: [0, 0],
  stonesLeft: [MATCH.stonesPerEnd, MATCH.stonesPerEnd],
  aim: -0.035,
  turn: 1,
  power: 412,
  displayPower: 412,
  chargeDir: 1,
  preview: null,
  deliveredId: -1,
  sweeping: false,
  brushTrail: [],
  message: "Welcome to the Aurora Stones Curling Club.",
  banner: null,
  buttons: [],
  hoverId: null,
  difficultyKey: "club",
  aiPlan: null,
  aiTimer: 0,
  overlayTitle: "",
  overlayLines: [],
  forceSweep: false,
  lastShotKind: "",
};

const keys = new Set();
let pointerSweep = false;
let previewCacheKey = "";

function banner(title, sub = "", ms = 2600) {
  state.banner = { title, sub, until: performance.now() + ms };
}

function countingText() {
  const shot = shotStone(state.stones);
  if (!shot) return "house is empty";
  const result = scoreEnd(state.stones);
  return `${TEAMS[result.team].name} counting ${result.points}`;
}

function refreshButtons() {
  const centre = 640;
  const buttons = [];
  const add = (id, label, y, opts = {}) =>
    buttons.push({
      id,
      label,
      x: centre - (opts.w || 340) / 2 + (opts.dx || 0),
      y,
      w: opts.w || 340,
      h: opts.h || 52,
      primary: Boolean(opts.primary),
      selected: Boolean(opts.selected),
      fontSize: opts.fontSize || 18,
    });

  if (state.phase === "menu") {
    add("play", "▶  Play the match", 356, { primary: true });
    add("exhibition", "Exhibition end — jump into end 3", 420, { h: 46, fontSize: 16 });
    Object.entries(DIFFICULTIES).forEach(([key, diff], i) => {
      add(`difficulty:${key}`, diff.label, 482, {
        w: 150,
        h: 42,
        dx: (i - 1) * 166,
        selected: state.difficultyKey === key,
        fontSize: 16,
      });
    });
  } else if (state.paused) {
    add("resume", "Resume", 330, { primary: true });
    add("restart", "Restart match", 396);
    add("menu", "Back to menu", 462);
  } else if (state.phase === "endSummary") {
    add("nextEnd", `Start end ${state.end + 1}`, 452, { primary: true });
    add("menu", "Back to menu", 516, { h: 44, fontSize: 16 });
  } else if (state.phase === "gameOver") {
    add("play", "Play again", 452, { primary: true });
    add("menu", "Back to menu", 516, { h: 44, fontSize: 16 });
  }
  state.buttons = buttons;
}

function resetMatch() {
  state.scores = [Array(MATCH.ends).fill(null), Array(MATCH.ends).fill(null)];
  state.totals = [0, 0];
  state.end = 1;
  state.hammer = 1; // Teal has last stone first; earn it back by scoring.
  state.paused = false;
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = [MATCH.stonesPerEnd, MATCH.stonesPerEnd];
  state.brushTrail = [];
  state.deliveredId = -1;
  state.currentTeam = 1 - state.hammer;
  banner(
    `End ${state.end}`,
    `${TEAMS[state.hammer].name} has the hammer — last stone advantage`,
  );
  beginTurn();
}

function beginTurn() {
  state.preview = null;
  previewCacheKey = "";
  state.sweeping = false;
  state.forceSweep = false;
  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) {
    finishEnd();
    return;
  }
  if (TEAMS[state.currentTeam].isHuman) {
    state.phase = "aiming";
    state.power = 412;
    state.displayPower = 412;
    state.message =
      `Your stone — ${countingText()}. Aim with the mouse, Q/E for curl, ` +
      "hold to charge the weight.";
  } else {
    state.phase = "aiThinking";
    state.aiTimer = 0.85;
    state.aiPlan = null;
    state.message = `Teal skip is reading the house — ${countingText()}.`;
  }
  refreshButtons();
}

function deliver(team, aim, power, turn, kind) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  releaseStone(stone, aim, power, turn);
  state.stones.push(stone);
  state.stonesLeft[team]--;
  state.deliveredId = stone.id;
  state.lastShotKind = kind;
  state.phase = "sliding";
  state.brushTrail = [];
  state.removedThisShot = [];
  state.preview = null;
  audio.release();
  state.message =
    team === 0
      ? `${kind} away — hold S or the mouse to sweep it home!`
      : `Teal plays a ${kind.toLowerCase()}…`;
  refreshButtons();
}

function finishShot(removedNow) {
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  const removedDelivered = removedNow.some((s) => s.id === state.deliveredId);
  let note = "";
  if (removedDelivered && delivered && !delivered.crossedHog) {
    note = "Short of the hog line — stone removed. ";
  } else if (removedDelivered) {
    note = "Through the house and out the back. ";
  } else if (removedNow.length) {
    note = `${removedNow.length} stone${removedNow.length > 1 ? "s" : ""} removed. `;
  }
  state.message = `${note}${countingText()[0].toUpperCase()}${countingText().slice(1)}.`;
  state.deliveredId = -1;
  state.sweeping = false;
  audio.setSlide(0, false);

  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) {
    finishEnd();
    return;
  }
  const other = 1 - state.currentTeam;
  state.currentTeam = state.stonesLeft[other] > 0 ? other : state.currentTeam;
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  for (let t = 0; t < 2; t++) {
    state.scores[t][state.end - 1] = result.team === t ? result.points : 0;
  }
  if (result.team >= 0) state.totals[result.team] += result.points;
  audio.chime(result.points);

  const scoreLine = `Amber ${state.totals[0]} — ${state.totals[1]} Teal`;
  if (state.end >= MATCH.ends) {
    state.phase = "gameOver";
    if (state.totals[0] === state.totals[1]) {
      state.overlayTitle = "Honours even";
      state.overlayLines = [
        `Four ends, nothing between the skips: ${scoreLine}.`,
        "Shake hands, sweep the sheet, and run it back.",
      ];
      banner("Match drawn", scoreLine, 4000);
    } else {
      const winner = state.totals[0] > state.totals[1] ? 0 : 1;
      state.overlayTitle = winner === 0 ? "Amber wins! 🏆" : "Teal takes it";
      state.overlayLines = [
        `Final score — ${scoreLine}.`,
        winner === 0
          ? "The aurora is yours tonight, skip."
          : "The Teal skip read the ice a touch better. Rematch?",
      ];
      banner(`${TEAMS[winner].name} wins the match`, scoreLine, 4000);
    }
  } else {
    const previousHammer = state.hammer;
    if (result.team >= 0) state.hammer = 1 - result.team;
    state.phase = "endSummary";
    state.overlayTitle =
      result.team < 0
        ? `End ${state.end} — blank`
        : `End ${state.end} — ${TEAMS[result.team].name} scores ${result.points}`;
    state.overlayLines = [
      `Running total — ${scoreLine}.`,
      result.team < 0
        ? `${TEAMS[previousHammer].name} keeps the hammer for end ${state.end + 1}.`
        : `Hammer passes to ${TEAMS[state.hammer].name} for end ${state.end + 1}.`,
      "Last-stone advantage is worth about a point — plan the end around it.",
    ];
    banner(state.overlayTitle, scoreLine, 3200);
  }
  state.message = scoreLine;
  refreshButtons();
}

// A ready-made mid-match position: end 3, Teal counting one, Amber holding
// hammer with three stones each still to play.
function setupExhibition() {
  resetMatch();
  state.end = 3;
  state.hammer = 0;
  state.scores = [
    [2, 2, null, null],
    [0, 3, null, null],
  ];
  state.totals = [4, 3];
  state.stonesLeft = [3, 3];
  state.currentTeam = 0;
  const placed = [
    [1, 1018, 348], // Teal shot stone, biting the button
    [0, 1064, 394], // Amber second shot
    [1, 984, 412], // Teal third
    [0, 904, 328], // Amber guard
    [1, 868, 400], // Teal corner guard
    [0, 1122, 328], // Amber at the edge of the house
  ];
  state.stones = placed.map(([team, x, y], i) => {
    const stone = makeStone(team, x, y);
    stone.angle = i * 0.9;
    stone.crossedHog = true;
    return stone;
  });
  state.phase = "aiming";
  state.aim = -0.04;
  state.turn = 1;
  state.power = 428;
  state.displayPower = 428;
  state.message =
    "Exhibition end — Teal counting 1, you hold hammer. Draw around the guard or take it out.";
  banner("End 3 of 4", "Amber 4 — 3 Teal · 🔨 Amber has hammer", 3000);
  refreshButtons();
}

// Showcase scenes (also reachable from the menu's exhibition end) used for
// screenshots: real game states, rendered by the same code as play.
function setupScene(name) {
  if (name === "menu") return;
  setupExhibition();
  if (name === "aim") return;
  if (name === "cover" || name === "hit") {
    const stone = makeStone(0, name === "cover" ? 560 : 948, name === "cover" ? 350 : 352);
    stone.vx = name === "cover" ? 205 : 505;
    stone.vy = name === "cover" ? -14 : -4;
    stone.turn = 1;
    stone.spin = 1.6;
    stone.moving = true;
    stone.crossedHog = stone.x > SHEET.hogX;
    state.stones.push(stone);
    state.stonesLeft[0]--;
    state.deliveredId = stone.id;
    state.phase = "sliding";
    state.removedThisShot = [];
    state.forceSweep = true;
    state.sweeping = true;
    state.lastShotKind = name === "cover" ? "Draw" : "Takeout";
    state.displayPower = name === "cover" ? 428 : 585;
    state.brushTrail = [];
    const startX = SHEET.hackX;
    for (let x = startX; x <= stone.x - 24; x += 14) {
      const t = (x - startX) / (stone.x - startX);
      state.brushTrail.push({
        x,
        y: SHEET.centreY - Math.sin(t * Math.PI * 0.72) * 26 + t * 12,
      });
    }
    state.message =
      name === "cover"
        ? "Sweeping! The brush stretches the slide and straightens the line."
        : "Takeout weight — Teal's shot stone is about to move.";
    banner(
      name === "cover" ? "End 3 — Amber sweeping" : "Takeout!",
      "Amber 4 — 3 Teal · 🔨 Amber has hammer",
      60000,
    );
  } else if (name === "score") {
    // Amber has just drawn the winner with the hammer stone.
    state.stones[0].x = 1072;
    state.stones[0].y = 402;
    state.stones[1].x = 1029;
    state.stones[1].y = 359;
    state.stonesLeft = [0, 0];
    state.scores = [
      [2, 2, 1, null],
      [0, 3, 0, null],
    ];
    state.totals = [5, 3];
    state.hammer = 1;
    state.phase = "endSummary";
    state.overlayTitle = "End 3 — Amber scores 1";
    state.overlayLines = [
      "Running total — Amber 5 — 3 Teal.",
      "Hammer passes to Teal for end 4.",
      "Last-stone advantage is worth about a point — plan the end around it.",
    ];
    state.message = "Amber 5 — 3 Teal";
    banner("End 3 — Amber scores 1", "Amber 5 — 3 Teal", 60000);
    refreshButtons();
  }
}

function updatePreview() {
  if (state.phase !== "aiming" && state.phase !== "charging" && state.phase !== "aiThinking") {
    state.preview = null;
    return;
  }
  const aim = state.phase === "aiThinking" && state.aiPlan ? state.aiPlan.aim : state.aim;
  const power =
    state.phase === "aiThinking" && state.aiPlan ? state.aiPlan.power : state.displayPower;
  const turn = state.phase === "aiThinking" && state.aiPlan ? state.aiPlan.turn : state.turn;
  const key = [
    state.phase,
    aim.toFixed(4),
    Math.round(power),
    turn,
    state.stones.filter((s) => !s.removed).length,
  ].join("|");
  if (key === previewCacheKey) return;
  previewCacheKey = key;
  state.preview = previewPath(state.stones, aim, power, turn);
}

function update(dt) {
  if (state.paused) return;

  if (state.phase === "charging") {
    const range = SHOT.maxPower - SHOT.minPower;
    state.power += state.chargeDir * (range / SHOT.chargeSeconds) * dt;
    if (state.power >= SHOT.maxPower) {
      state.power = SHOT.maxPower;
      state.chargeDir = -1;
    } else if (state.power <= SHOT.minPower) {
      state.power = SHOT.minPower;
      state.chargeDir = 1;
    }
    state.displayPower = state.power;
  }

  if (state.phase === "aiThinking") {
    state.aiTimer -= dt;
    if (!state.aiPlan && state.aiTimer < 0.55) {
      state.aiPlan = chooseAiShot(state, DIFFICULTIES[state.difficultyKey]);
      state.displayPower = state.aiPlan.power;
      state.turn = state.aiPlan.turn;
      state.message = `Teal skip calls a ${state.aiPlan.kind.toLowerCase()}…`;
      previewCacheKey = "";
    }
    if (state.aiTimer <= 0 && state.aiPlan) {
      const plan = state.aiPlan;
      state.aiPlan = plan; // kept for the sweep decision while sliding
      deliver(1, plan.aim, plan.power, plan.turn, plan.kind);
    }
  }

  if (state.phase === "sliding") {
    const delivered = state.stones.find((s) => s.id === state.deliveredId);
    const humanStone = delivered && TEAMS[delivered.team].isHuman;
    state.sweeping = Boolean(
      delivered &&
        speedOf(delivered) > 24 &&
        (state.forceSweep ||
          (humanStone && (keys.has("s") || keys.has("shift") || pointerSweep)) ||
          (!humanStone &&
            state.aiPlan &&
            state.aiPlan.willSweep &&
            delivered.x > SHEET.hogX - 300)),
    );
    if (state.sweeping && delivered) {
      const heading = Math.atan2(delivered.vy, delivered.vx);
      state.brushTrail.push({
        x: delivered.x + Math.cos(heading) * 30,
        y: delivered.y + Math.sin(heading) * 30,
      });
      if (state.brushTrail.length > 110) state.brushTrail.shift();
    }
    const stillMoving = stepWorld(
      state.stones,
      dt,
      state.sweeping && delivered ? delivered.id : -1,
      (strength) => audio.click(strength),
    );
    state.removedThisShot.push(...applyOutOfPlay(state.stones, state.deliveredId));
    if (delivered) {
      audio.setSlide(Math.min(1, speedOf(delivered) / 620), state.sweeping);
    }
    if (!stillMoving && !anyMoving(state.stones)) {
      const removedNow = [
        ...(state.removedThisShot || []),
        ...applyOutOfPlay(state.stones, state.deliveredId),
      ];
      finishShot(removedNow);
    }
  }

  updatePreview();
}

function frame(now) {
  const dt = Math.min(0.033, (now - (frame.last || now)) / 1000);
  frame.last = now;
  update(dt);
  render(ctx, state, now);
  requestAnimationFrame(frame);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function buttonAt(point) {
  return state.buttons.find(
    (b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h,
  );
}

function activate(id) {
  audio.ensure();
  if (id.startsWith("difficulty:")) {
    state.difficultyKey = id.split(":")[1];
    refreshButtons();
    return;
  }
  switch (id) {
    case "play":
      resetMatch();
      startEnd();
      break;
    case "exhibition":
      setupExhibition();
      break;
    case "nextEnd":
      state.end++;
      startEnd();
      break;
    case "resume":
      state.paused = false;
      refreshButtons();
      break;
    case "restart":
      resetMatch();
      startEnd();
      break;
    case "menu":
      state.phase = "menu";
      state.paused = false;
      state.message = "Welcome to the Aurora Stones Curling Club.";
      refreshButtons();
      break;
  }
}

function startCharge() {
  if (state.phase !== "aiming") return;
  state.phase = "charging";
  state.power = SHOT.minPower;
  state.chargeDir = 1;
  state.displayPower = state.power;
  state.message = "Charging… release at the weight you want.";
}

function releaseCharge() {
  if (state.phase !== "charging") return;
  deliver(0, state.aim, state.power, state.turn, weightLabel(state.power));
}

canvas.addEventListener("pointermove", (event) => {
  const point = canvasPoint(event);
  const button = buttonAt(point);
  state.hoverId = button ? button.id : null;
  canvas.style.cursor = button ? "pointer" : "crosshair";
  if ((state.phase === "aiming" || state.phase === "charging") && point.x > SHEET.hackX + 40) {
    const aim = Math.atan2(point.y - SHEET.centreY, point.x - SHEET.hackX);
    state.aim = Math.max(-SHOT.maxAim, Math.min(SHOT.maxAim, aim));
  }
});

canvas.addEventListener("pointerdown", (event) => {
  canvas.focus();
  audio.ensure();
  const point = canvasPoint(event);
  const button = buttonAt(point);
  if (button) {
    activate(button.id);
    return;
  }
  if (state.phase === "aiming") startCharge();
  else if (state.phase === "sliding") pointerSweep = true;
});

window.addEventListener("pointerup", () => {
  pointerSweep = false;
  releaseCharge();
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (key === " ") {
    event.preventDefault();
    audio.ensure();
    if (!event.repeat) startCharge();
  } else if (key === "arrowup") {
    state.aim = Math.max(-SHOT.maxAim, state.aim - 0.0035);
    event.preventDefault();
  } else if (key === "arrowdown") {
    state.aim = Math.min(SHOT.maxAim, state.aim + 0.0035);
    event.preventDefault();
  } else if (key === "q") {
    state.turn = -1;
    previewCacheKey = "";
  } else if (key === "e") {
    state.turn = 1;
    previewCacheKey = "";
  } else if (key === "m") {
    const muted = audio.toggleMute();
    state.message = muted ? "Sound off." : "Sound on.";
  } else if (key === "p" || key === "escape") {
    if (state.phase !== "menu") {
      state.paused = !state.paused;
      refreshButtons();
    }
  } else if (key === "enter") {
    const primary = state.buttons.find((b) => b.primary);
    if (primary) activate(primary.id);
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === " ") releaseCharge();
});

refreshButtons();
const scene =
  new URLSearchParams(window.location.search).get("scene") ||
  new URLSearchParams(window.location.hash.replace(/^#/, "")).get("scene");
if (scene) setupScene(scene);
requestAnimationFrame(frame);
