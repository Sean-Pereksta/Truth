# Pirates · Crown of the Tides

## First 3D edition

Serve the repository root over HTTP or HTTPS and open /games/pirates/. The game uses the existing Three.js r160 file at games/stonefall/three.module.js. WebGL 2 is required. No package install or game asset downloads are needed. Classic remains available via classic.html with its own save. The 3D edition uses pirates.meridian.1 in local storage. Save at sea or in port between encounters. Returning to a saved game at a port starts you at the helm.

## First voyage

You begin near Tortuga with 2,200 gold aboard The Meridian. Red Jack is on your starboard side. Open fire with E, or dock immediately with H to trade, add an escort or charter Tortuga for recurring income. The five objectives culminate at Tempest Reach. Free sailing continues afterward.

| Controls | Action |
| --- | --- |
| W / S, A / D | Set sail speed and turn, or walk on deck |
| R, drag, wheel, V | Anchor or sail, look, zoom, switch view |
| Q / E, Space, L | Port / starboard battery, facing volley, next ammunition |
| O, 1–5 | Damage and ammunition orders, battle / sail / repair / board / pumps |
| F, J / U, K | Leave or return to helm, descend / ascend via hatch, climb lookout |
| Hold R below | Patch a nearby breach with timber or pump out water |
| G, B, C | Grapple inside 68 m, cross, claim a weakened ship |
| Space, Q, E, Shift, R, N in melee | Slash, guard or timed parry, fire flintlock, dodge, rally, recall |
| H, M, Tab, P | Dock or approach, sea chart, fleet, pause and audio settings |

Ships can be captured by holding two deck zones and breaking resolve, defeating defenders or grappling a weakened hull. The Dread Admiral must sink. Closing in with a strong hostile can trigger a counterboarding. Bombard a hostile port until its fort falls, dock, then win ashore. Dispatch patrols to deter retaliation. An island governor prioritizes revenue, timber, or fort repair. On the chart choose a post, then assign individual ships or all escorts to trade or patrol. A truce costs 400 gold. Joining a faction changes alliances, port access, resale income and enemies.

## Build notes

The fleet grows by commissioning crewed ships or taking prizes. There is no fixed player fleet cap. Each ship has its own roster count and orders. Nearby ships show a representative watch, with fewer actors and simplified geometry at distance. Capital ships share procedural hull families, fittings and generated materials. First edition uses compartment water levels, cutout damage masks and pooled distant repairs. The watch traverses stairs and patches breaches. Manual deck changes route to the hatch. Docking aligns to the pier and puts the captain ashore.

This first pass uses authored Web Audio arrangements for encounters and peaceful passages with separate boarding and port layers. It has no voice acting. Ports share modular layouts. Fort and governor tiers abstract construction. Separate infirmary, magazine and individual room simulations, fully personalized crew careers, an independent strategic faction economy, and multiplayer are outside this build.

## Checks

Run `node --test games/pirates/voyage.test.mjs` from the repository root in Node 22.12 or later. For a browser smoke test, start a voyage, dock, purchase an escort and trade, walk ashore, return to sea, save and reload. Test ship capture via G and B, and try waterline shot, repair stations and lower gun decks. Large-fleet commands are tested separately from frame rate.