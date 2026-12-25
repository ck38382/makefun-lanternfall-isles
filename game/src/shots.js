// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by an autopilot that reads the
// map, pathfinds to the nearest unfinished landmark (by boat when the sea is in the way)
// and confirms on arrival, so the frame is what a short game really looks like and the same
// seed always gives the same frame.

import { TILE, LANDMARKS, FIREFLY } from './config.js';
import { T, isWater, tileAt, MAP } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

function tileOf(state) {
  return { x: Math.floor(state.x / TILE), y: Math.floor(state.y / TILE) };
}

/** Breadth-first path from `from` tile to the nearest tile passing `passable`, or null. */
function bfs(world, from, passable, goalTest) {
  const key = (p) => p.y * MAP.cols + p.x;
  const start = tileOf(from);
  if (goalTest(start)) return [];
  const came = new Map();
  came.set(key(start), null);
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP.cols || ny >= MAP.rows) continue;
      const nk = ny * MAP.cols + nx;
      if (came.has(nk)) continue;
      const nt = tileAt(world, nx, ny);
      if (!passable(nt)) continue;
      came.set(nk, cur);
      const next = { x: nx, y: ny };
      if (goalTest(next)) {
        const path = [next];
        let node = cur;
        while (node) { path.unshift({ x: node.x, y: node.y }); node = came.get(key(node)); }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

function landPassable(t) { return t !== T.DEEP && t !== T.SHALLOW; }
function sailPassable(t) { return t === T.DEEP || t === T.SHALLOW; }

/** Follow a BFS path: step toward the next tile, or run the arrived action when there is none. */
function pathMove(world, path, arrived) {
  if (path === null || path.length < 2) return { moveX: 0, moveY: 0, sprint: false, ...arrived };
  const next = path[1];
  const me = world.state;
  const tx = (next.x + 0.5) * TILE;
  const ty = (next.y + 0.5) * TILE;
  const dx = tx - me.x;
  const dy = ty - me.y;
  return { moveX: Math.sign(dx), moveY: Math.sign(dy), sprint: false, confirm: false };
}

/** Autopilot for one step: head for the nearest unfinished landmark, by boat when the sea is in the way. */
function autopilot(world) {
  const me = world.state;
  const target = world.landmarks.find((lm) => !lm.done);
  const idle = { moveX: 0, moveY: 0, sprint: false, confirm: false };
  if (!target) return idle;

  if (me.onBoat) {
    // Under sail: cruise to shallow water beside the landmark and light it from the boat.
    const path = bfs(world, me, sailPassable, (p) => {
      const t = tileAt(world, p.x, p.y);
      if (t !== T.SHALLOW) return false;
      return Math.abs(p.x - target.x) + Math.abs(p.y - target.y) <= 2;
    });
    return pathMove(world, path, { confirm: true });
  }

  // On foot: take the land route to the landmark when one exists.
  const landPath = bfs(world, me, landPassable, (p) => p.x === target.x && p.y === target.y);
  if (landPath !== null) return pathMove(world, landPath, { confirm: true });

  // Otherwise sail out: walk to the nearest dock and board it.
  const dock = world.docks[0];
  const dockPath = bfs(world, me, landPassable, (p) => p.x === dock.x && p.y === dock.y);
  if (dockPath !== null && dockPath.length >= 2) return pathMove(world, dockPath, { confirm: true });
  return { ...idle, confirm: true };
}

/** Set `world` to the named scene (start, play, panel or end; any other name is start) and return the screen to draw. */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'panel' && name !== 'end') {
    for (let i = 0; i < START_SECONDS * 60; i += 1) {
      world.step(1 / 60, autopilot(world));
      if (world.state.event & 0x4) break;
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let over = false;
  for (let i = 0; i < limit * 60; i += 1) {
    const input = autopilot(world);
    world.step(1 / 60, input);
    if (world.state.event & 0x4) { over = true; break; }
  }
  // The codex shot keeps the ledger open over the final play view.
  if (name === 'panel') world.state.showCodex = true;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
