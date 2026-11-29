import { apportion } from "../simulation/apportion.js";

export function assignLastLocalElectionVotes(groups, votes) {
  const parties = Object.keys(votes).sort();
  const population = groups.reduce((sum, group) => sum + group.population, 0);
  const remaining = apportion(population, parties.map((party) => votes[party]));
  const assigned = [];
  // Split existing groups without changing ideology, attributes, or total population.
  // Each row follows remaining party weights; final column totals stay exact.
  for (const group of groups) {
    const sizes = apportion(group.population, remaining);
    sizes.forEach((size, index) => {
      if (size === 0) return;
      assigned.push({ ...group, population: size, lastLocalElectionPartyId: parties[index] });
      remaining[index] -= size;
    });
  }
  return assigned;
}

export function calculatePartyDistribution(groups) {
  const counts = new Map();
  let population = 0;
  for (const group of groups) {
    if (!group.lastLocalElectionPartyId || !Number.isSafeInteger(group.population) || group.population <= 0) {
      throw new TypeError("Citizen groups need a last local election party and positive population.");
    }
    population += group.population;
    counts.set(group.lastLocalElectionPartyId, (counts.get(group.lastLocalElectionPartyId) ?? 0) + group.population);
  }
  return [...counts].map(([partyId, count]) => ({ partyId, population: count, share: count / population }))
    .sort((a, b) => b.population - a.population || a.partyId.localeCompare(b.partyId, "en"));
}
