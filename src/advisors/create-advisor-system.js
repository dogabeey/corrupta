import { AdvisorSystem } from "./advisor-system.js";
import names from "./data/names.json" with { type: "json" };

export function createAdvisorSystem({ random = Math.random } = {}) {
  const system = new AdvisorSystem({
    people: [{ id: "person.player", firstName: "Thousand Alley", lastName: "Thunder", personalMoneyMinor: 100_000 }],
    player: { personId: "person.player", remainingAP: 10 },
    // Actual effect serialized in Unity demo.unity, not a newly invented bonus pool.
    effectPool: [{ target: "MonthlyPopularity", operation: "Multiply", value: 40, scope: 1, occupationKey: "occupation.academician" }],
  });
  system.pool.generateDefault({ names, effects: system.effectPool.bonusEffects, random });
  return system;
}
