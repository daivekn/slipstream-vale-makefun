# Slipstream Vale

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/daivekn/slipstream-vale-makefun/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/daivekn/slipstream-vale-makefun/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original top-down arcade racer for desktop Chrome, entered in the
[make.fun racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Pick one of three cars that drive differently — the balanced Comet GT, the
fast but slidey Brute V8, or the nimble Wasp S — then race three laps on one
of three tracks against five rivals who brake for corners, hold their own
racing lines and stay in one pack all race long. Brake early for the
hairpin, drift the chicane with the handbrake, and keep it off the grass:
the scenery is slow.

## Play

Serve the `game/` folder with any static server and open `index.html`:

    node serve.ts
    # then open http://localhost:8080

Or run the entry program, which copies `game/` and `screenshots/` to the
output directory and writes the judge dossier:

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

## Controls

- **W / ↑** — throttle · **S / ↓** — brake and reverse
- **A D / ← →** — steer · **SPACE** — handbrake (drift)
- **← →** in the menu pick a car · **↑ ↓** pick a track · **ENTER** or click START RACE
- **P** — pause · **M** — mute · **R** — restart the race

## Tracks

- **Vale Park** — a flowing parkland loop with a hairpin and a chicane.
- **Harbor Nights** — tight neon streets and square corners.
- **Dune Crest** — fast desert sweepers and one slow S-bend.

## What is in the screenshots

1. `1-race.jpg` — mid-race on Vale Park, the pack still together, full HUD.
2. `2-menu.jpg` — car and track selection with stat bars and track outlines.
3. `3-night.jpg` — racing under the lights on Harbor Nights.
4. `4-finish.jpg` — the results table after three laps.

The staged scenes are deterministic (`?shot=menu|race|night|finish`,
see `game/src/shots.js` and `shots.json`) so the screenshots are real
renders of the game's own code.

## Layout

- `game/` — the playable game (static files, no build step, no network)
- `screenshots/` — 4 JPEG renders of the game
- `main.ts` — the Node 22 entry program (copies the game + dossier)
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged
- `serve.ts` — a tiny local static server for play-testing

MIT licensed. Original idea, art, sounds and names.
