import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createNewSession } from "./game-session.js";
import { ElectionDatabase } from "./elections/election-database.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

test("new sessions regenerate population and advisors and reset personal, party and view state", () => {
  const definitions = read("../Content/Assets/Maps/cities.json").slice(0, 1);
  const elections = new ElectionDatabase(read("../Content/Assets/Data/latest-local-election.json"));
  const first = createNewSession(definitions, elections, () => 0.4);
  first.advisors.hire(first.advisors.availableAdvisors[0].id);
  first.parties.get("BKP").deposit(500);
  first.provinces[0].citizenGroups[0].education = 99;
  first.view.zoom = 8;
  const next = createNewSession(definitions, elections, () => 0.6);
  assert.equal(next.advisors.person().personalMoneyMinor, 100000);
  assert.equal(next.advisors.roster.forPerson(next.advisors.player.personId).length, 0);
  assert.equal(next.parties.get("BKP").treasuryMinor, 0);
  assert.equal(next.provinces[0].citizenGroups[0].education, 60);
  assert.notDeepEqual(first.advisors.pool.toJSON(), next.advisors.pool.toJSON());
  assert.equal(next.provinces[0].citizenGroups.reduce((sum, group) => sum + group.population, 0), definitions[0].population);
  assert.equal(next.view.mapMode, "province");
  assert.equal(next.view.zoom, 1);
  assert.equal(next.view.panel, null);
  assert.equal(next.view.selectedProvinceId, null);
  assert.equal(definitions[0].citizenGroups, undefined);
});
