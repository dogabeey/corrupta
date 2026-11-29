import { calculatePartyDistribution } from "../elections/citizen-votes.js";
import { ELECTORAL_PARTY_STYLES } from "../elections/electoral-parties.js";
import { renderDistribution } from "./ideology-distribution.js";

export function groupMinorPartyShares(distribution) {
  const visible = [];
  const population = distribution.reduce((sum, entry) => sum + entry.population, 0);
  let otherPopulation = 0;
  for (const entry of distribution) {
    if (entry.population * 1000 < population * 3) {
      otherPopulation += entry.population;
    } else {
      visible.push({ ...entry });
    }
  }
  if (otherPopulation > 0) {
    visible.push({ partyId: "OTHER", population: otherPopulation, share: otherPopulation / population });
  }
  return visible;
}

export function renderPartyDistribution(panel, groups) {
  const distribution = groupMinorPartyShares(calculatePartyDistribution(groups));
  renderDistribution(panel, distribution.map(({ partyId, share }) => ({ id: partyId, share })), {
    ...ELECTORAL_PARTY_STYLES,
    OTHER: { labelKey: "province.otherParties", color: "#9fa9b8" },
  }, "party");
}
