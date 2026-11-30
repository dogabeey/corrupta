# Person system migration

The reference revision is the final Unity tree, `52c5e4237e566d66b99885ca61fb398e99d1d33c`, immediately before `08e5e7e` replaced it. The implementation is headless and shares the existing advisor and save systems. It does not introduce another copy of each person's runtime state.

## Source mapping

| Unity source | Current module | Responsibility |
| --- | --- | --- |
| `Person.cs` | `src/people/person.js`, `person-titles.js` | Identity, age, fame, corruption, ideology, personal funds, five base stats, title precedence and localized title definitions |
| `PersonController.cs` | `person-controller.js`, `people-system.js` | Runtime lookup, validated profile/stat commands, effective stats, funds, assigned advisors and timed bonuses |
| `ListedScriptableObject<Person>` and `GameManager` person/controller indexes | `PeopleSystem.records`, `get()`, `byLegacyId()`, `controller()` | Canonical registry, stable ID lookups, duplicate rejection and cached controllers |
| `Player.cs` | `player-state.js`, `PeopleSystem.setPlayer()` | Player person reference and remaining AP, without constructing a MonoBehaviour with `new` |
| `Government.cs` and nested `Ministry` | `src/politics/government.js`, `political-offices.js` | Government succession, active term, majority party, president/vice president, cabinet, dated history and election vote data |
| `Parliament.cs` | `PoliticalOffices.parliament` | Speaker/admin person reference and the legacy capacity of 100 |
| `Party.cs`, `PartyController.cs` | `political-party.js`, `PoliticalOffices` | Founder and dated chairperson references, vice chairperson and deputy membership |
| `City.cs`, `CityController.cs` person references | Province `mayorId` / `governorId`, `PoliticalOffices` | City office holders, distinct from the municipality's winning party |
| `Country.name`, `Country.capital`, `Country.ChangeableStats` | `PoliticalOffices.country`, `MINISTRY_AREAS` | Country localization key, capital province ID and the original cabinet portfolio identifiers |
| `BonusEffectSystem`, timed effects and advisor sources | Existing `src/effects/` and `AdvisorSystem` | Scoped effective stats, explicit turn expiry and advisor ownership |
| `ISaveable` / `SaveManager` person data | Existing game snapshots plus office state | Full person, office, government and player snapshots with validated references |

## Data and behavior

`src/people/data/unity-people.json` records source paths and the original commit. It copies the two actual `Resources/ScriptableObjects/People` assets from the final Unity revision. The old `Assets/XML/Person` files are an earlier export with different identities and stat names; they are not mixed into the final scenario. Historical asset attributes are game scenario data, not claims about present-day real people.

The legacy numeric person IDs are retained as optional `legacyId` values, including ID zero. Simulation IDs remain strings: `person.legacy.0` and the existing `person.player`. The player retains the established 1,000 starting cash and 10 AP. The other person retains the asset's funds. Missing serialized `personAge` uses the class default of 30, and missing `base*` fields use zero. The ideology GUID in the first asset resolves to the existing `Religionism` identifier. Old saves without legacy IDs remain valid; missing people are not silently appended to a loaded world.

Base stats, fame and corruption must be in `[0,100]`; age must be nonnegative and finite. Profile edits validate the entire change before applying it. Stat setters reject invalid values; explicit stat deltas clamp to `[0,100]`, matching the old editor clamp. Effective stats apply advisor and timed modifiers through the already migrated evaluator. They are not silently clamped after modifiers. Money uses integer minor units and rejects overdrafts and overflow.

Controllers resolve their person through the shared registry. They do not maintain a separate `personSO` and a second set of fame/stat values. New sessions construct fresh state; loading reconstructs people and rebinds controllers, offices, HUDs and advisors. `PeopleSystem` uses the advisor system's people map, player, turn lifecycle and event bus. Person commands emit `people.changed` and the existing `advisors.changed` notification so wallet and candidate affordability views refresh. Player selection validates the person and AP before changing either.

Titles are derived from live holders in Unity's precedence: president, vice president, parliament admin, party leader, vice leader, mayor, then freelance. The migrated resolver also returns `Deputy` for a named party deputy, which the original stored but forgot to check. `Councilor` and `Advisor` remain declared/localized title IDs; Unity had no person-level appointments for them, so this migration invents none. Generated advisor pool entries are not automatically converted into political Person records. A governor is saved but does not gain a new title absent from the original enum.

No active government is a valid state and resolves safely. Forming a government closes the previous active term, validates all people/party references before mutation, and preserves history. No current real-world officers are inferred or assigned. The current map's Ankara province (39) supplies the capital; smaller test/scenario maps without that province use no capital. Parliament membership rejects duplicate cross-party deputies and capacity overflow. The legacy default capacity is a game parameter, not a statement about Turkey's present parliament.

Title presentation stores localization keys, including the country name key. Renderers can translate `person.title.President` with a translated `{country}` parameter; simulation classes do not import localization or browser APIs.

## Persistence

Game save schema 1 gains additive optional fields: `offices`, province mayor/governor IDs, party vice chairperson/deputy IDs, and person legacy IDs. Older schema-1 saves default to vacant offices and preserve their existing person records. All references, government chronology, cabinet portfolios, duplicate IDs and parliament membership are validated in detached state before the live game changes. Offices reference the newly restored people, parties and province objects after application. Advisor, person and player data continue to be serialized once in the shared advisor snapshot.

## Scope

This migrates Person's runtime dependencies, not Unity's editor/asset framework or the unrelated macroeconomic simulation. Only country identity and the cabinet portfolio IDs are required by person titles and offices. The unused `Team` container does not add a second advisor roster. `Opinion`, `OpinionModifier`, `PersonCondition`, `PersonEffect` and person-event files were inspected: the opinion constructor and condition/effect bases are placeholders. Person-event probability/invocation scaffolding has no concrete condition/effect implementations or active Person integration in the final tree. No fictional relationship, event, political ability, aging, payroll, AP regeneration or automatic turn loop is introduced from those placeholders. Existing `TurnAction` and simulation events remain the extension points for concrete gameplay.

## Example

```js
const person = game.people.player;
const controller = game.people.controller(person.id);
controller.updateProfile({ ideologyId: "Autonomism", fame: 20 });
controller.setBaseStat("Management", 40);
controller.addTimedEffect({ target: "Management", value: 5 }, 2);
controller.deposit(5000); // Minor currency units.

// Commands validate person references; appointments are scenario/gameplay choices.
game.offices.appointMayor(39, person.id);
const title = person.titlePresentation(game.offices); // Localization keys, not translated text.
const effectiveManagement = controller.Management;
```
