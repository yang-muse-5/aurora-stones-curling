// End scoring: only stones biting the house count, and only the team with
// the closest stone scores — one point per stone nearer than the best
// opposing stone.

import { SHEET, STONE_R } from "./config.js?v=2";

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

export function inHouse(stone) {
  return !stone.removed && distanceToButton(stone) <= SHEET.houseR + STONE_R;
}

// Stones in the house, closest first, each tagged with its distance.
export function houseRanking(stones) {
  return stones
    .filter(inHouse)
    .map((stone) => ({ stone, dist: distanceToButton(stone) }))
    .sort((a, b) => a.dist - b.dist);
}

// { team, points, counting } — team is -1 for a blank end.
export function scoreEnd(stones) {
  const ranked = houseRanking(stones);
  if (ranked.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = ranked[0].stone.team;
  const counting = [];
  for (const entry of ranked) {
    if (entry.stone.team !== winner) break;
    counting.push(entry.stone);
  }
  return { team: winner, points: counting.length, counting };
}

// Who is counting right now, for the live "shot stone" readout.
export function shotStone(stones) {
  const ranked = houseRanking(stones);
  return ranked.length ? ranked[0].stone : null;
}

// A position value from one team's point of view, used by the AI to grade
// simulated shots. Counting stones are worth most; a stone buried behind a
// guard or sitting on the button is worth a little extra; guards in front
// of your own counters protect them.
export function evaluatePosition(stones, team) {
  const ranked = houseRanking(stones);
  let value = 0;
  if (ranked.length) {
    const leader = ranked[0].stone.team;
    let count = 0;
    for (const entry of ranked) {
      if (entry.stone.team !== leader) break;
      count++;
    }
    value += (leader === team ? 1 : -1) * (count * 10 + 4);
    // Second shot and buried stones still matter for the rest of the end.
    for (const entry of ranked) {
      const closeness = 1 - entry.dist / (SHEET.houseR + STONE_R);
      value += (entry.stone.team === team ? 1 : -1) * closeness * 2.2;
    }
  }
  for (const stone of stones) {
    if (stone.removed) continue;
    const sign = stone.team === team ? 1 : -1;
    const inGuardZone =
      stone.x > SHEET.hogX && stone.x < SHEET.houseX - SHEET.houseR &&
      Math.abs(stone.y - SHEET.centreY) < 120;
    if (inGuardZone) value += sign * 1.1;
    // A stone frozen to the button is hard to shift.
    if (distanceToButton(stone) < STONE_R * 1.4) value += sign * 1.6;
  }
  return value;
}
