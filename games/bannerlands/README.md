# Bannerlands · The War of Crowns

Command armies, conquer the grid, and unite the realm in an isometric real-time strategy game.

## Farms and villages

Tap **Manpower** to find nearby farms, whole villages, contested sites or holdings.
Send ground troops into the ring around a windmill for six uncontested seconds.
You keep a farm after moving on. Enemies inside interrupt production. The three
windmills linked by paths to a village square give an additional bonus while
your alliance controls all three. A rival can cut that bonus by disputing one field.

| Source | Manpower per second |
| --- | ---: |
| Each standing castle | 0.22 |
| Each additional City level | 0.05 |
| Each secure farm | 0.18 |
| All three farms in a village | 0.24 extra |

Every allied house earns the full farm income. A starting keep and a complete
village together produce one recruit per second. Houses start with 30 Manpower
and space for 360, above the initial 280 army supply. Tap **Manpower** to see
what contributes to your current limit.

| Source | Manpower capacity |
| --- | ---: |
| Army supply limit | Full limit, including new castles and City upgrades |
| Base reserve | +40 |
| Each standing castle, including the first | +40 |
| Each Town Hall, City, or Defenses upgrade | +20 |
| Each complete village held by your alliance | +60 |

A second castle adds 100 capacity including its 60 supply. Each City upgrade
adds 35 including its 15 supply. A contested field pauses income but retains
storage until it changes hands. Lost capacity immediately removes excess
reserves. Existing troops remain in the field.

Automatic and paid companies use one Manpower per recruit. Event
reinforcements, commander returns, house powers and dragon hatching are exempt.
Supply still limits how many troops can be in the field. Completed companies
retain their training progress while waiting for recruits or supply.

Base training runs at 70% of its previous speed. Each of the first five secure
farms adds seven percentage points. Standard, Epic and Continent maps target
40, 72 and 126 farms respectively. The layout adapts to roads and waterways.

## Command and strategy

Select a banner in the campaign menu to see the full roster. Drag the commander
or use the arrow keys to turn the model. Home restores the starting angle.
Select a troop for stats or compare all houses in the guide.

The Free Folk open with 38 Hide Spearmen, 16 Stone Slingers, 15 Hunter Archers
and their commander. They start with a Spear Camp, Warband Camp and range.
Choose **Build → Spear Camp** or press **Shift+B** to add another for 180 gold.
Each camp trains four Hide Spearmen every 18 seconds at full speed. Paid
spearmen arrive at the camp nearest your rally point. The stronghold also
trains spearmen and can muster them if all camps fall. The Warband Camp trains
slingers and the range trains archers. Watchtowers and Giant Camps round out
their construction options. Wild Muster calls up 20 extra spearmen.

Tap a tower, wall or gate to open its circular commands. A castle's wheel
includes the Town Hall upgrade on the primary keep. Upgrade benefits apply
immediately. The keep combines changes into one building phase after a quiet
spell, with at least 42 seconds between major changes in appearance.

Hard and Warlord opponents scout for exposed castles, consider reserves and
escort siege engines. Winning armies keep pushing through weakened fronts,
hold ruins for restoration and send small parties to secure village bonuses.

## The Age of Sieges

Select troops and tap **Form**, or double-tap open ground and hold the second
tap for a quarter second. Pick **Shield Wall**, **Assault Column** or **Wedge**,
then tap a direction. The force faces that way around its current position.
**Advance** marches ahead and steers toward groups within 30° on either side.
**Hold** stops the march. **Charge** commits to an attack and **Retreat** sends
the force back to safety. Open **Companies** to manage permanent groups.

Tap a friendly keep for **City**, **Defenses**, **Repair**, **Recruit** and
**Rally**. **Works** opens individual wall placement and garrison controls.
City and defense levels progress independently from I through V. City raises
income, supply and local training speed. Defenses strengthen gates, walls and
towers. The first defensive upgrade builds a perimeter where space permits.

Send ground troops to the flags. A first capture pays 75–250 gold and each
secure 10 seconds earns another payment. Allies share the proceeds. Contesting
a flag suspends its income. A rapid recapture pays less until the previous
owner has held it for 60 uncontested seconds. Check the realm panel for perks.
Scenario progress toward reinforcements and victory uses a separate clock.

 Lead a company within 18 tiles
of a visible enemy castle to open **Siege**.

See [Banner commands](docs/Banner-Commands.md) for touch and keyboard controls
and [The Age of Sieges](docs/Age-of-Sieges.md) for settlement and siege rules,
game captures, test results and the release checklist.

## Full-game multiplayer preview

The Windows preview adds **Host Lobby**, **Browse Lobbies**, and **Join by
Invite** to the maintained painted game. Up to **four humans** can command
their assigned houses; bots fill the other participating houses, up to sixteen
where the selected mode permits them. Browser guests join without downloading.
The installer includes the hosting components and creates a Bannerlands desktop
icon and Start menu entry.

Use [Download Bannerlands](download.html) for available Windows and offline builds,
or see [the multiplayer guide](docs/Online-Multiplayer.md) for setup, validation,
measurements and remaining release gates. This is a testing preview: maximum
army campaigns still exceed the measured real-time budget, and separate-location
match completion must be validated before calling the public update complete.

Single-player and the original self-contained offline build remain available.

Each house now fields its own painted hero and physical battle standard. Click
the small portrait and health bar at the top left to select and jump to your
hero, or press F. Selecting a hero exposes a contextual Plant / Retrieve /
Reforge Standard button; J performs the same action. Planting takes 3 seconds
after arrival, pickup takes 2, and damaged or destroyed standards can be refitted
or reforged at an owned keep in 8 seconds. Escape or a replacement order cancels
handling. Shift+J keeps its existing building shortcut.

All sixteen heroes and flags use generated painted raster artwork, including
house heraldry, carrying, interaction, weapon handling, and standalone flag
states. The game selects directional sheets for battle and retains the painted
portrait and fallback art. Combat facing remains independent. See
`docs/Heroes-and-Standards.md` for benefits, controls, and validation.

Press Z to place a formation with chosen width, ranks, position and facing.
Line, Pike Block, Shield Wall, Wedge and Loose presets support a visible facing
lock. For a manual advance, press W and choose a point on the battlefield. The ranks
turn toward it and halt at the point or when the front melee rank makes contact.
A releases troops to charge independently. A plain
right-click moves immediately; right-drag chooses the final front. D opens
Move & Face, Shift+D faces in place, H holds/braces, and V retreats.
With a force selected on desktop, Shift+1 selects its infantry, Shift+2 its
archers, Shift+3 its cavalry, and Shift+4 restores the whole force. An open
Muster or Council panel retains its numbered action shortcuts.

Stark Winter Pikemen and Tyrell Thornwall Pikemen replace their additional
Shield Bearers. Painted troop actions keep the original screen-right artwork
and horizontal mirror, while equipment uses precise logical facing. Pike
interception requires physical contact and settling; shields protect their
guarded front and remain vulnerable from behind. All four crossbow regiments
have powerful bolts and distinct stationary reload actions. Moving preserves
completed loading stages. See `docs/Troop-Formation-Combat-Overhaul.md` for
controls, equipment values, artwork contracts and validation commands.

Attacks on expanding troops now trigger local defense within aggro range while
distant troops continue their orders. Defenders pursue only locally and resume
expansion automatically. A / Break & charge considers both known enemy troops
and buildings by distance. Right-click a visible enemy building to focus attacks
on it until it becomes invalid or you issue another order.

Movement orders remain active when a right-click also closes a command panel,
and a right-drag that returns to its starting point still issues a Move order.
Large batches of destinations now preserve unfinished route searches instead
of repeatedly replacing them. Sparse collision-grid rebuilds and cached
territory artwork reduce work on large maps. See
`docs/Troop-Orders-and-Performance.txt` for details and validation.

On desktop the minimap is always visible in the battlefield corner; on touch
screens it opens and closes using Map. Minimap navigation preserves the current panel. Buttons and
selected panel titles show opening shortcuts: Build (B), Muster (U), Orders (O),
Map (M), and Council (C). The map refreshes at a bounded six times per second.

The Battlefield Visuals update adds contact-timed attacks and reloads, blended
terrain transitions, small floating house-selection crests, and painted bridge
sidewalls. Cached scenery, lighter distant effects, and fewer repeated army
scans reduce avoidable drawing work. See `docs/Battlefield-Visuals.txt`.

The House Reinforcements update adds Stormbreakers with physical hammer knockback,
Saltwind Axethrowers, Tollhouse Crossbows, forest-fast Crannog Spearhands, and
long-reach Horn Hill Halberdiers. Martell replaces catapults with Sun Horse Archers
while keeping Lance Champions. Every new troop has a dedicated training building
and an eight-frame painted sprite sheet. Existing house weaknesses remain.
See `docs/House-Reinforcements.txt` for recruitment, combat and control details.

The Kings and Battlefields update adds cosmetic faction-colored casualties
that fade over two minutes, plus three landscapes: Twin Lakes, Mountain Crown
and Four Rivers. Defend the King pits four armies against each other with one
irreplaceable king each and recurring central flags that award reinforcements.
Crown Control rewards 120 seconds of central control; Blitz Flags is a faster
three-capture campaign. See `docs/Kings-and-Battlefields.txt` for the rules.

Ruined castles are major campaign objectives: Standard maps have 3 neutral ruins,
Epic maps 5 and Continent maps 6. Hold a ruin with 90% local troop dominance for
60 seconds to restore it. Contested or empty rings pause saved capture progress.
Every house starts with 280 troop capacity and one castle. Each additional held
castle adds 60. Each City level above I adds 15 more supply.
Territory still provides income and structure slots. Restoring a castle also
immediately claims passable land within 8 tiles. Destroyed castles
become neutral ruins again. A faction survives while it has at least one castle,
and its home moves to a surviving castle if the original capital falls.

Bolton and Hightower can build dedicated siege yards for long-range trebuchets.
Select a player-controlled trebuchet and choose **Set up** (10 seconds), or
right-click a destination and **Shift-click Set up** to deploy on arrival.
Group orders leave a committed engine alone. **Take down** cancels a queued
deployment or packs a setting-up/deployed engine in 5 seconds.
Free Folk Giant Camps muster one giant with splash damage and knockback at a
time. Paid and automatic giants share a minimum 130-second cooldown at each
camp. Tully Sharpshooter Lodges train marksmen with longer
range and slower attacks than archers. Build these facilities with Shift+J and
recruit the extra regiment with U, Shift+6. Rival armies use the same facilities,
seek ruins, hold capture companies in place, and defend their castle network.

The new painted PNG sprite sheets, castle states and four production buildings
live in `assets/conquest/`; that folder also records their generation prompts.

The Lands Update adds Crownlands, Riverlands, Highland Marches, Shattered Coast,
and Kingsroad, alongside the original Open Realm. Rivers, five-lane bridges,
mountain passes, shallow fords, and roads change both army routes and lord strategy.
Choose a landscape in the campaign menu; the preview shows its actual geography.
See `docs/Lands-Update.txt` for movement rules and map details.

The performance edition reduces route-planning stalls, caches strategic scenery,
and limits capture checks to affected ground. House selection now uses sixteen
painted heraldic emblems. See `docs/Performance-Update.txt` for details.

The campaign menu keeps all sixteen houses, a selected-house profile, landscape
preview, and campaign settings on one desktop screen. Smaller screens use House
and Campaign tabs with the start and resume actions always available. House
details opens the full bonuses, weaknesses, and power guide.

Right-drag formation orders now set a destination and facing, including slower
backward marches. Frey spears and Bolton pikes anchor frontal defenses, while
rear cavalry charges retain momentum and hit harder. Mountains block direct
fire, woods give missile cover and hills extend archer range. Troop-type
shortcuts, nine command groups and letter-based building shortcuts are listed
in `docs/Combat-Update.txt`.

Lannister trains Shield Bearers at the Gilded Guard Hall. Mormont, Martell and
Arryn can train Lance Champions at their mounted academies. River Rangers
and Ironborn Reavers move 10% faster.

Targaryen's Dragonspire hatches one dragon per army. Hatching takes 120 seconds
and requires 50 free supply at the moment the dragon emerges. A completed egg
waits if the army is full. Incubation restarts after the living dragon dies.
The dragon breathes fire across a group of enemies and leaves burning ground.
The Dragonfire Foundry still trains Dragonfire Acolytes independently.

Select a production building to see the time until its next unit or company.
Green means the next spawn is ready and waiting for enough free supply.

Lance Champions now have 400 base health and 18 base damage. Their charge remains
their strongest strike. Move orders improve disengagement with 30% extra speed,
faster turns and less crowd drag. Crowds still slow champions, but they escape more easily than ordinary cavalry. Retreat (V) returns champions to their
training facility’s rally, then their army rally or keep if needed. Rival
champions withdraw and regroup between successful charges.

Fog of war is an optional campaign setting. It shades visible terrain, hides
unseen enemy armies and preserves last-seen buildings. Allied sight is shared;
enemy commanders use the same information limits. Watchtowers reveal 12, 15
and 18 tiles by level. Cavalry Patrol (N) continuously scouts owned borders.
Left-drag selects troops; right-drag always sets destination and facing.
See docs/Fog-and-Scouting.txt for the complete rules.

Idle soldiers and cavalry patrols now engage nearby visible enemies, with
bounded pursuit and a return to their post or patrol. Capture companies fight
for contested ruins and flags. Explicit orders keep priority; ordinary Move
orders release automatic engagement after arrival, while facing orders and
Hold preserve the line. Fog of War is highlighted in the campaign menu with
clear On/Off choices and visible guidance.

The playable web entry is `index.html`. The current editable JavaScript, CSS, and artwork are beside it. Serve this folder over HTTP; opening the split-module entry directly with `file://` is unsupported.

The top strip shows gold and income, troop supply, territory, hero health and
the current objective. Click the hero to find them, or the objective for the
realm panel. The bottom command bar opens Build, Muster, Orders, Map and Council.
On touch, Map toggles the minimap and its Map details button opens the drawer.
Tap Advance to march forward. Use Advance to point in Orders for a specific
destination. Tap the selected count above More on phones to find the formation
or view additional orders. The top chevron folds resources and, on portrait
phones with troops selected, hides the lower navigation strip. A loss alert
with a location marker takes you to the affected area.

The painted command bar
shows shortcuts on desktop. On a horizontal phone it sits under the right
thumb, with six orders in a single row at the lower left. Open Orders to see
the formation status and troop roster, or More to find the selected army.
Chrome touch emulation covered 320×740, 390×844, 667×375, 740×320, 844×390
and 1536×688. The three landscape phone sizes used 32-pixel side insets and
an 8-pixel bottom inset. Drawer dismissal, 44-pixel command targets, minimap
toggling, pan, pinch and issuing an order on the exposed field passed.

Drag to pan, pinch to zoom, hold briefly and drag to box-select, or double-tap a
troop to select all living troops of that exact type. With troops selected, tap
ground to move or a visible enemy to target it. Charge and More buttons
appear at bottom left. More includes nearby expansion, cavalry patrol and the
selected hero's flag action. More orders retains formations, groups, rallies and
all advanced controls. Construction and rally targeting keep drag-to-pan
available. Desktop controls are unchanged.

- Local preview: `npm start` (http://127.0.0.1:4173).
- Syntax checks: `npm run check`.
- Gameplay regression checks: `npm test`.
- Optional mobile browser checks: `npm run test:mobile` with Playwright and Chromium available.
- Repeatable large-army simulation benchmark: `npm run benchmark`.
- Crowded battlefield rendering in Chromium: `npm run benchmark:crowd-browser`.
- Multiplayer guest interpolation with 4,480 moving troops: `npm run benchmark:presentation`.
- Optional native graphics checks: `npm run test:render` and `npm run benchmark:render`
  with `@napi-rs/canvas` installed or `LANDS_CANVAS_MODULE` pointing to it.
- Build a standalone offline copy: `node source/build-standalone.mjs <output-directory>`.

Controls, house details, and update guides are in `docs/`. The game was originally imported from the supplied Bannerlands folder; historical `Original/` backups and preview images are excluded. The source and artwork beside the web entry are the maintained version.

Rival commanders now separate strategic threat, invasion opportunity, immediate
danger and campaign risk. Their current role adapts to objectives, visible danger,
scouting and losses, with commitment periods for workable orders. Hard and Warlord
make better use of the same information and resources. See
`docs/Living-Rivals-and-Performance.md` for behavior, validation and measurements.

Each troop and house hero has a separate painted battlefield sheet in
`assets/directions/`. Its eight rows run clockwise from screen right.
Each row shares a ground anchor across movement, attacks and recovery.
