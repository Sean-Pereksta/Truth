# Triple Frontier

A three-front tactical card game by **Jay Johnson**. Take a deck through the fifteen-operation solo campaign, play a single online Duel, or race another commander to five battle wins in multiplayer Campaign.

[Play Triple Frontier](https://sean-pereksta.github.io/Truth/games/triple-frontier/) · [Cat’N Mice lobby](https://catnmice.com/lobby/lobby.html)

## Play

Select a card, then a front to deploy it. You can undo an order before locking it in. Tap a front to inspect its units. The settings menu includes fullscreen and audio controls. Solo progress is saved in the current browser.

In multiplayer, select one of six premade decks. Choose **Duel** or **Campaign** when creating a room. A friend can join the open room or enter its code. Returning with the same browser profile restores your seat, your deck and your Elo record.

From **Multiplayer → Deckbuilder & library**, build a named 16-card deck from the card collection or a starter deck. Custom starting decks have a 36-point deck-value budget and a maximum of two copies per card. The deckbuilder shows each card’s value (0–6) with a short explanation and the running total. Values primarily reflect the reach, reliability and repeatability of a card’s ability. Players can open and rebalance older public decks. These limits apply when building a starting roster. Campaign reward picks still expand the deck during play. Unfinished edits are saved in the browser. **Publish & equip** adds the deck to the shared library and selects it for your next Duel or Campaign. Search the public library by deck name or the beginning of a word, inspect the roster, then equip it or build a copy. **My decks** lets the original guest profile edit its published decks. Each seat keeps the version it selected when entering the room.

Each multiplayer Campaign battle lasts seven turns. Win five battles to win the series. After each battle that leaves the series open, each player picks one of three different cards to add to their own deck. Both decks are reshuffled for the next battle. A draw gives each player a draft pick and adds no win. Elo is awarded once for the series. Surrendering concedes the whole series.

The 78-card collection includes Field Bunker, which lets you select any number of friendly ground troops at its front and absorb their combined power, and Mortar Shock Troop, which prevents opposing deployments there for the next turn.

## Ranked matches

Both browsers replay the same match and confirm the result before Firestore awards Elo. A surrender awards the win to the other seat. Match documents are restricted to the two players once play starts. The shared shuffle seed makes hidden draws reconstructible by a player inspecting the game data. Ratings use a starting score of 1000 and a K-factor of 32.

## Firebase

Multiplayer uses Firebase Anonymous Authentication and Cloud Firestore on `magic-servers-1ca0c`. See [Firebase setup](DEPLOYMENT.md) for the combined rules and emulator checks.
