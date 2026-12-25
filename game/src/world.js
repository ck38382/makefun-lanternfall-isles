// Lanternfall Isles — world generation and the play simulation.
// One world is a tile archipelago: deep and shallow water, sand, grass, forest, hills and
// snow peaks, five named landmarks to light, fireflies to gather, and docks where a boat
// waits. The same seed always builds the same archipelago.

import { MAP, TILE, LANDMARKS, FIREFLY, SHARDS, PLAYER, BOAT } from './config.js';
import { fbm } from './noise.js';

export const T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, HILLS: 5, SNOW: 6 };
export const EVENT_PICKUP = 1;
export const EVENT_LANDMARK = 2;
export const EVENT_OVER = 4;

const NAME_PARTS = {
  landmark: ['Lantern Tower', 'Whispering Ruin', 'Ember Spring', 'Crystal Cave', 'Elder Tree'],
};

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP.cols || ty >= MAP.rows) return T.DEEP;
  return world.tiles[ty * MAP.cols + tx];
}

export function isWater(t) {
  return t === T.DEEP || t === T.SHALLOW;
}

/** Land tiles a walker may step on: sand, grass, forest, hills and snow. */
export function isWalkable(t) {
  return t !== T.DEEP && t !== T.SHALLOW;
}

function buildTiles(rand) {
  const tiles = new Uint8Array(MAP.cols * MAP.rows);
  const heights = new Float32Array(MAP.cols * MAP.rows);
  const moisture = new Float32Array(MAP.cols * MAP.rows);
  const cx = MAP.cols / 2;
  const cy = MAP.rows / 2;
  for (let y = 0; y < MAP.rows; y += 1) {
    for (let x = 0; x < MAP.cols; x += 1) {
      const i = y * MAP.cols + x;
      // An archipelago, not one continent: the radial falloff is broken by a second noise
      // field, so several islands rise out of the sea instead of one big blob.
      const nx = x / MAP.cols;
      const ny = y / MAP.rows;
      const dx = (nx - 0.5) * 2.2;
      const dy = (ny - 0.5) * 2.6;
      const ring = Math.sqrt(dx * dx + dy * dy);
      const base = fbm(x * 0.028, y * 0.028, 11, 4);
      const isle = fbm(x * 0.011 + 40, y * 0.011 + 40, 29, 3);
      const height = base * 0.72 + isle * 0.55 - ring * 0.62;
      heights[i] = height;
      moisture[i] = fbm(x * 0.03 + 90, y * 0.03 + 90, 53, 3);
      let t;
      if (height < -0.16) t = T.DEEP;
      else if (height < -0.02) t = T.SHALLOW;
      else if (height < 0.02) t = T.SAND;
      else if (height < 0.34) t = T.GRASS;
      else t = T.FOREST;
      tiles[i] = t;
    }
  }
  // Hills and snow by a second pass over height, so biomes sit in sensible bands.
  for (let y = 2; y < MAP.rows - 2; y += 1) {
    for (let x = 2; x < MAP.cols - 2; x += 1) {
      const i = y * MAP.cols + x;
      const h = heights[i];
      if (h > 0.3 && tiles[i] !== T.SNOW) {
        tiles[i] = T.HILLS;
        if (h > 0.52) tiles[i] = T.SNOW;
      } else if (tiles[i] === T.GRASS && moisture[i] > 0.56) {
        tiles[i] = T.FOREST;
      }
    }
  }
  return { tiles, heights };
}

/** Scatter `count` points on tiles passing `accept(tile, index)`, each at least `minGap` tiles apart. */
function scatter(rand, tiles, count, accept, minGap) {
  const out = [];
  const occupied = [];
  let guard = 0;
  while (out.length < count && guard < count * 400) {
    guard += 1;
    const x = 3 + Math.floor(rand() * (MAP.cols - 6));
    const y = 3 + Math.floor(rand() * (MAP.rows - 6));
    const i = y * MAP.cols + x;
    if (!accept(tiles[i], i)) continue;
    let ok = true;
    for (const p of occupied) {
      const dx = p.x - x;
      const dy = p.y - y;
      if (dx * dx + dy * dy < minGap * minGap) { ok = false; break; }
    }
    if (!ok) continue;
    occupied.push({ x, y });
    out.push({ x, y });
  }
  return out;
}

/** Land tiles reachable from (tx, ty) without crossing water — the island a spawn point sits on. */
function landComponent(tiles, from) {
  const seen = new Uint8Array(MAP.cols * MAP.rows);
  const queue = [from];
  seen[from.y * MAP.cols + from.x] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP.cols || ny >= MAP.rows) continue;
      const ni = ny * MAP.cols + nx;
      if (seen[ni] || !isWalkable(tiles[ni])) continue;
      seen[ni] = 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

export function createWorld(rand) {
  const { tiles, heights } = buildTiles(rand);

  const spawn = findOpenTile(rand, tiles, T.GRASS, MAP.cols / 2, MAP.rows / 2, 40);
  const landmarkSpots = scatter(rand, tiles, LANDMARKS.count, (t) => t === T.GRASS || t === T.FOREST || t === T.HILLS || t === T.SNOW, 34);
  const landmarks = landmarkSpots.map((p, i) => ({
    x: p.x, y: p.y, name: NAME_PARTS.landmark[i % NAME_PARTS.landmark.length], done: false,
  }));
  // Docks sit on the spawn island when possible: a run that cannot reach a dock
  // cannot sail, so the boat range is reserved for the outer landmarks.
  const spawnIsland = landComponent(tiles, spawn);
  const dockSpots = scatter(rand, tiles, BOAT.docks, (t, x, y) => t === T.SAND && spawnIsland[y * MAP.cols + x], 26);
  const docks = dockSpots.length > 0 ? dockSpots : scatter(rand, tiles, BOAT.docks, (t) => t === T.SAND, 26);
  const fireflies = scatter(rand, tiles, FIREFLY.count, (t) => t === T.GRASS || t === T.FOREST, 8);
  // Star shards rest on land, spread wide: a side hunt that rewards leaving the spawn island.
  const shards = scatter(rand, tiles, SHARDS.count, (t) => t === T.GRASS || t === T.FOREST || t === T.HILLS, 24);

  const world = {
    tiles, heights, spawn, landmarks, docks, fireflies, shards,
    discovered: new Uint8Array(MAP.cols * MAP.rows),
    state: null,
  };
  world.reset = () => { resetWorld(world); };
  world.step = (dt, input) => { stepWorld(world, dt, input); };
  world.reset();
  return world;
}

function findOpenTile(rand, tiles, want, nearX, nearY, fallbackHalf) {
  const candidates = [];
  for (let y = 2; y < MAP.rows - 2; y += 1) {
    for (let x = 2; x < MAP.cols - 2; x += 1) {
      if (tiles[y * MAP.cols + x] !== want) continue;
      const dx = x - nearX;
      const dy = y - nearY;
      candidates.push({ x, y, d: dx * dx + dy * dy });
    }
  }
  if (candidates.length === 0) return { x: Math.floor(MAP.cols / 2), y: Math.floor(MAP.rows / 2) };
  candidates.sort((a, b) => a.d - b.d);
  const pick = candidates[Math.floor(rand() * Math.min(fallbackHalf, candidates.length))];
  return { x: pick.x, y: pick.y };
}

/** Fresh run state: standing on the spawn tile, on foot, nothing lit yet. */
function createState(world) {
  return {
    x: (world.spawn.x + 0.5) * TILE,
    y: (world.spawn.y + 0.5) * TILE,
    onBoat: false,
    stamina: PLAYER.staminaMax,
    score: 0,
    lit: 0,
    fireflies: 0,
    shards: 0,
    showCodex: false,
    event: 0,
    over: false,
    victory: false,
    time: 0,
  };
}

function resetWorld(world) {
  world.state = createState(world);
}

/** Tile coordinates of the player's current position. */
function playerTile(state) {
  return { x: Math.floor(state.x / TILE), y: Math.floor(state.y / TILE) };
}

function markDiscovered(world, state) {
  const ct = playerTile(state);
  const r = 3;
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      if (dx * dx + dy * dy > r * r + 2) continue;
      const tx = ct.x + dx;
      const ty = ct.y + dy;
      if (tx < 0 || ty < 0 || tx >= MAP.cols || ty >= MAP.rows) continue;
      world.discovered[ty * MAP.cols + tx] = 1;
    }
  }
}

function nearTile(state, tile, range) {
  const cx = (tile.x + 0.5) * TILE;
  const cy = (tile.y + 0.5) * TILE;
  const dx = state.x - cx;
  const dy = state.y - cy;
  return dx * dx + dy * dy <= range * range;
}

function tryInteract(world, state) {
  // Docks first: pressing confirm near a dock boards or leaves the boat.
  for (const dock of world.docks) {
    if (nearTile(state, dock, BOAT.dockRange)) {
      state.onBoat = !state.onBoat;
      return;
    }
  }
  // Landmarks: lighting one scores and completes the run's task list.
  for (const lm of world.landmarks) {
    if (!lm.done && nearTile(state, lm, LANDMARKS.radius)) {
      lm.done = true;
      state.lit += 1;
      state.score += LANDMARKS.points;
      state.event |= EVENT_LANDMARK;
      if (state.lit >= LANDMARKS.count) {
        state.over = true;
        state.victory = true;
        state.event |= EVENT_OVER;
      }
      return;
    }
  }
}

function tryPickup(world, state) {
  for (const f of world.fireflies) {
    if (f.taken) continue;
    const dx = state.x - (f.x + 0.5) * TILE;
    const dy = state.y - (f.y + 0.5) * TILE;
    if (dx * dx + dy * dy <= FIREFLY.pickup * FIREFLY.pickup) {
      f.taken = true;
      state.fireflies += 1;
      state.score += FIREFLY.points;
      state.event |= EVENT_PICKUP;
    }
  }
  for (const s of world.shards) {
    if (s.taken) continue;
    const dx = state.x - (s.x + 0.5) * TILE;
    const dy = state.y - (s.y + 0.5) * TILE;
    if (dx * dx + dy * dy <= SHARDS.pickup * SHARDS.pickup) {
      s.taken = true;
      state.shards += 1;
      state.score += SHARDS.points;
      state.event |= EVENT_PICKUP;
    }
  }
}

/** One fixed step of play: move, board, pick up, light, and end the run when every landmark is lit. */
export function stepWorld(world, dt, input) {
  const state = world.state;
  state.event = 0;
  if (state.over) return;

  state.time += dt;

  // Movement: foot on land, sail on water while a boat is aboard.
  const speed = (state.onBoat ? 208 : PLAYER.footSpeed) * (input.sprint && state.stamina > 1 ? PLAYER.sprintSpeed : 1);
  const mx = input.moveX;
  const my = input.moveY;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    const nx = state.x + (mx / len) * speed * dt;
    const ny = state.y + (my / len) * speed * dt;
    const nextTile = { x: Math.floor(nx / TILE), y: Math.floor(ny / TILE) };
    const t = tileAt(world, nextTile.x, nextTile.y);
    const canWade = !state.onBoat && t === T.SHALLOW;
    if (isWalkable(t) || (state.onBoat && isWater(t)) || canWade) {
      state.x = nx;
      state.y = ny;
    }
  }
  if (input.sprint && (mx !== 0 || my !== 0)) {
    state.stamina = Math.max(0, state.stamina - PLAYER.staminaDrain * dt);
  } else {
    state.stamina = Math.min(PLAYER.staminaMax, state.stamina + PLAYER.staminaRecover * dt);
  }

  if (input.confirm) tryInteract(world, state);
  tryPickup(world, state);
  markDiscovered(world, state);
}
