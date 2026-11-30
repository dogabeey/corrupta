import { Government, requireDate } from "./government.js";
import { requireCount, requireId } from "../simulation/validation.js";

export class PoliticalOffices {
  constructor({ people, parties, provinces, country = { nameKey: "country.turkey", capitalProvinceId: null },
    parliament = { adminId: null, maxDeputies: 100 }, governments = [] }) {
    this.people = people;
    this.parties = parties;
    this.provinces = provinces;
    this.country = Object.freeze({ nameKey: requireId(country.nameKey), capitalProvinceId: country.capitalProvinceId });
    if (country.capitalProvinceId !== null) this.province(country.capitalProvinceId);
    this.parliament = { adminId: this.personReference(parliament.adminId), maxDeputies: requireCount(parliament.maxDeputies, "Parliament capacity") };
    this.governments = [];
    const ids = new Set();
    for (const entry of governments) {
      const government = new Government(entry);
      this.validateGovernment(government);
      const previous = this.governments.at(-1);
      if (ids.has(government.id) || (previous && (previous.isActive || government.startedOn < previous.endedOn))) throw new RangeError("Invalid government history.");
      ids.add(government.id);
      this.governments.push(government);
    }
    this.validateReferences();
  }
  personReference(id) {
    if (id !== null && !this.people.has(id)) throw new RangeError("Unknown office holder.");
    return id;
  }
  province(id) {
    const city = this.provinces.find((city) => city.id === id);
    if (!city) throw new RangeError("Unknown province.");
    return city;
  }
  party(id) {
    const party = this.parties.get(id);
    if (!party) throw new RangeError("Unknown party.");
    return party;
  }
  get activeGovernment() { return this.governments.findLast((government) => government.isActive) ?? null; }
  validateGovernment(government) {
    this.party(government.majorityPartyId);
    this.personReference(government.presidentId);
    this.personReference(government.vicePresidentId);
    for (const ministry of government.cabinet) this.personReference(ministry.ministerId);
  }
  validateReferences() {
    for (const party of this.parties.values()) {
      for (const id of [...party.founderIds, ...party.chairpersonTerms.map((term) => term.personId), ...party.deputyIds]) this.personReference(id);
      this.personReference(party.viceChairpersonId);
    }
    const deputies = [...this.parties.values()].flatMap((party) => party.deputyIds);
    if (new Set(deputies).size !== deputies.length || deputies.length > this.parliament.maxDeputies) throw new RangeError("Invalid parliament membership.");
    for (const city of this.provinces) {
      this.personReference(city.mayorId ?? null);
      this.personReference(city.governorId ?? null);
    }
  }
  formGovernment(data) {
    const government = new Government({ ...data, endedOn: null });
    this.validateGovernment(government);
    if (this.governments.some(({ id }) => id === government.id)) throw new RangeError("Duplicate government ID.");
    const previous = this.governments.at(-1);
    if (previous && government.startedOn < (previous.endedOn ?? previous.startedOn)) throw new RangeError("Government succession must be chronological.");
    if (previous?.isActive) this.governments[this.governments.length - 1] = new Government({ ...previous.toJSON(), endedOn: government.startedOn });
    this.governments.push(government);
    return government;
  }
  endGovernment(endedOn) {
    requireDate(endedOn);
    const active = this.activeGovernment;
    if (!active) throw new RangeError("No active government.");
    const ended = new Government({ ...active.toJSON(), endedOn });
    this.governments[this.governments.length - 1] = ended;
  }
  setParliamentAdmin(personId) { this.parliament.adminId = this.personReference(personId); }
  appointChairperson(partyId, personId, startedOn) {
    this.personReference(personId);
    if (personId === null) throw new RangeError("Chairperson is required.");
    this.party(partyId).appointChairperson(personId, startedOn);
  }
  setViceChairperson(partyId, personId) { this.party(partyId).viceChairpersonId = this.personReference(personId); }
  setDeputies(partyId, ids) {
    const party = this.party(partyId);
    const deputies = [...new Set(ids.map((id) => {
      if (id === null) throw new RangeError("Deputy is required.");
      return this.personReference(id);
    }))];
    const otherCount = [...this.parties.values()].filter((entry) => entry !== party).reduce((sum, entry) => sum + entry.deputyIds.length, 0);
    if (otherCount + deputies.length > this.parliament.maxDeputies || [...this.parties.values()].some((entry) => entry !== party && entry.deputyIds.some((id) => deputies.includes(id)))) throw new RangeError("Invalid parliament membership.");
    party.deputyIds = Object.freeze(deputies);
    party.parliamentSeats = deputies.length;
  }
  appointMayor(provinceId, personId) { this.province(provinceId).mayorId = this.personReference(personId); }
  appointGovernor(provinceId, personId) { this.province(provinceId).governorId = this.personReference(personId); }
  toJSON() {
    return { country: { ...this.country }, parliament: { ...this.parliament }, governments: this.governments.map((entry) => entry.toJSON()) };
  }
}
