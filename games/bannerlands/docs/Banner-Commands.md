# Banner commands

Select soldiers by tapping them, dragging a box with the mouse, or holding and dragging on a touchscreen. Drag open ground to pan and pinch to zoom. Tap a visible enemy with troops selected to focus it. The four field commands are available for any selection, including troops outside a permanent company.

| Command | Tap | Hold the button |
| --- | --- | --- |
| Hold | Form a defensive front at the army's center and face a nearby threat. Soldiers move into place, then brace. | Choose a defensive point or set a facing. |
| Advance | Tap a destination. The army wheels, compresses at narrow crossings and resumes after front-line contact clears. | Change drill, width, ranks, spacing, reserves and discipline. |
| Charge | Move aggressively toward the nearest known enemy. Cancel with Hold or Regroup. | Choose a visible target or destination, preferred target class and pursuit distance. |
| Regroup | Withdraw to the company rally or a friendly castle and recover. | Choose a different temporary regroup point. |

The original Orders drawer, keyboard actions and manual formation tools are still available. Form or Z opens the placement sheet. A manual W advance keeps its original halt-on-contact behavior. Hold a field command to save a named local preset or assign a single-letter shortcut. Clear that shortcut to restore the original action. A locked heading uses world coordinates, with zero degrees along increasing X.

## Quick formations

Select at least two soldiers. On a touchscreen, double-tap open ground and flick on the second touch. The first tap sets the center. Drag toward the direction the soldiers should face, then lift to commit. Slide back to the start of the flick before lifting to cancel. Pinching cancels the gesture too. A single ground tap still moves the selection after a brief wait for the second tap.

The first flick uses **Column**. Open **Form** or press **Z** to pick Line, Block, Column or Wedge. Tap the ground to position the formation. Confirm to reuse that shape on later flicks. The numbers show soldiers across and ranks deep. With 100 soldiers, an automatic block is 10 across by 10 deep, while a column is 8 across by 13 deep with a centered final row of four. A flick can adjust automatic columns and blocks to avoid obstacles while keeping the center and facing fixed. Red crosses mark blocked positions.

Open **More shapes & fine tuning** for Pike Block, Shield Wall, Loose, rotation, facing lock and up to 32 ranks. A manual width overrides automatic sizing. Tap a shape again to restore automatic sizing. Advance uses your selected shape for troops outside companies. A company's saved tactics still apply to banner orders.

## Permanent companies

1. Select troops, open **Companies** and choose **Create company**.
2. Pick a name, standard, commander and initial order. The automatic drill considers nearby threats and the troops' roles. Optional formation settings are remembered with the company.
3. Tap a card or the flag on the field to select its troops. Double-tap to center the camera. Use **Multi** or Shift to combine selections. **All** selects every soldier assigned to a company. Drag the grip or use its arrow keys to reorder cards on this device.
4. Hold the card or use its menu to edit, set a rally, add the current selection or disband. Disbanding releases the troops and preserves their experience. Each house can have up to 32 companies.
5. Enable automatic replacements to redirect newly trained troops of the chosen classes to the banner. The usual costs, training times and supply limits still apply. A nominated castle restricts the recruitment area to nearby posts. Recruits can fill vacant files when they reach the army.

A card tracks current and maximum strength, health, morale, stamina and integrity. Battle losses can leave a standard on the ground. A survivor attempts to recover it. If the ground is inaccessible, the company reissues its standard after ten seconds. Integrity falls when soldiers lose support or face away from their assigned front. Charging and sustained fighting drain stamina. Idle troops rest faster in friendly territory and near castles.

Companies below 15 morale begin a withdrawal and clear the routing state once morale reaches 35. Regroup early to protect veterans. Individual combat experience progresses through Recruit, Trained, Experienced, Veteran, Elite and Royal Guard. Replacement troops start fresh and a company's displayed rank reflects its current members.

Run `node source/tests/banner-companies.mjs` for the simulation and reconnect assertions and `node source/tests/banner-companies-browser.mjs` for touch controls in Playwright. The browser test accepts a Chromium executable path through `BANNERLANDS_BROWSER`.
