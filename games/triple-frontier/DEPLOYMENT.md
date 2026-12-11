# Publish Triple Frontier multiplayer

Triple Frontier uses anonymous Firebase Authentication and Cloud Firestore on **Magic Servers** (`magic-servers-1ca0c`). Solo play runs locally. The frontend lives in `Truth/games/triple-frontier`; the game tile is in the Magic lobby.

1. Open **Authentication → Sign-in method**, enable **Anonymous**, and save. [Magic Servers sign-in providers](https://console.firebase.google.com/project/magic-servers-1ca0c/authentication/providers)
2. Open the default Firestore database and choose **Rules**. The complete `firestore.rules` beside the game includes the Magic Servers policies for the other games. If the console has additional custom rules, paste only the contents of `firestore.threefronts.rules` inside the existing `match /databases/{database}/documents` block. Otherwise replace the editor contents with the complete file. Click **Publish**. [Magic Servers Firestore rules](https://console.firebase.google.com/project/magic-servers-1ca0c/firestore/rules)
3. In two different browser profiles or on two devices, open the game through the Magic lobby. Select **Multiplayer**, pick different decks, create a room, then join it from the second device. Play a turn and refresh one device to verify resuming. Finish a game to verify rating and badge updates.

The public deck library requires the `threeFrontsDecks` rules and the updated `tfDeck` room validator in the same Triple Frontier block. Publish the full updated Triple Frontier block together so the backend enforces the 36-point budget and two-copy cap on published decks and new match seats. The game signs players in as anonymous guests so they can browse and equip shared decks. Only the publishing user can update a deck. At room creation or join, the seat copies the published card list and name. Existing premade rooms keep their original string deck IDs. The public library uses Firestore’s standard single-field indexes.

A Campaign uses the original room rules for its first 256 committed actions. For longer series, the updated rules let either participant save that completed section to an immutable, members-only history document and keep playing in the same room. Publish the complete rules above to enable this continuation.

Both players replay the same seeded battle. Draft orders stay on the device until commit. A room member inspecting the shared seed and committed orders can reconstruct the other hand. The rules bind each order to its sender and settle both ratings together when both players report the same result or one concedes.

The complete rule file is also tracked in Magic at `game/server-manager/firebase/firestore.rules`. Developers can regenerate the combined file from a current console export and the game's fragment with `node deploy.cjs --merge current.rules merged.rules`.

## Local emulators

From the game folder, developers with Firebase CLI and Java installed can run:

```sh
firebase emulators:start --project magic-servers-1ca0c --config firebase.emulators.json --only auth,firestore
```

Serve this folder locally with `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/index.html?online=1&emulators=1` in two browser profiles. In localhost emulator mode, the game uses Auth on port 9099 and Firestore on port 8080.
