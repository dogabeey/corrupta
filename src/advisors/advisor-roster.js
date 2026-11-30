export class AdvisorRoster {
  #assignments = new Map();
  constructor(people, pool, assignments = []) {
    this.people = people;
    this.pool = pool;
    for (const { personId, advisorId } of assignments) {
      if (this.#assignments.has(advisorId)) throw new RangeError("Duplicate advisor assignment.");
      this.assign(personId, advisorId);
    }
  }
  ownerOf(advisorId) { return this.#assignments.get(advisorId) ?? null; }
  forPerson(personId) {
    if (!this.people.has(personId)) throw new RangeError("Unknown person.");
    return [...this.#assignments].filter(([, owner]) => owner === personId).map(([id]) => this.pool.get(id));
  }
  assign(personId, advisorId) {
    if (!this.people.has(personId) || !this.pool.get(advisorId)) throw new RangeError("Unknown person or advisor.");
    const owner = this.ownerOf(advisorId);
    if (owner === personId) return false;
    if (owner !== null) throw new RangeError("Advisor is already assigned to another person.");
    if (this.forPerson(personId).some((advisor) => advisor.typeId === this.pool.get(advisorId).typeId)) {
      throw new RangeError("This advisor role is already occupied.");
    }
    this.#assignments.set(advisorId, personId);
    return true;
  }
  remove(personId, advisorId) {
    if (this.ownerOf(advisorId) !== personId) return false;
    return this.#assignments.delete(advisorId);
  }
  clear(personId) {
    for (const advisor of this.forPerson(personId)) this.remove(personId, advisor.id);
  }
  toJSON() { return [...this.#assignments].map(([advisorId, personId]) => ({ advisorId, personId })); }
}
