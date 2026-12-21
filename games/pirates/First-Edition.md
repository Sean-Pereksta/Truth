# Pirates · Crown of the Tides

## Run the 3D campaign

Serve the repository root over HTTP or HTTPS and open `/games/pirates/`. The game uses WebGL 2 and the existing Three.js r160 module at `games/stonefall/three.module.js`. The classic game remains available via `classic.html` with its own save.

The 3D campaign uses `pirates.meridian.1` in browser storage. Continue a 32-port voyage to carry its fleet and holdings onto the larger chart. Ports retain their IDs and ships move with the nearest old island. Save at sea or in port between encounters. Returning to a save starts you at the helm.

## First voyage

You start near Tortuga with 2,200 gold aboard The Meridian. Red Jack lies to starboard. Fire with E or get close enough to grapple. To start building a fleet instead, press H to dock at Tortuga. Recruit at the Tavern and order a cutter at the Shipyard. Close the menus to let work advance. From the Governor's office you can buy Tortuga's charter for 900 gold.

The five campaign objectives culminate at Tempest Reach. After defeating the Dread Admiral you can keep sailing and take the remaining islands.

| Controls | Action |
| --- | --- |
| W / S, A / D | Set sail speed and turn, or walk on deck |
| R, drag, wheel, V | Anchor or sail, look, zoom, switch view |
| Q / E, Space, L at the helm | Port / starboard battery, facing volley, next ammunition |
| O, 1–5 | Orders, battle / sail / repair / board / pumps |
| F, J / U, K | Leave or return to helm, walk to hatch and descend / ascend, climb lookout |
| Shift, Space on foot | Sprint, jump onto or over low obstacles |
| Hold R below | Patch a nearby breach with timber or pump out water |
| G, B, C | Grapple inside 68 m, swing aboard once alongside, claim a weakened prize |
| Space, Q, E, Shift, Z, R, N in melee | Slash, guard or parry, fire flintlock, dodge, jump, rally, recall |
| H, M, Tab, P | Dock or approach, sea chart, fleet, pause and audio settings |
| Y, 6 at sea | Steer to the nearest chest, toggle fourfold sailing speed on a safe course |
| X on foot | Draw or stow your musket on the main deck, ashore or in combat |
| Q or right click, E or left click with musket | Toggle aim, fire a shot |

The bottom strip changes at the helm, on deck, at the lookout, below deck, ashore and in combat. It shows keyboard shortcuts or the connected gamepad's buttons. If the browser has not detected a controller yet, press a button. The left stick moves or steers, and the right stick looks. Use D-pad left for the musket, left trigger to aim and right trigger to fire. In menus use the D-pad, bottom face button to select, right face button to close and shoulders to switch tabs. Touch controls omit key labels. Drag the water or sky to look around.

## Read the water

Watch the bottom come into view as deep blue water turns turquoise near shore. The helm shows the shallowest depth under the hull and your ship’s draft near a shoal. Slow down and turn away before the first number falls below the second. Grounding knocks you back and damages the hull. Hitting at speed can open a leak. The deep approach to every pier lies to the south. Use chart navigation to line up for the channel.

## Fight and salvage

Round shot wears down a hull over a sustained exchange. For a decisive hit, use L or Orders to load Heavy, close to about 100 m and fire squarely into the enemy’s side. Angled hits and long-range fire do less damage. Multi-deck captains use heavy shot on every third close broadside. Piercing shot can flood a ship even when most of its hull remains intact. Press 3 to send carpenters and 5 to run the pumps. Oak ribs add 8% of the base hull strength per level. Older saves keep their existing hull percentage.

Aim with the center sight. A musket ball travels from the barrel, so give a moving target a little lead and keep your muzzle clear of masts and rails. The crew needs about four seconds to recover from recoil and reload. An ordinary sailor will usually go down with one direct hit. Officers have more health. Both boarding parties use muskets at range and switch to blades up close. A direct cannon strike can take a fighter out in one hit.

Clear the rails with a rope after grappling. On the weather deck, Space also starts the crossing once winched alongside. Masts, steering gear, guns and hatchways limit your movement. Low obstacles can support a landing. Below deck, follow the aisles to the guns and hull breaches.

Take two zones and break enemy resolve, defeat the defenders or claim a grappled ship with no crew or at most 30% hull. The Dread Admiral must sink. Stronger ships can send boarders onto your deck. Sail over the floating chests after a sinking to collect gold and repair timber. Your escorts can collect them too. Unclaimed cargo disappears after five minutes.

## Rule the islands

Press M to see eight regions with twelve ports each. Select a region and harbor to check its faction, guards, fort, income and range. Set a course or use **Sail ×4** in safe waters. Fast sailing ends near enemies or when the hull needs attention.

- Capture or sink every guard of a hostile port and dock with H for surrender. The fort can still be standing. Alternatively, bombard the fort and win a landing battle.
- Select **Send all escorts** on the chart, or set a fleet post and give individual ships **Siege** orders in the Fleet panel. Once the defenders fall, an escort must reach the port to take it. Victors switch to Patrol.
- Governors focus on trade, timber or fort repair. Hold seven ports for 25% more regional income, or all twelve for 50% more. Watch for raids on exposed holdings.
- Each shipyard builds one ship at a time and holds three orders. Multiple ports can build in parallel. Time advances during play. Hostile yards suspend work until peace. New ships launch with crews and follow your flagship. Reserve sailors reduce the hiring cost, and the Tavern can replenish nearby escorts.
- Four factions negotiate. The Azure Crown watches your guns, the Sun Company your trade, the Crimson League your fleet size and the Emerald Pact your territory. In **Factions**, answer a demand by paying 250 gold for eight minutes of peace, joining the faction when eligible or refusing and going to war. Ignoring the deadline risks war. A five-minute truce costs 400 gold. Membership brings a rival. The Dread Armada refuses treaties.

## Build notes

The twenty hull classes range from a 22 m cutter to the 96 m Dread Flagship. Nineteen can be commissioned. Rig, hull profile, fittings, sail cut and materials vary by class. Each ship tracks its own roster. Nearby decks show a representative watch. Distant ships use simplified models and pooled repair teams. The simulation tracks flooding in compartments and displays openings at impact sites. Ports use modular architecture. The game streams `piratetheme.mp3` in naval engagements and boarding actions. It fades back to the sailing or port score when the fight ends. The Music slider controls both scores. A synthesized combat theme takes over if the recording cannot play.

## Checks

Run `node --test games/pirates/*.test.mjs` from the repository root with Node 22.12 or later. In a browser, start a voyage, commission a cutter, go below twice on The Meridian, return to the helm and save. Reload and verify the order or launched escort. Grapple Red Jack and swing aboard. Try taking Puerto Alba by capturing or sinking its guards, collecting wreckage and docking. The large-fleet test checks command delivery to 300 escorts.
