// Lanternfall Isles — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const TILE = 16;

export const MAP = { cols: 190, rows: 130 };

export const PLAYER = {
  radius: 9,
  footSpeed: 132,        // px per second on foot
  boatSpeed: 250,        // px per second under sail
  sprintSpeed: 1.55,     // sprint multiplier while stamina holds
  staminaMax: 100,
  staminaDrain: 26,      // per second while sprinting
  staminaRecover: 16,    // per second while not sprinting
  interactRange: 46,     // px within which a landmark or dock answers
};

export const LANDMARKS = {
  count: 5,
  points: 400,           // score for lighting one
  radius: 34,            // interaction radius
};

export const FIREFLY = {
  count: 70,
  points: 25,
  pickup: 18,            // pickup radius
};

export const SHARDS = {
  count: 15,
  points: 50,
  pickup: 20,            // pickup radius
};

export const BOAT = {
  docks: 3,
  dockRange: 40,         // board range at a dock
};

export const LEVEL = { victoryAt: 5 }; // every landmark lit ends the run

export const PALETTE = {
  backdrop: '#0c1220',
  deepWater: '#122a4a',
  water: '#1d4570',
  shallows: '#2f6f9f',
  sand: '#c9b183',
  grass: '#3f7a44',
  forest: '#2c5c36',
  hills: '#6d7050',
  snow: '#dfe7ee',
  path: '#8a7a58',
  player: '#ffd97a',
  playerDark: '#7a5b23',
  boat: '#e8e2d2',
  landmark: '#c9a24b',
  landmarkLit: '#ffe9a3',
  firefly: '#fff3b0',
  shard: '#7ae7ff',
  panel: 'rgba(12, 18, 32, 0.82)',
  text: '#eef1f5',
  muted: '#9aa3b2',
  accent: '#ffd97a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lanternfall-isles.best';
