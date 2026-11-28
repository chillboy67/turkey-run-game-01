// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over (caught or escaped).
//
// ?seed=N fixes the obstacle pattern. ?shot=start|play|end (with &seed=N, and &playseconds=N
// for a longer play scene) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_DISTANCE_KEY, BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FEATHER, EVENT_HIT, EVENT_JUMP, EVENT_LAND, EVENT_OVER, EVENT_PICKUP, EVENT_PIE } from './world.js';
import { ACTION_CONFIRM, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const playSecondsParam = Number.parseInt(params.get('playseconds') ?? '', 10);
const playSeconds = Number.isInteger(playSecondsParam) && playSecondsParam > 0 ? playSecondsParam : undefined;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, playSeconds);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.bestDistance);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest(BEST_KEY);
  let bestDistance = readBest(BEST_DISTANCE_KEY);
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    sound.click();
    announce(`Playing. ${LIVES} lives. Run ${1500} metres to the forest.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = Math.floor(world.state.score);
    const distance = Math.floor(world.state.distance);
    if (score > best) {
      best = score;
      saveBest(BEST_KEY, best);
    }
    if (distance > bestDistance) {
      bestDistance = distance;
      saveBest(BEST_DISTANCE_KEY, bestDistance);
    }
    if (world.state.escaped) {
      sound.escaped();
      announce(`Escaped! Score ${score}. Best ${best}.`);
    } else {
      sound.caught();
      announce(`Caught for dinner. Score ${score}. Best ${best}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & (ACTION_CONFIRM | ACTION_JUMP) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, sprint: 0, duck: false }, true);
      return;
    }
    const actions = input.takeActions();
    const control = {
      jump: Boolean(actions & ACTION_JUMP),
      sprint: input.sprint(),
      duck: input.ducking(),
    };
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    const events = world.step(STEP, control, false);
    if (events & EVENT_JUMP) sound.jump();
    if (events & EVENT_LAND) sound.land();
    if (events & EVENT_PICKUP) {
      if (events & EVENT_FEATHER) sound.feather();
      else if (events & EVENT_PIE) sound.pie();
      else sound.corn();
    }
    if (events & EVENT_HIT) {
      sound.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_PAUSED) handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, bestDistance);
  }

  // Leaving the tab pauses a running game rather than letting the farmer close in unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Turkey Run. Press Space or click to run for your life.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
