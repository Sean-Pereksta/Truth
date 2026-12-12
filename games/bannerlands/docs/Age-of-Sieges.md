# The Age of Sieges

This branch updates the existing solo campaign and host simulation. It targets game version `0.4.0-age-of-sieges.1` and asset version `age-of-sieges.1`. Hosts and guests need the same versions. The new roster persists for the life of a match and reconnects to a running host. The game does not provide a campaign save on disk or host migration.

## Playing the expansion

- **Raise a company.** Select troops, open Companies and choose Create company. Give the company a standard, then tap it in the field to select its members. Double-tap to center. [Banner commands](Banner-Commands.md) covers the four field orders, manual drills and reinforcement settings.
- **Develop a settlement.** Select a friendly keep. Fund districts or grow through buildings, territory, upgrades and completed defenses. Development scores of 3, 7 and 12 unlock the Fortified Town, Castle City and Royal Capital. New districts appear around the original house stronghold.
- **Build a perimeter.** Choose Fortify settlement for an automatic plan, or lay out custom walls. Review the cost and the excluded cells before committing. Gates control passage. Towers and wall posts take real troops from the army. Assign a defending company and use Man the walls. A Castellan can manage alarms, gates, reserves and repairs. A player order temporarily takes precedence. Manual leaves command to the player.
- **Bring a siege train.** A Siege Workshop unlocks the seven new roles. Martell uses its Sunbow Corral and keeps its existing catapult restriction. Select troops near a visible hostile keep. If several keeps are in reach, choose the settlement and then a gate, wall, tower or keep. The automatic target favors closed gates.
- **Lay siege.** A forward camp costs 65 gold. It takes six seconds to finish and lasts 150 seconds. If there is no safe site or insufficient gold the line can still form. Maintain four troops on Blockade within 11 tiles to cut supply. Storehouses slow depletion. Below 35% the defenders take longer to train and repair. A supply wagon can replenish a besieged friendly keep.
- **Bombard and assault.** Bombard directs the selected artillery while the rest of the army continues its orders. A packed trebuchet needs ten seconds to deploy. On Assault, rams seek gates, ladder crews and siege towers approach walls and infantry follow the objective. Engineers maintain nearby equipment, escorts protect engines and stationary mobile barricades provide cover. A breach opens the route, leaving rubble to clear. Withdraw packs engines and sends survivors back to friendly ground.
- **Set the scene.** Choose automatic graphics or a fixed level from Performance through Ultra. Weather and the nine-minute day cycle affect the presentation only. Music builds around the visible fighting. Adjust music, combat, ambience, commands and spoken orders independently in Settings. Sound preferences stay on the device.

## Captures from the game

| Event | Capture |
| --- | --- |
| A house before investment | [Military outpost](Outpost.jpg) |
| The same site with districts and stone defenses | [Royal capital](Capital.jpg) |
| Blockade and bombardment on a phone-sized viewport | [Siege orders](Mobile-siege.jpg) |
| A gate destroyed through combat | [Breach](Breach.jpg) |
| Sound from a staged battle, including the score and command feedback | [Stereo gameplay audio](Age-of-Sieges-Gameplay.webm) |

The images come from the regular campaign client. The browser test supplies gold, positions opposing forces and adds crews to reach the encounter quickly. It advances the simulation between shots and issues siege orders through the interface. The audio test records the Web Audio output during a separate staged encounter. The command voices use speech synthesis.

## Implementation checklist

| Phase | Delivered in this branch | Remaining verification or work |
| --- | --- | --- |
| 1. Rendering | Shared palettes, cached terrain and city art, lazy kit loading and adaptive detail | Profile cold loads and long sessions on low-memory hardware |
| 2. Controls | Four field orders, long-press options, touch targeting and saved bindings | Check physical phone ergonomics |
| 3. Companies | Named rosters, standards, rally points, replacements and recovery | Test a full campaign with frequent roster changes |
| 4. Formations | Automatic role selection, 15 manual drills, crossing compression and file replacement | Test crowded choke points with multiple opposing armies |
| 5. Soldier art | 24 rigged kits with 55 poses and eight directions each, including 10,560 baked frames | Some specialists share a kit. Heroes retain their existing house artwork |
| 6. Combat | Strike variations, blocks, hit reactions, falls, wear, footfalls and dragon flight | Bespoke animations for every hero and equipment variation remain open |
| 7. Discipline | Morale, stamina, integrity, routing, six experience grades and fresh replacements | Balance prolonged fatigue and promotion rates |
| 8. Cities | Four stages, house-specific keeps, procedural districts, roads, activity and lighting | Review district placement across unusual terrain |
| 9. Construction | 18 fortification types, automatic and custom plans, upgrades, damage and repair | Broader perimeter balance testing |
| 10. Garrison | Accessible posts, wall movement, transfers, gates, breaches and fallback orders | Stress multiple rings during path changes |
| 11. Siege | Five orders, seven new crew types, supply, camps and destructible defenses | Balance siege length across the sixteen houses |
| 12. Defense | Six Castellan presets, alarms, response orders and manual override | Review multi-front priorities |
| 13. Rivals | Company assignments, funded defenses, paid siege crews, relief and withdrawal decisions | Longer AI matches and more personality tuning |
| 14. World | Nine landscapes, new ground and scenery atlases, weather, time and travelers | Check visibility on lower-contrast screens |
| 15. Sound and interface | 80 audio clips, positional mixing, adaptive score, synthesized calls and saved controls | Verify speaker balance on physical devices |
| 16. Multiplayer | Host validation, visibility filtering, version checks, deltas and session recovery | Complete a cross-network siege with four human players |
| 17. Release | Offline and launcher tests, packaging checks in Magic and versioned caches | Validate the Windows release, measure target devices and publish packages |

## Measurements

A Node 24.24.0 simulation run used seed 4828 and 30 updates per second. Timings include cold ticks and exclude rendering and transport. A 33.3 ms tick consumes the entire simulation interval. These figures vary with machine load.

| Scenario | Simulated seconds | 95th percentile tick | Ticks over budget | Observation |
| --- | ---: | ---: | ---: | --- |
| 100 infantry per side | 8 | 4.60 ms | 0 of 240 | Both sides dealt damage |
| 500 mixed units per side | 8 | 28.59 ms | 8 of 240 | 194 simultaneous charges at peak, slowest tick 179 ms |
| 100 cavalry per side | 8 | 3.25 ms | 0 of 240 | 376 impacts |
| Two simultaneous sieges | 14 | 8.65 ms | 1 of 420 | Both gates closed, defenders responded and both positions were breached |
| Two companies crossing a bridge | 35 | 2.52 ms | 0 of 1,050 | All 160 crossed, narrowed from 16 files to 7 and reformed |
| Four AI houses | 120 | 10.90 ms | 31 of 3,600 | 575 troops and 102 defensive sections at peak, slowest tick 307 ms |

A two-browser loopback match processed orders and recovered the guest seat after a reload. The host ran at roughly real time during the sample. The headless client had a 100 ms 95th percentile frame time and six stalls over 100 ms. Neither the desktop 60 FPS target nor the mobile 30 FPS target has been certified. Full campaign endurance testing remains open.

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
```

To capture a fresh encounter, set `BANNERLANDS_SHOTS` to an existing output directory when running `node source/tests/siege-browser.mjs`. To record a new mix, set `BANNERLANDS_AUDIO_RECORDING` to a WebM path when running `node source/tests/soundscape-browser.mjs`.

Run `bash source/art/bake.sh` with a C++17 compiler and libwebp.so.7 for the soldier sheets. Use `node source/build-world-art.mjs` for terrain and scenery. Use `python source/build-soundbank.py` with NumPy, SciPy and FFmpeg with Flite and libmp3lame for audio. Generated assets are checked in. Playing the game requires none of the build tools.

The offline build embeds 59 modules and 184 images. The launcher test starts a staged local host, requests a reinforcement atlas, checks the campaign command handlers and guest view, and restarts on the same port. The local staged run used a Linux Node runtime. The Windows workflow checks the packaged host against its pinned runtimes. The Magic pack builder verifies the staged source files and version before indexing a release. Published download hashes must come from the new release packages.
