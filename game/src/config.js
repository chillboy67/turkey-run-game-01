// Turkey Run — The Great Thanksgiving Escape. Every tuning number and colour in one
// place. The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. The turkey runs in place on the
// left while the farm scrolls past; distance is measured in metres of farm escaped.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Metres of farm to cross before the forest gate: reaching it means ESCAPED. */
export const GOAL_DISTANCE = 1500;
/** World pixels per metre of distance. */
export const PX_PER_METRE = 40;

export const PLAYER = {
  x: 230,
  width: 64,
  height: 58,
  /** Upward speed when a jump starts. */
  jumpSpeed: 800,
  /** Downward pull while airborne. */
  gravity: 2600,
  /** Extra downward pull while ducking in the air (a fast drop). */
  slamGravity: 3400,
  /** How long after a hit the turkey cannot be hit again. */
  invulnerable: 1.5,
};

export const LIVES = 3;
/** How far behind the farmer starts, in gap points: 0 means caught. */
export const FARMER_GAP_START = 100;
/** Gap lost when an obstacle is hit. */
export const FARMER_GAP_HIT = 30;
/** Gap gained per corn cob eaten. */
export const FARMER_GAP_CORN = 6;
/** Gap gained per second while sprinting, lost per second while slowing down. */
export const FARMER_GAP_SPRINT = 3;
export const FARMER_GAP_SLOW = 6;

export const SPEED = {
  start: 300,
  perLevel: 34,
  max: 660,
  sprint: 1.35,
  slow: 0.68,
};

export const OBSTACLE = {
  /** Seconds between obstacles at level 1; shrinks per level. */
  interval: 1.25,
  intervalScale: 0.92,
  minInterval: 0.55,
  /** Flying knives only appear after this many seconds of play. */
  knifeFromSeconds: 18,
  /** Ovens (the tallest jump) only after this many seconds. */
  ovenFromSeconds: 10,
};

export const PICKUP = {
  cornPoints: 10,
  featherPoints: 25,
  /** Seconds between pickup groups. */
  interval: 2.4,
  intervalJitter: 1.2,
};

/** Seconds of play per level, and the last level: speed and spawn rates stop growing there. */
export const LEVEL = { seconds: 15, max: 10 };

/** How many obstacles and pickups can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  backdrop: '#1c1410',
  skyDawnTop: '#f7b267',
  skyDawnBottom: '#f4845f',
  skyDayTop: '#7ec8e3',
  skyDayBottom: '#dff3e4',
  skyDuskTop: '#5b4a8a',
  skyDuskBottom: '#e07856',
  sun: '#ffd166',
  hillFar: '#8a9a5b',
  hillNear: '#6b8e4e',
  ground: '#a9713f',
  grass: '#7fb069',
  barn: '#9c3d2e',
  barnRoof: '#6e2a20',
  tree: '#4e7a3a',
  trunk: '#6b4a2f',
  fence: '#8a6d4b',
  player: '#8a5230',
  tail: ['#a0522d', '#d2691e', '#e8a33c'],
  head: '#f4ead8',
  wattle: '#e5534b',
  beak: '#f2a541',
  farmerShirt: '#b3392e',
  farmerHat: '#e8c97a',
  farmerSkin: '#e8b98a',
  farmerPants: '#3d4a6b',
  oven: '#2b2b30',
  ovenFire: '#ff7b24',
  ovenGlow: '#ffb347',
  knife: '#dfe5ec',
  knifeEdge: '#ffffff',
  handle: '#7a4a26',
  hay: '#e3b505',
  hayDark: '#b98a04',
  corn: '#f2c94c',
  cornLeaf: '#5da24a',
  feather: '#ffd166',
  pie: '#c96f2e',
  panel: '#241a12',
  panelEdge: '#e8a33c',
  text: '#fdf6e3',
  muted: '#d8c9a8',
  danger: '#e5534b',
  good: '#7fb069',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score and distance are kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
export const BEST_DISTANCE_KEY = 'turkey-run.best-distance';
