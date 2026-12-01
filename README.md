# Cinderward — Hearth & Frost Wilderness Survival

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/MakeFunWithSuuto/best-survival-game-20261130-2200-202612012054/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/MakeFunWithSuuto/best-survival-game-20261130-2200-202612012054/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original offline HTML5 Canvas wilderness survival game built for [make.fun: Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).

## Features
- **Multi-Biome Seeded Wilderness**: Pine Glade, Basalt Ridge, Whispering Bog, and Frostbound Shore with procedural terrain, timber, basalt, iron veins, frostberries, bog reeds, and ancient rune cairns.
- **Day-Night & Dynamic Weather**: Dawn, Day, Dusk, and Night with real-time dynamic hearth/torch/brazier lighting, clear sunbeams, boreal mist, snowfall, and Blood Gale blizzards.
- **Survival Loop & Trade-offs**: Manage Health, Hunger, Warmth, and Stamina. Spend timber to fuel your hearth or fortify timber palisades, basalt bastions, spike snares, lantern braziers, craft benches, supply chests, and the Dawn Beacon.
- **Five Original Creatures**: Bramble Stag, Cinder Beetle, Hollow Stalker, Frostfang Hound, and structure-raiding Mire Warden with telegraphed attacks and off-screen threat indicators.
- **Zero External Dependencies**: Pure static ES modules and procedural Web Audio sound effects.

## Play Locally
```bash
node serve.ts
# Open http://localhost:8080 in Chrome
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
