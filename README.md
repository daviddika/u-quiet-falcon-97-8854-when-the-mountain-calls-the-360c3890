# When the Mountain Calls — an ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/daviddika/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/daviddika/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One `@` adventurer crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets one quest — recover a relic, break a curse, or drive out a beast — and a true clue points the way. Gear found in the pass gets you past the danger: a rope crosses the chasm, a lantern lights the dark shrine, crampons grip the icefall, a ward-charm wounds the beast and breaks the curse. Finish the quest, then walk home — the pass changes behind you on the way back. Death ends the run.

## How to play

Open `game/index.html` in a desktop browser, or serve the repo locally with `node serve.ts` and visit `http://localhost:8080/`.

**Controls:** Arrow keys / WASD to move (one turn per step), E eats a ration, `.` waits, H shows the legend, R restarts. Click a map tile to step toward it. Bumping a foe opens a choice: fight, lure, sneak, torch, or step back.

**The three modes:** Classic is the pass as the mountain made it; Hard gives fewer rations and tougher foes; Storm makes the cold bite twice as hard. Pick one on the title screen with 1, 2 or 3.

**Systems:** nine named regions with distinct terrain and hazards; seven enemy types plus a quest boss (Vault Guardian, Curse-Lord, or the Beast); gear-gated hazards (chasm, dark, ice, ward); three upgrades (Iron Sword, Warm Cloak, Sturdy Boots); hunger and cold as second pressures; a changed pass on the return journey (rockfall seals the old trail, a goat-path opens, foes regroup); victory and death outcome screens with cause, turns, regions visited and quest status.

**Screenshots:** `screenshots/` holds four staged frames from real play — title, an ordinary encounter with its tactical choice, the changed pass on the way back, and the run's end — each produced by driving the actual game rules forward from a seeded world (see `game/src/shots.js`).

## Source layout

- `game/src/config.js` — regions, quests, gear, enemies, modes, tuning
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — the pass: map generation, turns, combat, quests, return change
- `game/src/render.js` — the one monospace screen: map, panel, log, overlays
- `game/src/input.js` — keyboard mapping, one keypress is one turn
- `game/src/shots.js` — deterministic screenshot scenes through the real game code
- `game/src/main.js` — boot, painting, click-to-step

All art is original ASCII drawn in code; there are no third-party assets and no network requests. The credits line is shown in the game itself.

## License

MIT — see `LICENSE`.
