# qelvorn-lanternfall

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/szh1113/qelvorn-lanternfall/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/szh1113/qelvorn-lanternfall/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Qelvorn Lanternfall** is a complete original lane-duel card game. You are the Lanternkeeper of a flooded shrine, duelling the Dusk Warden across three lanes — Ember, Tide and Thorn — over ten rounds. Pick one of three Lantern Relics (Emberwick, Tideglass, Thornseal), then spend growing Lanternlight on lantern cards from a 24-card deck of invented designs (Flare Vicar, Brine Moth, Root Sexton, Ashwake and kin): each card carries a cost, a suit told apart by colour and shape, Power and Health, and a keyword — Guard, Pierce, Surge, Mend, Hex, Echo or Kindled. A card whose suit matches its lane strikes harder; the second card of a suit in one turn triggers that suit's Resonance (burn, draw, heal or extra light); unspent light banks as Spark for next round. The Warden plays by the same rules with a lane-reading AI, and its telegraphed intent is shown before your turn so you can counter it. After both sides play, the clash resolves lane by lane with floating damage, and the first Life total to fall loses. Every name, rule, sound and pixel is generated in code: no network, no libraries, no build step — vanilla JavaScript modules, DOM cards and a WebAudio synth.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network, no downloads, no build step. Or open `game/index.html` directly from the files. Add `?seed=7` for a different shuffle.

- **Click** a hand card, then a lane to play it there; hover for a full preview
- **1–7** select a card · **Q / W / E** play to Ember / Tide / Thorn lane · **Esc** deselect
- **A / B / C** choose a relic · **Space** end turn · **H** help · **M** mute · **R** rematch

## Layout

- `game/` — the game itself: `index.html` and `style.css`, plus `src/` modules with one clear job each (`data` suits/lanes/cards/relics, `rng` seeded randomness, `engine` turn/clash/resonance rules, `ai` the Warden's lane evaluation and intent, `sound` WebAudio synth, `main` rendering, input, clash animation and screenshot presets)
- `main.ts` — the entry program (Node 22): hands `game/` and `screenshots/` in as `/output/dossier.json`
- `screenshots/` — four real renders of the game: a round-4 table with both hands, life totals and a selected card, the title and relic choice, victory, and defeat
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=0pgvyg2y&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
