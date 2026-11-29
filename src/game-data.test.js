import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ELECTORAL_IDEOLOGY_PROFILES } from "./politics/electoral-ideology-profiles.js";
import {
  calculateCityStatistics,
  generateCitizenGroups,
  initializeProvinces,
  IDEOLOGY_STYLES,
} from "./game-data.js";

const partyVotes = {
  AKP: 1,
  CHP: 1,
  MHP: 1,
  IYI: 1,
  YSP: 1,
  YRP: 1,
  ZAFER: 1,
  TIP: 1,
  OTHER: 1,
};

test("electoral profiles allocate all weight to registered ideologies", () => {
  for (const profile of Object.values(ELECTORAL_IDEOLOGY_PROFILES)) {
    assert.equal(Object.values(profile).reduce((sum, weight) => sum + weight, 0), 100);
    for (const [ideology, weight] of Object.entries(profile)) {
      assert.ok(Object.hasOwn(IDEOLOGY_STYLES, ideology));
      assert.ok(Number.isSafeInteger(weight) && weight > 0);
    }
  }
});

test("YSP creates an autonomist majority with a socialist minority; TIP stays socialist", () => {
  const votes = Object.fromEntries(Object.keys(partyVotes).map((party) => [party, 0]));
  votes.YSP = 100;
  votes.TIP = 100;
  const groups = generateCitizenGroups(1000, votes, () => 0.25);
  const totals = Object.fromEntries(calculateCityStatistics(groups).ideologies.map(
    ({ ideology, population }) => [ideology, population],
  ));
  assert.deepEqual(totals, { Socialism: 600, Autonomism: 400 });
});

test("all provinces preserve population and reflect local YSP strength without geographic overrides", () => {
  const definitions = JSON.parse(readFileSync(new URL("../Content/Assets/Maps/cities.json", import.meta.url), "utf8"));
  const provinces = initializeProvinces(definitions, () => 0.25);
  assert.equal(provinces.length, 81);
  let total = 0;
  for (const city of provinces) {
    const statistics = calculateCityStatistics(city.citizenGroups);
    assert.equal(statistics.population, city.population, city.name);
    total += statistics.population;
    const votes = Object.values(city.partyVotes).reduce((sum, count) => sum + count, 0);
    const autonomists = statistics.ideologies.find(({ ideology }) => ideology === "Autonomism")?.population ?? 0;
    const socialists = statistics.ideologies.find(({ ideology }) => ideology === "Socialism")?.population ?? 0;
    assert.ok(Math.abs(autonomists - city.population * city.partyVotes.YSP * 0.8 / votes) < 1, city.name);
    assert.ok(Math.abs(socialists - city.population * (city.partyVotes.YSP * 0.2 + city.partyVotes.TIP) / votes) < 1, city.name);
    assert.deepEqual(city.citizenGroups, generateCitizenGroups(city.population, city.partyVotes, () => 0.25));
  }
  assert.equal(total, 86_092_168);
  for (const name of ["Diyarbakır", "Van", "Hakkari", "Şırnak"]) {
    const city = provinces.find((province) => province.name === name);
    assert.equal(calculateCityStatistics(city.citizenGroups).ideologies[0].ideology, "Autonomism", name);
  }
});

test("population allocation gives every resident to a group, including remainder groups", () => {
  const groups = generateCitizenGroups(1_000_003, partyVotes, () => 0.25);

  assert.equal(groups.reduce((sum, group) => sum + group.population, 0), 1_000_003);
  assert.ok(groups.every((group) => group.population > 0 && group.population <= 100_000));
  assert.ok(groups.some((group) => group.population < 100_000));
});

test("statistics weight attributes by residents rather than group count", () => {
  const statistics = calculateCityStatistics([
    {
      ideology: "Centrism",
      population: 1,
      wealth: 0,
      happiness: 20,
      education: 30,
      partisanship: 40,
    },
    {
      ideology: "Nationalism",
      population: 3,
      wealth: 100,
      happiness: 80,
      education: 70,
      partisanship: 60,
    },
  ]);

  assert.equal(statistics.population, 4);
  assert.equal(statistics.wealth, 75);
  assert.equal(statistics.ideologies[0].ideology, "Nationalism");
  assert.equal(statistics.ideologies[0].share, 0.75);
});
