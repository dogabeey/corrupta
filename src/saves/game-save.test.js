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
});
