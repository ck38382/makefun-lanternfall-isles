// Lanternfall Isles — canvas renderer. The world paints itself once onto an offscreen
// canvas at boot; every frame then blits the visible window, adds the actor and the
// landmarks, and finishes with the heads-up display: score, stamina, discovery and the
// minimap that fills in as the world is explored.

import { VIEW, MAP, TILE, PLAYER, PALETTE, FONT, LANDMARKS, FIREFLY, SHARDS, BOAT } from './config.js';
import { T, isWater } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const ground = document.createElement('canvas');
  ground.width = MAP.cols * TILE;
  ground.height = MAP.rows * TILE;
  const gctx = ground.getContext('2d');

  let scenery = null;

  // The ground canvas is the whole archipelago at tile resolution; the map dimensions
  // come from config, not from the world object.
  ground.width = MAP.cols * TILE;
  ground.height = MAP.rows * TILE;

  function paintGround(world) {
    gctx.clearRect(0, 0, ground.width, ground.height);
    for (let ty = 0; ty < MAP.rows; ty += 1) {
      for (let tx = 0; tx < MAP.cols; tx += 1) {
        const t = world.tiles[ty * MAP.cols + tx];
        const px = tx * TILE;
        const py = ty * TILE;
        switch (t) {
          case T.DEEP: gctx.fillStyle = PALETTE.deepWater; break;
          case T.SHALLOW: gctx.fillStyle = PALETTE.water; break;
          case T.SAND: gctx.fillStyle = PALETTE.sand; break;
          case T.FOREST: gctx.fillStyle = PALETTE.forest; break;
          case T.HILLS: gctx.fillStyle = PALETTE.hills; break;
          case T.SNOW: gctx.fillStyle = PALETTE.snow; break;
          default: gctx.fillStyle = PALETTE.grass;
        }
        gctx.fillRect(px, py, TILE, TILE);
      }
    }
    // Decoration pass: tree clumps on forest, speckles on hills, ice flecks on snow.
    for (let ty = 0; ty < MAP.rows; ty += 1) {
      for (let tx = 0; tx < MAP.cols; tx += 1) {
        const t = world.tiles[ty * MAP.cols + tx];
        const px = tx * TILE;
        const py = ty * TILE;
        if (t === T.FOREST) {
          gctx.fillStyle = '#234a2a';
          gctx.beginPath();
          gctx.arc(px + 5, py + 6, 4, 0, Math.PI * 2);
          gctx.arc(px + 11, py + 9, 3.4, 0, Math.PI * 2);
          gctx.fill();
        } else if (t === T.HILLS) {
          gctx.fillStyle = '#565a40';
          gctx.fillRect(px + 4, py + 5, 3, 3);
          gctx.fillRect(px + 10, py + 9, 2, 2);
        } else if (t === T.SNOW) {
          gctx.fillStyle = '#f4f8fb';
          gctx.fillRect(px + 5, py + 4, 3, 2);
          gctx.fillRect(px + 10, py + 10, 2, 2);
        } else if (t === T.SHALLOW) {
          gctx.fillStyle = '#2a5f8f';
          gctx.fillRect(px + 3, py + 4, 4, 2);
        }
      }
    }
    // Beaches blend: a sand rim around every island edge.
    for (let ty = 1; ty < MAP.rows - 1; ty += 1) {
      for (let tx = 1; tx < MAP.cols - 1; tx += 1) {
        const i = ty * MAP.cols + tx;
        if (!isWater(world.tiles[i])) continue;
        const above = world.tiles[(ty - 1) * MAP.cols + tx];
        const below = world.tiles[(ty + 1) * MAP.cols + tx];
        const left = world.tiles[i - 1];
        const right = world.tiles[i + 1];
        if ([above, below, left, right].some((n) => n === T.SAND)) {
          gctx.fillStyle = PALETTE.shallows;
          gctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
        }
      }
    }
    return { w: ground.width, h: ground.height };
  }

  function discoveryPct(world) {
    let found = 0;
    for (let i = 0; i < world.discovered.length; i += 1) found += world.discovered[i];
    let land = 0;
    for (let i = 0; i < world.tiles.length; i += 1) if (!isWater(world.tiles[i])) land += 1;
    return land === 0 ? 0 : Math.round((found / land) * 100);
  }

  function drawMinimap(world, state) {
    const mw = 176;
    const mh = Math.round((mw * MAP.rows) / MAP.cols);
    const mx = VIEW.width - mw - 14;
    const my = VIEW.height - mh - 14;
    const cell = mw / MAP.cols;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(mx - 5, my - 5, mw + 10, mh + 10);
    for (let ty = 0; ty < MAP.rows; ty += 1) {
      for (let tx = 0; tx < MAP.cols; tx += 1) {
        const i = ty * MAP.cols + tx;
        if (!world.discovered[i]) continue;
        const t = world.tiles[i];
        ctx.fillStyle = isWater(t) ? PALETTE.water
          : t === T.SAND ? PALETTE.sand
          : t === T.FOREST ? PALETTE.forest
          : t === T.HILLS ? PALETTE.hills
          : t === T.SNOW ? PALETTE.snow : PALETTE.grass;
        ctx.fillRect(mx + tx * cell, my + ty * cell, cell + 0.5, cell + 0.5);
      }
    }
    for (const lm of world.landmarks) {
      ctx.fillStyle = lm.done ? PALETTE.landmarkLit : PALETTE.backdrop;
      ctx.fillRect(mx + lm.x * TILE * cell - 1.5, my + lm.y * TILE * cell - 1.5, 5, 5);
    }
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(mx + state.x / TILE * cell - 1.5, my + state.y / TILE * cell - 1.5, 5, 5);
    ctx.strokeStyle = PALETTE.muted;
    ctx.strokeRect(mx - 0.5, my - 0.5, mw + 1, mh + 1);
  }

  function drawActor(world, state, camera) {
    const sx = state.x - camera.x;
    const sy = state.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    if (state.onBoat) {
      ctx.fillStyle = PALETTE.boat;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.playerDark;
      ctx.fillRect(-2, -12, 4, 8);
    } else {
      ctx.fillStyle = PALETTE.playerDark;
      ctx.fillRect(-5, 2, 10, 7);
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath();
      ctx.arc(0, -3, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.landmarkLit;
      ctx.beginPath();
      ctx.arc(7, -5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
  }

  function text(str, x, y, size = 13, colour = PALETTE.text, align = 'left') {
    ctx.fillStyle = colour;
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillText(str, x, y);
  }

  function drawHud(world, state) {
    panel(10, 10, 280, 90);
    text(`Score ${state.score}`, 22, 32, 15, PALETTE.accent);
    text(`Fireflies ${state.fireflies}`, 22, 52);
    text(`Shards ${state.shards}`, 22, 72);
    text(`Landmarks ${state.lit} / ${LANDMARKS.count}`, 22, 92);
    panel(VIEW.width - 210, 10, 200, 26);
    text(`Discovered ${discoveryPct(world)}%`, VIEW.width - 200, 27);
    // Stamina under the score panel.
    panel(10, 108, 120, 16);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillRect(14, 112, 112 * (state.stamina / PLAYER.staminaMax), 8);
    ctx.strokeStyle = PALETTE.muted;
    ctx.strokeRect(10.5, 108.5, 119, 15);
  }

  function drawLandmarks(world, camera) {
    for (const lm of world.landmarks) {
      const sx = (lm.x + 0.5) * TILE - camera.x;
      const sy = (lm.y + 0.5) * TILE - camera.y;
      ctx.fillStyle = lm.done ? PALETTE.landmarkLit : PALETTE.landmark;
      ctx.fillRect(sx - 8, sy - 12, 16, 20);
      ctx.fillStyle = lm.done ? PALETTE.landmarkLit : PALETTE.backdrop;
      ctx.fillRect(sx - 3, sy - 18, 6, 6);
    }
  }

  function drawShards(world, camera) {
    for (const s of world.shards) {
      if (s.taken) continue;
      const sx = (s.x + 0.5) * TILE - camera.x;
      const sy = (s.y + 0.5) * TILE - camera.y;
      ctx.fillStyle = PALETTE.shard;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.lineTo(sx + 4, sy);
      ctx.lineTo(sx, sy + 6);
      ctx.lineTo(sx - 4, sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.shard;
      ctx.fillRect(sx - 1, sy - 9, 2, 2);
    }
  }

  function drawCamera(world, state) {
    const cx = Math.min(Math.max(state.x - VIEW.width / 2, 0), ground.width - VIEW.width);
    const cy = Math.min(Math.max(state.y - VIEW.height / 2, 0), ground.height - VIEW.height);
    ctx.drawImage(ground, -cx, -cy);
    return { x: cx, y: cy };
  }

  function titleScreen(best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('LANTERNFALL ISLES', VIEW.width / 2, 210, 46, PALETTE.accent, 'center');
    text('Sail the archipelago. Light the five landmarks. Gather fireflies.', VIEW.width / 2, 260, 15, PALETTE.text, 'center');
    text('Hunt the 15 star shards hidden on the islands for +50 each.', VIEW.width / 2, 290, 14, PALETTE.shard, 'center');
    text('WASD or arrows move · Shift sprints · E boards a boat at a dock · C opens the codex · P pauses', VIEW.width / 2, 340, 13, PALETTE.muted, 'center');
    text(`Best ${best}`, VIEW.width / 2, 420, 14, PALETTE.muted, 'center');
    text('Press Enter or Space to cast off', VIEW.width / 2, 470, 15, PALETTE.text, 'center');
  }

  function pauseScreen() {
    ctx.fillStyle = 'rgba(12, 18, 32, 0.7)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('Paused', VIEW.width / 2, VIEW.height / 2, 34, PALETTE.accent, 'center');
    text('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 40, 14, PALETTE.text, 'center');
  }

  function overScreen(world, state, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(state.victory ? 'ALL LANDMARKS LIT' : 'THE ISLES SLEEP', VIEW.width / 2, 200, 40, PALETTE.accent, 'center');
    text(`Score ${state.score}`, VIEW.width / 2, 270, 22, PALETTE.text, 'center');
    text(`Fireflies ${state.fireflies} of ${FIREFLY.count} · Shards ${state.shards} of ${SHARDS.count} · Landmarks ${state.lit} of ${LANDMARKS.count}`, VIEW.width / 2, 310, 15, PALETTE.text, 'center');
    text(`Discovered ${discoveryPct(world)}% · Time ${Math.round(state.time)}s · Sail ${state.onBoat ? 'yes' : 'no'}`, VIEW.width / 2, 350, 15, PALETTE.muted, 'center');
    text(`Best ${best}`, VIEW.width / 2, 430, 14, PALETTE.muted, 'center');
    text('Press Enter to sail again', VIEW.width / 2, 480, 15, PALETTE.text, 'center');
  }

  /** Codex overlay: the collection ledger of the run, drawn over the live play view. */
  function drawCodex(world, state) {
    const w = 560;
    const h = 300;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    panel(x, y, w, h);
    ctx.strokeStyle = PALETTE.muted;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    text('ISLES CODEX', x + w / 2, y + 36, 20, PALETTE.accent, 'center');
    const rows = [
      ['Landmarks lit', `${state.lit} of ${LANDMARKS.count}`, LANDMARKS.points],
      ['Fireflies', `${state.fireflies} of ${FIREFLY.count}`, FIREFLY.points],
      ['Star shards', `${state.shards} of ${SHARDS.count}`, SHARDS.points],
    ];
    rows.forEach(([label, val, each], i) => {
      const ry = y + 80 + i * 44;
      text(label, x + 30, ry, 15, PALETTE.text);
      text(val, x + w / 2, ry, 15, PALETTE.text, 'center');
      text(`${each} pts each`, x + w - 30, ry, 13, PALETTE.muted, 'right');
    });
    const ry = y + 80 + rows.length * 44;
    text('Total', x + 30, ry, 16, PALETTE.accent);
    text(`${state.score}`, x + w / 2, ry, 16, PALETTE.accent, 'center');
    text('C closes the codex', x + w / 2, ry + 34, 13, PALETTE.muted, 'center');
  }

  /** Paint one frame: the requested screen, or the live play view with its HUD and codex overlay. */
  function draw(world, state, screen, best) {
    if (screen === SCREEN_TITLE) { titleScreen(best); return; }
    if (screen === SCREEN_PAUSED) { pauseScreen(); return; }
    if (screen === SCREEN_OVER) { overScreen(world, state, best); return; }
    const camera = drawCamera(world, state);
    drawShards(world, camera);
    drawLandmarks(world, camera);
    drawActor(world, state, camera);
    drawMinimap(world, state);
    drawHud(world, state);
    if (state.showCodex) drawCodex(world, state);
  }

  return { paintGround, draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };
}
