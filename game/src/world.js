// The game's rules and state, with no drawing and no browser in it: the turkey runs in
// place while the farm scrolls past; the farmer chases from behind and closes in whenever
// the turkey stumbles, sprints ahead when it eats corn. Jump the fences, hay bales and
// ovens; duck under the flying carving knives. Reach the forest gate at GOAL_DISTANCE
// metres and the turkey escapes; lose all three hearts, or let the farmer catch up, and
// it is caught for dinner. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.
import {
  FARMER_GAP_CORN,
  FARMER_GAP_HIT,
  FARMER_GAP_SLOW,
  FARMER_GAP_SPRINT,
  FARMER_GAP_START,
  FIELD,
  GOAL_DISTANCE,
  LEVEL,
  LIVES,
  OBSTACLE,
  PICKUP,
  PLAYER,
  POOL_SIZE,
  PX_PER_METRE,
  SPEED,
} from './config.js';

export const OBST_FENCE = 0;
export const OBST_HAY = 1;
export const OBST_OVEN = 2;
export const OBST_KNIFE = 3;

export const PICK_CORN = 0;
export const PICK_FEATHER = 1;
export const PICK_PIE = 2;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_JUMP = 16;
export const EVENT_LAND = 32;
export const EVENT_FEATHER = 64;
export const EVENT_PIE = 128;

function overlaps(a, b, shrink) {
  return (
    a.x + shrink < b.x + b.width - shrink &&
    a.x + a.width - shrink > b.x + shrink &&
    a.y + shrink < b.y + b.height - shrink &&
    a.y + a.height - shrink > b.y + shrink
  );
}

function obstacleSize(kind) {
  if (kind === OBST_FENCE) return { width: 34, height: 54 };
  if (kind === OBST_HAY) return { width: 74, height: 46 };
  if (kind === OBST_OVEN) return { width: 52, height: 78 };
  return { width: 72, height: 22 };
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x,
    y: FIELD.groundY - PLAYER.height,
    width: PLAYER.width,
    height: PLAYER.height,
    vy: 0,
    onGround: true,
    ducking: false,
    invulnerable: 0,
    runPhase: 0,
  };
  const obstacles = [];
  const pickups = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: OBST_FENCE, x: 0, y: 0, width: 0, height: 0, passed: false });
    pickups.push({ active: false, kind: PICK_CORN, x: 0, y: 0, width: 0, height: 0 });
  }
  const state = {
    player,
    obstacles,
    pickups,
    score: 0,
    distance: 0,
    lives: LIVES,
    level: 1,
    elapsed: 0,
    speed: SPEED.start,
    farmerGap: FARMER_GAP_START,
    scrollX: 0,
    escaped: false,
    caught: false,
    cornEaten: 0,
    jumps: 0,
    obstacleTimer: 0,
    pickupTimer: 0,
    pieTimer: 0,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.height = PLAYER.height;
    player.vy = 0;
    player.onGround = true;
    player.ducking = false;
    player.invulnerable = 0;
    player.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    state.score = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.speed = SPEED.start;
    state.farmerGap = FARMER_GAP_START;
    state.scrollX = 0;
    state.escaped = false;
    state.caught = false;
    state.cornEaten = 0;
    state.jumps = 0;
    state.obstacleTimer = 1.1;
    state.pickupTimer = 1.8;
    state.pieTimer = 40;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) {
      if (!obstacles[index].active) return obstacles[index];
    }
    return null;
  }

  function freePickup() {
    for (let index = 0; index < pickups.length; index += 1) {
      if (!pickups[index].active) return pickups[index];
    }
    return null;
  }

  function obstacleInterval() {
    return Math.max(
      OBSTACLE.minInterval,
      OBSTACLE.interval * OBSTACLE.intervalScale ** (state.level - 1),
    );
  }

  function pickKind() {
    const roll = random();
    const canKnife = state.elapsed > OBSTACLE.knifeFromSeconds;
    const canOven = state.elapsed > OBSTACLE.ovenFromSeconds;
    if (canKnife && roll < 0.22) return OBST_KNIFE;
    if (canOven && roll < 0.42) return OBST_OVEN;
    if (roll < 0.72) return OBST_FENCE;
    return OBST_HAY;
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (item === null) return;
    const kind = pickKind();
    const size = obstacleSize(kind);
    item.active = true;
    item.kind = kind;
    item.width = size.width;
    item.height = size.height;
    item.x = FIELD.width + 60;
    // Fences, hay and ovens stand on the ground; knives fly at head height.
    item.y = kind === OBST_KNIFE ? FIELD.groundY - 108 : FIELD.groundY - size.height;
    item.passed = false;
  }

  function spawnPickup(kind, x, y) {
    const item = freePickup();
    if (item === null) return;
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.width = kind === PICK_CORN ? 26 : 30;
    item.height = kind === PICK_CORN ? 26 : 30;
  }

  function spawnPickupGroup() {
    const roll = random();
    const baseX = FIELD.width + 60;
    if (roll < 0.45) {
      // A row of corn on the ground, free for the taking.
      for (let index = 0; index < 4; index += 1) {
        spawnPickup(PICK_CORN, baseX + index * 46, FIELD.groundY - 34);
      }
    } else if (roll < 0.75) {
      // An arc of corn over the jump: reward for jumping well.
      for (let index = 0; index < 5; index += 1) {
        const arc = Math.sin((index / 4) * Math.PI);
        spawnPickup(PICK_CORN, baseX + index * 44, FIELD.groundY - 60 - arc * 110);
      }
    } else if (roll < 0.92) {
      // A golden feather, high up: only a full jump reaches it.
      spawnPickup(PICK_FEATHER, baseX + 40, FIELD.groundY - 190);
      spawnPickup(PICK_FEATHER, baseX + 110, FIELD.groundY - 210);
    } else {
      // A slice of pumpkin pie: a rare extra heart.
      spawnPickup(PICK_PIE, baseX + 40, FIELD.groundY - 40);
    }
  }

  /**
   * One fixed step. `control` is { jump, sprint, duck }: jump is a one-shot press,
   * sprint is -1 / 0 / 1, duck is held. With `harmless` set (the title screen's
   * backdrop) the farm scrolls but nothing touches the player and nothing scores.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));

    // Speed: base grows with level; sprint multiplies it, slowing down divides it.
    let speed = Math.min(SPEED.max, SPEED.start + SPEED.perLevel * (state.level - 1));
    if (control.sprint === 1) speed *= SPEED.sprint;
    else if (control.sprint === -1) speed *= SPEED.slow;
    state.speed = speed;

    const wasAirborne = !player.onGround;
    player.ducking = control.duck && player.onGround;
    player.height = player.ducking ? 34 : PLAYER.height;
    if (player.onGround) player.y = FIELD.groundY - player.height;

    if (control.jump && player.onGround && !player.ducking) {
      player.vy = -PLAYER.jumpSpeed;
      player.onGround = false;
      state.jumps += 1;
      if (!harmless) events |= EVENT_JUMP;
    }
    if (!player.onGround) {
      const gravity = control.duck ? PLAYER.slamGravity : PLAYER.gravity;
      player.vy += gravity * dt;
      player.y += player.vy * dt;
      if (player.y >= FIELD.groundY - player.height) {
        player.y = FIELD.groundY - player.height;
        player.vy = 0;
        player.onGround = true;
        if (wasAirborne && !harmless) events |= EVENT_LAND;
      }
    }

    // The farm scrolls; distance and score grow with it.
    const metres = (speed * dt) / PX_PER_METRE;
    state.scrollX += speed * dt;
    state.distance += metres;
    if (!harmless) state.score += metres;
    player.runPhase += (speed / 60) * dt;

    // The farmer: always closing in a little, faster when the turkey slows, slower
    // when it sprints; corn pushes him back, a stumble lets him lunge forward.
    if (!harmless) {
      state.farmerGap -= 1.5 * dt;
      if (control.sprint === 1) state.farmerGap += FARMER_GAP_SPRINT * dt;
      else if (control.sprint === -1) state.farmerGap -= FARMER_GAP_SLOW * dt;
      state.farmerGap = Math.max(0, Math.min(100, state.farmerGap));
    }

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer += obstacleInterval() * (0.85 + random() * 0.3);
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickupGroup();
      state.pickupTimer += PICKUP.interval + random() * PICKUP.intervalJitter;
    }
    state.pieTimer -= dt;
    if (state.pieTimer <= 0) {
      spawnPickup(PICK_PIE, FIELD.width + 60, FIELD.groundY - 40);
      state.pieTimer += 45;
    }

    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      const extra = item.kind === OBST_KNIFE ? 230 : 0;
      item.x -= (speed + extra) * dt;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < player.x) {
        item.passed = true;
        if (!harmless) state.score += 2;
      }
      if (harmless || player.invulnerable > 0) continue;
      if (overlaps(item, player, 7)) {
        item.active = false;
        state.lives -= 1;
        state.farmerGap = Math.max(0, state.farmerGap - FARMER_GAP_HIT);
        player.invulnerable = PLAYER.invulnerable;
        events |= EVENT_HIT;
        if (state.lives <= 0 || state.farmerGap <= 0) {
          state.caught = true;
          events |= EVENT_OVER;
          break;
        }
      }
    }
    if (events & EVENT_OVER) return events;

    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= speed * dt;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (harmless || !overlaps(item, player, 4)) continue;
      item.active = false;
      if (item.kind === PICK_CORN) {
        state.score += PICKUP.cornPoints;
        state.cornEaten += 1;
        state.farmerGap = Math.min(100, state.farmerGap + FARMER_GAP_CORN);
        events |= EVENT_PICKUP;
      } else if (item.kind === PICK_FEATHER) {
        state.score += PICKUP.featherPoints;
        events |= EVENT_PICKUP | EVENT_FEATHER;
      } else {
        state.score += 25;
        if (state.lives < LIVES) state.lives += 1;
        events |= EVENT_PICKUP | EVENT_PIE;
      }
    }

    // The farmer finally grabs the turkey the moment the gap closes.
    if (!harmless && state.farmerGap <= 0 && !state.caught) {
      state.caught = true;
      events |= EVENT_OVER;
    }
    // The forest gate: the turkey made it.
    if (!harmless && state.distance >= GOAL_DISTANCE) {
      state.escaped = true;
      events |= EVENT_OVER | EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
