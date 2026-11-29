import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ElectionDatabase } from "./election-database.js";
import { assignLastLocalElectionVotes, calculatePartyDistribution } from "./citizen-votes.js";
import { initializeProvinces, calculateCityStatistics } from "../game-data.js";
import { ELECTORAL_PARTY_STYLES } from "./electoral-parties.js";
import { catalogs } from "../localization/localization.js";
import { apportion } from "../simulation/apportion.js";

const snapshot = JSON.parse(readFileSync(new URL("../../Content/Assets/Data/latest-local-election.json", import.meta.url), "utf8"));
const definitions = JSON.parse(readFileSync(new URL("../../Content/Assets/Maps/cities.json", import.meta.url), "utf8"));

test("latest mayoral snapshot covers 81 cities and all ballot parties are localized", () => {
  assert.equal(snapshot.date, "2024-03-31");
  assert.equal(snapshot.provinces.length, 81);
  assert.equal(snapshot.provinces.filter((province) => province.scope === "metropolitan-mayor").length, 30);
  assert.equal(snapshot.provinces.filter((province) => province.scope === "province-capital-mayor").length, 51);
  assert.deepEqual(new Set(snapshot.provinces.map((province) => province.provinceId)), new Set(definitions.map((city) => city.id)));
  for (const id of Object.keys(snapshot.parties)) {
    const style = ELECTORAL_PARTY_STYLES[id];
    assert.ok(style, id);
    for (const catalog of Object.values(catalogs)) assert.ok(catalog[style.labelKey], style.labelKey);
  }
});

test("citizen ballots preserve every resident, ideology and attribute, including tiny party shares", () => {
  const groups = [{ population: 7, ideology: "Socialism", wealth: 50, party: "BKP" }, { population: 6, ideology: "Autonomism", wealth: 60, party: "CXP" }];
  const original = structuredClone(groups);
  const assigned = assignLastLocalElectionVotes(groups, { CHP: 5, DEM: 4, TIP: 1 });
  assert.deepEqual(groups, original);
  assert.deepEqual(calculatePartyDistribution(assigned).map(({ partyId, population }) => [partyId, population]), [["CHP", 7], ["DEM", 5], ["TIP", 1]]);
  for (const original of groups) {
    const fragments = assigned.filter((group) => group.ideology === original.ideology);
    assert.equal(fragments.reduce((sum, group) => sum + group.population, 0), original.population);
    assert.ok(fragments.every((group) => group.wealth === original.wealth && group.party === original.party));
  }
});

test("81 province results and municipality ownership are derived from citizen ballots", () => {
  const database = new ElectionDatabase(snapshot);
  const provinces = initializeProvinces(definitions, () => 0.25, database);
  const original = initializeProvinces(definitions, () => 0.25);
  const winners = {};
  for (const [index, city] of provinces.entries()) {
    const source = database.sourceForProvince(city.id);
    const result = database.resultForProvince(city.id);
    assert.deepEqual(calculateCityStatistics(city.citizenGroups), calculateCityStatistics(original[index].citizenGroups), city.name);
    assert.ok(city.citizenGroups.every((group) => group.lastLocalElectionPartyId && group.population <= 100_000));
    const sourceWinner = Object.entries(source.votes).sort((a, b) => b[1] - a[1])[0][0];
    assert.equal(city.municipalityPartyId, sourceWinner, city.name);
    assert.equal(result.winnerPartyId, calculatePartyDistribution(city.citizenGroups)[0].partyId);
    assert.equal(result.population, city.population);
    const voteTotal = Object.values(source.votes).reduce((sum, count) => sum + count, 0);
    assert.equal(result.parties.reduce((sum, entry) => sum + entry.votes, 0), voteTotal);
    for (const entry of result.parties) {
      assert.ok(Math.abs(entry.population - city.population * source.votes[entry.partyId] / voteTotal) < 1, `${city.name}: ${entry.partyId}`);
    }
    winners[city.municipalityPartyId] = (winners[city.municipalityPartyId] ?? 0) + 1;
  }
  assert.deepEqual(winners, { AKP: 24, CHP: 35, MHP: 8, YRP: 2, DEM: 10, IYI: 1, BBP: 1 });
  assert.equal(database.toJSON().provinces.length, 81);
});

test("recording changed citizen ballots replaces the latest result and protects stored values", () => {
  const database = new ElectionDatabase(snapshot);
  const city = snapshot.provinces[0];
  const ids = Object.keys(city.votes);
  const first = database.recordProvince(city.provinceId, [{ population: 10, lastLocalElectionPartyId: ids[0] }]);
  first.winnerPartyId = "tampered";
  assert.equal(database.resultForProvince(city.provinceId).winnerPartyId, ids[0]);
  database.recordProvince(city.provinceId, [{ population: 10, lastLocalElectionPartyId: ids[1] }]);
  assert.equal(database.resultForProvince(city.provinceId).winnerPartyId, ids[1]);
  assert.equal(database.toJSON().provinces.length, 1);
  const source = database.sourceForProvince(city.provinceId);
  source.votes[ids[0]] = 0;
  assert.equal(database.sourceForProvince(city.provinceId).votes[ids[0]], city.votes[ids[0]]);
  assert.throws(() => database.sourceForProvince(-1));
  assert.throws(() => database.recordProvince(city.provinceId, [{ population: 1, lastLocalElectionPartyId: "UNKNOWN" }]));
  assert.throws(() => assignLastLocalElectionVotes([{ population: 10 }], { CHP: 0 }));
});

test("apportionment stays exact beyond safe multiplication and breaks ties deterministically", () => {
  assert.deepEqual(apportion(16_000_003, [400_000_000, 300_000_000, 100_000_000]), [8_000_002, 6_000_001, 2_000_000]);
  assert.deepEqual(apportion(1, [1, 1]), [1, 0]);
  assert.throws(() => apportion(10, [-1, 2]));
});
