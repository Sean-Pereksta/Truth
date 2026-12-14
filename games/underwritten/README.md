# Underwritten

A standalone 3D underwriting game for modern WebGL browsers. McGoofy works for the fictional AsianWide Insurance office in Bangkok. All currency, benefits, underwriting rules, approval thresholds and employer records are training examples. They are not jurisdictional advice or a professional certification.

Serve the directory with an HTTP static server and open index.html. No bundling, accounts, database, API keys or external runtime downloads are required. Run `node --test test.mjs` with Node 22.12+.

## Controls

Tap the task card to walk to the next person. Use the Team directory for any destination. Tap the floor or use the touch stick, arrows or WASD. Drag to rotate. Q and E rotate, Shift runs, Space interacts, F follows the task and M opens the directory. C and N open the calculator and notebook. Escape closes a panel or pauses.

## Progress

Career starts with untimed instruction. Study mode removes deadlines. Finishing six promotions opens unlimited generated files. Each four completed continuing files earns one level. Difficulty scales to six overlapping assignments with a minimum time allowance for outstanding work. Three missed deadlines within five shifts cause dismissal. Retry retains the career and restores time. Use Menu to save, change modes, adjust pace, disable sound or export and import a JSON backup.

Progress uses browser local storage at the active origin. Private browsing, clearing site data, changing browser profiles, or cross-site frame partitioning can leave a player without the same save. Export before changing devices or switching between direct play and an embedded lobby session. Keep backups private. Use fictional data in notes.

## Layout

- world.js, office.js and people.js implement rendering, pathfinding, the open office and character rigs.
- career.js owns assignments, promotion, scoring and timing. early.js, late.js, cases.js and expert.js supply the content.
- main.js, game.css, tools.js, lab.js and glossary.js provide dialogs, notebook, calculator and reference tools. audio.js synthesizes the soundtrack.
- vendor contains Three.js r160, Nunito and Kalam with their respective licenses.

Before publishing changes, check the touch interface at narrow portrait and short landscape sizes. Test career restore with unsubmitted answers and notebook edits and replay the transition from the final promotion to continuing files.
