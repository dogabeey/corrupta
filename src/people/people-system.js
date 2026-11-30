import { requireCount } from "../simulation/validation.js";
import { Person } from "./person.js";
import { PersonController } from "./person-controller.js";

export class PeopleSystem {
  #controllers = new Map();
  constructor(advisors, offices) {
    this.advisors = advisors;
    this.offices = offices;
    if (offices.people !== advisors.people) throw new TypeError("People and offices must share the canonical registry.");
    const legacyIds = new Set();
    for (const person of this.records.values()) {
      if (person.legacyId !== null && legacyIds.has(person.legacyId)) throw new RangeError("Duplicate legacy person ID.");
      if (person.legacyId !== null) legacyIds.add(person.legacyId);
    }
  }
  get records() { return this.advisors.people; }
  get player() { return this.get(this.advisors.player.personId); }
  get(id) { return this.advisors.person(id); }
  byLegacyId(id) { requireCount(id, "Legacy person ID"); return [...this.records.values()].find((person) => person.legacyId === id) ?? null; }
  controller(id) {
    this.get(id);
    if (!this.#controllers.has(id)) this.#controllers.set(id, new PersonController(this, id));
    return this.#controllers.get(id);
  }
  register(data) {
    const person = new Person(data);
    if (this.records.has(person.id) || (person.legacyId !== null && this.byLegacyId(person.legacyId))) throw new RangeError("Duplicate person ID.");
    this.records.set(person.id, person);
    this.changed(person.id, "registered");
    return person;
  }
  setPlayer(personId, remainingAP = 10) {
    this.get(personId);
    this.advisors.setPlayer(personId, remainingAP);
  }
  changed(personId, action) {
    const payload = { personId, action };
    this.advisors.events.emit("people.changed", payload);
    // Existing wallet/advisor views also depend on changes to the current person's funds and stats.
    this.advisors.events.emit("advisors.changed", payload);
  }
}
