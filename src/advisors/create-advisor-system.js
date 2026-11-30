import legacyPeople from "../people/data/unity-people.json" with { type: "json" };
import { AdvisorSystem } from "./advisor-system.js";
import names from "./data/names.json" with { type: "json" };

export function createAdvisorSystem({ random = Math.random } = {}) {
  const system = new AdvisorSystem({
    people: legacyPeople.people.map((person) => ({ ...person, personalMoneyMinor: person.id === "person.player" ? 100_000 : person.personalMoneyMinor })),
    player: { personId: "person.player", remainingAP: 10 },
    // Actual effect serialized in Unity demo.unity, not a newly invented bonus pool.
    effectPool: [{ target: "MonthlyPopularity", operation: "Multiply", value: 40, scope: 1, occupationKey: "occupation.academician" }],
  });
  const draw = random();
  if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new RangeError("Random source must return [0, 1).");
  system.pool.generateRoster(20 + Math.floor(draw * 11), { names, effects: system.effectPool.bonusEffects, random });
  return system;
}
