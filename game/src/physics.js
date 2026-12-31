// Stone motion: ice friction, curl that grows as the stone slows,
// sweeping that stretches the slide and straightens the line, and
// elastic stone-on-stone collisions.

import { PHYSICS, SHEET, STONE_R } from "./config.js?v=3";

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    turn: 1, // +1 curls one way, -1 the other
    angle: Math.random() * Math.PI * 2,
    spin: 0,
    moving: false,
    removed: false,
    touchedStone: false,
    crossedHog: false,
    trail: [],
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function releaseStone(stone, aim, power, turn) {
  stone.vx = Math.cos(aim) * power;
  stone.vy = Math.sin(aim) * power;
  stone.turn = turn;
  stone.spin = turn * 1.6;
  stone.moving = true;
  stone.touchedStone = false;
  stone.crossedHog = stone.x > SHEET.hogX;
  stone.trail = [];
}

// Advance one stone. `sweeping` is true while the brush is working the ice
// in front of this stone: friction drops and the curl nearly vanishes, so
// the line visibly straightens and the stone runs farther.
export function stepStone(stone, dt, sweeping) {
  const speed = speedOf(stone);
  if (speed <= 0) return;
  const friction =
    PHYSICS.friction * (sweeping ? PHYSICS.sweptFrictionScale : 1);
  const newSpeed = Math.max(0, speed - friction * dt);

  // Curl: the heading rotates, gently at release and harder late, which is
  // why a curling stone bends most in the last part of its journey.
  const slowFactor = 1 - Math.min(1, speed / 720);
  const curlRate =
    (PHYSICS.curlBase + (PHYSICS.curlLate - PHYSICS.curlBase) * slowFactor) *
    (sweeping ? PHYSICS.sweptCurlScale : 1);
  const heading = Math.atan2(stone.vy, stone.vx) + stone.turn * curlRate * dt;

  stone.vx = Math.cos(heading) * newSpeed;
  stone.vy = Math.sin(heading) * newSpeed;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * Math.min(1, newSpeed / 220);
  if (stone.x > SHEET.hogX) stone.crossedHog = true;
  if (newSpeed < PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
  }
}

// Resolve every overlapping pair. Equal masses: the components along the
// line of centres swap, scaled by restitution, so a square hit transfers
// almost all the pace and a thin clip deflects both stones.
export function collideStones(stones, onHit) {
  const live = stones.filter((s) => !s.removed);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never sit inside each other.
      const push = (minDist - dist) / 2 + 0.01;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;

      const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relNormal >= 0) continue; // already parting
      const impulse = (-(1 + PHYSICS.restitution) * relNormal) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = speedOf(a) >= PHYSICS.stopSpeed;
      b.moving = speedOf(b) >= PHYSICS.stopSpeed;
      a.touchedStone = true;
      b.touchedStone = true;
      // A glancing blow sets the struck stone turning.
      b.spin += ((a.vx * ny - a.vy * nx) / 260) * 0.8;
      a.spin -= ((b.vx * ny - b.vy * nx) / 260) * 0.4;
      if (onHit) onHit(Math.min(1, -relNormal / 420), (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && speedOf(s) >= PHYSICS.stopSpeed);
}

// Step the whole sheet. Returns true while anything is still sliding.
export function stepWorld(stones, dt, sweptStoneId, onHit) {
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / subSteps;
  for (let k = 0; k < subSteps; k++) {
    for (const stone of stones) {
      if (stone.removed) continue;
      if (speedOf(stone) > 0) {
        stepStone(stone, h, stone.id === sweptStoneId);
      }
    }
    collideStones(stones, onHit);
  }
  for (const stone of stones) {
    if (!stone.removed && speedOf(stone) < PHYSICS.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    }
  }
  return anyMoving(stones);
}

// A stone is out when it crosses a side line, runs through the back of the
// house, or (for the delivered stone) stops short of the hog line without
// having touched anything in play.
export function applyOutOfPlay(stones, deliveredId) {
  const removedNow = [];
  for (const stone of stones) {
    if (stone.removed) continue;
    const outSide =
      stone.y - STONE_R < SHEET.top + 4 || stone.y + STONE_R > SHEET.bottom - 4;
    const outBack = stone.x - STONE_R > SHEET.backX;
    const shortOfHog =
      speedOf(stone) < PHYSICS.stopSpeed &&
      stone.id === deliveredId &&
      !stone.crossedHog &&
      !stone.touchedStone;
    if (outSide || outBack || shortOfHog) {
      stone.removed = true;
      removedNow.push(stone);
    }
  }
  return removedNow;
}

// Simulate a delivery on clones and return the ghost path for the aim
// preview, plus where it first meets another stone.
export function previewPath(stones, aim, power, turn) {
  const ghost = makeStone(-1, SHEET.hackX, SHEET.centreY);
  releaseStone(ghost, aim, power, turn);
  const others = cloneStones(stones.filter((s) => !s.removed));
  const points = [{ x: ghost.x, y: ghost.y }];
  let contact = null;
  const world = [ghost, ...others];
  for (let t = 0; t < 9; t += 1 / 60) {
    stepWorld(world, 1 / 60, -1, null);
    if (Math.round(t * 60) % 4 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (!contact && ghost.touchedStone) {
      contact = { x: ghost.x, y: ghost.y };
      break;
    }
    if (!anyMoving(world)) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, contact, rest: { x: ghost.x, y: ghost.y } };
}

// Full simulation used by the AI to grade a candidate shot.
export function simulateShot(stones, team, aim, power, turn, sweep) {
  const world = cloneStones(stones.filter((s) => !s.removed));
  const delivered = makeStone(team, SHEET.hackX, SHEET.centreY);
  releaseStone(delivered, aim, power, turn);
  world.push(delivered);
  for (let t = 0; t < 11; t += 1 / 60) {
    const sweeping = sweep && delivered.x > SHEET.hogX - 260;
    const moving = stepWorld(world, 1 / 60, sweeping ? delivered.id : -1, null);
    applyOutOfPlay(world, delivered.id);
    if (!moving) break;
  }
  applyOutOfPlay(world, delivered.id);
  return world;
}
