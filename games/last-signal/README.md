# Last Signal

Last Signal is a first-person survival arena for 24 contestants. Play solo in a browser or on Windows, or join a hosted match with up to eight human players. Bots fill the remaining places.

## Play on Windows

Download [Last-Signal-Windows-x64.zip](https://github.com/Sean-Pereksta/Truth/releases/download/last-signal-windows/Last-Signal-Windows-x64.zip), extract the entire folder and run **Last Signal.exe**. **Play Arena** starts a solo match.

In the Catnmice mini launcher on Windows, install **Last Signal** and choose **Host Lobby**, or start the game and choose **Multiplayer**. Sharing a room opens a Cloudflare tunnel from the host’s PC. The host copies the invite, keeps the game running and starts the round after guests ready up. Windows guests can paste the invite into **Multiplayer → Join with an invite**.

## Play in a browser

Open [Last Signal in your browser](https://sean-pereksta.github.io/Truth/games/last-signal/). Choose **Single-player** for a local match against 23 bots, or browse public rooms and join by invite. You can also open the host's invite directly. Enter a name and select **Ready** in the room lobby. Browser and Windows players share the same online match and eight-player limit. Hosts open rooms from the Windows game.

**Keyboard and mouse:** Click the arena to capture the mouse. Move with WASD, attack with left click, guard with right click, and interact with E. I, C and B open the pack, crafting and building. Escape releases the mouse.

**Touch controls** use the left thumb to move and the right side to look. Tap the equipped item to cycle gear or hold it to pick a specific item. Use Pack for inventory and crafting. Control settings let you adjust sensitivity and button opacity or mirror the layout.

## Building on the move

Tap **Build** to bring up the last available piece or double-tap for a wall. The construction strip takes the place of combat actions. Tap a piece, aim the translucent outline and hold **Place** while moving or turning. Each valid position gets one structure. A blocked position costs nothing. Use **Rotate** to change direction and **All** to see the full catalog. Tap **Exit** or the equipped item to return to combat.

All five arenas support 11 blueprints. Browser solo has 20 individual pieces. Windows and hosted matches have 16, with two ramps for tower access. Update the host and guests together to play Blackwater Marsh and The Shattered Coast.

## Climbing and survival

Move toward a low obstacle or reachable ledge and press **Jump**. The game checks landing space and headroom before lifting the player. In browser solo, crouch during a high grab to hang, move sideways to find a landing and press Jump again to pull up. Back away to drop. If a rock or structure overlaps a contestant, the game looks for clear footing.

Plan a fresh water stop and a meal before committing to a long build. Sprinting drains both reserves faster. Heat increases water demand and cold increases food demand. Each shortage slows movement and stamina recovery, then costs health after a short grace period at empty. A steady supply of one resource cannot make up for losing the other. Windows and hosted matches use a slower drain to suit their longer rounds.

In browser solo, cooked meals slow hunger for 30 seconds. Rain collectors store water over time, and coastal players need a spring or stored water to drink. The mobile display offers **Eat** and **Drink** when levels drop and supplies are available.

## Graphics and animation

The browser renderer draws moving foliage, shoreline reflections, weathered stone and wood, and layered skylines for each arena. Directional shadows use a camera-centered depth map with a limited refresh rate. **Performance** keeps the contact shadows and reduces decorative vegetation. **Balanced**, **High** and **Ultra** progressively increase shadow resolution and nearby detail. These options leave collision, resource locations and player visibility unchanged.

The Field Bow, Whisperstring and Stormcaller animate through draw, hold and release. The hand follows the string as the limbs flex. A cancelled draw returns to rest without a shot animation. Native Windows also has animated bows, ground cover, surface detail and water highlights.

## Arena equipment

Swords and round shields are available at the Cornucopia and in the crafting menu. Carry a shield with a spear or sword and hold right click (Guard) to raise it. Attacks that pass beside, above or below the shield can still hit you.

One in three rounds rolls a crossbow at a field supply site away from the Cornucopia. It comes with four bolts. Equip it to start loading. A bolt flies farther than a bow shot, and the next shot takes four seconds to reload. Switching weapons interrupts an unfinished reload.

## Build from source

On Windows, run `.\Build-Windows.ps1` from this folder. The script unpacks the original assets and hosting components into `build/windows`, includes the browser client and compiles the checked-in C# using the .NET Framework 4.x x64 compiler.
