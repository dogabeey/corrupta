import { createPeopleSystems } from "../people/create-people-systems.js";
import { PlayerHud } from "../ui/player-hud.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captureGame, restoreGame } from "./game-save.js";
import { initializeProvinces } from "../game-data.js";
import { ElectionDatabase } from "../elections/election-database.js";
import { createAdvisorSystem } from "../advisors/create-advisor-system.js";
import { createPoliticalParties } from "../politics/party-definitions.js";
import { Game } from "../game.js";

function scenario() {
  const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
  const elections = new ElectionDatabase(read("../../Content/Assets/Data/latest-local-election.json"));
  const cities = initializeProvinces(read("../../Content/Assets/Maps/cities.json"), () => 0.5, elections);
  return {
    elections, cities, advisors: createAdvisorSystem({ random: () => 0.5 }), parties: createPoliticalParties(),
    map: { activeMode: "wealth", viewport: { zoom: 3, centerX: 0.4, centerY: 0.6 }, selectedCity: cities[3] },
    panel: { isOpen: false, distributionTabs: { selectedId: "party-tab" } },
    advisorPanel: { isOpen: true, tabs: { selectedId: "advisor-pool-tab" } },
  };
}

test("game saves preserve the full generated world, contracts, finances, effects and view", () => {
  const game = scenario();
  game.advisors.hire(game.advisors.availableAdvisors[0].id);
  game.advisors.person().timedEffects.add({ target: "Management", value: 5 }, 3);
  game.advisors.advanceTurn();
  game.parties.get("BKP").deposit(45000);
  game.cities[0].citizenGroups[0].wealth = 87.12345;
  const snapshot = JSON.parse(JSON.stringify(captureGame(game)));
  const otherSession = scenario();
  otherSession.advisors = createAdvisorSystem({ random: () => 0.2 });
  const restored = restoreGame(snapshot, otherSession);
  assert.deepEqual(restored.advisors.toJSON(), game.advisors.toJSON());
  assert.deepEqual([...restored.parties.values()].map((party) => party.toJSON()), [...game.parties.values()].map((party) => party.toJSON()));
  assert.deepEqual(restored.provinces, snapshot.provinces);
  assert.deepEqual(restored.view, snapshot.view);
  restored.provinces[0].citizenGroups[0].wealth = 0;
  assert.equal(snapshot.provinces[0].citizenGroups[0].wealth, 87.12345);
  assert.equal(game.cities[0].citizenGroups[0].wealth, 87.12345);
});

test("incompatible, corrupt and dangling saves are rejected before live state changes", () => {
  const game = scenario();
  const original = captureGame(game);
  for (const corrupt of [
    (save) => { save.schemaVersion = 99; },
    (save) => { save.scenario.electionId = "other-scenario"; },
    (save) => { save.advisors.player.personId = "missing"; },
    (save) => { save.parties[1] = save.parties[0]; },
    (save) => { save.provinces.pop(); },
    (save) => { save.provinces[1].id = save.provinces[0].id; },
    (save) => { save.provinces[0].citizenGroups[0].population++; },
    (save) => { save.provinces[0].citizenGroups[0].happiness = NaN; },
    (save) => { save.provinces[0].citizenGroups[0].ideology = "missing"; },
    (save) => { save.provinces[0].citizenGroups[0].lastLocalElectionPartyId = "missing"; },
    (save) => { save.view.zoom = Infinity; },
    (save) => { save.view.selectedProvinceId = -1; },
    (save) => { save.view.mapMode = "missing"; },
  ]) {
    const snapshot = structuredClone(original);
    corrupt(snapshot);
    assert.throws(() => restoreGame(snapshot, game));
    assert.deepEqual(captureGame(game), original);
  }
});

test("load command handles empty and invalid slots without interrupting the live game", async () => {
  const game = scenario();
  const original = captureGame(game);
  game.saves = { load: async () => null };
  assert.equal(await Game.prototype.loadSavedGame.call(game), false);
  game.saves.load = async () => ({ schemaVersion: 99 });
  await assert.rejects(() => Game.prototype.loadSavedGame.call(game));
  assert.deepEqual(captureGame(game), original);
});

test("successful loads replace references and subsequent hires update the restored wallet", async (t) => {
  const game = scenario();
  game.advisors.hire(game.advisors.availableAdvisors[0].id);
  game.parties.get("BKP").deposit(12300);
  game.cities[0].citizenGroups[0].education = 99;
  const snapshot = captureGame(game);
  game.advisors = createAdvisorSystem({ random: () => 0.2 });
  const cash = {};
  game.playerHud = new PlayerHud({ querySelector: () => cash }, game.advisors);
  t.after(() => { game.playerHud.unsubscribe(); game.playerHud.unsubscribeLanguage(); });
  const oldSystem = game.advisors;
  game.saves = { load: async () => snapshot };
  game.navigation = { cancel() {} };
  game.resize = () => {};
  game.refreshLanguage = () => {};
  game.map.setMode = function (mode) { this.activeMode = mode; };
  game.map.updateHighlight = function (city) { this.selectedCity = city; };
  game.mapModes = { refresh() {} };
  game.panel.setOpen = function (open) { this.isOpen = open; };
  game.panel.showCity = function (city) { this.city = city; };
  game.panel.distributionTabs.select = function (id) { this.selectedId = id; };
  game.advisorPanel.setOpen = function (open) { this.isOpen = open; };
  game.advisorPanel.setSystem = function (system) { this.system = system; };
  game.advisorPanel.tabs.select = function (id) { this.selectedId = id; };
  assert.equal(await Game.prototype.loadSavedGame.call(game), true);
  assert.deepEqual(captureGame(game), snapshot);
  assert.equal(game.advisorPanel.system, game.advisors);
  assert.equal(game.panel.isOpen, false);
  assert.equal(game.advisorPanel.isOpen, true);
  const savedCash = cash.textContent;
  oldSystem.hire(oldSystem.availableAdvisors[0].id);
  assert.equal(cash.textContent, savedCash);
  game.advisors.hire(game.advisors.availableAdvisors.find((advisor) => game.advisors.hireStatus(advisor.id) === "available").id);
  assert.notEqual(cash.textContent, savedCash);
  await Game.prototype.loadSavedGame.call(game);
  assert.deepEqual(captureGame(game), snapshot);
  const playerId = game.people.player.id;
  game.offices.appointMayor(game.cities[0].id, playerId);
  game.offices.formGovernment({ id: "before-reset", majorityPartyId: "BKP", presidentId: playerId, startedOn: "2024-01-01" });
  game.scenarioDefinitions = game.cities;
  game.saveControls = { statusKey: "save.saveSuccess", refresh() {} };
  Game.prototype.newGame.call(game);
  assert.equal(game.people.player.personalMoneyMinor, 100000);
  assert.equal(game.people.records, game.advisors.people);
  assert.equal(game.offices.activeGovernment, null);
  assert.equal(game.cities[0].mayorId, null);
  assert.equal(game.map.activeMode, "province");
  assert.equal(game.saveControls.statusKey, null);
});

test("people, political offices and government history round-trip as one referenced world", () => {
  const game = scenario();
  Object.assign(game, createPeopleSystems(game.advisors, game.parties, game.cities));
  const player = game.people.player.id;
  const other = game.people.byLegacyId(0).id;
  game.people.controller(player).updateProfile({ fame: 42, corruption: 8, ideologyId: "Autonomism" });
  game.offices.appointChairperson("BKP", player, "2024-01-01");
  game.offices.setViceChairperson("CXP", other);
  game.offices.setDeputies("BKP", [other]);
  game.offices.appointMayor(game.cities[0].id, player);
  game.offices.appointGovernor(game.cities[0].id, other);
  game.offices.setParliamentAdmin(other);
  game.offices.formGovernment({ id: "gov.1", majorityPartyId: "BKP", presidentId: other, startedOn: "2024-01-01" });
  game.offices.formGovernment({ id: "gov.2", majorityPartyId: "BKP", presidentId: player, vicePresidentId: other, startedOn: "2025-01-01",
    cabinet: [{ id: "education", labelKey: "metric.education", ministerId: other, areaOfInterest: "baseEducation" }] });
  const saved = captureGame(game);
  const restored = restoreGame(JSON.parse(JSON.stringify(saved)), game);
  assert.deepEqual(restored.offices, saved.offices);
  assert.equal(restored.parties.get("CXP").viceChairpersonId, other);
  assert.equal(restored.provinces[0].mayorId, player);
  assert.equal(restored.provinces[0].governorId, other);
  const loadedCities = game.cities.map((city) => ({ ...city, ...restored.provinces.find(({ id }) => id === city.id) }));
  const loaded = createPeopleSystems(restored.advisors, restored.parties, loadedCities, restored.offices);
  assert.equal(loaded.people.player.getTitle(loaded.offices), "President");
  for (const corrupt of [
    (snapshot) => { snapshot.offices.governments[1].presidentId = "missing"; },
    (snapshot) => { snapshot.offices.governments[1].cabinet[0].ministerId = "missing"; },
    (snapshot) => { snapshot.offices.parliament.adminId = "missing"; },
    (snapshot) => { snapshot.offices.country.capitalProvinceId = -1; },
    (snapshot) => { snapshot.parties[0].viceChairpersonId = "missing"; },
    (snapshot) => { snapshot.parties[0].founderIds = ["missing"]; },
    (snapshot) => { snapshot.parties[0].founderIds = ["missing"]; snapshot.offices.parties = new Map(); },
    (snapshot) => { snapshot.parties[1].deputyIds = [other]; },
    (snapshot) => { snapshot.provinces[0].mayorId = "missing"; },
    (snapshot) => { snapshot.offices.governments[0].endedOn = null; },
    (snapshot) => { snapshot.advisors.people[1].legacyId = snapshot.advisors.people[0].legacyId; },
    (snapshot) => { snapshot.offices = null; },
  ]) {
    const invalid = structuredClone(saved);
    corrupt(invalid);
    assert.throws(() => restoreGame(invalid, game));
    assert.deepEqual(captureGame(game), saved);
  }
});

test("pre-migration saves load without office fields or legacy person IDs", () => {
  const game = scenario();
  const saved = captureGame(game);
  delete saved.offices;
  for (const province of saved.provinces) { delete province.mayorId; delete province.governorId; }
  for (const party of saved.parties) { delete party.viceChairpersonId; delete party.deputyIds; }
  saved.advisors.people = saved.advisors.people.filter((person) => person.id === "person.player");
  delete saved.advisors.people[0].legacyId;
  const restored = restoreGame(saved, game);
  assert.equal(restored.advisors.person().fullName, "Thousand Alley Thunder");
  assert.equal(restored.offices.parliament.adminId, null);
  assert.deepEqual(restored.offices.governments, []);
  assert.deepEqual(restored.parties.get("BKP").deputyIds, []);
});
