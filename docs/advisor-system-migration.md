# Advisor system migration

The advisor simulation is initialized as `Game.advisors`. It is independent of Three.js, the DOM, browser storage, and the render loop. The original migration was headless; the subsequent advisor interface lives separately in `src/ui/advisor-panel.js` and `player-hud.js`. Turns advance only through explicit simulation calls, never through elapsed render time.

## Historical source

The migration was reviewed against the last Unity revision, `52c5e4237e566d66b99885ca61fb398e99d1d33c`, immediately before `08e5e7e` replaced Unity with MonoGame. Earlier advisor work includes `27cace7`, `a83d1b3`, `76fc267`, `986609b`, and `6e0a914`.

| Unity source | Current module | Migrated responsibility |
| --- | --- | --- |
| `Advisors/Advisor.cs` | `src/advisors/advisor.js`, `advisor-types.js` | Advisor identity, five roles, portrait index, multipliers, bonus sources, cost calculation |
| `Advisors/AdvisorPool.cs` | `src/advisors/advisor-pool.js` | Candidate generation, type/name lookup, shared candidate catalog |
| `Effects/BonusEffectSystem.cs` | `src/effects/bonus-effect.js` | Stat targets, operations, combined filters, source collection and evaluation |
| `Effects/BonusEffectPool.cs` | `src/effects/bonus-effect-pool.js` | Configurable bonus definitions |
| `Person.cs`, `PersonController.cs` | `src/people/person.js`, `src/effects/timed-bonus-effects.js` | Person identity, attributes, base stats, personal funds, timed effects |
| `PersonController.cs` advisor methods | `src/advisors/advisor-roster.js` | Per-person advisor assignment, removal and clearing |
| `Player.cs` | `src/people/player-state.js` | Player person reference and remaining action points |
| `ITurnAction.cs` | `src/simulation/turn-action.js` | Action identity, localized label key, AP cost, completion time and execution handler contract |
| `EventManager.cs`, turn notification | `src/simulation/simulation-events.js`, `AdvisorSystem.advanceTurn()` | Instance-local subscriptions and explicit turn notifications |
| Unity save callbacks | `AdvisorSystem.toJSON()` / `fromJSON()` | Full subsystem snapshots with validated references |

`Team.cs` was an unused person/role container in the final Unity source, not an active dependency. The migrated advisor roster supplies active advisor ownership without introducing an additional, disconnected team state. Government, parliament, media, country simulation, Unity UI prefabs, Addressables, and generic GameObject pooling are outside this migration.

## Preserved data and conventions

- All five role IDs are preserved: `LegalCounsel`, `PRDirector`, `ChiefOfStaff`, `FinanceChairman`, and `OppositionResearcher`. Role definitions contain English/Turkish localization keys rather than display text.
- Unity's original startup created five candidates for each of the last four roles. That legacy helper remains as `AdvisorPool.generateDefault()`. The current UI scenario instead creates 20–30 candidates with `generateRoster()`, cycling through all five roles so legal counsel also has candidates. The count and candidate attributes use injected randomness.
- Candidates retain generated proper names, portrait indices 0–29, cost/effect/AP multipliers in `[0.8, 1.2)`, and one randomly selected bonus when the effect pool is nonempty. Randomness is injectable; no Unity global random state is required.
- `src/advisors/data/names.json` copies all 655 male names, 423 female names, and 510 surnames from Unity's three text assets. These are the historical lists, not newly generated names.
- The original `demo.unity` effect pool contains one effect: `MonthlyPopularity`, `Multiply`, value `40`, occupation filter referencing the Academician asset. It is migrated as `occupation.academician`. No positive popularity buff or additional bonus library is invented.
- Multiplication follows the actual Unity evaluator: `100` is neutral, `150` is 1.5×, and `40` is 0.4×. The old tooltip used a conflicting factor convention; this migration follows the executed code and serialized scene value. Additive values are applied before multipliers.
- Scope flags retain their bit values: global `0`, occupation `1`, ideology `2`, province `4` (formerly City). Combined flags require every selected filter to match. Missing scoped references do not match. Filters use stable identifiers, including the existing occupation localization keys; they never compare translated strings or object identity.
- Advisor price is the base price × role multiplier × individual multiplier × positive bonus price multipliers, rounded up to whole currency units as in Unity. Zero or negative bonus price multipliers remain unset. The original base advisor cost of 100 and starting money of 1,000 are represented as 10,000 and 100,000 minor currency units. Personal funds are independent of party treasuries.
- The bootstrap player uses the legacy fictional character Thousand Alley Thunder, referenced as `person.player`, with the legacy 10 AP default. The later [Person migration](person-system-migration.md) also loads the other final Unity person asset and adds political office references. No government office or political party is assigned to the player by default.

## Functional boundaries and corrections

Unity's `BuyAdvisor()` only logged a message. `AdvisorSystem.hire()` now implements a complete command: validate availability, quote the price, spend personal money, assign the advisor, and notify observers. Insufficient funds, an unavailable advisor, or an occupied role leave state unchanged. `assign()` is a separate scenario/setup command that does not charge money. `dismiss()` returns an advisor to availability without refunding money. The current UI specification supersedes the old unrestricted roster: each person can have only one advisor of each role. This is enforced by the roster, hiring commands, and snapshot validation, not just by disabling buttons.

`salaryQuote()` provides the monthly contract amount. The configurable base salary defaults to 2,000 minor units (20), scaled by the role and salary multipliers, then applicable `AllCostReduction` and `AdvisorSalaryReduction` effects. A candidate's salary multiplier defaults to its individual cost multiplier and is included in snapshots; older snapshots use that default. Upfront payment and salary quotes are separate. There is no automatic payroll deduction in the current turn loop.

The catalog retains hired advisors for reference resolution; `availableAdvisors` excludes all assigned advisors. Every advisor has a unique ID, so duplicate generated names are harmless. One advisor cannot be assigned to multiple people. This fixes the old name-based save reference ambiguity and saves the generated pool itself rather than regenerating it on load.

`stat()` applies assigned advisors and active timed effects to the five person stats. `evaluate()` exposes the other legacy targets, including scoped popularity and country diplomacy, for consumers. `quote()` also evaluates applicable `AllCostReduction` and `AdvisorCostReduction` effects from already assigned advisors and timed effects; cost-target additive amounts are in minor currency units. Scoped effects require the relevant context and are never promoted to global effects. Timed effects expire after their specified number of explicit turns. The old source serialized durations but did not decrement them or connect its stat getters to the evaluator; these lifecycle links are completed here.

The Unity advisor role ability lists were empty. They remain empty. `TurnAction` preserves the extension contract, but there are no invented abilities, action scheduler, cooldowns, automatic AP regeneration, salary charges, monthly popularity updates, pool refreshes, or automatic turn advancement. `effectBonusMultiplier` and `apCostMultiplier` remain saved advisor data for future concrete ability implementations; they do not silently rescale passive bonuses.

The instance-local event channels are `advisors.changed` and `turn.passed`. Listeners receive cloned payloads and cannot prevent a committed command from completing. `emit()` returns listener errors to direct callers. Event subscriptions and executable action handlers are not part of saved state.

## Using the subsystem

```js
import { createAdvisorSystem } from "../src/advisors/create-advisor-system.js";
import { AdvisorSystem } from "../src/advisors/advisor-system.js";

const advisors = createAdvisorSystem();
const personId = advisors.player.personId;
const candidate = advisors.availableAdvisors[0];
const priceMinor = advisors.quote(candidate.id);
advisors.hire(candidate.id);
const effectiveManagement = advisors.stat(personId, "Management");

advisors.person().timedEffects.add({ target: "Management", value: 5 }, 2);
advisors.advanceTurn(); // One turn remains; render frames do not consume duration.

const snapshot = JSON.parse(JSON.stringify(advisors));
const restored = AdvisorSystem.fromJSON(snapshot);
restored.dismiss(candidate.id);
```

`toJSON()` saves the complete pool, ID counter, people, personal funds, player AP, assignments, bonus pool, timed effects, turn, base advisor cost, and base advisor salary. Restoring validates the schema and all owner/advisor/player references and does not retain mutable references into the input snapshot. Game-wide save/load controls now persist these snapshots through `src/saves/`; the advisor subsystem itself does not access browser storage or convert Unity save files automatically.

Focused tests cover default generation, random bounds, duplicate-name identity, whole-unit prices, scoped bonus stacking, personal funds, command failure atomicity, event isolation, assignment ownership, timed expiry, save/load round trips, malformed saves, and action metadata.
