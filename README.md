# Forgebound

A client-only, dark-fantasy card-crafting prototype built with React, TypeScript, and Vite. The current playable scope is the title screen and the forge; maps, decks, accounts, and combat are intentionally not part of this build.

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

## Architecture

- `src/game` contains data-driven card definitions and pure crafting rules.
- `src/application` exposes game actions through a repository boundary, ready to be backed by an API later.
- `src/infrastructure/LocalGameRepository.ts` persists the current single-player state in browser storage.
- `src/App.tsx` provides the title screen and forge UI; it does not call network endpoints.

Crafting randomness is injectable so engine behavior can be tested deterministically. Browser storage is a local development adapter, not a trusted authority boundary. A future server should own validation, random outcomes, and state updates by using the game/application contracts rather than trusting client-submitted results.
