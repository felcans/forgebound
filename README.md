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

Card bases define damage, block, and utility ranges rather than fixed values. Ordinary nonzero damage and block range from three below to three above the old value (minimum 1); zero stays zero. Most base utility effects roll from 1 to 2; Engulf rolls 3 to 5. New cards, including starter cards, roll their base values within those ranges; every successful crafting operation rerolls them. Existing saved cards retain their previous base values where possible.

Incinerate rolls 1–3 base damage and gains 2 damage for each Kindled card in the combat deck, including cards in the hand, draw, discard, and exhaust piles. While Incinerate is held or selected, contributing cards in the hand glow orange.

Engulf adds its rolled burn to each living enemy that was already burning, up to the cap of 999 burn.
Ignite costs 2 energy and immediately deals each burning enemy's burn as damage, ignoring block, then removes that burn.

Maps begin with a copy of the selected saved deck. After every victory, choose one of three cards for that run; neither rewards nor changes to the run deck are saved to the collection or deck. Reward rarity chances are 65% normal, 25% magic, 8% rare, 1.5% legendary, and 0.5% mythic. Legendary and mythic rewards currently use ordinary bases and modifiers without unique effects.

Enemies follow their existing move cycles, rolling each move's damage or block within its listed range when the move starts. A guarding move grants block immediately at the start of that turn instead of attacking; any remaining enemy block expires at the end of the turn.

## Combat animations

Successful fire Spell plays use the shared combat animation coordinator. Gameplay
resolves immediately; the enemy display catches up at impact, while card and
turn input briefly wait for the projectile. Reduced motion skips the effect,
and missing targets or graphics failures fall back to the committed result.

To add an effect, implement the `CombatEffect` factory and register it in
`COMBAT_EFFECTS` in `src/features/combat/animation/CombatAnimationCoordinator.ts`.
Select it in `createCardPlayAnimation` in `combatAnimation.ts`, using the
validated action and appropriate target types. Non-enemy effects may also
need an element with `data-animation-target="<type>:<id>"`; enemy anchors use
their existing `data-enemy-target` IDs. The request contract supports multiple
targets and non-projectile effects, although only enemy-targeted fire Spells
currently have a visual rule. Effects own and dispose their Three.js resources.
They run in the existing renderer's frame loop, projected from viewport anchors
onto a camera-facing plane and composited over the DOM interface.
