# Shoreline and fleet performance

These results compare the update with `c6a54ac` on one Windows machine with AMD Radeon integrated graphics. Chrome 159.0.8154.113 used ANGLE D3D11. All measurements below use fixed resolution. The browser suite uses generated voyages. The input checks use a simulated standard gamepad. A portrait viewport checks layout and culling. The runs did not include physical phones or controllers.

All 627 Node tests and 27 Chrome checks passed. The travel tests cover clicking a hostile ship, tapping an island, holding the orders button, losing contact, changing allegiance, a guard moored behind an island, and incoming fire while the order wheel is open. Seven viewport sizes cover both rings of commands and the confirmation button. The travel trigger stays inside a crew picker or confirmation until it closes.

## Quick battles in the browser

These tests launched the encounters from the title screen in temporary Chrome profiles. Both encounters used fixed High graphics at 1280 × 720. The ship counts exclude your flagship. The order of the two versions alternated between pairs. The table gives the median of three 40-second runs after four seconds of warmup, with the lowest and highest frame rates in parentheses. The two right columns give medians across the runs. A long frame took more than 50 ms. Each test ran in a separate session, with one game browser running at a time. Other activity on the device varied.

| Encounter | FPS before | FPS now | 95th percentile frame | Long frames per run |
|---|---:|---:|---:|---:|
| Grand battle · 60 ships | 34.6 (30.4–40.0) | 38.1 (35.6–38.2) | 50.2 → 49.8 ms | 92 → 34 |
| Sugar Bay siege · 36 ships | 40.4 (38.5–41.4) | 45.9 (40.8–58.6) | 33.6 → 33.5 ms | 22 → 8 |

The third pair had slightly lower FPS in both encounters than its baseline. The first two pairs were faster. Timing affects simulation steps, which ships survive and how much smoke, fire and spray appear on screen. A fixed opening does not guarantee an identical battle after 40 seconds. Compare the ranges as well as the medians. The isolated CPU and GPU tests below help separate rendering costs from the simulation.

## Fleet and port work on the CPU

Times are milliseconds per update in Node.js with no WebGL driver, audio or canvas painting. These are medians across five alternating pairs, using the mean inside each run unless the row says otherwise. The first draw includes simulation, building the ship models, preparing crews and traversing the scene. The approach row takes the single longest step on a 320-frame sail toward the harbor in each run. The last row uses a separate nine-pair run after the infantry changes.

| Scenario | Before | Living shores |
|---|---:|---:|
| First update of a nearby 60-ship battle | 1,629.28 | 885.95 |
| Same fight after warmup | 24.69 | 23.52 |
| Same fight after warmup, 95th percentile | 36.22 | 32.90 |
| Fleet 2.5 km away | 8.61 | 7.99 |
| Harbor approach, worst step | 335.95 | 9.68 |
| Turn repeatedly across the harbor boundary | 167.28 | 3.62 |
| Change shipyard stage | 307.26 | 3.38 |
| Advance a building project | 311.98 | 4.08 |
| Damage a wall | 64.41 | 4.22 |
| Collapse or repair a fort | 272.60 | 9.77 |
| Change harbor colors | 268.08 | 5.61 |
| 118 soldiers on land | 1.61 | 1.25 |

Clock speeds and background load varied substantially. The clearest differences were the initial fleet build and the port updates. Steady-state battle results overlapped between builds. First-frame detailed crew rigs fell from 435 to 34. The positions and duties of the remaining watch are still simulated. The full rig is available on a close view or a muzzle query. Keep **Auto** off when comparing rendering costs.

## Water, visibility and shadows

Each entry below is the median percentage of the original GPU time taken by the new surface. Lower is better. Each camera and size used 96 paired samples across three browser sessions. A sample timed eight consecutive water draws per version, alternating the order and skipping three warmup pairs per session. The two versions use the same context, clock values, fixed camera, flagship, High detail and 4× multisampling. The timer measures the isolated surface with refraction, wakes and hull clipping. It excludes the sky, separate spray particles, other scene objects and the readback. The beach and quay were close to even, with some slower samples.

| View | 960 × 540 | 1280 × 720 | Triangles before | Triangles now |
|---|---:|---:|---:|---:|
| Open water | 82.1% | 86.5% | 60,704 | 12,012 |
| Beside the quay | 97.1% | 97.3% | 60,704 | 11,781 |
| Facing the beach | 98.2% | 97.0% | 60,704 | 13,860 |
| Sailing with a wake | 86.6% | 85.2% | 60,704 | 8,632 |

- The 60-ship Tortuga camera at 960 × 540 with shadows submitted 221 draws and about 637,000 triangles, down from 263 draws and about 805,000. The scene held 47 detailed character rigs instead of 587. These counts describe that view, including the shadow pass.
- Across 48 desktop and portrait views, drawing just the visible water sectors matched drawing the full current mesh. No pixel differed beyond the comparison threshold. The test covers all four water settings, steep overhead views, first person, wakes and heavy weather.
- At 129,024 test points on 96 islands, GPU and CPU breaker heights agreed within 1.5 mm. This checks the formula at individual points. A separate interpolation check places the camera at different distances from the same crests. The High grid’s 95th percentile height error at sampled triangle centers within 12 m was 8.8 mm.
- The sail check compares four GPU poses to separately drawn CPU-deformed canvas and shadows. A 100-frame moving helm check also tracks the visible crew and sail brightness.



## Reproduce the measurements

Use PowerShell at the repository root with the [playtest prerequisites](README.md#reproduce-the-checks). Choose a new worktree path. The baseline is the previous Pirates revision `c6a54ac`. Use the same benchmark source for both revisions. Alternate the order for each scenario.

```powershell
git worktree add --detach ../pirates-before-shores c6a54ac
$game = (Resolve-Path games/pirates).Path
$base = (Resolve-Path ../pirates-before-shores).Path
$old = Join-Path $base 'games/pirates'
foreach ($i in 1..9) {
  $order = if ($i % 2) { $old, $game } else { $game, $old }
  if ($i -le 5) {
    foreach ($distance in 0,2500) {
      foreach ($directory in $order) {
        Write-Output "$directory at $distance m"
        Push-Location $directory
        Get-Content -Raw "$game/battle-scene-bench.mjs" | node --input-type=module - 60 $distance
        Pop-Location
      }
    }
    foreach ($directory in $order) {
      Push-Location $directory
      Get-Content -Raw "$game/island-bench.mjs" | node --input-type=module -
      Pop-Location
    }
  }
  foreach ($directory in $order) {
    node "$game/shore-bench.mjs" $directory
  }
}
```

For the water timings, `PIRATES_BASELINE` points to a checkout containing the earlier sea and hull-clipping modules. The two surfaces alternate in the same WebGL context. The optional `PIRATES_D3D11` flag selects hardware acceleration for this Windows test machine. Omit it on other platforms. Verify the renderer in the output.

```powershell
$env:PIRATES_D3D11 = '1'
$env:PIRATES_BASELINE = $base
foreach ($i in 1..3) {
  foreach ($width in 960,1280) {
    node "$game/review/water-timing.cjs" $width 32
  }
}
Remove-Item Env:PIRATES_BASELINE
$env:PIRATES_ROOT = $base
node "$game/review/harbor.cjs"
Remove-Item Env:PIRATES_ROOT
node "$game/review/checks.cjs" fixture.json coast water-view cloth helm resolution harbor travel chart-size
```

For each water camera, divide each `sea.gpuMs` sample by the corresponding `sea-prior.gpuMs` sample and take the median across the three sessions. When GPU timers are unavailable the arrays are empty. The separate `syncMs` includes a readback and CPU work.

For live battles use one new output file per run and revision. Repeat the pair three times, reversing the order on the second pass. Set `PIRATES_ROOT` for the earlier checkout only. Each file contains one JSON record per encounter. Practice sessions use temporary browser profiles and leave the campaign save untouched.

```powershell
$env:SECONDS = '40'
$env:RUNS = '1'
$env:PIRATES_ROOT = $base
node "$game/review/practice.cjs" old-1.jsonl grandHigh siegeHigh
Remove-Item Env:PIRATES_ROOT
node "$game/review/practice.cjs" new-1.jsonl grandHigh siegeHigh
Remove-Item Env:SECONDS, Env:RUNS, Env:PIRATES_D3D11
```
