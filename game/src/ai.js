// The Teal skip. It does not follow a script: it proposes draws, guards,
// hits and peels, simulates each one on the real physics, grades the
// resulting position, and plays the best — with human-sized errors scaled
// by difficulty, so a Pro skip is beatable but rarely gifts an end.

import { SHEET } from "./config.js?v=2";
import { simulateShot } from "./physics.js?v=2";
import { evaluatePosition, houseRanking, shotStone } from "./scoring.js?v=2";

function aimAt(x, y) {
  return Math.atan2(y - SHEET.centreY, x - SHEET.hackX);
}

// Power that arrives at a target distance with a chosen leftover pace.
function powerToReach(distance, leftover = 0) {
  return Math.sqrt(Math.max(0, leftover * leftover + 2 * 96 * distance));
}

function candidates(state) {
  const team = state.currentTeam;
  const stones = state.stones;
  const list = [];
  const add = (kind, aim, power, turn, sweep) =>
    list.push({ kind, aim, power, turn, sweep });

  const buttonDist = SHEET.houseX - SHEET.hackX;
  // Draws: to the button and to either side of it, both turns.
  for (const turn of [1, -1]) {
    for (const dy of [-46, -20, 0, 20, 46]) {
      for (const extra of [-14, 0, 14]) {
        add(
          "Draw",
          aimAt(SHEET.houseX, SHEET.houseY + dy) - turn * 0.075,
          powerToReach(buttonDist) + extra,
          turn,
          true,
        );
      }
    }
    // Guards: short of the house, centre and corner.
    for (const dy of [-70, 0, 70]) {
      add(
        "Guard",
        aimAt(SHEET.houseX - 190, SHEET.centreY + dy) - turn * 0.05,
        powerToReach(SHEET.houseX - 190 - SHEET.hackX),
        turn,
        false,
      );
    }
    // Freeze / come-around behind cover.
    add(
      "Freeze",
      aimAt(SHEET.houseX - 60, SHEET.houseY + turn * 58) - turn * 0.085,
      powerToReach(buttonDist - 40),
      turn,
      true,
    );
  }

  // Hits on every opposing stone that matters, plus peels on guards.
  const ranked = houseRanking(stones);
  const targets = stones.filter(
    (s) => !s.removed && s.team !== team && s.x > SHEET.hogX,
  );
  for (const target of targets) {
    const dist = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centreY);
    const counting = ranked.some((r) => r.stone === target);
    for (const turn of [1, -1]) {
      for (const leftover of counting ? [300, 430] : [380]) {
        for (const offset of [-0.006, 0, 0.006]) {
          add(
            counting ? "Takeout" : "Peel",
            aimAt(target.x, target.y) - turn * 0.05 + offset,
            powerToReach(dist, leftover),
            turn,
            false,
          );
        }
      }
      // A soft tap that nudges the stone back without losing the shooter.
      add(
        "Tap back",
        aimAt(target.x, target.y) - turn * 0.05,
        powerToReach(dist, 120),
        turn,
        true,
      );
    }
  }
  return list;
}

// How much the skip values each kind of shot given the end situation:
// protecting a count, chasing with hammer, or playing safe without it.
function intentBonus(state, kind) {
  const team = state.currentTeam;
  const leader = shotStone(state.stones);
  const weCount = leader && leader.team === team;
  const stonesLeft = state.stonesLeft[team];
  const lastStone = stonesLeft === 1;
  let bonus = 0;
  if (weCount && (kind === "Guard" || kind === "Freeze")) bonus += 2.4;
  if (weCount && kind === "Peel") bonus += 1.2;
  if (!weCount && leader && kind === "Takeout") bonus += 2.0;
  if (!weCount && !leader && kind === "Draw") bonus += 1.4;
  if (lastStone && state.hammer === team && kind === "Draw") bonus += 2.6;
  if (lastStone && state.hammer !== team && kind === "Guard") bonus -= 3.5;
  if (lastStone && kind === "Guard") bonus -= 1.5;
  return bonus;
}

export function chooseAiShot(state, difficulty, rng = Math.random) {
  const team = state.currentTeam;
  const before = evaluatePosition(state.stones, team);
  let best = null;
  for (const cand of candidates(state)) {
    const result = simulateShot(
      state.stones,
      team,
      cand.aim,
      cand.power,
      cand.turn,
      cand.sweep && rng() < difficulty.sweepChance + 0.35,
    );
    const value =
      evaluatePosition(result, team) - before + intentBonus(state, cand.kind);
    if (!best || value > best.value) best = { ...cand, value };
  }
  // Human error: aim and weight wander a little, more on Casual.
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  best.aim += gauss() * difficulty.aimError;
  best.power += gauss() * difficulty.powerError;
  best.willSweep = best.sweep && rng() < difficulty.sweepChance;
  return best;
}
