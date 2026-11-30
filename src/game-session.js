import { createPeopleSystems } from "./people/create-people-systems.js";
import { initializeProvinces } from "./game-data.js";
import { createAdvisorSystem } from "./advisors/create-advisor-system.js";
import { createPoliticalParties } from "./politics/party-definitions.js";

export function createNewSession(definitions, elections, random = Math.random) {
  return {
    advisors: createAdvisorSystem({ random }),
    parties: createPoliticalParties(),
    provinces: initializeProvinces(definitions, random, elections),
    view: { mapMode: "province", zoom: 1, centerX: 0.5, centerY: 0.5,
      selectedProvinceId: null, panel: null, advisorTab: "advisor-current-tab", provinceTab: "ideology-tab" },
  };
}

export function applyGameSession(game, session) {
  game.navigation.cancel();
  game.panel.setOpen(false, { immediate: true });
  game.advisorPanel.setOpen(false, { immediate: true });
  game.advisors = session.advisors;
  game.parties = session.parties;
  for (const province of session.provinces) {
    const city = game.cities.find(({ id }) => id === province.id);
    city.citizenGroups = province.citizenGroups;
    city.municipalityPartyId = province.municipalityPartyId;
    city.mayorId = province.mayorId ?? null;
    city.governorId = province.governorId ?? null;
    game.elections.recordProvince(city.id, city.citizenGroups);
  }
  Object.assign(game, createPeopleSystems(game.advisors, game.parties, game.cities, session.offices));
  game.playerHud.setSystem(game.advisors);
  game.advisorPanel.setSystem(game.advisors);
  const { view } = session;
  game.panel.distributionTabs.select(view.provinceTab);
  game.advisorPanel.tabs.select(view.advisorTab);
  game.map.setMode(view.mapMode);
  game.mapModes.selectedMode = view.mapMode;
  game.mapModes.refresh();
  const city = game.cities.find(({ id }) => id === view.selectedProvinceId) ?? null;
  game.panel.city = city;
  if (city) game.panel.showCity(city);
  game.map.updateHighlight(city);
  game.panel.setOpen(view.panel === "province", { immediate: true });
  game.advisorPanel.setOpen(view.panel === "advisors", { immediate: true });
  Object.assign(game.map.viewport, { zoom: view.zoom, centerX: view.centerX, centerY: view.centerY });
  game.resize();
  game.refreshLanguage();
  game.sessionActive = true;
}
