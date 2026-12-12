# Hearthmouse art

The 24 portable props have GLB exports. The animated characters and room installations use five additional source modules. They build directly on the game's Three.js objects to keep rig pivots, room visibility and collision dimensions in sync.

- `hearthmouse-character-sculpt.mjs` builds articulated cat and mouse parts, distance meshes and the player's paws.
- `hearthmouse-hunter-models.mjs` builds the barn owl, rat snake, jumping spider and ferret. Each species shares its rig across rooms, including attack and recovery animations.
- `hearthmouse-furnishings.mjs` builds textured living room and kitchen furniture. Its room registration import is supplied by the Magic game.
- `hearthmouse-planting.mjs` builds the two botanical meshes and garden path.
- `hearthmouse-house-finishes.mjs` paints the reusable room finishes, window views and clock.

From the folder containing both repositories, run the following commands after editing art in Truth.

```sh
node Truth/games/hearthmouse/assets/build.mjs --sync-magic Magic/game/hearthmouse
node Truth/games/hearthmouse/assets/build.mjs --check --sync-magic Magic/game/hearthmouse
npm --prefix Magic run test:hearthmouse
python Magic/game/hearthmouse/build-browser.py
```

The check verifies every GLB, the manifest and all six source modules byte for byte. The game reads its bundled copies and does not fetch models at runtime.
