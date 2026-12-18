# FORGEBOUND
## Game Design Document & Technical Implementation Plan

**Document version:** 0.1  
**Genre:** Persistent deckbuilding / crafting RPG / turn-based combat  
**Platform:** Web browser (desktop-first)  
**Game mode:** Single-player  
**Visual direction:** Dark fantasy  
**Development approach:** TypeScript, AI-assisted development

---

# PART I — GAME DESIGN

## 1. Game Vision

FORGEBOUND is a persistent, crafting-driven deckbuilding game that combines tactical card combat with deep randomized itemization.

The player builds a collection of cards, card bases, and crafting materials. These resources are acquired through map encounters and used to develop increasingly powerful decks.

Unlike traditional roguelike deckbuilders, the player's collection persists between runs.

The primary gameplay experience revolves around:

1. Building a deck from an account-wide collection.
2. Selecting a map and its difficulty.
3. Fighting through a sequence of tactical encounters.
4. Collecting cards, bases, and crafting materials.
5. Returning to the forge to improve the collection.
6. Creating stronger decks to tackle more difficult maps.

### Core design pillars

**Crafting depth**
- Cards have individual identities and randomized affixes.
- Crafting currencies have distinct functions.
- Players can pursue specific card improvements.
- Rare and unique combinations create exciting discoveries.

**Strategic combat**
- Turn-based card combat.
- Energy management.
- Enemy intentions.
- Elemental and status-effect synergies.
- Deck specialization.

**Persistent progression**
- Account-wide card inventory.
- Persistent crafting materials.
- Multiple saved decks.
- Unlockable maps and crafting systems.
- Long-term collection development.

**Rewarding exploration**
- Different map types.
- Variable encounters.
- Bosses and elite enemies.
- Reward tiers and difficulty modifiers.

## 2. Primary Gameplay Loop

The primary gameplay loop is:

1. Enter the collection.
2. Build or modify a deck.
3. Select a map.
4. Complete combat encounters.
5. Defeat the map boss.
6. Collect rewards.
7. Return to the collection and forge.
8. Improve cards and experiment with builds.
9. Attempt more challenging maps.

## 3. Persistent Account System

Each account maintains its own persistent collection.

### Account inventory

The inventory contains:

- Finished cards.
- Uncrafted card bases.
- Crafting currencies.
- Special crafting materials.
- Unique cards.
- Unlocked content.

Cards and materials remain available after completing or failing a map.

### Deck management

Players can create multiple decks from their collection.

Each deck contains references to specific card instances owned by the account.

A deck cannot contain cards the player does not own.

Initial proposed deck rules:

- 20-card minimum.
- 30-card maximum.
- Up to two copies of a standard card.
- Unique cards limited to one copy.
- Deck size and duplicate rules can be adjusted through balance testing.

Cards are not consumed when played during combat.

### Between-map persistence

The following persist:

- Card collection.
- Card affixes.
- Card quality.
- Crafting materials.
- Currency balances.
- Saved decks.
- Map progression.
- Unlocks.

The following reset when entering a new map:

- Player health.
- Energy.
- Hand and draw pile.
- Enemy state.
- Temporary buffs.
- Combat-specific resources.

## 4. Card Itemization

Cards consist of a base item and optional modifiers.

### Card bases

A base defines:
- Name.
- Card category.
- Elemental affinity.
- Base damage or defense.
- Energy cost.
- Base mechanics.
- Compatible affix tags.
- Item level.

### Card rarity

| Rarity | Properties |
|---|---|
| Normal | No randomized affixes |
| Magic | Limited prefixes and suffixes |
| Rare | Multiple prefixes and suffixes |
| Unique | Fixed, special mechanics |

### Affix system

Affixes are divided into prefixes and suffixes.

Proposed limits:

- Normal: 0 affixes.
- Magic: 1 prefix and 1 suffix maximum.
- Rare: 3 prefixes and 3 suffixes maximum.
- Unique: Individually defined mechanics.

Affixes can modify:
- Damage.
- Block.
- Energy cost.
- Draw effects.
- Status effects.
- Elemental damage.
- Summon behavior.
- Conditional effects.
- Event-triggered effects.

### Item levels

Every card base has an item level.

Item level controls which affix tiers can appear.

Higher-level maps provide opportunities to acquire higher-level bases and cards.

### Finished card drops

Some cards drop already crafted.

These can be Normal, Magic, Rare, or Unique.

Other rewards are uncrafted bases that players can modify themselves.

This creates two complementary acquisition paths: finding something powerful and creating something powerful.

## 5. Crafting System

The forge is one of the primary interfaces in the game.

### Initial crafting operations

| Operation | Function |
|---|---|
| Transmute | Upgrade Normal to Magic |
| Augment | Add an affix to Magic |
| Regal | Upgrade Magic to Rare |
| Exalt | Add an affix to Rare |
| Chaos | Replace Rare affixes |
| Divine | Reroll numerical affix values |
| Annul | Remove a random affix |

These are working design names. Final commercial terminology should be original.

### Advanced crafting

Potential later systems:

- Corruption.
- Essence crafting.
- Affix protection.
- Imprinting.
- Fossil crafting.
- Guaranteed modifier crafting.
- Special influence modifiers.

### Crafting rules

All crafting actions must be validated by the game engine.

The player must own the required currency.

The target card must meet the crafting operation's requirements.

Currency consumption and card modification must happen atomically.

Crafting outcomes are generated server-side.

The game should display possible affix pools and applicable restrictions before committing an operation.

## 6. Combat System

Combat uses a turn-based card battle structure.

### Initial combat rules

- Player begins with 3 energy per turn.
- Player draws 5 cards at the beginning of a turn.
- Cards have individual energy costs.
- Players can play cards in any valid order.
- Enemies display their intentions.
- Ending a turn triggers enemy actions.
- Discarded cards return to the draw pile when appropriate.
- Exhausted cards leave the combat deck for the remainder of the encounter.

### Card categories

1. Attack.
2. Defense.
3. Spell.
4. Summon.
5. Utility.

### Elemental identities

| Element | Gameplay identity |
|---|---|
| Fire | Damage over time and ignition |
| Poison | Stacking damage and amplification |
| Lightning | Burst damage and chaining |
| Ice | Control and freezing |
| Physical | Direct damage and bleeding |
| Beast | Summons and creature synergies |

### Status effects

Initial status effects:

- Burn.
- Poison.
- Bleed.
- Freeze.
- Vulnerability.
- Weakness.
- Block.
- Regeneration.

### Card synergy

Affixes can trigger from combat events.

Example:

A card with an affix that increases damage against poisoned enemies can interact with another card that applies poison.

The engine must support event-driven effects rather than hardcoding individual card combinations.

## 7. Maps and Encounters

Maps are the primary gameplay activity.

Unlike a traditional Slay the Spire run, maps are repeatable content that players select using their persistent collection.

### Map selection

Each map defines:

- Map level.
- Difficulty tier.
- Enemy pool.
- Boss pool.
- Encounter count.
- Reward table.
- Possible map modifiers.
- Environmental theme.

### Map structure

A map consists of several encounters followed by a boss.

Proposed structure:

- 3–5 normal encounters.
- 0–2 elite encounters.
- 1 boss encounter.

The exact encounter sequence can be generated using the map definition and its random seed.

### Map modifiers

Maps can have additional modifiers.

Examples:

- Enemies deal increased damage.
- Enemies have additional health.
- Enemies apply poison on hit.
- Elite enemies appear more frequently.
- Increased crafting currency rewards.
- Increased chance of higher-level card bases.

Modifiers should provide additional difficulty and rewards.

### Map tiers

Maps should have progressive difficulty tiers.

Higher tiers unlock:
- Stronger enemies.
- Higher-level bases.
- Better affix opportunities.
- More valuable crafting currencies.
- Additional boss mechanics.

### Map completion

Completing the boss marks the map as completed.

The player receives accumulated rewards and returns to their collection.

On defeat, the player keeps previously acquired persistent rewards only if those rewards were already committed to the account. Unclaimed map rewards are lost.

## 8. Rewards and Economy

Rewards are fundamental to the progression system.

### Reward categories

- Finished cards.
- Card bases.
- Crafting currencies.
- Special crafting materials.
- Unique cards.
- Map items.

### Reward generation

Rewards are determined by:
- Map level.
- Encounter type.
- Enemy difficulty.
- Boss rewards.
- Map modifiers.
- Reward rarity settings.

### Economy principles

Crafting currencies should have meaningful scarcity.

Basic currencies should be relatively common.

Powerful currencies should be considerably rarer.

Players should regularly make decisions between:
- Spending currency now.
- Saving currency for a better card.
- Crafting a new base.
- Improving an existing card.

## 9. Progression

The game has two progression systems.

### Collection progression

The account gradually accumulates:
- More card bases.
- Better crafted cards.
- More currencies.
- Additional deck options.
- Unique cards.

### Map progression

Players unlock increasingly difficult maps.

Progression can be tied to:
- Completing specific bosses.
- Reaching certain map tiers.
- Completing map challenges.
- Unlocking crafting milestones.

Future systems can include an Atlas-style progression tree, specialized crafting stations, and permanent account unlocks.

## 10. Visual Direction

The visual direction is dark fantasy.

Art direction:
- Gothic environments.
- Ancient ruins.
- Dark medieval architecture.
- Magical crafting effects.
- Muted backgrounds.
- Strong elemental color accents.
- Detailed collectible card artwork.

Cards should visually communicate their rarity and elemental identity.

The forge should feel like an important physical location rather than a generic inventory menu.

The UI should prioritize readability and information density.

---

# PART II — TECHNICAL IMPLEMENTATION

## 11. Technology Stack

### Frontend

- React.
- TypeScript.
- Vite.
- Zustand.
- Tailwind CSS.
- Motion for animations.
- PixiJS for optional advanced visual effects.

### Backend

- Node.js.
- TypeScript.
- Fastify.
- PostgreSQL.
- Drizzle ORM.
- Zod for request and data validation.

### Infrastructure

- Managed authentication.
- PostgreSQL hosting.
- Vercel or Cloudflare Pages for frontend hosting.
- Backend hosting through a managed Node.js platform.
- Object storage and CDN for artwork.

### Testing

- Vitest.
- Playwright.
- TypeScript strict mode.

## 12. Application Architecture

Separate the application into four main layers.

### Presentation layer

React components.

Responsible for:
- Displaying cards.
- Inventory interactions.
- Forge interface.
- Combat presentation.
- Map selection.
- Animations.

### Client application layer

Responsible for:
- API requests.
- UI state.
- Local presentation state.
- Input validation for usability.
- Rendering server responses.

### Game engine layer

Responsible for:
- Card resolution.
- Affix calculations.
- Combat simulation.
- Crafting.
- RNG.
- Reward generation.
- Map generation.
- Game rules.

This layer runs on the trusted server.

### Persistence layer

Responsible for:
- Account data.
- Card instances.
- Crafting materials.
- Decks.
- Maps.
- Run sessions.
- Transactions.
- Progression.

## 13. Backend Game Engine

The game engine should be independent of Fastify and React.

It should be a standalone TypeScript package.

Suggested package:

`packages/game-engine`

Modules:

- Cards.
- Affixes.
- Crafting.
- Combat.
- Effects.
- Enemies.
- Maps.
- Rewards.
- RNG.
- Validation.

All game rules should be implemented here.

The API should call the game engine and persist the resulting state.

This architecture allows the game engine to be tested without a browser or database.

## 14. Security Architecture

The backend is authoritative.

The client submits actions, never outcomes.

Examples of validated actions:

- Play card.
- End turn.
- Select target.
- Start map.
- Use crafting currency.
- Equip deck.
- Claim rewards.

The server must independently validate each action.

Security requirements:

- Authentication on protected endpoints.
- Ownership validation.
- Server-side RNG.
- Server-side damage calculations.
- Server-side crafting.
- Atomic currency transactions.
- Request idempotency.
- Rate limiting.
- Server-side deck validation.
- Run-state validation.
- Audit logs for important economy transactions.

The browser should never be trusted to report its own inventory, currency balance, card damage, or reward results.

## 15. Database Design

Initial database entities:

### Accounts
- id
- username
- created_at

### CardDefinitions
- id
- name
- category
- base_stats
- tags
- item_level_requirements

### AffixDefinitions
- id
- name
- affix_type
- tier
- weight
- compatibility_tags
- modifier_definition

### CardInstances
- id
- account_id
- base_id
- rarity
- item_level
- quality
- created_at
- version

### CardInstanceAffixes
- id
- card_instance_id
- affix_definition_id
- rolled_values

### CurrencyBalances
- account_id
- currency_id
- quantity

### CurrencyTransactions
- id
- account_id
- currency_id
- amount
- transaction_type
- reference_id
- created_at

### Decks
- id
- account_id
- name
- created_at
- updated_at

### DeckCards
- deck_id
- card_instance_id
- position

### Maps
- id
- account_id
- map_definition_id
- item_level
- modifiers
- created_at

### RunSessions
- id
- account_id
- map_id
- deck_id
- status
- current_encounter
- combat_state
- created_at
- completed_at

### RunEvents
- id
- run_id
- sequence_number
- event_type
- event_data
- created_at

### CraftingTransactions
- id
- account_id
- card_instance_id
- currency_consumed
- operation
- result
- created_at

Currency transactions should be auditable. Currency balances and card modifications must be updated inside database transactions.

## 16. API Design

Initial endpoints:

### Account
- GET /account
- GET /account/inventory

### Cards
- GET /cards
- GET /cards/:id
- POST /cards/transfer-to-stash (if later implementing temporary storage)

### Decks
- GET /decks
- POST /decks
- PUT /decks/:id
- DELETE /decks/:id

### Crafting
- POST /crafting/transmute
- POST /crafting/augment
- POST /crafting/regal
- POST /crafting/exalt
- POST /crafting/chaos
- POST /crafting/divine
- POST /crafting/annul

### Maps
- GET /maps
- POST /maps/start
- GET /maps/:id
- POST /maps/:id/action
- POST /maps/:id/claim-rewards

### Account progression
- GET /progression
- GET /progression/unlocks

The server should return validated state changes and event descriptions after each action.

## 17. Combat State Management

Combat should be represented as a serializable state machine.

Example phases:

- PlayerTurn.
- EnemyTurn.
- ResolvingEffects.
- EncounterVictory.
- EncounterDefeat.
- MapVictory.
- MapDefeat.

Combat actions should produce a sequence of events.

Example:

1. Card played.
2. Energy consumed.
3. Damage calculated.
4. Enemy damaged.
5. Poison applied.
6. Death checked.
7. On-kill effects triggered.
8. Draw effects resolved.

The engine should have explicit event ordering and recursion limits.

The browser receives the resulting events and animates them.

## 18. Random Number Generation

All authoritative random outcomes should be generated on the server.

Use a seeded RNG implementation.

Each run should have a server-controlled seed.

The engine should be deterministic when supplied with:
- Initial state.
- Seed.
- Action sequence.

This allows:
- Reproducing bugs.
- Testing combat.
- Replaying encounters.
- Validating crafting results.

Never expose the authoritative random seed in a way that allows players to predict unrevealed outcomes.

## 19. Save System

Persistent account data is stored in PostgreSQL.

Active runs should be saved after meaningful state changes.

The player should be able to:
- Leave the browser.
- Return later.
- Resume an active map.
- Retain their inventory.
- Retain completed map progression.

The server should be able to reconstruct the active run from its persisted state.

## 20. Development Roadmap

### Phase 1: Technical foundation
- Initialize monorepo.
- Set up React and Vite.
- Set up Fastify.
- Configure PostgreSQL.
- Implement authentication.
- Create game-engine package.
- Configure testing.

### Phase 2: Card system
- Create card definitions.
- Create card instances.
- Implement rarity.
- Implement prefixes and suffixes.
- Implement affix generation.
- Implement card inventory.

### Phase 3: Crafting
- Implement crafting operations.
- Implement currency transactions.
- Build forge UI.
- Implement affix previews.
- Add crafting validation.
- Test random outcomes.

### Phase 4: Combat
- Implement turn management.
- Implement energy.
- Implement draw and discard piles.
- Implement damage and block.
- Implement status effects.
- Implement event-driven card effects.
- Implement enemy AI.

### Phase 5: Maps
- Implement map definitions.
- Implement encounter generation.
- Implement map modifiers.
- Implement bosses.
- Implement reward generation.
- Implement map progression.

### Phase 6: Deck management
- Create deck builder.
- Implement deck validation.
- Support multiple saved decks.
- Connect decks to map entry.

### Phase 7: Polish and balance
- Complete UI design.
- Add animations.
- Add sound.
- Add additional content.
- Test crafting probabilities.
- Simulate combat balance.
- Perform security testing.

## 21. Initial MVP Content Targets

| Content | Quantity |
|---|---:|
| Card bases | 30 |
| Affixes | 40 |
| Crafting currencies | 6 |
| Enemies | 10 |
| Bosses | 2 |
| Map types | 3 |
| Map modifiers | 10 |
| Events | 8 |
| Elements | 4 |
| Decks per account | 5 |

The initial release should focus on a single complete gameplay loop rather than a large amount of content.

## 22. MVP Completion Criteria

The MVP is complete when a player can:

1. Create an account.
2. Receive an initial collection.
3. Create a deck.
4. Select a map.
5. Enter combat.
6. Play cards and defeat enemies.
7. Receive card and currency rewards.
8. Return to their collection.
9. Craft and modify cards.
10. Update their deck.
11. Enter a more difficult map.
12. Leave and resume an active map.
13. Retain their account inventory between sessions.

All persistent inventory and crafting operations must be server-authoritative.

---

# PART III — DEVELOPMENT PRINCIPLES

## 23. AI-Assisted Development

AI coding agents should work against documented interfaces and acceptance criteria.

Each subsystem should have:

- A technical specification.
- TypeScript interfaces.
- Unit tests.
- Defined inputs and outputs.
- Explicit dependencies.
- Completion criteria.

The game engine should be implemented before complex UI work.

Content generation should use structured JSON definitions validated against schemas.

AI-generated content must not bypass the engine's validation rules.

## 24. Development Priorities

The most important systems are:

1. Card itemization.
2. Crafting engine.
3. Combat engine.
4. Persistent inventory.
5. Reward generation.
6. Map progression.
7. Deck management.
8. UI and visual effects.

## 25. Long-Term Expansion

Potential future features:

- Advanced crafting systems.
- Corrupted cards.
- More elemental combinations.
- Unique cards.
- Additional map tiers.
- Specialized crafting NPCs.
- Atlas-style progression.
- More complex bosses.
- Expanded card bases and affix pools.
- Additional deck archetypes.

The architecture should support adding new content through data definitions rather than requiring changes to core engine logic.

---

**Final design objective:**

Create a game where the excitement of finding an exceptional card, crafting a powerful combination, and developing a specialized deck is just as important as winning the battle itself.