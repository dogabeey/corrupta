import { createPeopleSystems } from "../people/create-people-systems.js";
import { AdvisorSystem } from "../advisors/advisor-system.js";
import { PoliticalParty } from "../politics/political-party.js";
import { IDEOLOGY_STYLES, OCCUPATION_KEYS } from "../game-data.js";
import { ELECTORAL_PARTY_STYLES } from "../elections/electoral-parties.js";
import { MAP_MODES } from "../map/map-modes.js";

const fail = () => { throw new TypeError("Invalid game save."); };
const bounded = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const positiveCount = (value) => Number.isSafeInteger(value) && value > 0;

// Static map geometry and scenario assets stay outside saves. All mutable simulation data is copied.
export function captureGame(game) {
  return structuredClone({
    schemaVersion: 1,
    scenario: { electionId: game.elections.electionId, electionDate: game.elections.date },
    advisors: game.advisors.toJSON(),
    offices: (game.offices ?? createPeopleSystems(game.advisors, game.parties, game.cities).offices).toJSON(),
    parties: [...game.parties.values()].map((party) => party.toJSON()),
    provinces: game.cities.map(({ id, citizenGroups, municipalityPartyId, mayorId = null, governorId = null }) => ({ id, citizenGroups, municipalityPartyId, mayorId, governorId })),
    view: {
      mapMode: game.map.activeMode,
      zoom: game.map.viewport.zoom, centerX: game.map.viewport.centerX, centerY: game.map.viewport.centerY,
      selectedProvinceId: game.map.selectedCity?.id ?? null,
      panel: game.advisorPanel.isOpen ? "advisors" : game.panel.isOpen ? "province" : null,
      advisorTab: game.advisorPanel.tabs.selectedId,
      provinceTab: game.panel.distributionTabs.selectedId,
    },
  });
}

// Decode everything before the caller can replace any live state.
export function restoreGame(snapshot, { cities, parties, elections }) {
  const data = structuredClone(snapshot);
  if (data?.schemaVersion !== 1 || data.scenario?.electionId !== elections.electionId ||
      data.scenario?.electionDate !== elections.date) fail();
  if (!Array.isArray(data.parties) || data.parties.length !== parties.size) fail();
  const restoredParties = new Map();
  for (const entry of data.parties) {
    const party = new PoliticalParty(entry);
    if (!parties.has(party.id) || restoredParties.has(party.id)) fail();
    // Presentation keys belong to the game catalog, not save-file content.
    const definition = parties.get(party.id);
    party.nameKey = definition.nameKey;
    party.abbreviationKey = definition.abbreviationKey;
    restoredParties.set(party.id, party);
  }
  const advisors = AdvisorSystem.fromJSON(data.advisors);
  if (!Array.isArray(data.provinces) || data.provinces.length !== cities.length) fail();
  const byId = new Map(cities.map((city) => [city.id, city]));
  const seen = new Set();
  for (const province of data.provinces) {
    const city = byId.get(province.id);
    if (!city || seen.has(province.id) || !Array.isArray(province.citizenGroups) ||
        !Object.hasOwn(ELECTORAL_PARTY_STYLES, province.municipalityPartyId)) fail();
    seen.add(province.id);
    const ballot = elections.sourceForProvince(city.id).votes;
    let population = 0;
    for (const group of province.citizenGroups) {
      if (!positiveCount(group.population) || !restoredParties.has(group.party) ||
          !Object.hasOwn(IDEOLOGY_STYLES, group.ideology) || !OCCUPATION_KEYS.includes(group.occupationKey) ||
          !Object.hasOwn(ballot, group.lastLocalElectionPartyId) ||
          !["wealth", "happiness", "education", "partisanship"].every((key) => bounded(group[key], 0, 100))) fail();
      population += group.population;
    }
    if (!Number.isSafeInteger(population) || population !== city.population) fail();
  }
  const view = data.view;
  if (!view || !MAP_MODES.some(({ id }) => id === view.mapMode) || !bounded(view.zoom, 1, 8) ||
      !bounded(view.centerX, 0, 1) || !bounded(view.centerY, 0, 1) ||
      (view.selectedProvinceId !== null && !byId.has(view.selectedProvinceId)) ||
      ![null, "province", "advisors"].includes(view.panel) ||
      (view.panel === "province" && view.selectedProvinceId === null) ||
      !["advisor-current-tab", "advisor-pool-tab"].includes(view.advisorTab) ||
      !["ideology-tab", "party-tab"].includes(view.provinceTab)) fail();
  const provinceStates = new Map(data.provinces.map((province) => [province.id, province]));
  const restoredCities = cities.map((city) => {
    const province = provinceStates.get(city.id);
    return { ...city, ...province, mayorId: province.mayorId ?? null, governorId: province.governorId ?? null };
  });
  const { offices } = createPeopleSystems(advisors, restoredParties, restoredCities, data.offices);
  return { advisors, parties: restoredParties, provinces: data.provinces, view, offices: offices.toJSON() };
}
