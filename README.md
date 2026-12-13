[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ddd121982/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ddd121982/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Emberfall Tactics

An original turn-based tactics game for the make.fun bounty
`best-turn-based-tactics-game-20261213-1600` ($100, closes 2026-12-14T16:00:00Z).
Built from scratch in this session — no commercial game copied.

## The game

The Ash Horde is crossing Emberfall. Command the four heroes of the Emberguard —
Kael (Vanguard), Lyra (Ranger), Sable (Embermage) and Mira (Cleric) — across a
12×9 grid cut by a river, and defeat all six raiders before they wipe you out.

- **Grid + terrain that matters:** forests (−1 damage, −10% hit), hills (−2 damage,
  −15% hit), a river that blocks movement, ember fields that scorch 2 HP at round end.
- **Units with moves and ranges:** each class has its own move, range, damage and
  speed; turn order is initiative-based (fastest first) and shown in the side panel.
- **Combat with previews:** hovering an enemy shows damage and hit chance before
  you commit, with a dashed aim line; misses are explained in the battle log.
- **Enemy AI:** raiders, archers and a brute close in and focus your weakest unit.
- **A map that ends:** victory when the Horde falls, defeat when the Emberguard
  falls, with a tally and instant restart (R).

Mouse and keyboard: click to select / move (blue) / attack (red) / heal (green,
Cleric); arrow keys or WASD move the cursor, Enter confirms, Tab cycles units,
E ends the turn, R restarts.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `/output/dossier.json` with `vendor/makefun-game.ts` (kit copy, unmodified).
- `game/index.html` + `game/src/` — the game, plain static files, zero network
  requests: `config.js` (tuning), `map.js` (Emberfall Crossing), `units.js` (unit
  factory), `battle.js` (turn order, combat, AI), `render.js` (canvas drawing),
  `input.js` (mouse + keyboard), `shots.js` (deterministic screenshot staging),
  `main.js` (boot + frame loop).
- `screenshots/` — 3 real renders, 1280×720 JPEG, each under 256 KiB:
  `1-start.jpg` (deployment, Lyra's move range), `2-play.jpg` (mid-battle,
  damage preview on a raider), `3-end.jpg` (victory screen).
- `shots.json` — the `?shot=` URLs the screenshots were taken from.

## Run it

```sh
cd game && python3 -m http.server 8123   # then open http://127.0.0.1:8123/
MAKEFUN_OUTPUT_DIR=out node main.ts       # verify the dossier builds
```

## Balance note

A scripted decent-but-not-optimal player (focus fire, use cover, heal the
wounded) wins 6/6 seeds in 8–12 rounds with 1–3 heroes standing; a careless
player loses. Verified by headless simulation plus a live-browser click/keyboard
test (select, move, end turn, cycle unit — no console errors).
