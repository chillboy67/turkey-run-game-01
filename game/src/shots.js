// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (jump the
// ground obstacles in time, duck under the flying knives, sprint when the way is clear),
// so the frame is what a short game really looks like and the same seed always gives the
// same frame. The end scene's pilot reacts far too late, so the turkey is caught — as a
// hurried player is.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, OBST_FENCE, OBST_HAY, OBST_KNIFE, OBST_OVEN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks for trouble. */
const HORIZON_PLAY = 0.55;
const HORIZON_END = 0.12;
/** Jump lead, in seconds before the obstacle reaches the turkey, per ground kind: the
 * jump's arc is only high enough for a short window, so a tall narrow oven is jumped
 * later than a low fence. */
const JUMP_LEAD = { fence: 0.2, hay: 0.2, oven: 0.16 };

/** The nearest active obstacle ahead of the turkey, or null. */
function nearestObstacle(state) {
  let best = null;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active || item.x + item.width < state.player.x) continue;
    if (best === null || item.x < best.x) best = item;
  }
  return best;
}

/** Jump in time for a ground obstacle, duck under a flying knife, sprint when clear.
 * `late` is the end scene's hurried pilot: it never jumps or ducks, so it is caught. */
function autopilot(state, horizon, late) {
  const player = state.player;
  if (late) return { jump: false, sprint: 0, duck: false };
  const obstacle = nearestObstacle(state);
  if (obstacle === null) return { jump: false, sprint: 1, duck: false };
  const gap = obstacle.x - (player.x + player.width);
  const timeToReach = gap / Math.max(1, state.speed);
  if (obstacle.kind === OBST_KNIFE) {
    // A knife at head height: duck once it is close, stay down until it passes.
    const duck = timeToReach < horizon && gap > -20;
    return { jump: false, sprint: 0, duck };
  }
  // A ground obstacle: jump so the turkey is at the top of its arc as it arrives.
  // The lead depends on the obstacle: a tall oven is jumped later than a low fence.
  const lead =
    obstacle.kind === OBST_OVEN ? JUMP_LEAD.oven : obstacle.kind === OBST_HAY ? JUMP_LEAD.hay : JUMP_LEAD.fence;
  const jump = player.onGround && timeToReach < lead && timeToReach > 0.02;
  return { jump, sprint: jump ? 0 : 1, duck: false };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show. `playSeconds` stretches the play scene
 * (for a late-day frame); it defaults to PLAY_SECONDS.
 */
export function stageShot(name, world, playSeconds) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, sprint: 0, duck: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0, bestDistance: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : playSeconds || PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  const late = name === 'end';
  for (let index = 0; index < limit / STEP; index += 1) {
    const control = autopilot(world.state, horizon, late);
    if (world.step(STEP, control, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0 || world.state.caught;
  return {
    screen: over ? SCREEN_OVER : SCREEN_PLAY,
    best: Math.floor(world.state.score),
    bestDistance: Math.floor(world.state.distance),
  };
}
