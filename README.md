# Lanternfall Isles — Aurora Beacon

An original open-world exploration game built for the make.fun competition
**Best Open World Game** (`best-open-world-game-20261224-0000`). Rev 2 adds a
hidden sixth landmark quest chain and a moon-pearl sailing hunt on top of
rev 1's star shards and codex ledger.

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/competitions/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/ck38382/makefun-lanternfall-isles/rank.svg)](https://make.fun/competitions/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/ck38382/makefun-lanternfall-isles/reward.svg)](https://make.fun/competitions/best-open-world-game-20261224-0000)

Play it on make.fun: <https://make.fun/r/zbx5kpnn>

## The game

You wash ashore on an unnamed island in the Lanternfall Isles — an open
world of five lit landmarks, seventy fireflies and endless horizon. Row
between the islands from the dock, explore at your own pace, light every
landmark lantern and gather fireflies before the night ends.

- **Open procedural world** — every island is generated from a seeded value
  noise field: forests, meadows, sand beaches, snow peaks and open sea, with
  a minimap that fills in as you discover new ground.
- **Five landmarks** — find each tower on the archipelago and light its
  lantern. Each one is worth 400 points; light all five to win.
- **Fireflies** — 70 glowing fireflies drift over the islands, worth 25
  points each. They are a side hunt, not a requirement.
- **Star shards** (rev 1) — 15 cyan star shards rest on hills, forests and
  meadows, worth 50 points each. They spread wider than the fireflies, so
  leaving the spawn island pays.
- **Isles codex** (rev 1) — press C any time to open the ledger: landmarks
  lit, fireflies and shards gathered, with per-collection point values and
  the running total.
- **Aurora Beacon quest** (rev 2) — gather 5 star shards and the hidden
  sixth landmark is revealed on high ground, marked on the minimap with a
  light beam under drifting aurora ribbons. Sail there and light it for
  +800. The HUD quest line tracks the chain step by step.
- **Moon pearls** (rev 2) — 12 glowing pearls rest in the shallows around
  the islands, worth 75 points each. Wading and sailing now pay, not just
  walking.
- **Boat travel** — three docks let you board and sail between islands;
  press Space at a dock to board or step ashore. Sprinting on foot drains
  stamina, shown under the HUD.

## Controls

- **Move**: WASD or arrow keys
- **Sprint**: hold Shift
- **Interact / confirm**: Space or Enter
- **Codex**: C (or Tab)
- **Pause**: P or Esc

## How to run

This project is plain HTML, CSS and JavaScript with no build step and no
network dependencies.

1. Clone the repository.
2. Open `game/index.html` in any modern browser — or serve the folder with
   any static file server:

   ```sh
   node serve.ts --port 8080
   # then open http://localhost:8080
   ```

3. Press Enter on the title screen to start.

## Project layout

- `game/src/config.js` — world constants: map size, tile size, palettes,
  landmark, firefly and shard placement, scoring and level targets.
- `game/src/random.js` — seeded PRNG (mulberry32) so every world is
  reproducible.
- `game/src/noise.js` — value noise with smooth interpolation and fractal
  octave composition (fbm).
- `game/src/world.js` — terrain generation, scatter placement, landmark
  docks, fireflies and star shards, interaction, scoring and win detection.
- `game/src/input.js` — keyboard input snapshot with sprint, codex and pause.
- `game/src/render.js` — canvas renderer: ground tiles, decorations,
  actor, landmarks, shards, camera, HUD, minimap, the codex overlay and
  the title/pause/over screens.
- `game/src/shots.js` — headless screenshot stage runner (pathfinding +
  autopilot) used to verify each scene, codex panel included.
- `game/src/main.js` — game loop, best-score persistence, codex toggle and
  shot mode.
- `game/index.html` — entry page wiring it all together.
- `screenshots/` — real in-game renders of the title, exploration, codex
  and victory screens.
- `vendor/makefun-game.ts` — make.fun game runtime, unchanged.

## Screenshots

![Exploring the isles with HUD and codex](screenshots/1-play.png)

![The revealed Aurora Beacon](screenshots/2-beacon.png)

![Sailing the shallows for moon pearls](screenshots/3-pearls.png)

![All landmarks lit](screenshots/4-end.png)

## License

MIT — see LICENSE.
