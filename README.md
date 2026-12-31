# Forgebound

A client-only, dark-fantasy card-crafting prototype built with React, TypeScript, and Vite. The current playable scope is the title screen and the forge; maps, decks, accounts, and a combat screen are intentionally not part of this build. A pure combat effect engine is included for testing and future gameplay.

## Run locally

```sh
npm install
npm run dev
```

The Vite development server shows a **Dev utilities** menu in the Forge for
generating cards, restoring the starter collection, and resetting crafting
materials to 100 each. Standard production builds and their previews hide these
controls. In development, the Forge inventory also has a + button for adding
an unmodified card of the selected base.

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

- `src/game/cardbase.ts` and `src/game/affix.ts` keep card bases and affixes modular; `src/game/catalog.ts` holds crafting operations and starter state.
- `src/game` also contains pure crafting rules and a tested card-play effect engine.
- `src/application` exposes game actions through a repository boundary, ready to be backed by an API later.
- `src/infrastructure/LocalGameRepository.ts` persists the current single-player state in browser storage.
- `src/App.tsx` provides the title screen, while `src/forge.tsx` contains the forge UI; neither calls network endpoints.

Crafting randomness is injectable so engine behavior can be tested deterministically. Browser storage is a local development adapter, not a trusted authority boundary. A future server should own validation, random outcomes, and state updates by using the game/application contracts rather than trusting client-submitted results.

Cards can have up to three crafted modifiers in addition to their built-in effects. Normal cards have none, magic cards have one, and rare cards have two or three; legendary and mythic rarities do not depend on modifier count. Saved cards with more than three modifiers keep their first three.
Craftable affixes have one definition per effect; damage and block modifiers roll from 1 to 3. Existing saved modifiers retain their effects and values.

Incinerate rolls 1–3 base damage and gains 2 damage for each Kindled card in the combat deck, including cards in the hand, draw, discard, and exhaust piles.
