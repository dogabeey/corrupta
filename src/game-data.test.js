import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCityStatistics,
  generateCitizenGroups,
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
