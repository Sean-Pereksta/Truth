# The Age of Sieges

This branch updates the existing solo campaign and host simulation. It targets game version `0.4.0-age-of-sieges.6` and asset version `age-of-sieges.6`. Hosts and guests need the same versions. On short landscape displays, **Find selection** now zooms out to leave space for an order. The new roster persists for the life of a match and reconnects to a running host. The game does not provide a campaign save on disk or host migration.

## Reading a formation

The house and recruitment menus show the same uniforms worn on the field. Look above the front rank for a regiment’s identifying shape. Cloaks, tabards, shields and saddlecloths carry the player's color. Fur, enamel, feathers and bright metal keep their own colors.

| House | Specialist | Other troops |
| --- | --- | --- |
| Stark | Winter Guard wear silver wolf pelts and carry round wolf shields | Winter Pikemen have swept ice crests and pointed shoulder plates |
| Lannister | Gilded Crossbows wear a wide gold fan | Shield Bearers carry tall lion shields and wear a deep red brush |
| Targaryen | Dragonfire Acolytes have black and ember wings | A flying dragon casts a moving shadow |
| Baratheon | Storm Riders have branching antlers and black mounts | Stormbreakers wear black and gold with broad antlers |
| Tyrell | Thorn Lancers wear sweeping crimson plumes on ivory horses | Thornwall Pikemen have red blooms and green leaf mantles |
| Martell | Dune Skirmishers wear wound white linen and long scarves | Lance Champions wear a sunburst. Sun Horse Archers trail orange silk |
| Greyjoy | Ironborn Reavers have dark sea helms with copper horns | Saltwind Axethrowers have curled, pale sea-green horns |
| Arryn | Vale Sentinels wear tall white pinions | Lance Champions have swept wings on a silver mount |
| Bolton | Dread Pikes have split black crests and scarlet straps | Trebuchets carry dark house hangings |
| Frey | Bridge Wardens carry twin-tower shields | Tollhouse Crossbows wear crenellated caps and paired back towers |
| Mormont | Bear Maulers have a broad brown pelt and ivory claws | Lance Champions wear a crowned bearskin on a chestnut mount |
| Tully | River Rangers have turquoise wave crests | Sharpshooters have a forked scarlet crest |
| Reed | Crannog Hunters wear wide straw hats | Crannog Spearhands wear green frog hoods |
| Hightower | Beacon Engineers have a flaming helm | Trebuchets carry tower hangings |
| Tarly | Hill Huntsmen wear green caps with a red feather | Horn Hill Halberdiers wear tall orange plumes |
| Free Folk | Berserkers wear skull masks with flame-colored manes | Giants wear tusked shoulders and topknots |

Ordinary infantry, archers and cavalry each have three variations. Engineers carry rolled canvas on a tool pack. Siege escorts carry chevron shields. The gold elite star sits above a soldier's headgear.

## Recognizing a settlement

The outpost has its own model and house crest. When it becomes a town, the ancestral keep takes the center. Stone sentry towers flank the city. A capital adds paired wings and standards. Look for twin towers at a river crossing, gold-ribbed domes in the south, and snow-covered roofs in the north.

Select a keep, open Fortifications, and choose an item under **All structures**. The thumbnail uses the same house artwork as the battlefield. The timber watchtower, single-roof archer tower and paired turrets of the guard tower distinguish three defensive tiers. Open gates reveal the road. The drawbridge lies flat when open and stands upright when barred.

The shared texture contains 432 crops across 16 houses. Each house has 18 defenses, three additional open gate or bridge states, an outpost, a house, a hall, a forge, a watch post and a beacon. The game draws each crop directly from the texture. Troop positions use the existing walkable deck heights. Missing artwork falls back to the original district painter and house castles.

## Smooth turns

Troops and heroes now have 32 movement headings, 11.25° apart. All eight march and run phases for the 40 soldier kits share the original ground pivots. The 16 heroes keep their standards and command poses through turns. Combat, reloads and other living actions use a 16-heading grid. Fallen units, dragons and the original artillery sprites retain their eight painted angles. Projected siege trains and crews take the continuous angle.

Direction changes follow a bounded arc with a gentler finish. A small margin around each direction boundary prevents rapid alternation. Starts and stops filter out single-tick collision corrections, and backpedalling reverses the gait from its current step. The presentation keeps unit positions, orders, hit timing and damage under simulation control. Guests interpolate across the angle seam, preserve the sense of a full reversal and adapt their playback rate gradually to packet timing.

The 112 supplemental WebPs contain 38,016 extra frames (81,719,162 bytes). The renderer requests visible kits as needed and reserves at most 192 MiB for these decoded sources, including pending replacements. Distant formations use smaller copies. The base sheets cover loading, decode failures and exhausted memory budgets. The offline edition includes every source.

## Playing the expansion

- **Raise a company.** Select troops, open Companies and choose Create company. Give the company a standard, then tap it in the field to select its members. Double-tap to center. [Banner commands](Banner-Commands.md) covers the four field orders, manual drills and reinforcement settings.
- **Develop a settlement.** Select a friendly keep. Fund districts or grow through buildings, territory, upgrades and completed defenses. Development scores of 3, 7 and 12 unlock the Fortified Town, Castle City and Royal Capital. New districts appear around the original house stronghold.
- **Build a perimeter.** Choose Fortify settlement for an automatic plan, or lay out custom walls. Review the cost and the excluded cells before committing. Gates control passage. Towers and wall posts take real troops from the army. Assign a defending company and use Man the walls. A Castellan can manage alarms, gates, reserves and repairs. A player order temporarily takes precedence. Manual leaves command to the player.
- **Bring a siege train.** A Siege Workshop unlocks the seven new roles. Martell uses its Sunbow Corral and keeps its existing catapult restriction. Select troops near a visible hostile keep. If several keeps are in reach, choose the settlement and then a gate, wall, tower or keep. The automatic target favors closed gates.
- **Lay siege.** A forward camp costs 65 gold. It takes six seconds to finish and lasts 150 seconds. If there is no safe site or insufficient gold the line can still form. Maintain four troops on Blockade within 11 tiles to cut supply. Storehouses slow depletion. Below 35% the defenders take longer to train and repair. A supply wagon can replenish a besieged friendly keep.
- **Bombard and assault.** Bombard directs the selected artillery while the rest of the army continues its orders. A packed trebuchet needs ten seconds to deploy. On Assault, rams seek gates, ladder crews and siege towers approach walls and infantry follow the objective. Engineers maintain nearby equipment, escorts protect engines and stationary mobile barricades provide cover. A breach opens the route, leaving rubble to clear. Withdraw packs engines and sends survivors back to friendly ground.
- **Set the scene.** Choose automatic graphics or a fixed level from Performance through Ultra. Weather and the nine-minute day cycle affect the presentation only. Music builds around the visible fighting. Adjust music, combat, ambience and order volume in Settings. The Bugle calls switch toggles the distinct melodies for field orders, siege orders and battle outcomes. Sound preferences stay on the device.

## Dragon flight and fire

The dragon uses the same 3D baker and lighting as the other regiments. Sixteen headings share a continuous twelve-frame wing cycle in flight and during a dive. The jet starts at the jaw projected for the current pose. The battlefield uses one compact sheet. Close views can load two higher-resolution sections at a time. If a detail section is unavailable the same pose remains visible at the base resolution.

Dragon breath leaves a scorched patch for five seconds. On the first hit, mobile foot troops and riders take up to 32% of maximum health immediately and the remaining impact damage over 1.7 seconds. The hit still respects protection. Burning soldiers scatter for about 1.2–1.7 seconds and can lose a charge. Survivors resume their latest orders, including ones given during the scramble. A soldier crossing the hot ground can catch fire for the patch's remaining lifetime. Flames cannot jump between soldiers. Heroes, giants, engines and troops posted on walls stay at their posts.

Run `bash source/art/bake-dragon.sh` for the dragon, portrait, close views and ground and jaw anchors. Run `python3 source/art/bake-fire.py` with Pillow, NumPy and SciPy for the jet, ground fire and burning troops.

## Captures from the game

| Event | Capture |
| --- | --- |
| Two house champions, cavalry, polearms and shield infantry meeting in the field | [Field battle](Field-Battle.jpg) |
| A company advancing after a command in touch emulation | [Formation on the march](Mobile-Advance.jpg) |
| A house before investment | [Military outpost](Outpost.jpg) |
| The same site with districts and stone defenses | [Royal capital](Capital.jpg) |
| Blockade and bombardment on a phone-sized viewport | [Siege orders](Mobile-siege.jpg) |
| A gate destroyed through combat | [Breach](Breach.jpg) |
| Sound from a staged battle, including the score and command feedback | [Stereo gameplay audio](Age-of-Sieges-Gameplay.webm) |

The captures use the game simulation and campaign renderer. The field battle uses a scripted camera and staged armies. The mobile advance uses an emulated 736 × 414 display at double pixel density. The browser test supplies gold, positions opposing forces and adds crews to reach the encounter quickly. It advances the simulation between shots and issues siege orders through the interface. The audio test records the Web Audio output during a separate staged encounter. The archived audio capture predates the switch from spoken orders to bugle calls.

## Implementation checklist

| Phase | Delivered in this branch | Remaining verification or work |
| --- | --- | --- |
| 1. Rendering | Shared palettes, a bounded ground cache, prepacked portraits, adaptive pixel density and lazy kits | Measure long sessions on low-memory hardware |
| 2. Controls | Four field orders, long-press options, touch targeting, short-screen camera fitting and saved bindings | Check physical phone ergonomics |
| 3. Companies | Named rosters, standards, rally points, replacements and recovery | Test a full campaign with frequent roster changes |
| 4. Formations | Automatic role selection, 15 manual drills, crossing compression and file replacement | Test crowded choke points with multiple opposing armies |
| 5. Soldier art | 40 kits with 55 poses in eight directions each (17,600 frames), including three different Lance Champions | Check visibility on low-resolution displays |
| 6. Combat | 16 distinct house heroes with 56 poses in eight directions (7,168 frames), standard transfers, command gestures, strikes, defense and fatigue | Review motion at different screen sizes |
| 7. Discipline | Morale, stamina, integrity, routing, six experience grades and fresh replacements | Balance prolonged fatigue and promotion rates |
| 8. Cities | Four stages, house-specific keeps, procedural districts, roads, activity and lighting | Review district placement across unusual terrain |
| 9. Construction | 18 fortification types, automatic and custom plans, upgrades, damage and repair | Broader perimeter balance testing |
| 10. Garrison | Accessible posts, wall movement, transfers, gates, breaches and fallback orders | Stress multiple rings during path changes |
| 11. Siege | Five orders, seven new crew types, supply, camps and destructible defenses | Balance siege length across the sixteen houses |
| 12. Defense | Six Castellan presets, alarms, response orders and manual override | Review multi-front priorities |
| 13. Rivals | Independently funded fronts, reachable gate selection, blockade, bombardment, supply, relief and withdrawal | Review balance across seeds and difficulty levels |
| 14. World | Nine landscapes, new ground and scenery atlases, weather, time and travelers | Check visibility on lower-contrast screens |
| 15. Sound and interface | 80 audio clips, positional mixing, adaptive score, synthesized calls and saved controls | Verify speaker balance on physical devices |
| 16. Multiplayer | Four local clients, two live breaches, delayed responses, a lost acknowledgement, rejoining and alliance victory | Check public-network latency with four human players |
| 17. Release | Versioned caches, offline build, launcher tests and checks for incomplete or stale packs in Magic | Measure real devices and verify published package hashes after release |

## Measurements

The ten WebP sheets for portraits, planted standards and fallback poses contain 1,394 frames. The game now requests 10,984,164 bytes for those sheets, down from 81,732,075 bytes for the source PNGs. A frame is cropped only on first use. The editable PNGs remain in the source tree. These figures describe one group of assets, not total download size.

### Browser rendering before the smooth-turn update

Headless Chromium 158 used the SwiftShader software renderer. The Riverlands test starts with 1,000 mixed troops, 16 houses and a dragon. It uses a 1280 × 800 viewport, 0.82 zoom and seed 44277. After 50 warmup frames, it measures 120 animation frames and 60 simulation ticks. Both runs ended with 890 survivors and 592 visible troops.

| Metric | Initial expansion | Age of Sieges .2 |
| --- | ---: | ---: |
| Median time between frames | 50.0 ms | 33.3 ms |
| 95th percentile time between frames | 66.8 ms | 50.1 ms |
| Median draw time | 37.2 ms | 21.6 ms |
| 95th percentile draw time | 52.6 ms | 38.5 ms |

On the 320 × 740 emulated touch screen at device pixel ratio 2 and 2× CPU throttling, the fixed Mobile preset measured 50 ms median and 66.7 ms at the 95th percentile with 156 troops. A separate Automatic run settled on Performance at one rendered pixel per CSS pixel and recorded 16.7 ms median and 33.4 ms at the 95th percentile with 163 troops. These short samples used different game times. They cannot certify the 60 FPS desktop or 30 FPS mobile targets on real hardware.

Two browsers on a local host confirmed a purchase and reconnected the guest seat on reload. The host advanced 5.70 game seconds in 5.70 wall seconds. The guest measured a 100 ms 95th percentile frame interval and five intervals above 100 ms. A separate test uses four real application clients with delayed transport and a missing reply. Public-network play remains unmeasured.

### Simulation

Node 24.24.0 ran the following seeded scenarios with 30 simulation ticks per second. Timings include cold ticks and exclude rendering and transport. A tick over 33.3 ms exceeds the target interval. The maximum and the counts below expose spikes that the median can hide.

| Scenario | Game seconds | 95th percentile | Slowest tick | Over budget | Observation |
| --- | ---: | ---: | ---: | ---: | --- |
| 100 infantry per side | 8 | 3.78 ms | 13.85 ms | 0 of 240 | Both armies exchanged damage |
| 500 mixed troops per side | 8 | 24.65 ms | 108.16 ms | 5 of 240 | 194 simultaneous charges and 90 projectiles at peak |
| 100 cavalry per side | 8 | 4.31 ms | 11.10 ms | 0 of 240 | 376 charge impacts |
| Two simultaneous sieges | 14 | 11.36 ms | 182.62 ms | 4 of 420 | Both gates closed, both garrisons responded and both positions were breached |
| Two companies on a bridge | 35 | 1.63 ms | 6.24 ms | 0 of 1,050 | 160 troops crossed, narrowed from 16 files to 7 and reformed |
| Four AI houses | 120 | 8.97 ms | 255.94 ms | 18 of 3,600 | 539 troops and 78 defensive sections at peak |
| Four AI houses, extended | 300 | 33.76 ms | 579.94 ms | 466 of 9,000 | 1,198 troops at peak, 5 simultaneous breaches and siege activity in 66 one-second samples |

## Reproduction

Run from `games/bannerlands` with Node 24. Rendering tests use `@napi-rs/canvas`. Browser tests use Playwright with Chromium and accept `BANNERLANDS_BROWSER` as the executable path.

```sh
npm run check
npm test
npm run test:render
npm run test:sieges
npm run test:multiplayer
npm run test:sieges-browser
npm run test:mobile
npm run test:multiplayer-browser
npm run test:multiplayer-lobby-browser
npm run benchmark:sieges
npm run benchmark:sieges -- endurance
npm run benchmark:crowd-browser -- --units 1000 --warmup 50 --frames 120 --dragon
BANNERLANDS_MOBILE_CPU=2 node source/tests/mobile-sieges.mjs
BANNERLANDS_MOBILE_CPU=2 BANNERLANDS_MOBILE_AUTO=1 node source/tests/mobile-sieges.mjs
```

To capture a fresh encounter, set `BANNERLANDS_SHOTS` to an existing output directory when running `node source/tests/siege-browser.mjs`. To record a new mix, set `BANNERLANDS_AUDIO_RECORDING` to a WebM path when running `node source/tests/soundscape-browser.mjs`.

Run `bash source/art/bake.sh` followed by `bash source/art/bake-heroes.sh` and `bash source/art/bake-turns.sh` with a C++17 compiler and libwebp.so.7 for the soldier and hero sheets. Run `bash source/art/bake-crew.sh` to refresh the 176 crew poses. After baking the soldiers, run `node source/art/pack-regiment-portraits.mjs` with `@napi-rs/canvas` to refresh the 34 recruitment poses. Use `node source/art/pack-portraits.mjs` to repack the original PNGs. Use `node source/art/bake-cities.mjs` to rebuild `city-sheets.js` and `assets/world/cities.webp` with the same compiler and libwebp. Use `node source/build-world-art.mjs` for terrain and scenery. Run `node source/build-impacts.mjs` with `@napi-rs/canvas` to bake the 368 combat effect frames. Use `python source/build-soundbank.py` with NumPy, SciPy and FFmpeg with libmp3lame for audio. Generated assets are checked in. Playing the game requires none of the build tools.

The offline build embeds the new troop sheets, recruitment poses and siege attendants alongside the existing artwork. The launcher test starts a staged local host, loads three specialist kits, a full hero sheet and all 39 portrait rows, checks the campaign command handlers and guest view, and restarts on the same port. The local staged run used a Linux Node runtime. The Windows workflow checks the packaged host against its pinned runtimes. The Magic pack builder verifies the staged source files and version before indexing a release. Published download hashes must come from the new release packages.
