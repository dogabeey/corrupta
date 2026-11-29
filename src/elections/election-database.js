import { apportion } from "../simulation/apportion.js";
import { calculatePartyDistribution } from "./citizen-votes.js";

// A single latest-election snapshot; there is no growing archive or server dependency.
export class ElectionDatabase {
  #sources = new Map();
  #results = new Map();

  constructor(snapshot) {
    if (snapshot.schemaVersion !== 1 || !snapshot.electionId || !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.date)) {
      throw new TypeError("Invalid latest election snapshot.");
    }
    this.electionId = snapshot.electionId;
    this.date = snapshot.date;
    this.partyIds = new Set(Object.keys(snapshot.parties));
    for (const result of snapshot.provinces) {
      if (!Number.isSafeInteger(result.provinceId) || this.#sources.has(result.provinceId) ||
          Object.keys(result.votes).some((id) => !this.partyIds.has(id))) {
        throw new TypeError("Invalid or duplicate election province.");
      }
      apportion(1, Object.values(result.votes));
      this.#sources.set(result.provinceId, structuredClone(result));
    }
  }

  sourceForProvince(provinceId) {
    const source = this.#sources.get(provinceId);
    if (!source) throw new Error(`No latest local election for province ${provinceId}.`);
    return structuredClone(source);
  }

  recordProvince(provinceId, groups) {
    const source = this.sourceForProvince(provinceId);
    const distribution = calculatePartyDistribution(groups);
    if (!distribution.length || distribution.some((entry) => !Object.hasOwn(source.votes, entry.partyId))) {
      throw new TypeError("Citizen votes do not match the province ballot.");
    }
    const totalVotes = Object.values(source.votes).reduce((sum, count) => sum + count, 0);
    const votes = apportion(totalVotes, distribution.map((entry) => entry.population));
    const result = {
      electionId: this.electionId,
      date: this.date,
      provinceId,
      winnerPartyId: distribution[0].partyId,
      population: distribution.reduce((sum, entry) => sum + entry.population, 0),
      parties: distribution.map((entry, index) => ({ ...entry, votes: votes[index] })),
    };
    this.#results.set(provinceId, structuredClone(result));
    return result;
  }

  resultForProvince(provinceId) {
    return structuredClone(this.#results.get(provinceId) ?? null);
  }

  toJSON() {
    return { electionId: this.electionId, date: this.date, provinces: [...this.#results.values()].map((result) => structuredClone(result)) };
  }
}
