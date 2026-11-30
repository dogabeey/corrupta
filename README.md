# Corrupta

Corrupta is an HTML5 political simulation game built with JavaScript and Three.js. It runs locally in a modern desktop or mobile browser; there is no native game engine or backend service.

## Run locally

Install [Node.js](https://nodejs.org/) 20.19 or newer, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (by default <http://127.0.0.1:5173>). The VS Code **Corrupta (Web)** launch profile starts the development server and opens Chrome.

If `npm run dev` reports that `vite` is not recognized, restore the project dependencies from the repository root, including development tools:

```sh
npm ci --include=dev
npm run dev
```

Vite is installed locally in `node_modules`; a global installation is unnecessary. Repeat the dependency installation after cloning the project or removing `node_modules`.

```sh
npm test
npm run build
npm run preview
```

The production game files are written to `dist/`. Serve that directory through an HTML5-compatible host. The map and province data are copied from `Content/Assets/` by Vite.

## Source structure

- `src/main.js`: stylesheet import and application startup.
- `src/game.js`: `Game` coordinates loading, input events, resize, and the animation loop.
- `src/assets/load-game-assets.js`: loads map assets and initializes provinces.
- `src/map/prepare-map.js` and `province-labels.js`: prepare map pixels, bounds, and label canvases without shared application state.
- `src/map/province-map-view.js`: `ProvinceMapView` owns the Three.js scene, selection overlay, map layout, and pointer picking.
- `src/map/map-viewport.js` and `map-navigation.js`: bounded viewport state and mouse/touchpad navigation, separate from rendering and province selection.
- `src/ui/province-panel.js`: `ProvincePanel` owns statistics presentation and panel animation; neighboring modules handle fullscreen and startup errors.
- `src/elections/`: latest local election database, historical ballot party presentation, and citizen vote allocation; independent of browser APIs.
- `src/simulation/apportion.js`: exact integer largest-remainder allocation shared by ideology and election systems.
- `src/game-data.js`: population generation, ideology definitions, and statistics calculations.

## Main menu

The game opens at the main menu with **New Game**, **Load Game**, and **Continue**. **New Game** regenerates the scenario and advisor pool and resets funds, parties, panels, and the map view; it leaves the manual save untouched. **Load Game** restores the manual slot. **Continue** resumes the active session, or loads the manual save when there is no active session. It is disabled when neither is available.

The startup main menu is separate from the in-game pause menu. Use **Menu** at the upper left, below the cash HUD, to pause, or press Escape when no province/advisor panel is open. Escape closes an open contextual panel first. The pause menu has **Continue**, **Save game**, **Load game**, and **Main Menu**. **Main Menu** returns to the startup menu while retaining the active session for **Continue**. Escape resumes from either menu when a session exists. Modal menus block world input and cancel camera movement. Empty or invalid saves preserve the current session. Saving/loading in the pause menu reports its result there; resume or leave after the operation completes.

`src/game-session.js` owns new-session creation and applying a session to the game. `src/ui/main-menu.js` and `src/ui/pause-menu.js` handle the two menus separately from the simulation.

## Saved games

Use **Save game** and **Load game** in the pause menu. The map HUD contains no save/load buttons. Saving replaces one manual slot; loading restores that slot. The slot survives page reloads and browser restarts in the same browser profile and game origin. Clearing the game's browser data removes the slot. The main menu lets the player start a fresh session or restore the existing slot.

Saves preserve citizen groups and their attributes/votes, municipalities, party finances and leadership, personal funds, the generated advisor pool and assignments, effects, AP and turn state. They also preserve the map mode, zoom/position, selected province, active side panel, and selected tabs. Language remains a separate preference. Static map assets and election source data are scenario assets; the derived latest-election database is rebuilt from restored groups.

`src/saves/game-save.js` captures and validates versioned snapshots independently of browser APIs. Unknown schema/scenario versions, malformed values, and invalid references are rejected before replacing live state. `save-repository.js` uses an atomic IndexedDB transaction for the manual slot. Storage failures keep the last successful save and are reported inside the pause menu. Rendering resources, event handlers, and DOM nodes are rebuilt rather than serialized.

## Advisors

The top HUD displays personal cash. The bottom-left advisor icon toggles **Advisors**, using the same position and size as **Province Politics**. Opening either panel closes the other. Panel buttons share a vertical stack: append future buttons after the advisor button to place them above it. **Current Advisors** has one slot for each of the five roles, a question-mark PNG portrait, the assigned name, and an empty action area. **Advisor Pool** starts with 20–30 randomly generated candidates, covering every role, with a monthly salary quote, upfront cost, and **Hire** button. Hiring deducts only the upfront fee, fills that role's slot, removes the candidate from availability, and immediately updates cash. Other candidates for an occupied role cannot be hired; unaffordable candidates are disabled. The panel supports keyboard tabs, Escape, and focus return. All copy and money formatting follow English/Turkish selection. Salaries are contract quotes; automatic recurring payroll is not enabled.

`Game.advisors` owns the simulation independently of the interface: people/player state, personal funds, single-role assignments, scoped and timed effects, explicit turns, events, and JSON snapshots. Salary pricing has a base of 20 per month, scaled by the candidate's salary multiplier and applicable cost/salary modifiers; upfront pricing retains its base of 100. See [Advisor system migration](docs/advisor-system-migration.md) for source provenance and API details.

## People and political offices

`Game.people` shares the advisor system's canonical person registry. It provides stable-ID and legacy-ID lookup, cached controllers, profile/stat commands, personal funds, player selection, and the existing advisor/timed-effect lifecycle. The two final Unity person assets are preserved with their source metadata. New sessions reset this state; saves restore it without duplicating person records.

`Game.offices` manages dated government succession and cabinets, parliament leadership/capacity, party chairperson/vice chairperson/deputies, and province mayor/governor references. Person titles are derived from those holders with localized presentation keys. Vacant offices are valid; no current office holders are inferred. Offices and person references are included in game saves, with compatibility for earlier saves. See [Person system migration](docs/person-system-migration.md) for provenance, API examples and the boundaries of the old prototypes.

## Political parties

`PoliticalParty` in `src/politics/political-party.js` models party identity, localized name and abbreviation keys, color, ideology IDs, founders, founding date, headquarters province, membership, parliamentary seats, status, currency, treasury, and chairperson terms. People are referenced by stable person IDs. `currentChairpersonId` and `formerChairpersonIds` are derived from dated leadership terms; appointments close the current term and preserve the history. Explicit term endings allow leadership vacancies. All dates use simulation calendar dates (`YYYY-MM-DD`), independent of the machine clock.

Treasury amounts are safe integers in minor currency units (for TRY, kuruş). `deposit()` and `spend()` reject invalid amounts, overflow, and overdrafts. `toJSON()` exports party state; passing that state to the constructor restores it.

`createPoliticalParties()` creates fresh BKP and CXP instances in `Game.parties`, keyed by the same IDs used by citizen groups. Historical election party codes remain separate input data for population ideology allocation. Leaders, founders and ideologies are initially unspecified; finances, membership and seats start at zero until scenario data supplies them. Party affiliation does not imply dues-paying membership. This model does not add a party-management interface.

## Localization

English and Turkish catalogs live in `src/localization/en.js` and `tr.js`. Presentation definitions store keys (`labelKey`, `occupationKey`, and HTML `data-i18n` attributes); rendering resolves them through `i18n.t(key, parameters)`. Province names are proper names and remain unchanged. Simulation identifiers and population allocation are independent of the selected language.

Launch with `?lang=en` or `?lang=tr` to select a language. Selection precedence is the URL, saved preference, supported browser languages, then English. The preference is saved when local storage is available. Future game settings can call `i18n.setLanguage("tr")` or `i18n.setLanguage("en")`; static labels, the selected province, number formatting, accessibility labels, and visible errors update without restarting or regenerating the simulation.

Add every player-facing string to both catalogs with the same key and interpolation parameters. Development diagnostics remain in the console.

## Map and province panel

The Three.js scene renders the color-coded `Maps/turkey-provinces.png` image. Province colors are matched against `Maps/cities.json`, which provides each province's name, population, and parliamentary party vote totals. City labels are positioned from the province pixels. Click a province to select it; the selection receives an inverse-RGB outline and subtle diagonal hatching. The province panel shows its municipality's elected party, population, and population-weighted wealth, happiness, and education. **Ideologies** and **Parties** tabs each show a balance strip and strength rows ordered by population share. The Parties tab uses the last local election vote, not fictional BKP/CXP affiliation. Click a tab or use Left/Right, Home, and End while a tab is focused. The selected tab is retained when changing province or language. Press **Escape** or **X** to close the panel. Press **F11** to toggle fullscreen. The game suppresses the browser context menu, text selection, and native dragging inside the play area.

## Latest local election database

In the Parties tab, parties below 0.3% are combined into **Other** (**Diğer**) in both the list and balance strip. Exactly 0.3% remains separate; the threshold uses the unrounded population share. Historical records and municipality ownership retain the full party breakdown.

`Content/Assets/Data/latest-local-election.json` is a bundled, offline JSON database containing only the latest nationwide local election (31 March 2024), covering all 81 province capitals. It stores each ballot's party vote totals, scope, source URL, and retrieval date; there is no archive of older local elections. The 30 metropolitan provinces use the metropolitan mayoral ballot; the remaining 51 use the province-capital mayoral ballot, not a sum of district races or provincial council votes. Small parties remain separate; independent candidates share an independent category. `scripts/import-local-election.js` rebuilds this snapshot from [Habertürk's candidate result tables](https://secim.haberturk.com/secim/secim2024/yerel-secim/sehir/adiyaman-2). These are the publisher's election-night counts, not a transcription of YSK's final certified candidate totals. Winning parties were cross-checked against [Gündemar's province-capital winners](https://www.gundemar.com/secim-sonuclari/2024-yerel-secim-sonuclari) and the [YSK final-result announcement](https://www.aa.com.tr/tr/gundem/mahalli-idareler-genel-secimlerinin-kesin-sonuclari-aciklandi/3211498). Retrieved 2026-11-29. The winning-party totals agree; some individual vote counts differ between publishers.

At startup, `assignLastLocalElectionVotes()` apportions each city's population to ballot parties and splits existing citizen groups, preserving every group's ideology and other attributes. Each resulting group has a stable `lastLocalElectionPartyId`, separate from its current fictional `party` affiliation. Group fragments remain at most 100,000 residents. Marginal ideology and local-party totals are preserved independently: no measured joint ideology/party survey is implied. Like the ideology model, local voting proportions represent the whole simulated population, including non-voters, rather than individual historical voter records.

`Game.elections` is an `ElectionDatabase` holding one latest result per province, calculated by summing group population by `lastLocalElectionPartyId`. Shares are population-weighted. Reported vote counts are reconstructed to the source ballot's total valid votes and can differ slightly through integer rounding. A province's `municipalityPartyId` is initialized from the largest citizen vote total, with stable party-ID ordering for ties; this represents the election winner, not later party switches or appointed administrators. `recordProvince()` replaces that province's existing result; `resultForProvince()` and `toJSON()` return independent copies. The source JSON supplies startup history; the runtime database is explicit game state in memory, without a server or a growing browser-storage archive.

## Map navigation

The bottom-right map mode buttons switch between **Province View** (the default province colors), **Party View** (the elected municipality party), **Ideology View** (the largest population-weighted ideology), and the **Wealth**, **Education**, and **Happiness** views. Metric views use population-weighted province averages, scaled across the current provinces: the lowest is black and the highest is pure green, yellow, or red respectively. Equal values use the middle shade. These metrics come from the existing simulation attributes, not a new real-world dataset. Mode changes preserve province picking, selection, zoom, and panning. The menu moves beside the province panel and its labels follow the selected language. Hand-authored SVG icons live in `Content/Assets/UI/map-modes/`; PNG previews are in `docs/screenshots/`.

Move the mouse to the edge of the playable map area to pan. Scrolling accelerates toward the edge and stops when the pointer leaves the map, enters the province panel, or the game loses focus. At an edge, the primary axis retains full speed while the other axis follows the pointer position relative to the playable area center. At corners, both axes move at full speed.

Hold the middle mouse button to drag the map; the hand cursor appears only while that button is held. Left clicks select provinces, while left and right dragging do not pan. Mouse wheel scrolling, touchpad scrolling, and touchpad pinching zoom at the pointer. Zoom ranges from the fitted map (1x) to 8x; panning stops at map boundaries. Navigation preserves zoom when the panel opens or the window resizes, and does not consume scrolling inside the province panel.

## Population model

All 81 provinces use 2025 resident populations (86,092,168 total) and province-level 2023 parliamentary party votes stored in `Content/Assets/Maps/cities.json`. Map IDs are internal IDs, not license plate codes. Population is allocated proportionally to ideology using largest remainders, then split into groups of at most 100,000 residents. Each group's population is explicit, so small provinces and remainder groups retain their exact population. Consumers must sum population rather than count groups.

Vote shares are a gameplay proxy for ideology, not a survey of residents' beliefs; the electorate's proportions are applied to the entire resident population. Weighted profiles live in `src/politics/electoral-ideology-profiles.js`: AKP → Conservationism, CHP → Republicanism, MHP/IYI/Zafer → Nationalism, YRP → Religionism, and TIP → Socialism. YSP contributes 80% of its weight to Autonomism and 20% to Socialism, retaining a socialist minority rather than assigning its whole electorate a single ideology. Minor parties and independents are combined as OTHER and receive Centrism as a temporary fallback. Coalition candidates on another party's list follow that ballot's party. Ideologies without a mapped electoral counterpart start with zero population.

Autonomism represents support for regional or cultural self-government and is displayed as **Özerklikçilik** in Turkish. The YSP split is a tunable scenario assumption, not an empirically measured breakdown of voters. Its direction draws on [DEM Party's November 2025 local democracy declaration](https://www.demparti.org.tr/tr/yerel-demokrasi-konferansi-sonuc-bildirgesi/22350/), which emphasizes local self-government alongside social and ecological politics; [TIP's program](https://tip.org.tr/parti-programi/) explicitly centers socialism. Sources reviewed on 2026-11-29. This interpretation updates the ideology model, not the historical election totals: the baseline remains the 2023 parliamentary vote. No province, ethnicity, or culture receives a hardcoded ideological override. Eastern provinces with strong YSP results therefore gain a substantial autonomist population, while YSP support elsewhere follows the same rule. Integer largest-remainder allocation preserves every province's exact population.

Groups are generated at startup and remain in memory. Wealth, happiness, education, and partisanship are independent random values in [0, 100). Occupations are stored as localization keys and are chosen uniformly. BKP/CXP affiliation remains random because these fictional parties currently have no ideology definitions. Population and ideology totals are deterministic; other attributes change each launch.

Sources: [2025 province populations, TÜİK ADNKS transcription](https://turkiyeistatistikleri.com/il), [TÜİK 2025 bulletin](https://data.tuik.gov.tr/Bulten/Index?p=Adrese-Dayali-Nufus-Kayit-Sistemi-Sonuclari-2025-53899), [2023 province vote totals](https://www.gundemar.com/secim-sonuclari/2023-milletvekili-genel-secim-sonuclari), [YSK final-results decision](https://www.ysk.gov.tr/doc/karar/dosya/45639002/2023-1255.pdf). Retrieved 2026-11-28; elections and population intentionally have different reference years.
