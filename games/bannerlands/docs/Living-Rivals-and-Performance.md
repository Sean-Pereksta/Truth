# Living Rivals and Performance

This update gives rival houses a campaign assessment and an adaptable intent on top of their existing army plans. The assessment separates a dangerous rival from a tempting invasion and from an attack that needs an immediate response. House zero uses the same scoring rules as other houses.

This report covers the simulation, timed comparisons and campaign observations. Recent four-house raids were tracked for 295 simulated seconds. Earlier campaign observations below cover 120 seconds.

## Campaign judgments and actions

Each commander considers four related judgments:

- **Strategic threat:** observed military strength, known territory and castles, proximity, confirmed expansion and castle victories, hostile pressure, and progress toward the current victory condition.
- **Invasion opportunity:** a reachable castle or exposed production site, observed defenders, damage, the attacker's healthy available force, and the strength retained for defense.
- **Immediate danger:** currently visible hostile troops threatening allied castles, kings, important forces, or a visibly held objective. This can interrupt an offensive for survival.
- **Cost and risk:** legal route cost, difficult approaches, known fortifications and defended crossings, uncertainty, and pressure from other visible wars.

Scores are decision aids, not combat win probabilities. A house can recognize a powerful rival while declining an unsupported invasion. Before launching, it checks the actual available force against observed resistance and prepares a sufficient company. If the preferred front is unsuitable, it can consider another known opening, recruit, expand, or scout. It does not receive troops or resources for choosing a plan.

The original Grand Host, Flanking Raiders, Siege Column, Bastion and Counterattack, and Banner Guard tendencies remain. Adaptive intent adds opportunistic invasion, counterweight action against a developing leader, expansion, raiding, siege preparation, defense, objective play, and recovery. Intent can overlap with a house's original tendency: a siege house can defend its capital, and an aggressive house can recover after a defeat.

Healthy committed companies retain workable missions. Commitment periods discourage target switching; immediate danger, observed losses, an invalid or completed mission, and an untenable attack permit reconsideration. Raiders can withdraw from overwhelming visible pressure. Siege commanders check support and can use escorts when an enemy threatens their artillery. Warlord can send a second raid when a real surplus remains, the smaller raiding force can support the attack, and the main company and garrisons stay intact.

Castles retain defenses, including small persistent guards at remote owned castles. A rebuilding house recruits and regroups before another major attack. Neutral ruins, territory and crossings remain useful campaign goals; activity does not require every house to attack continuously.

## Information and fairness

With fog disabled, the existing complete campaign knowledge remains available. With fog enabled, the campaign assessment reads visible information, legitimately shared allied sight, and frozen scouting memories. It does not read hidden enemy gold, troop counts, private upgrades, orders, realm totals, construction, damage, deaths, or movements. A hidden defeat does not magically remove a remembered target.

Visible hostile observations are copied into immutable records before a campaign report is cached. Losing sight therefore cannot leave a live reference that follows a hidden army or silently updates a castle's health. Tactical target acquisition continues to use currently visible units; campaign memory does not let a unit shoot or pursue a hidden soldier.

Mobile observations lose confidence with age and expire after 120 simulation seconds. Building confidence also falls with age. A new offensive against a building last seen more than 45 seconds ago requests reconnaissance before committing. Seeing an old army position empty disproves that position without revealing where the army went. Old building and territory information remains deliberately stale until scouting confirms a change.

Allied houses share reconnaissance through the existing alliance vision data. Observed ownership changes and castle conquests provide evidence of expansion and victories. A castle's last observed holder is retained through a neutral ruin, so a replacement keep with a new building ID can still establish a confirmed conquest. Hidden ownership changes do not create reports.

Static troop definitions and observed health describe known military strength. A visible elite troop can count differently from an ordinary soldier. Hidden changes to its house's weapons or armor do not change a remembered estimate.

The Council already exposes alliance flag scores and cumulative Crown Control time. Those public scores can affect strategic priorities under fog. A hidden standard's current controller, capture progress, contest state and cooldown remain private.

## Difficulty and victory modes

Difficulty changes preparation, coordination and response. Starting armies and gold, house strengths and weaknesses, prices, supply, combat, movement, and recruitment rules remain shared.

| Setting | Decision interval | Campaign review interval | Base first-offensive readiness | Intent commitment | Recovery period | Supported fronts |
|---|---:|---:|---:|---:|---:|---:|
| Easy (`relaxed`) | 4.6 s | 12 s | 65 s | 38 s | 32 s | 1 |
| Normal (`standard`) | 2.5 s | 8 s | 38 s | 30 s | 24 s | 1 |
| Hard (`veteran`) | 1.4 s | 5 s | 30 s | 26 s | 18 s | 1 |
| Warlord (`warlord`) | 0.9 s | 3.5 s | 22 s | 24 s | 14 s | Up to 2 |
| Conqueror (`conqueror`) | 0.75 s | 3 s | 16 s | 20 s | 11 s | Up to 2 |

These are starting values. House tactics, available forces, travel, objectives and scouting can delay an attack. Immediate threats can interrupt a commitment. Hard, Warlord and Conqueror have lower thresholds for detecting threats and openings. All use the same sight rules as the player.

Castle Conquest and Dominion retain their castle and territory priorities. Bannerfall and Blitz Flags prioritize captures; Crown Control prioritizes the central standard and its public cumulative score. The team versions preserve alliance objectives and allied coordination. Defend the King retains protected, irreplaceable kings, central reinforcement flags and hunting of observed enemy kings. A king is not absorbed into an ordinary offensive company. Allies are excluded from invasion candidates, and an observed target becoming allied invalidates the attack.

Explicit player orders, local engagement and pursuit limits, unit combat behavior, formation controls and legal crossings remain part of the existing command and movement systems.

### Scouting and raiding

Easy sends one fewer scout than Normal. Hard revisits districts, checks both flanks and breaks off a raid when the response is too strong. A defensive house keeps its border screen while other scouts travel farther.

Warlord considers watched crossings and woodland cover. It can send a second force against exposed production once its main column has set out. Conqueror follows up on observed farms, compares wider approaches and looks for gaps in the sight network. It can send a separate force while preserving a full main column, the home guard and troops already committed to other tasks. A threatened castle or an allied call can recall that force.

A suspected opening can trigger an early attack only if the post is still visible. At least three previously seen guards, accounting for at least 40% of the observed garrison, must be seen 13 or more tiles away within 24 seconds. A soldier who simply disappears into trees does not count as a departure.

With fog enabled, player and AI troops can see a tile in woodland at 60% of normal range or in dense forest at 35%, with a minimum contact radius of two tiles. Firing from cover reveals the firing tile to the defending alliance for 1.5 seconds. The campaign setup defaults to scouting. Choosing Off gives everyone full sight.

#### Four-house Crownlands runs

Each row covers 295 simulated seconds of Conquest at 30 ticks per second. All four houses played independently with fog enabled. Farm destinations count assigned targets, including follow-ups. Production losses count distinct transitions to recovery for an estate or a whole village, including opportunistic raids by passing troops. A secondary launch records a separate company dispatched to a building. The company may still fail to reach that target.

| Seed | Difficulty | Farm destinations | Via flank | Production losses | Of which villages | Secondary launches |
|---|---|---:|---:|---:|---:|---:|
| 4828 | Warlord | 8 | 0 | 3 | 2 | 0 |
| 4828 | Conqueror | 16 | 4 | 4 | 2 | 4 |
| 44277 | Warlord | 4 | 0 | 2 | 1 | 0 |
| 44277 | Conqueror | 18 | 2 | 6 | 4 | 5 |
| 9371 | Warlord | 5 | 0 | 3 | 1 | 0 |
| 9371 | Conqueror | 13 | 4 | 5 | 3 | 5 |

The Conqueror matches had 15 production interruptions compared with eight on Warlord. Conqueror also issued 14 separate building raids. These runs measure early pressure. They do not establish a win rate or late-game balance.

```sh
node source/tests/raid-planning.mjs
node source/tests/campaign-soak.mjs --seconds 295 --seeds 4828,44277,9371 --difficulties warlord,conqueror --enemies 3 --all-ai true --scale standard --landscape crownlands --fog true --output raid-comparison.json
```

## Formation movement and cavalry

Rough ground should slow a formation as a group. Individual soldiers were alternating full steps with stops. A soldier could get closer to a moving slot than the stopping tolerance, then start bracing between steps. Soldiers now track the pace of moving slots and make small corrections. Horses brake toward that pace and settle when their destination stops. Fixed orders, attack contact, obstructions and ranged firing still allow a halt.

In the four-house engagement on a Continent open map, seed 78639, a deployed 14-file, 12-rank Stark pike block received a directed advance on tick 39. We measured displacement for each of the 168 soldiers on every tick from 48 through 163 at 30 Hz. Speed below 0.009 tiles per second counted as stopped. Across 19,488 samples, the old block stopped 8,402 times (43.1%). The corrected block had zero such samples and advanced at approximately 0.56 tiles per second. This result concerns that unobstructed stretch. Run `node source/tests/formation-advance.mjs` for the fixed 30 Hz and 60 Hz movement checks, including arrival and re-bracing.

Side charge impacts now have a 1.20 multiplier on unshielded targets (previously 1.15) or 1.04 on shielded targets (previously 1). Front and rear multipliers, momentum costs, regular attacks and spear interception rules remain unchanged. The example uses a flat lane, a settled 10 by 10 square of Winter Pikemen, 40 ordinary cavalry, eight tiles of initial run-up and a single tap of A. The defending block faces the attack or turns 90 degrees. Each run lasts nine simulated seconds, seed 158. The third run also issues a Move order back at 4.5 seconds.

| Approach | Pikemen killed | Riders alive | Riders back clear | Pike health lost | Peak entry in tiles |
|---|---:|---:|---:|---:|---:|
| Front | 0 | 0 | 0 | 789 | 0 |
| Flank, stay in combat | 40 | 6 | 0 | 13,724 | 4.54 |
| Flank, withdraw | 24 | 16 | 16 | 9,664 | 3.92 |

Entry uses the original bounds of the pike block. A rider counts as clear once alive at the end and more than five tiles back from the original center along the approach. The earlier flank result under the same conditions was 39 kills, seven surviving riders and 13,078 pike health lost. More damage can change who fights whom, so survivors and penetration do not necessarily increase. This example covers one engagement. `node --test source/tests/flank-charge.mjs` checks the comparison, and `node source/tests/cavalry.mjs` checks the individual multipliers and counters.

## Large battles

The two timing comparisons below isolate simulation changes during development. Each uses the same scenario script on both revisions with Node 24.19, 30 updates per simulated second, cold ticks included. Each column shows the median of the corresponding per-run statistic. Values in milliseconds measure `Game.update` only. Tracing occurs outside the timed region. Changes to cavalry balance and directed advances came later and can change combat outcomes.

| Workload | Revision | Runs | Mean | p50 | p95 | Steps over 33 ms |
|---|---|---:|---:|---:|---:|---:|
| 1,000 mixed troops | `2616b92` | 5 | 16.59 | 14.06 | 32.36 | 11 / 240 |
| 1,000 mixed troops | `2c9307e` | 5 | 9.54 | 7.19 | 23.28 | 3 / 240 |
| 16 AI houses | `7b5376a` | 3 | 19.43 | 17.39 | 37.39 | 202 / 3,000 |
| 16 AI houses | `cff0f95` | 3 | 14.41 | 13.35 | 25.88 | 59 / 3,000 |

- The mixed engagement ran eight seconds on seed 4828. Spatial queries reuse nearby units and skip irrelevant cells. The median update time fell about 49%. The same runs yielded p50 values of 2.20 → 1.10 ms for infantry, 1.92 → 1.11 ms for cavalry and 1.39 → 0.85 ms for a crossing.
- The AI workload ran 100 seconds with 16 Conqueror houses on Continent Riverlands, fog enabled, seed 44277. It ended with 1,496 troops, 184 structures and 1,568 attacks. Stable fields on units, early culling of distant fortifications and reduced navigation work lowered the p95 by about 31%. Heavy steps remain possible.
- Unit samples taken every tenth tick and at completion matched across each pair. The mixed digest started with `882043fd6ee72379d7c1` and the realm digest with `a50612efc0d6cae331f9`. The samples cover identity, health, position, phase, facing and selected combat state. The digests accumulate in scenario order. For each comparison, use the later revision's benchmark on both versions.

```sh
node source/tests/age-of-sieges-benchmark.mjs --trace mixed infantry cavalry bridge
node source/tests/age-of-sieges-benchmark.mjs --trace realm
```

### Browser drawing and animation

The crowded-field check uses Chrome 159 on Windows with integrated AMD Radeon graphics and a 1280 × 800 viewport at 1× pixel density. A fixed Riverlands field starts with 1,500 units from 16 houses. On automatic quality at 0.82 zoom, it draws 45 warm-up and 105 sampled frames, advancing one 30 Hz tick every other frame. Combat, navigation and separation run. AI order replacement, recruitment and victory checks are held back. All runs finished with 1,400 surviving soldiers, 912 in the viewport. The same test harness and assets were used for three runs per version in the sequence A B B A A B.

| Rendering workload | Median draw | p95 draw | Median frame interval | p95 interval | Frames over 80 ms |
|---|---:|---:|---:|---:|---:|
| A · `2616b92` game modules | 84.9 ms | 126.1 ms | 100 ms | 149.9 ms | 82 / 105 |
| B · `1522495` game modules | 39.3 ms | 55.2 ms | 50.1 ms | 83.6 ms | 18 / 105 |

These are medians across the three runs. The updated renderer shares uniform masks, batches new poses on atlas pages, reuses siege artwork at field zoom and decodes art before large impacts. All eight walk poses remain available at this zoom. In a separate correctness run, the prepared and unprepared paths issued the same 1,017 soldier sprite draws. The two isolated layers matched pixel for pixel. Three decoded sheets matched across all 12,065,120 pixels. The simulation also uses CPU time, and heavy scenes still overshoot a 33 ms frame budget.

```sh
node source/tests/directional-crowd-browser.mjs --units 1500 --warmup 45 --frames 105 --zoom .82
node source/tests/directional-crowd-browser.mjs --units 1500 --warmup 38 --frames 66 --zoom .82 --verify-ranks
```

### Replaying 1,000 versus 1,000

```sh
node source/tests/giant-battle.mjs
node source/tests/giant-battle.mjs --clash --trace
```

The first command checks the march. The second continues through 809 updates with four scripted human seats and normal combat. Each house fields two infantry blocks, 96 missile troops, 60 mounted troops in a wedge and eight siege engines. The wings use an attack route (hold A and right-click) before the bowmen, outer infantry, engines and center break ranks in turn.

With the same test script in Node 24.19, the sampled unit digest was `024ca6c7bb929f04faa9` before and after the last changes to marching cost and alliance markers. Both runs ended with 855 soldiers. Chrome finished with 849 both with and without drawing. Within Chrome, all 82 sampled states agreed, including the initial state, every tenth tick and the last tick. Compare traces within the same runtime. Small differences between engines can change the end of a long melee.

We also measured the overhead of alliance markings at 0.67 zoom with all 2,000 troops visible in low detail. Chrome drew one frame per update and we measured ticks 55–163 in three runs per version. Compared with `1522495`, `0d7b787` reused the small alliance marks, reduced repeated march calculations and lowered the median draw from 22.0 to 18.8 ms. The p95 draw increased from 34.8 to 38.0 ms. Median frame intervals were almost identical (49.8 and 49.9 ms) with p95 at 66.7 ms in both versions. The change saved some drawing work but did not improve frame cadence in this check. The recorded demonstration advances at a fixed 30 Hz independent of the time required to draw each frame.

The last drawing pass combines a regular marching pose and its alliance mark in one draw call. This applies only at the fixed, crowded army scale and at or below 1× display scale. The renderer requires at least 220 eligible soldiers, averaging at least three soldiers per distinct pose with a maximum of 384 distinct poses. Close views, reactions with a weapon or body offset, selection rings and charging dust keep independent layers. A single 4 MiB page accepts up to 16 new poses per frame. The original pose remains available while the page fills. Run `node source/tests/alliance-marks.mjs` with the same canvas dependency as the other rendering tests to check anchors, colors, selection, effects and page reuse.

Before adding the check for repeated poses, we used the same 2,000 visible troops and alternated separate and combined drawing over four more runs, switching the order in the middle two. Within each run, each method drew two of every four frames from tick 55 through 163. Median draw times fell 18–24% in the paired comparison. The machine was under heavier load during these runs, so use the two columns within each row for comparison. Timing covers the draw call only. A long update can still delay presentation.

| Run | Separate p50 | Combined p50 | Separate p95 | Combined p95 |
|---:|---:|---:|---:|---:|
| 1 | 41.7 ms | 31.5 ms | 77.7 ms | 65.6 ms |
| 2 | 39.9 ms | 31.4 ms | 60.7 ms | 55.5 ms |
| 3 | 40.6 ms | 33.2 ms | 66.6 ms | 57.1 ms |
| 4 | 29.5 ms | 23.2 ms | 42.1 ms | 31.7 ms |

The guard prevents a slowdown when most of the poses are unique. Across 118 frames of a separate 16-house Riverlands fight with 2,000 starting troops and many different attack headings, the renderer kept the original layers for all 118 frames and never created the page. The same march above used roughly 280 different poses for 1,968 eligible soldiers. Two more alternating runs with the guard enabled gave median draw times of 15.6 → 11.9 ms and 15.3 → 12.7 ms. Their p95 draw times were 29.7 → 25.5 ms and 22.6 → 21.4 ms. These comparisons do not include simulation time.

## Earlier validation and campaign observations

The new intelligence suite covers comparable dominant player and AI houses; weak-house opportunities; immediate defense versus a distant threat; hidden-state invariance; frozen cached observations; mobile memory decay and rescouting; known elite strength; allied sight; public versus private objective state; observed and hidden conquests; and the risk of another visible war.

The living-rival scenarios exercise committed orders, emergency recall, rebuilding after losses, remote garrisons, reconnaissance before a stale invasion, a supported Warlord second front, all nine supported victory modes, unsupported-attack preparation, an actual counterweight deployment against comparable AI and player leaders, and legacy plan migration. The existing movement, combat, capture, fog, controls, formation, rendering and performance checks remain part of the verification commands below. Final verification is recorded below.

There is no general persisted campaign save/load API in the maintained app; Resume retains the current in-memory campaign. Older in-memory AI plan objects acquire the new optional fields lazily. The legacy-plan test removes the new fields from a deployed plan and verifies that its existing company and target survive migration. This is compatibility coverage for the supported plan shape, not a claim to have loaded historical save files.

### Natural opening campaigns

The natural run used seed **44277**, Continent/Riverlands, Castle Conquest, 15 rivals, fog off, an idle player, and fixed **1/30-second** simulation updates. It started normal campaigns without teleporting troops, adding forces or resources, jumping campaign time, or repeatedly resetting orders. Every case ran for 120 simulation seconds. Wall time is workload metadata and is not a performance comparison.

| Activity across the first 120 s | Normal | Hard | Warlord |
|---|---:|---:|---:|
| Mission launches | 16 | 20 | 22 |
| Houses launching a mission | 15 | 15 | 15 |
| Mean troops assigned to offensive/objective missions | 304.87 | 323.12 | 346.82 |
| Peak troops assigned to those missions | 655 | 651 | 636 |
| Mean troops near held keeps | 1171.45 | 1143.88 | 1107.20 |
| Fewer-than-five-near-home house-seconds | 0 | 0 | 0 |
| Recorded kills | 395 | 372 | 420 |
| Standard captures | 3 | 2 | 2 |
| Winner within the observation window | None | None | None |

Warlord produced **13.8% more mean assigned objective pressure** and 37.5% more mission launches than Normal in this seed. Hard's corresponding mean was 6.0% higher than Normal. These observations establish earlier or more sustained activity in this opening, not a win-rate improvement. Kills and captures did not improve monotonically with difficulty.

All observed offensive missions in this window sought ruins or standards. There were no castle assaults or completed ruin restorations, so this run does not establish late-campaign invasion variety, supported siege success, or campaign-long challenge. Several adaptive intents appeared, but a role label alone is not evidence that the matching action succeeded.

The near-keep count includes living non-assault/raid/pressure troops physically within 13 tiles of a held keep; it is broader than formal garrison assignments. The low-defense measure counts living AI houses with at least 20 troops and a keep but fewer than five such nearby soldiers. It does not prove every front was safe.

The raw run's last periodic snapshots were at 91 seconds: 16 living houses in every case, 2010/1947/1959 living troops, and 497/335/362 troops assigned to objective missions for Normal/Hard/Warlord. The original periodic snapshot gate missed the exact final boundary because summing 3600 floating-point steps produced slightly less than 120. Final integrated metrics, kills and scores still cover the full run. The reusable harness now uses an epsilon-safe gate and records an explicit final state.

## Earlier performance investigation

The comparison baseline is commit **`9a43126837d1b1bd4abbee7c90ec5ef250ab9eed`** (`9a43126`). Measurements use the same machine: AMD Ryzen 7 5825U, 16 logical processors, Windows build 10.0.26200, Node 24.19, and Edge 157. Browser comparisons use **1400 × 900**, device pixel ratio **1**, and **High** graphics. Seeds, scenarios, warm-up and sample counts must accompany each final result.

Simulation CPU, renderer CPU, browser frame intervals and input-to-next-frame latency are distinct measurements. Native raster timings are also distinct from browser drawing. Synthetic late fixtures add late-scale armies or contested objectives to a seeded map; they are useful workloads, not naturally played late campaigns. AI-enabled comparisons change decisions and therefore cannot be treated as deterministic optimization-only comparisons.

The existing shared navigation, legal routes, fixed simulation steps, spatial and territory behavior, cache limits, troop counts and visual detail remain constraints. Optimization-only comparisons use state digests where practical. No reduction in army size, combat work, movement rules, controls or intended visual detail is credited as an improvement.

Two targeted measurements support narrow changes:

- Reusing the same stationary woodland scenery reduced **native drawing median from 32.38 ms to 5.90 ms**. This result applies to that native workload. Browser checks of the corresponding inexpensive case were approximately at parity; it is not evidence of the same browser speedup or a whole-game FPS gain.
- Skipping irrelevant house/action aura checks reduced a **672,000-call microbenchmark from 53.79 ms to 15.66 ms**, with matching return values. Eight optimization-only simulation cases retained matching state digests. Active aura queries remain live; this supports the early rejection of irrelevant checks and deterministic preservation in those cases; it does not establish an equivalent full-frame speedup.

### Final simulation comparison

The original game at 9a43126 and the finished implementation were measured sequentially on the same machine. All values below are milliseconds, original → current. Seed 44277; 15 rivals; Riverlands; Warlord; fixed 1/30 s; 20 warm-up updates and 80 measured updates per scenario. These are small repeatable samples, with normal operating-system and thermal variability. AI-enabled outcomes intentionally differ from the original game.

| Map / workload | Mean update | p95 update | Maximum update |
|---|---:|---:|---:|
| epic / idle | 6.98 → 5.43 | 10.46 → 7.75 | 12.65 → 11.06 |
| epic / march | 13.22 → 9.67 | 18.98 → 13.47 | 23.37 → 14.36 |
| epic / battle | 13.32 → 10.83 | 25.24 → 21.62 | 29.27 → 25.50 |
| epic / campaign | 16.34 → 13.60 | 23.51 → 22.35 | 45.34 → 39.25 |
| continent / idle | 8.98 → 7.77 | 12.93 → 10.44 | 19.07 → 11.56 |
| continent / march | 12.78 → 11.79 | 15.73 → 14.17 | 18.73 → 15.53 |
| continent / battle | 8.99 → 9.92 | 13.27 → 15.56 | 16.36 → 16.53 |
| continent / campaign | 12.24 → 12.11 | 24.52 → 22.67 | 35.57 → 49.63 |

Continent with fog enabled, otherwise matching settings:

| Workload | Mean update | p95 update | Maximum update |
|---|---:|---:|---:|
| idle | 7.24 → 8.16 | 13.15 → 16.34 | 13.97 → 21.88 |
| campaign | 18.04 → 16.53 | 36.26 → 35.55 | 53.32 → 59.54 |

### Whole-app browser comparison

Edge 157, headless, High graphics, 1400×900, DPR 1, seed 44277, Continent/Riverlands/15 rivals, 24 warm-up frames and 90 measured native RAF frames per scene. The real app loop, HUD, minimap, fixed-step simulation and player controls remain active. The late-march and late-campaign fixtures contain 4,480 troops; late-campaign keeps AI enabled. Invasion planning and contested Crown Control use 1,120 starting troops. These late fixtures are synthetic. The renderer is explicitly invalidated after installing each seeded fixture, so terrain artwork matches the tested map.

| Scene (starting troops) | Simulation median | Drawing median | Frame interval p95 | Frames >100 ms | H input → next frame median |
|---|---:|---:|---:|---:|---:|
| early (1120) | 8.40 → 5.40 | 5.30 → 3.80 | 17.20 → 16.80 | 0 → 0 | 14.00 → 19.50 |
| late-march (4480) | 34.70 → 38.10 | 5.10 → 5.80 | 66.70 → 83.30 | 0 → 1 | 46.50 → 64.80 |
| late-campaign (4480) | 50.60 → 46.70 | 5.00 → 4.90 | 100.30 → 83.40 | 6 → 3 | 85.00 → 61.70 |
| invasions (1120) | 12.70 → 13.90 | 5.00 → 5.00 | 66.60 → 33.40 | 0 → 0 | 23.90 → 18.00 |
| objectives (1120) | 30.30 → 18.90 | 39.50 → 25.40 | 116.70 → 83.20 | 15 → 2 | 76.90 → 56.00 |
| woodland (1120) | 7.10 → 6.50 | 7.80 → 9.70 | 33.30 → 33.20 | 0 → 0 | 15.20 → 16.90 |

All trusted H-key probes preserved the surviving selected player's Hold orders during AI planning. Each scene has only three input probes: this is a control/responsiveness smoke measurement, not physical-device latency or a statistically broad latency study. Raw evidence also includes p95/max simulation and drawing time, maximum frame intervals, and frames above 50 ms.

### Verified optimization scope and remaining costs

The initial new assessment performed 885 separate route searches in the Continent campaign fixture. A controlled consecutive comparison of that new AI before and after optimization reduced 55 AI calls from 2,396.84 to 446.28 ms total, maximum call from 214.25 to 37.24 ms, and route searches from 885 to 15. This isolates the cost of the new assessment; the original-game comparison is in the tables above. The finished assessment reuses a legal terrain survey from each house's origin, evaluates every known target, and reuses report-local observed strength and crossing-risk calculations. It does not discard distant houses or reduce military decisions to a shortlist. Terrain-only caches are bounded by navigation revision, origin and movement class; extra source grids are capped at 32, retained routes at 1,024, and route point records at 65,536. Moving scouts continue to use their existing routes.

The independent hero-helper optimization preserves all eight original simulation digests. The report also includes a before/after comparison of the new AI around the route optimization; its scope and exact parity results are recorded in the accompanying JSON. Equal seeded digests are evidence for those fixtures, not a universal proof over all campaign histories. Weighted-route, crossing, disconnected-region and terrain-invalidation cases verify route legality and comparable costs.

The stationary woodland cache's native median improvement (32.38 → 5.90 ms) is backend-specific. The browser's inexpensive drawing path stays uncached: paired direct/adaptive tests on seeds 44277 and 628410 retained 16.7 ms median frame intervals, with noisy drawing medians and no demonstrated browser renderer speedup. Panning uses the existing drawing path. The cache retains the same artwork and device-pixel sampling; native tests allow at most one color-channel level of premultiplied-alpha rounding.

Large-army, dense-combat and fog-enabled workloads still show spikes. Whole-app results are mixed: late-march frame p95 rose from 66.7 to 83.3 ms and woodland drawing median rose from 7.8 to 9.7 ms in this run. Late-campaign p95 fell from 100.3 to 83.4 ms, while the contested-objective run fell from 116.7 to 83.2 ms. These short samples do not establish the cause of every difference. No universal FPS improvement or lag-free campaign is claimed. The app's existing simulation budget can slow campaign advancement under sustained overload while retaining fixed combat steps. Graphics quality and troop counts were held constant, and this update does not reduce visual detail to improve the measurements. Initial artwork loading and complete human-played campaign win rates were not benchmarked.

### Final verification and evidence

Syntax checks, 504 gameplay/performance checks, 90 native rendering checks and 33 browser checks passed, with no skips. Browser checks covered formation/placement controls (12), responsive persistent minimap behavior (15), hero controls (5) and offline standalone loading (1). The existing rendering suite exposed a missing king gold health bar in the original game; that display is restored. The crossbow browser fixture now waits for the existing aiming phase and counts actual shots rather than a cancelled animation record. Wave execution fixtures deploy the same enemy soldiers away from their keeps to provide a genuine invasion opening while preserving cohort, retreat and defense assertions.

The natural opening campaigns above were recorded before the final survey optimization. They establish the stated activity observations for that run; the focused and deterministic route checks do not turn them into a full late-campaign or win-rate study. No test failures are knowingly left unresolved. Evidence files are in [performance-evidence](performance-evidence/); local machine paths have been replaced with workspace labels.

## Repeating the checks

Run commands from `games/bannerlands`. Node is sufficient for the simulation and gameplay checks. Rendering needs `@napi-rs/canvas`; browser checks need Playwright and a compatible Chromium browser. Dependencies can live outside the checkout. If they are not resolved locally, set `LANDS_CANVAS_MODULE` to the canvas package path, `CODEX_PRIMARY_RUNTIME_NODE_MODULES` to the dependency `node_modules` directory, and `BANNERLANDS_BROWSER` to the browser executable. Keep those dependency and browser choices the same for both versions.

```sh
npm run check
npm test
npm run test:render
npm run benchmark:render

node source/tests/performance.mjs --scales epic,continent --scenarios idle,march,battle,campaign --frames 160 --warmup 40 --output simulation-current.json
node source/tests/performance.mjs --scales epic,continent --scenarios idle,march,battle,campaign --frames 160 --warmup 40 --fog true --output simulation-fog-current.json

node source/tests/campaign-performance-browser.mjs --frames 120 --output campaign-browser-current.json
npm run test:visual-performance

node source/tests/campaign-soak.mjs --seconds 120 --seeds 44277 --difficulties standard,veteran,warlord --scale continent --landscape riverlands --modes conquest --output campaign-soak.json
```

For a complete baseline simulation comparison, prepare a separate checkout at `9a43126` and pass its `games/bannerlands/core.js` to the current simulation harness using `--module`. Keep that baseline module tree intact. The browser campaign harness accepts the corresponding game directory through `--root`; run that directory and the current directory with identical frame counts and settings. For isolated renderer comparisons, `LANDS_RENDER_BASELINE` selects a baseline `render.js`; that harness deliberately feeds both renderers identical current simulation fixtures. This is a renderer comparison, not a whole-app baseline comparison.

Additional gameplay/browser commands are `npm run test:formations-browser`, `npm run test:mobile`, `npm run test:reinforcement-browser`, `npm run test:minimap`, `npm run test:painted-browser`, `npm run test:heroes-browser`, and `npm run test:hero-art`. Build and verify a standalone artifact with:

```sh
node source/build-standalone.mjs <output-directory>
node source/tests/standalone-browser.mjs <output-directory>/Bannerlands.html
```

These commands describe repeatable checks. The result tables use the explicitly recorded sample counts; the longer commands above can be used for additional sampling.
