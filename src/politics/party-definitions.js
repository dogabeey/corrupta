import { PoliticalParty } from "./political-party.js";

// Scenario data can supply leaders, founders and finances when they are defined.
const definitions = Object.freeze([
  Object.freeze({ id: "BKP", nameKey: "party.BKP.name", abbreviationKey: "party.BKP.abbreviation", color: "#63a5eb" }),
  Object.freeze({ id: "CXP", nameKey: "party.CXP.name", abbreviationKey: "party.CXP.abbreviation", color: "#eb6570" }),
]);

export const PLAYABLE_PARTY_IDS = Object.freeze(definitions.map((definition) => definition.id));

export function createPoliticalParties() {
  return new Map(definitions.map((definition) => [definition.id, new PoliticalParty(definition)]));
}
