// Lanternfall Isles — boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused and over.
//
// ?seed=N fixes the world. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_CODEX, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
renderer.paintGround(world);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let best = readBest();
let acc = 0;
let last = performance.now();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function castOff() {
  world.reset();
  screen = SCREEN_PLAY;
}

function settleBest() {
  if (world.state.score > best) {
    best = world.state.score;
    saveBest(best);
  }
}

/** The codex key toggles the collection ledger mid-run; it never counts as confirm. */
function toggleCodex() {
  const st = world.state;
  st.showCodex = !st.showCodex;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  paint();
  return true;
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  const snap = input.snapshot();

  if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
    if (snap.confirm) castOff();
  } else if (screen === SCREEN_PAUSED) {
    if (snap.pause || snap.confirm) screen = SCREEN_PLAY;
  } else {
    if (snap.codex) toggleCodex();
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8 && screen === SCREEN_PLAY) {
      acc -= STEP;
      guard += 1;
      world.step(STEP, snap);
      snap.confirm = false;
      if (world.state.event & EVENT_OVER) { settleBest(); screen = SCREEN_OVER; world.state.showCodex = false; break; }
    }
    if (guard >= 8) acc = 0;
  }

  renderer.draw(world, world.state, screen, best);
  status.textContent = screen === SCREEN_PLAY
    ? `Score ${world.state.score} · Landmarks ${world.state.lit} of 5 · Fireflies ${world.state.fireflies} · Shards ${world.state.shards} · Best ${best}`
    : screen === SCREEN_OVER ? 'Run complete — press Enter to sail again' : '';
  requestAnimationFrame(frame);
}

if (shot) {
  window.__shotReady = false;
  runShot(shot);
} else {
  requestAnimationFrame(frame);
}
