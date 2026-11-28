# gobble-dash — The Great Thanksgiving Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/xixi20101906/gobble-dash/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/xixi20101906/gobble-dash/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A turkey escape game for the make.fun bounty
“Make the best turkey escape game”
(https://make.fun/bounty/turkey-run-game-01).

- Reward: $250 total, 20 places · 1st $50, 2nd $35, 3rd $25, 4th–10th $10, 11th–20th $7
- Ends: **2026-11-29 10:00 Beijing time** (Sun, Nov 29, 2026, 02:00 UTC)
- Account: xli87708 / 李白 — https://make.fun/u/xli87708
- Wallet: `Gd7WW7NxpTCfiwpDyioZaBGahysBgfFhg9Rd5mppkNJZ` (Solana, linked to the account)
- Status: **built, screenshot and verified locally — submitted via make.fun**

## Run it

```sh
node main.ts        # copies game/ + screenshots/ to /output and writes /output/dossier.json
# locally instead: MAKEFUN_OUTPUT_DIR=out node main.ts, then open out/game/index.html
# or just open game/index.html in any browser, online or offline
```

Node 22+ (tested on Node 24.22.1). No build step, no dependencies,
no network requests: the game is three static files under `game/`
(`index.html`, `styles.css`, `game.js`).

## What it does

- **Title screen** — Gobble Dash, the stakes (Thanksgiving dinner), controls, best escape.
- **The run** — the turkey runs on its own across a farm at dusk (barn, pumpkins,
  fences, moon). Jump with `Space` / `↑` / click / tap; duck with `↓`.
- **Chased by the farmer** — he gains on you every time you stumble; three
  stumbles and you are caught. His lantern and distance are always visible.
- **Dodge the oven and the carving knife** — ovens, hay bales and fences to jump;
  a swinging carving knife to duck under.
- **HUD** — score, distance to the freedom gate (1,000 m), lives (3 hearts),
  golden feathers (3 = an extra life), best escape.
- **Pickups** — corn (+10), golden feathers (+25).
- **End screens** — “ESCAPED!” at the farm gate, “CAUGHT!” when the farmer
  closes in, both with distance / score / feathers / best and a restart.
- **Extras** — speed rises with distance, pause (`P`), sound on/off (WebAudio
  beeps, no audio files), touch buttons on phones, best escape saved in
  localStorage only.
- **Verified** — `node --check` passes; a Node smoke test with a stubbed DOM
  drives the game from title → playing → caught, and caught a real scoring
  bug (score barely moved) that is now fixed. `node main.ts` writes a
  dossier.json identical on repeat runs.

## Screenshots

Three desktop renders of the game itself (title, run in play, caught end
screen) live in `screenshots/` — the first by name is the cover. A fourth
mobile title shot exists but is not shipped: at 390 px wide its short side
is below the gate's 480 px minimum.

---

<sub>Entered on [make.fun](https://make.fun/?ref=w28jjmjp&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
