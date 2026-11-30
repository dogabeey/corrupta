function requireId(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`${field} is required.`);
  return value;
}

function requireCount(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`${field} must be a nonnegative safe integer.`);
  return value;
}

function requireDate(value, field) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TypeError(`${field} must be an ISO calendar date.`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError(`${field} is not a valid calendar date.`);
  }
  return value;
}

export class PoliticalParty {
  #treasuryMinor;
  #chairpersonTerms;

  constructor({
    id, nameKey, abbreviationKey, color = "#acb7c0", ideologyIds = [],
    founderIds = [], foundedOn = null, chairpersonTerms = [],
    treasuryMinor = 0, currency = "TRY", memberCount = 0,
    parliamentSeats = 0, headquartersProvinceId = null, status = "active", viceChairpersonId = null, deputyIds = [],
  }) {
    this.id = requireId(id, "Party ID");
    this.nameKey = requireId(nameKey, "Party name key");
    this.abbreviationKey = requireId(abbreviationKey, "Party abbreviation key");
    if (!/^#[\da-fA-F]{6}$/.test(color)) throw new TypeError("Party color must be an RGB hex color.");
    if (!/^[A-Z]{3}$/.test(currency)) throw new TypeError("Currency must be a three-letter code.");
    if (!["active", "suspended", "dissolved"].includes(status)) throw new RangeError("Unknown party status.");
    if (!Array.isArray(ideologyIds) || !Array.isArray(founderIds) || !Array.isArray(chairpersonTerms)) {
      throw new TypeError("Party ideologies, founders and leadership terms must be arrays.");
    }
    if (headquartersProvinceId !== null && (!Number.isSafeInteger(headquartersProvinceId) || headquartersProvinceId <= 0)) {
      throw new RangeError("Headquarters must reference a positive province ID.");
    }
    if (!Array.isArray(deputyIds)) throw new TypeError("Deputy IDs must be an array.");
    this.viceChairpersonId = viceChairpersonId === null ? null : requireId(viceChairpersonId, "Vice chairperson ID");
    this.deputyIds = Object.freeze([...new Set(deputyIds.map((id) => requireId(id, "Deputy ID")))]);
    this.color = color;
    this.currency = currency;
    this.status = status;
    this.ideologyIds = Object.freeze([...new Set(ideologyIds.map((id) => requireId(id, "Ideology ID")))]);
    this.founderIds = Object.freeze([...new Set(founderIds.map((id) => requireId(id, "Founder ID")))]);
    this.foundedOn = foundedOn === null ? null : requireDate(foundedOn, "Founding date");
    this.headquartersProvinceId = headquartersProvinceId;
    this.memberCount = requireCount(memberCount, "Member count");
    this.parliamentSeats = requireCount(parliamentSeats, "Parliament seats");
    this.#treasuryMinor = requireCount(treasuryMinor, "Treasury");
    this.#chairpersonTerms = [];
    for (const [index, term] of chairpersonTerms.entries()) {
      if (term.endedOn == null && index !== chairpersonTerms.length - 1) {
        throw new RangeError("Only the last leadership term may be open.");
      }
      this.appointChairperson(term.personId, term.startedOn);
      if (term.endedOn !== null && term.endedOn !== undefined) this.endChairpersonTerm(term.endedOn);
    }
  }

  get currentChairpersonId() {
    const term = this.#chairpersonTerms.at(-1);
    return term && term.endedOn === null ? term.personId : null;
  }

  get chairpersonTerms() {
    return this.#chairpersonTerms.map((term) => ({ ...term }));
  }

  get formerChairpersonIds() {
    return [...new Set(this.#chairpersonTerms.filter((term) => term.endedOn !== null).map((term) => term.personId))];
  }

  get treasuryMinor() {
    return this.#treasuryMinor;
  }

  appointChairperson(personId, startedOn) {
    requireId(personId, "Chairperson ID");
    requireDate(startedOn, "Term start");
    const previous = this.#chairpersonTerms.at(-1);
    const earliest = previous ? previous.endedOn ?? previous.startedOn : this.foundedOn;
    if (earliest !== null && startedOn < earliest) throw new RangeError("Leadership terms must follow chronological order.");
    if (previous?.endedOn === null) previous.endedOn = startedOn;
    this.#chairpersonTerms.push({ personId, startedOn, endedOn: null });
  }

  endChairpersonTerm(endedOn) {
    requireDate(endedOn, "Term end");
    const current = this.#chairpersonTerms.at(-1);
    if (!current || current.endedOn !== null) throw new Error("The party has no current chairperson.");
    if (endedOn < current.startedOn) throw new RangeError("A leadership term cannot end before it starts.");
    current.endedOn = endedOn;
  }

  deposit(amountMinor) {
    requireCount(amountMinor, "Deposit");
    this.#treasuryMinor = requireCount(this.#treasuryMinor + amountMinor, "Treasury");
  }

  spend(amountMinor) {
    requireCount(amountMinor, "Spending");
    if (amountMinor > this.#treasuryMinor) throw new RangeError("Insufficient party funds.");
    this.#treasuryMinor -= amountMinor;
  }

  toJSON() {
    return {
      id: this.id, nameKey: this.nameKey, abbreviationKey: this.abbreviationKey,
      color: this.color, ideologyIds: [...this.ideologyIds], founderIds: [...this.founderIds],
      foundedOn: this.foundedOn, chairpersonTerms: this.chairpersonTerms,
      treasuryMinor: this.treasuryMinor, currency: this.currency,
      memberCount: this.memberCount, parliamentSeats: this.parliamentSeats,
      headquartersProvinceId: this.headquartersProvinceId, status: this.status,
      viceChairpersonId: this.viceChairpersonId, deputyIds: [...this.deputyIds],
    };
  }
}
