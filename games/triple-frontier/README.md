# Triple Frontier

A three-front tactical card game by **Jay Johnson**. Take a deck through the fifteen-operation single-player campaign, or challenge another commander in a seven-turn online match.

[Play Triple Frontier](https://sean-pereksta.github.io/Truth/games/triple-frontier/) · [Cat’N Mice lobby](https://catnmice.com/lobby/lobby.html)

## Play

Select a card, then a front to deploy it. You can undo an order before locking it in. Tap a front to inspect its units. The settings menu includes fullscreen and audio controls. Solo progress is saved in the current browser.

In multiplayer, select one of six premade decks and create a room or join an open table. A room code lets a friend find the same match. Returning with the same browser profile restores your seat and Elo record.

The 78-card collection includes Field Bunker, which can absorb the power of a friendly ground unit at its front, and Mortar Shock Troop, which prevents opposing deployments there for the next turn.

## Ranked matches

Both browsers replay the same match and confirm the result before Firestore awards Elo. A surrender awards the win to the other seat. Match documents are restricted to the two players once play starts. The shared shuffle seed makes hidden draws reconstructible by a player inspecting the game data. Ratings use a starting score of 1000 and a K-factor of 32.

## Firebase

Multiplayer uses Firebase Anonymous Authentication and Cloud Firestore on `magic-servers-1ca0c`. See [Firebase setup](DEPLOYMENT.md) for the combined rules and emulator checks.
