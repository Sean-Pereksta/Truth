# Stonefall

[Play](https://sean-pereksta.github.io/Truth/games/stonefall/) · [Private rooms](https://sean-pereksta.github.io/Truth/games/stonefall/?online=1) · [Cat’N Mice](https://www.catnmice.com/lobby/lobby.html)

Fight in Sunspire Citadel or Tyrian Harbor. Choose a mode, set the number of fighters and bot difficulty, then start. Select a saved loadout from Play or open Loadouts to customize one. Career saves your results, best streak and XP in this browser.

| Mode | Win condition |
| --- | --- |
| Team Deathmatch | Reach 30 eliminations as a team. |
| Deathmatch | Reach 15 eliminations individually. |
| Gun Game | Earn one elimination with each of six weapons in order, ending with the war club. |
| King of the Hill | Accumulate 90 seconds of uncontested control of the central ring. |

Rounds last up to five minutes. Teal marks allies and red marks opponents. A gold marker indicates temporary spawn protection.

## Loadouts

Choose any of the six presets, then select **Customize**. Select Stone, Sling or Club, tap the item name to choose a variant and use the star to pick the starter. Each slot keeps its own rune and charm when switching variants. The picker shows the resulting stats for each option. The perk affects movement or recovery across all three slots.

The pencil renames the current loadout. Restore preset resets only that loadout. Changes save in this browser when local storage is available. The pause menu lets you queue another saved loadout for the next respawn in Team Deathmatch, Deathmatch and King of the Hill. Gun Game gives all players the same six stages with no attachments or perks.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD, Shift to sprint | Drag on the left. Push all the way forward to sprint. |
| Look | Mouse or arrow keys | Drag on the right. |
| Attack | Left mouse or F | Hold the attack button. Slide to adjust aim. |
| Focus | Hold right mouse or E | Toggle the crosshair button. |
| Switch gear | 1–3, wheel or Q | Tap the weapon name. |
| Jump | Space | Double chevron button |
| Scores | Tab | List button |
| Pause | Esc or P | Pause button |

Aiming is manual on desktop and touch. Focus narrows the field of view and slows movement. Click inside the arena to recapture the pointer. If pointer lock is unavailable, drag to look. Gun Game advances equipment automatically.

## Private matches

Everyone should reload the game after the loadout update so room versions match. Choose Friends and share the six-character room code with up to seven guests. The host starts the round. Team slots alternate in join order. Bots fill open positions, and the host runs the authoritative simulation. Keep the host tab active throughout the match. The pause menu leaves online play running. Return to the lobby between rounds to invite more players.

Private matches load [PeerJS 1.5.5](https://github.com/peers/peerjs/tree/v1.5.5) from jsDelivr on demand and use PeerServer Cloud for signaling. Join people you trust. WebRTC connects devices directly and can disclose network addresses to peers. Restrictive networks can prevent connections. Rooms end when the host leaves. Solo games require no signaling or account.

## Development

Serve this directory on localhost with `python -m http.server 8000`. No build or package installation is needed. Use a modern WebGL browser. Run the loadout, simulation, room and synchronization tests with `node --test *.test.mjs` on Node 22.12 or newer. Room tests simulate the peer transport locally.

- `maps.js`, `world.js` and `figures.js` generate scenery, materials, rigged characters and first-person models.
- `loadouts.js` defines presets, modifiers and saved selections. `armory.js` and `armory.css` handle loadout selection and customization.
- `match.js` owns navigation, collisions, combat, respawns and scoring. The simulation runs at 60 steps per second.
- `party.js` and `sync.js` handle invitations, input validation and host snapshots. The guest view interpolates between updates.
- `main.js` coordinates the menu, controls, rendering, HUD and synthesized audio.
- The Magic catalog entry lives in `lobby/lobby.html` and its tile in `lobby/assets/game-tiles/stonefall.webp`.

Three.js r160 is distributed under [MIT](THREE-LICENSE.txt). [Cinzel](cinzel-OFL.txt) and [Barlow Condensed](barlowcondensed-OFL.txt) use the SIL Open Font License.
