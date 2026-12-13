# Banner commands

Select soldiers by tapping them, dragging a box with the mouse, or holding and dragging on a touchscreen. Drag open ground to pan and pinch to zoom. Tap a visible enemy with troops selected to focus it. The four field commands are available for any selection, including troops outside a permanent company.

## Form, face and advance

1. Select an army and tap **Form**. On a touchscreen, you can also double-tap open ground and hold the second tap for a quarter of a second.
2. Release, then choose **Shield Wall**, **Assault Column** or **Wedge**. A translucent outline shows the footprint and the gold arrow shows its facing. Coral marks indicate obstructed positions.
3. Tap in the direction the army should face. The soldiers organize around their current center. If that center falls in water or a building, the game looks for nearby clear ground reachable by the largest group.
4. Tap **Advance** to move immediately along that bearing. Tap **Hold** to stop.

| Formation | Use | How it forms |
| --- | --- | --- |
| Shield Wall | Resist frontal attacks and cavalry | Shields lead, pikes support them, riders take the wings and archers stay back. The wall turns and marches slowly. |
| Assault Column | Push forward through a narrow front | Heavy infantry leads deep ranks. A force of 100 stands eight across and 13 deep. |
| Wedge | Lead a fast assault or prepare a charge | Riders take the point. Each rank broadens toward the rear. Protect the exposed flanks. |

Frontage and depth scale with the selection. A quick order can combine several companies while preserving their permanent membership and settings. For best results let the front settle before charging. Support from nearby troops, facing and position in the formation affect its strength.

## Field orders

| Command | Effect |
| --- | --- |
| Hold | Stop an existing formation in place. Loose troops form a defensive front facing a nearby threat. |
| Advance | March forward and wheel toward an enemy group within 30 degrees on either side. Continue straight if no group is ahead. |
| Charge | Break ranks and pursue an enemy. A cohesive wedge gives riders a stronger opening charge. |
| Retreat | Withdraw to the rally point or a friendly castle to recover. |

A turning army slows down. Large formations take longer to wheel, and troops reversing direction turn before stepping off. Ranks narrow at crossings, then reopen. Ranged troops can pause to fire while their escorts close. The front stops in contact and resumes when clear. Any new movement order replaces the advance.

For a specific destination, **W** starts the manual advance. **Z** opens detailed placement. These controls retain the additional historical formations and fine tuning. On a touchscreen, a quick second-tap flick still positions a formation at the first tap. Hold a field command to access tactics and shortcuts.

## Permanent companies

1. Select troops, open **Companies** and choose **Create company**.
2. Pick a name, standard, commander and initial order. The automatic drill considers nearby threats and the troops' roles. Optional formation settings are remembered with the company.
3. Tap a card or the flag on the field to select its troops. Double-tap to center the camera. Use **Multi** or Shift to combine selections. **All** selects every soldier assigned to a company. Drag the grip or use its arrow keys to reorder cards on this device.
4. Hold the card or use its menu to edit, set a rally, add the current selection or disband. Disbanding releases the troops and preserves their experience. Each house can have up to 32 companies.
5. Enable automatic replacements to redirect newly trained troops of the chosen classes to the banner. The usual costs, training times and supply limits still apply. A nominated castle restricts the recruitment area to nearby posts. Recruits can fill vacant files when they reach the army.

A card tracks current and maximum strength, health, morale, stamina and integrity. Battle losses can leave a standard on the ground. A survivor attempts to recover it. If the ground is inaccessible, the company reissues its standard after ten seconds. Integrity falls when soldiers lose support or face away from their assigned front. Charging and sustained fighting drain stamina. Idle troops rest faster in friendly territory and near castles.

Companies below 15 morale begin a withdrawal and clear the routing state once morale reaches 35. Regroup early to protect veterans. Individual combat experience progresses through Recruit, Trained, Experienced, Veteran, Elite and Royal Guard. Replacement troops start fresh and a company's displayed rank reflects its current members.

Run `node source/tests/forward-orders.mjs` for the formation and advance checks, `node source/tests/banner-companies.mjs` for the simulation and reconnect assertions and `node source/tests/banner-companies-browser.mjs` for touch controls in Playwright. The browser test accepts a Chromium executable path through `BANNERLANDS_BROWSER`.
