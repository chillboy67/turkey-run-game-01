# turkey-run-game-01

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/chillboy67/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/chillboy67/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Turkey Run — The Great Thanksgiving Escape.** Thanksgiving morning, the farmer is
coming for you, the oven is hot and the carving knife is out. Run 1500 metres across the
farm to the forest and you are free — get caught, and dinner is served.

## Play it

Open `game/index.html` in desktop Chrome (or serve it: `node serve.ts`, then http://localhost:8080).

- **Space / ↑ / W / click** — jump (fences, hay bales, ovens)
- **↓ / S** — duck under the flying carving knives (and drop fast from a jump)
- **Hold → / D** — sprint: more distance, the farmer falls behind
- **Hold ← / A** — slow down: the farmer closes in
- **P** — pause · **M** — sound on/off · **Enter** — start / restart

Eat corn to pull away from the farmer, grab golden feathers for bonus points, and find
the rare pumpkin pie for an extra heart. Three hearts: every stumble costs one and lets
the farmer lunge closer. The farm gets faster and the knives start flying as the day
wears on — dawn, noon, then dusk. Reach the forest gate at 1500 m to escape. Your best
score and best distance are kept in the browser between visits.

The four screenshots in `screenshots/` are real renders of this code, staged with
`shots.json`: the title screen, a mid-run frame, a late dusk run, and the caught ending.

## How it is built

Plain static files under `game/`, no build step, no network requests, no vendored engine
— the farm, the turkey's run cycle, the farmer and every obstacle are hand-drawn on one
canvas, and the sound effects are synthesised with WebAudio:

- `game/src/config.js` — tuning, palettes, the dawn/day/dusk skies
- `game/src/world.js` — the runner rules: jumping, ducking, sprinting, the farmer gap,
  obstacles, pickups, the 1500 m escape goal, caught vs escaped endings
- `game/src/render.js` — parallax farm, turkey and farmer animation, ovens, knives, HUD
  (score, distance progress, lives, farmer gap) and the title / pause / end panels
- `game/src/input.js` — keyboard and mouse input
- `game/src/sound.js` — synthesised effects (jump, pickup, hit, escape fanfare)
- `game/src/shots.js` — the staged screenshot scenes (real autopilot runs)
- `game/src/main.js` — boot and the fixed-step game loop

`main.ts` (Node 22, standard library only) hands the game in: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with `vendor/makefun-game.ts`.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=fh4v5mx9&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
