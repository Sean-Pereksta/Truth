# Pirates playtest

Open `games/pirates/` from the repository web server. Use **Quick battle** for an unsaved session at cannon range. Choose 18 ships for a fleet clash, 36 for the siege at Sugar Bay or 60 for a grand battle. Each count excludes your ship. Open the Ship menu and choose Settings to end the session.

For a campaign, press **M → Battles**. The chart lists live engagements, landing actions, sieges and raids against your islands. Select a report to see the sides and choose **Sail to battle**. The helm follows the action at up to five times sailing speed in clear water. The world clock and reloads stay at normal speed. A nearby enemy slows the approach. Steer to cancel. Use **Watch for battles** if no dispatch has arrived.

Under fire the player gets the helm back and the destination stays marked. Press **6**, click the **left stick** or tap **Resume** to follow the report at normal speed. You can also choose **Resume course** on the map. The helm can use ×5 again after the danger has passed and leaks are sealed. A later attack can interrupt the trip again. The approach stops at the near battle line. In a siege or a battle with at least 24 ships, the helm aims to hand back control within launch range of a participant. Check which flag that ship flies before choosing a target.

## Living shores

| Tortuga surf | Harbor battle |
|---|---|
| ![Foam reaches the palm beach](surf.webp) | ![Sixty ships off Tortuga](harbor-battle.webp) |

Sail just outside Tortuga’s piers. Look along the beach to see successive breakers curl around the headland, run up onto the sand and leave streaks of foam as the water drains back. Watch the hull rise in the same swell. Farther out, try a hard turn under sail or follow a broadside across a wake. Whitecaps follow the wind, spray rises from the breaking face and the water reveals lighter sand and darker reef in the shallows. Low keeps the rolling water and foam. Medium and above add windblown spray at the beach.

Try **Ship → Settings → Game & sound → Resolution → Auto** on a slower device. Auto starts at High resolution. It scales the 3D scene between 60% and 100% of that size after sustained slow frames, and returns to full size in steps as performance recovers. It ignores pauses and single spikes and backs out an ineffective change on a frame-capped display. The aiming mark, map, menus and input stay at screen size. The choice persists with the voyage. **Low**, **Medium** and **High** still lock the resolution. Use **Graphics → Water quality** to choose the density of the waves independently.

In a grand battle, check the closest crews and sails through the scope. Shoot through one member of a matched pair of ships, break its rigging and follow it as it sinks. The sister ship should keep its own planks, flag and crew. At a port, start construction, order a ship, bombard a wall and change the island’s flag. Each job updates its part of the harbor. Normal sailing gives the game time to prepare the next view in small pieces. Jumping straight to an unprepared island or putting a player ashore can still require a full build.


[See the performance measurements and test setup](shore-performance.md) for the fleet, shore and water changes.

## Islands and fleet orders

Open **Council → Islands** for the territory overview. Filter for attacks, construction, shipments, vacancies or fleet orders. **Call to defend** opens the chart with the island selected. Check a captain to include a squadron, then uncheck individual ships to keep them home.

- **Governor** sets the authority, spending cap per minute and protected gold balance. Limited starts with repairs and recruitment. Full adds construction and shipping. Override individual duties after choosing an authority level. Changing authority resets those overrides.
- **Plan fleet** lets a governor order a crewed hull for your fleet or a named captain. Choose a hull, a target strength and **Delegate fleet**. Ship orders require explicit permission even under Full. Whole fleet counts active escorts and queued ships across all your ports, excluding your flagship. Captain targets respect command slots. Each idle yard can commission one hull per minute until the target is met, including replacements after losses. **Pause orders** leaves paid work intact.
- Repairs and garrison purchases get first use of that island's budget, then fleet orders, construction and shipping. The fleet panel explains delays such as an attack, a full yard, a low tier or a protected reserve. A Shipwright accelerates building work. Any governor can build ships.
- **Build** shows the progress of real, destructible waterfront buildings. A customs house raises income, a provision store grows food and cargo capacity, a signal tower helps protect the harbor and an escort wharf sends a guard sloop with each shipment.
- **Trade** uses local stock and costs 85 gold per sailing. An outbound merchant earns its cargo value on delivery. For a quick prize, capture an enemy merchant intact to collect the cargo value and normal capture reward. A sinking cargo ship leaves salvage.

## Chart and siege controls

These are the default Xbox labels. The wheel shows the active layout under each choice. Close the frontmost card, wheel or prompt before using a chart shortcut.

| Action | Keyboard and mouse | Controller |
|---|---|---|
| Open chart | M | Tap View |
| Battle reports / flagship | B / F | Click left stick / right stick |
| Select a group | Drag a box | Hold A and move the stick. LT toggles multi-select. |
| Open wheel | Hold right mouse | Hold X |
| Pick a command | Click or press the displayed number, 1–7 | Press the button shown under the order |
| General attack | G or the chart button | D-pad up |
| Fast travel | With flagship selected, click an enemy ship or island and press T | Select the flagship, choose the destination with A, then press RT outside combat |
| Fleet list / signals / orders | Click the corresponding control | D-pad left / down / right |
| Change an active siege at the helm | F2 | View + B |
| Crouch or stand on foot | Tap C | View + Y |

| Travel to a moving ship | Raid, capture or travel |
|---|---|
| ![A hostile merchant offers fast travel, a raid and capture](ship-travel.webp) | ![Ship orders with fast travel and six tactical commands](ship-wheel.webp) |

Select the flagship, then click a hostile ship or any island. Use **Fast travel ×5** beside the other orders, press **T** or pull **RT**. An island you own puts it on its harbor wheel with Shipyard, Defenses, Governor, Defend, Inspect and Develop. A hostile ship keeps Capture, Mark target and Fleet signals. A merchant also offers Raid shipment.

On the **orders wheel**, the buttons printed on the orders take priority. For a hostile ship use **D-pad up / 7** to fast travel. **RT / 3** still raids. For an island use **RT / 3** to fast travel. Fleet post moves to **D-pad up / 7** while travel is available. Press **B** on a controller or **Escape** on a keyboard to close the current overlay.

Fast travel requires a clear departure. It follows a moving ship, slows near danger and returns the helm about 210 m from the contact. It leaves the choice to attack or capture with you. Selected escorts travel to offset positions and regroup on handoff. If your target sinks or becomes friendly the pursuit ends. For an island the destination is the pier. Orders that would interrupt a captain’s mission still ask for confirmation.

General attack breaks formation for the selected ships. With no selection it releases available escorts within 500 m. Use **Follow me** to regroup. On a hostile ship, **Port** and **Starboard** turn your ships across the enemy's bearing. **Capture** lets you send only the checked ships to board.

Select a hostile island and choose **Call for siege**. Select commanders or individual ships and one approach. Bombardment engages shore guns. A blockade starves the garrison of supplies. A stealth landing approaches the flank quietly. A coordinated invasion spreads the attack across the beach. Watch for officers whose defeat briefly disrupts nearby defenders. Negotiated surrender requires a second confirmation, pays the former owners and leaves their forces and stores intact.

In menus use the D-pad or stick to navigate, A to choose and B to back out. Bumpers change tabs where available. Text fields have a controller keyboard. Open a menu while sailing and again under fire to check that the music holds its previous state.

## Controls to try

- At the helm, hold **View** and tap D-pad up or down to add or remove 25 m of cannon range. Hold to repeat. A tap of View on its own still opens the chart.
- Hold **LT** or the right mouse button to aim from the rail. Adjust elevation with the D-pad or wheel. **RT** or left click fires one gun. Space fires the volley. Backslash resets to the waterline. On a touchscreen drag up from a broadside button.
- Select a hostile nameplate and tap **7** within 350 m to send a raid boat. For a direct crossing press **G** within 68 m, or 85 m on a galley. Press **T** to muster the crew. After winching, press **B** to cross or **M** to send the party and stay aboard.
- Hold **C** and release over an order. Try **Repel boats** with a hostile launch off the beam. Close targets under the rail can be in a blind spot.
- On the chart, choose a captain, then a destination to plan an assault or patrol. Review the landing force and route before confirming. Select an owned island to open its development, defenses, governor and yard.
- Look in **Council → Wanted** for roaming admirals. Their flagships have to be captured. Casualties on launches and the weather deck leave steering and propulsion intact. Below decks, a casualty can interrupt the specific gun, pump or repair assignment until a replacement arrives.

## In-game captures

These images come from the live 3D renderer. Most camera angles and encounters were staged for comparison. The last pair follows a new campaign from the first dispatch to the fleet. The two views of the Meridian share a camera position.

| Original | Overhaul |
|---|---|
| ![Original stern and harbor](original.webp) | ![Carved stern and Tortuga](meridian.webp) |

| Sailing | On deck |
|---|---|
| ![The Meridian at the helm](sailing.webp) | ![First-person deck](deck.webp) |
| ![Round shot opening the hull](breach.webp) | ![Swinging to a prize](crossing.webp) |
| ![Boarding ladders](assault.webp) | ![Captured colors](colors.webp) |
| ![Fleet and island chart](atlas.webp) | ![Siege dispatches](dispatch.webp) |
| ![Shipyard queue](yard.webp) | ![Quick battle](quick.webp) |
| ![Route paused under fire](interrupted.webp) | ![Arrival at the siege of Sugar Bay](arrival.webp) |

## Reproduce the checks

The game has no new build step. The review scripts use Node.js 24.19.0, Playwright Core 1.66.1 and an installed Chrome with WebGL 2. Set `CHROME_PATH` to use another local Chrome binary. Install Playwright Core in an ancestor directory of this checkout, for example `npm install --no-save playwright-core@1.66.1` in a disposable workspace containing both checkouts. The harness uses a temporary browser profile and serves the local game files through request interception. Its deterministic seed and inspection helpers are never imported by the game.

For the chart, controller, campaign and stance checks, run the following at the repository root. These checks create their own scenario and need no baseline checkout.

```powershell
node games/pirates/review/command.cjs
node games/pirates/review/travel.cjs
node games/pirates/review/chart-size.cjs
node games/pirates/review/menus.cjs
node games/pirates/review/campaign-save.cjs
node games/pirates/review/stance.cjs
```

[Shoreline and fleet measurements](shore-performance.md) include live 60-ship and 36-ship tests, CPU benchmarks and GPU timings.

### Earlier battle timing with the island update

The table compares revision `1426e0a` with the island update on the same machine. Each number is the median of five runs' average milliseconds per step, alternating which revision ran first. Lower is better. There was substantial variation between runs. These Node.js measurements include no GPU work and do not predict a particular frame rate.

| Scenario | Before | Update | Command from games/pirates |
|---|---:|---:|---|
| 60 ships, simulation only | 3.29 | 2.95 | `node fleet-bench.mjs` |
| 118 people ashore | 3.58 | 1.72 | `node shore-bench.mjs` |
| 60 ships nearby, simulation and scene | 20.58 | 16.11 | `node battle-scene-bench.mjs 60 0` |
| 60 ships at distance, simulation and scene | 6.15 | 4.10 | `node battle-scene-bench.mjs 60 2500` |

### Earlier capture and sailing checks

Run these commands in PowerShell at the repository root. For the fixture, create a second checkout of the original revision 6537b18 at a new path. The baseline needs `games/pirates` and `games/stonefall/three.module.js`. Keep the generated save and browser logs local.

```powershell
Push-Location games/pirates
node --no-warnings --test --test-concurrency=3 *.test.mjs
Pop-Location
git worktree add --detach ../pirates-baseline 6537b18
$review = 'games/pirates/review'
$env:PIRATES_ROOT = (Resolve-Path ../pirates-baseline).Path
node "$review/scenario.cjs" fixture.json
Remove-Item Env:PIRATES_ROOT
node "$review/checks.cjs" fixture.json
node "$review/pairs.cjs" fixture.json ../pirates-baseline paired
node "$review/report.cjs" paired results.csv 6537b18 (git rev-parse --short HEAD)
node "$review/practice.cjs" practice.jsonl
```

Use a new output prefix for each full performance comparison. The paired and practice runners resume partially completed series. Use fresh paths after changing the game. For screenshots set `SNAPS` to a writable file prefix. To rerun selected checks, append the case names to `checks.cjs fixture.json`.

| Browser check | Coverage |
|---|---|
| command, travel, chart-size | Mouse, touch and gamepad destinations, shortcuts, seven signal choices, viewport fitting and overlay priority |
| coast, water-view, cloth, harbor | Breaker heights, water visibility, GPU sail and shadow accuracy, 60-ship harbor draw counts |
| resolution, menus, campaign-save, stance | Auto scaling, menu navigation, governors, construction, shipments, saving and crouching |
| quick | Three practice encounters, leaving for the title and continuing an untouched voyage |
| dispatch, dispatch-start | Empty chart, watching for a real first report, simultaneous 60 and 36 ship engagements, speed and steering |
| approach | New campaign, two patrol interruptions, real repair and gunnery orders, resuming and handing back the helm at the siege |
| helm-actions | 13 viewport sizes, separation of raid, battery and movement buttons, resuming from both the helm and the chart on touch |
| inputs, signals | Mouse, keyboard, remapping, touch, simulated gamepad, interrupted aim and order selection |
| roster | 130 captains, duplicate names, partial searches, scrolling, selection, touch swipe and pinch |
| seats | Split screen in both layouts, shared clock, isolated cameras, controller reconnect and effect forwarding |
| voyage | Save migration, three captures with reloads, prize and vacancy persistence, loss of a player port |
| scope | Same working gun, muzzle, flight and casualty on Low and High |
| masks, retire | Independent breaches, repairs, releasing graphics, gun crews and targets after three visits |
| combined, silhouettes, helm | Skinned draws, gun and shadow geometry budgets, full-detail image comparisons and a 100-frame moving helm with shadows |

## Earlier capture and sailing results

- 521 Node tests passed, with zero failures, skips or cancellations. These include collision and avoidance checks, boarding, launch defense, real barrel elevation, capture and defense, seepage, relief and port loss.
- All 16 browser checks in `checks.cjs` passed in Chrome. Input tests use the browser’s mouse and keyboard, emulated touch in both orientations and a simulated standard gamepad. The roster test had 130 captains. Split-screen tests ran side by side and stacked. The shared world produced one splash per view and a range change in just the intended seat.
- All three Quick battle sizes exchanged live fire. Closing each session left the campaign save intact. The campaign test reloaded an older fixture between three captures. Twelve admirals remained after each load, the same gun stayed vacant and listener counts did not increase. When Tortuga fell to raiders the defense order ended and simulation continued. The startup dispatch test advances the clock to the first conflict and moves the ship outside the starting patrol to check the safe-water transition.
- Low and High targeted the same port gunner at 119 m, followed the same muzzle and flight, took one crew member and left one gun vacant. A separate test checks that the sighting and reloading poses agree when moving between full and distant crew.
- In the 100-frame crowded helm test there were no skipped updates to the sampled sail buffer and no missing submissions among 50 tracked sail and crew meshes. The largest mean absolute frame-to-frame change in sampled sail brightness was 2.40 on a scale of 255. The test tracks sail triangles under moving shadows. This check covers one camera path and graphics driver.
- A camera with 46 distant watch members drew the same 231,664 triangles in 42 calls with joining enabled and 87 with it disabled. Six of 921,600 pixels changed by more than 25 steps in any RGB channel. The separate gun and uniform comparisons reduced total main and shadow triangles from 700,474 to 574,474 at the helm, 1,192,064 to 953,472 on deck, and 1,304,436 to 1,036,902 below. Pixels above the same threshold numbered 235, 171 and 0.
- Three visits to a 60-ship formation each returned to zero visible ships, zero crew targets, zero working gun lists, 58 geometries and 62 textures after leaving. The last two away samples used about 18 MB of JS heap and 44 MB of backing storage. This short, stationary, forced-GC test is distinct from the live battle cleanup samples below.
- The companion offline preview was tested separately in Chrome with HTTP requests blocked. New voyage, saving, reopening, Continue, a practice siege, the split-screen chart, the fleet drawer and a controller disconnect and reconnect all passed. There were zero external requests and no page errors. The single-file build has a separate save and omits the soundtrack, shared hub and Classic edition.

### From a new voyage to the fleet

In the `approach` run pictured above, the first dispatch listed a 36-ship siege 4,438 m away. The opening patrol fired less than two seconds into the trip. The captain chose damage control, fire at will for both batteries and Sail stations. The test used **6** to resume, sailed at ×5 in clear water, slowed near danger, then used the on-screen **Resume** control when the next patrol fired.

The same siege still had 22 ships fighting when the helm handed control back 334 m from the nearest participant. The Meridian retained about 88% of its hull. A second replay had 17 ships and about 80% hull remaining at the same handoff distance. The script advances all simulation steps, samples the renderer every ninth step during sailing and checks for arrival at the active engagement. It never repositions the ship or sets the world clock. The companion offline build also completed a real-time check through the first attack, saving with the course paused, reloading, resuming and steering to take over.

## Earlier measurement method

The 36 paired runs compare the original game at 6537b18 with the updated game at 80c3758. Another twelve runs measure the new Quick battle choices on 80c3758. Timing preceded the Resume shortcut, handoff at the near battle line and changes to the helm layout. The functional checks above include those changes. Each of six scenarios alternates revision order for three pairs. Each run starts from the same earlier save with 161 ships, a fixed random seed and identical camera instructions. The fixture suppresses the twelve extra admiral patrols on the new build for a like-sized world. The separate migration check removes that marker. The fixture is generated for testing and contains no player data.

Hardware was a Ryzen 7 5825U with integrated Radeon graphics, running Chrome 159.0.8154.113 through ANGLE and D3D11 at 1280 × 720, High, with shadows. Each run discards the first four seconds and samples the next 60 seconds. System CPU load varied significantly. These are observations on this computer. Timing changes alter the number of simulation substeps and the course of a live fight. Fixed-seed mechanical tests cover combat rules separately.

- **giant / battle** stage 60 or 40 ships, active guns including a rotary mount, fire, evacuation and raid launches. The camera sweeps across the fleet. The 60-ship fleets start with 1,468 people between them. In the updated runs there were up to 600 people submitted for drawing in one frame, 14 boats and 75 cannonballs in flight. These are separate peaks. The save tracks the complete crew complement separately.
- **harbor** cycles between helm, weather deck, lower deck, scope and mounted view every five seconds. **scope** follows the long glass through a 24-ship engagement.
- **assault** sends landing parties while a captain patrols another island. It alternates the sea and chart with zoom inputs. Paused chart frames are included, so compare it with the corresponding case only. Simultaneous captain orders and route interruption have separate tests.
- **return** repeatedly serializes a 12-ship fight and alternates between the battle and open water. Actual saves, browser reloads, old-save migration and repeated captures are tested by `voyage`.

[Full run data](results.csv) includes median, p95 and p99 frame times and CPU times in milliseconds, counts above 50 and 100 ms, draw calls, submitted triangles, submitted person meshes and instances, effects, projectiles, launches, simulation steps, whole-machine CPU load and post-cleanup memory. The substep, volley, serialization and elapsed-game counters include warm-up. CPU render time includes scene preparation and draw submission. GPU execution time is outside that measurement. Calls and triangles come from Three's render counters. Actor counts cover the main camera, including crew instances where identified. They exclude some decorative people and do not measure pixels surviving depth tests. Particle counts cover the main effect pool. Heap MB after sailing away is Chrome's approximate JS heap reading after a GC request, separate from backing storage and GPU memory.

Each cell lists median / p95 / p99 in milliseconds. The table uses the middle of the three runs for each percentile. Lower is better. Counts over 50 ms are total slow frames over total frames across the three runs. A 60 FPS budget is 16.7 ms. A 30 FPS budget is 33.3 ms.

| Scenario | Original ms | Overhaul ms | Original over 50 ms | Overhaul over 50 ms |
|---|---|---|---|---|
| giant | 83.4 / 117 / 150.1 | 50.1 / 83.3 / 133.4 | 1943 / 2000 (97.2%) | 1748 / 3031 (57.7%) |
| battle | 50.2 / 99.9 / 117 | 33.4 / 66.6 / 83.3 | 1831 / 2991 (61.2%) | 834 / 4374 (19.1%) |
| harbor | 16.7 / 33.4 / 33.6 | 16.8 / 33.5 / 50.1 | 39 / 8676 (0.4%) | 95 / 7616 (1.2%) |
| scope | 33.5 / 66.7 / 83.5 | 33.3 / 50.1 / 83.1 | 836 / 4245 (19.7%) | 417 / 5225 (8.0%) |
| assault | 16.7 / 33.4 / 50 | 16.7 / 33.4 / 50.1 | 69 / 8727 (0.8%) | 107 / 8679 (1.2%) |
| return | 16.7 / 33.5 / 50.1 | 16.8 / 33.5 / 50 | 82 / 7723 (1.1%) | 76 / 7179 (1.1%) |

The next table gives medians, except for effects, which show the maximum across all three runs. The island assault spends more than half the sampled frames on the chart, where the 3D scene stays still.

| Scenario | Revision | Simulation ms | Render ms | Calls | Actors | Peak effects | Heap MB |
|---|---|---:|---:|---:|---:|---:|---:|
| giant | 6537b18 | 34.6 | 49.9 | 561 | 443 | 1519 | 126 |
| giant | 80c3758 | 19.7 | 31 | 398 | 418 | 2052 | 170 |
| battle | 6537b18 | 16.7 | 37.4 | 402 | 332 | 1970 | 94 |
| battle | 80c3758 | 10.3 | 24.4 | 301 | 308 | 2458 | 139 |
| harbor | 6537b18 | 3.8 | 14.2 | 128 | 47 | 263 | 43 |
| harbor | 80c3758 | 3.5 | 13.4 | 110 | 100 | 655 | 74 |
| scope | 6537b18 | 10.3 | 28.6 | 163 | 53 | 1300 | 84 |
| scope | 80c3758 | 7.2 | 22.6 | 148 | 86 | 1251 | 152 |
| assault | 6537b18 | 0.1 | 0 | 0 | 0 | 598 | 45 |
| assault | 80c3758 | 0.1 | 0 | 0 | 0 | 1241 | 88 |
| return | 6537b18 | 4.2 | 12.6 | 113 | 73 | 624 | 73 |
| return | 80c3758 | 4.2 | 14.7 | 102 | 80 | 737 | 71 |

### What changed

- With 60 ships the typical frame took **40% less time**. At 40 ships the reduction was **33%**. Simulation, preparing the scene and draw calls all dropped. The scope test also had fewer slow frames.
- The 60-ship camera sweep still fell short of a steady 30 FPS. In the 40-ship run, even the median was just over the 33.3 ms target. Sail past the same fleet at a different angle or with a lower draw distance and the cost changes.
- The harbor median changed by 0.1 ms but p99 rose from 33.6 to 50.1 ms. The share above 50 ms rose in the harbor and assault tests. The harbor also submitted more than twice as many actors at the median. The updated game misses a steady 60 FPS there.
- JS heap after leaving the live 60-ship battle rose from 126 to 170 MB. The scope, harbor and landing samples also used more memory. The repeated stationary test above checks whether the renderer releases the crews when they leave view. Longer sessions may expose further issues.

## Earlier quick battle measurements

The [12 opening runs](quick-results.jsonl) use the updated game at 80c3758 on the same computer. The script selects the encounter through its title button and runs the actual game loop at the opening helm view. It leaves the automatically plotted approach alone. The only ships are the encounter plus the player. The campaign comparisons above use a populated save, extra staged action and a turning camera.

Each setting ran three times with four seconds of warm-up followed by 60 seconds of sampling. The order reverses on the second round. All 12 runs exchanged fire with zero paused frames and zero campaign saves written. Times are median / p95 / p99, summarized like the paired runs. The Medium test changes both graphics detail and resolution.

| Quick battle | Preset | Resolution | Frame times in ms | Frames over 50 ms |
|---|---|---|---|---|
| Fleet clash (18) | High | 1280 × 720 | 16.9 / 33.5 / 50.1 | 103 / 7007 (1.5%) |
| Siege of Sugar Bay (36) | High | 1280 × 720 | 16.9 / 33.5 / 50.1 | 86 / 7079 (1.2%) |
| Grand battle (60) | High | 1280 × 720 | 33.4 / 66.5 / 83.4 | 742 / 4797 (15.5%) |
| Grand battle (60) | Medium | 1024 × 576 | 33.3 / 50.1 / 66.8 | 346 / 6074 (5.7%) |

For similar hardware try **Medium** in both **Settings → Graphics** and **Settings → Game & sound → Resolution** for the 60-ship encounter. The share of frames above 50 ms went from 15.5% on High to 5.7% on Medium. A typical frame on Medium took 33.3 ms. Long frames still occurred during the opening minute.

## Limits

These runs cover one Windows machine and one Chrome version. Firefox, Safari, physical phones, physical controllers, other GPUs, multi-hour play and online play were outside the checks. The multiplayer runs exercised local split screen. No live campaign data was used.

The animated shots, long-distance targets, moving shadows and helm checks sample particular views and sea conditions. Effects, traffic, CPU load, driver behavior and screen resolution can change frame times. These numbers describe the recorded sessions.
