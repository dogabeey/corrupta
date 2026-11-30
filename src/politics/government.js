import { requireId } from "../simulation/validation.js";

export function requireDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError("Expected a simulation calendar date.");
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new RangeError("Invalid calendar date.");
  return value;
}

// IDs retain Unity's Country.ChangeableStats values for cabinet portfolios.
export const MINISTRY_AREAS = Object.freeze(["baseMonetaryValue", "baseGNP", "baseExportRate", "baseTourism", "baseCulture", "baseJobs", "baseDiplomacy", "baseTechnology", "baseMilitary", "baseSafety", "baseSocialPolitics", "basePublicService", "baseJustice", "baseEducation", "baseTaxRates", "corruption"]);

export class Government {
  constructor({ id, majorityPartyId, presidentId, vicePresidentId = null, startedOn, endedOn = null, lastElectionVotes = 0, cabinet = [] }) {
    this.id = requireId(id);
    this.majorityPartyId = requireId(majorityPartyId);
    this.presidentId = requireId(presidentId);
    this.vicePresidentId = vicePresidentId === null ? null : requireId(vicePresidentId);
    this.startedOn = requireDate(startedOn);
    this.endedOn = endedOn === null ? null : requireDate(endedOn);
    if (this.endedOn !== null && this.endedOn < this.startedOn) throw new RangeError("Government cannot end before it starts.");
    if (!Number.isFinite(lastElectionVotes) || lastElectionVotes < 0) throw new RangeError("Invalid election votes.");
    this.lastElectionVotes = lastElectionVotes;
    const ids = new Set();
    this.cabinet = Object.freeze(cabinet.map(({ id, labelKey, ministerId, areaOfInterest }) => {
      requireId(id); requireId(labelKey); requireId(ministerId);
      if (ids.has(id) || !MINISTRY_AREAS.includes(areaOfInterest)) throw new RangeError("Invalid or duplicate ministry.");
      ids.add(id);
      return Object.freeze({ id, labelKey, ministerId, areaOfInterest });
    }));
    Object.freeze(this);
  }
  get isActive() { return this.endedOn === null; }
  toJSON() { return { ...this, cabinet: this.cabinet.map((entry) => ({ ...entry })) }; }
}
