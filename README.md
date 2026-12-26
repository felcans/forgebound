# Forgebound

A client-only, dark-fantasy card-crafting prototype built with React, TypeScript, and Vite. The current playable scope is the title screen and the forge; maps, decks, accounts, and a combat screen are intentionally not part of this build. A pure combat effect engine is included for testing and future gameplay.

## Run locally

```sh
npm install
npm run dev
```

## Checks

```sh
npm test
npm run lint
npm run build
```

## GitHub Pages

Set the repository's Pages source to **GitHub Actions**. Pushes to `main` then
build and deploy the site at `https://felcans.github.io/forgebound/`.

## Architecture

- `src/game/cardbase.ts` and `src/game/affix.ts` keep the 56 card bases and 100 affixes modular; `src/game/catalog.ts` holds crafting operations and starter state.
- `src/game` also contains pure crafting rules and a tested card-play effect engine.
- `src/application` exposes game actions through a repository boundary, ready to be backed by an API later.
- `src/infrastructure/LocalGameRepository.ts` persists the current single-player state in browser storage.
- `src/App.tsx` provides the title screen, while `src/forge.tsx` contains the forge UI; neither calls network endpoints.

Crafting randomness is injectable so engine behavior can be tested deterministically. Browser storage is a local development adapter, not a trusted authority boundary. A future server should own validation, random outcomes, and state updates by using the game/application contracts rather than trusting client-submitted results.
