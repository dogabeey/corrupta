// A controller is a view of the canonical person record, not a second mutable Person copy.
export class PersonController {
  constructor(system, personId) { this.system = system; this.personId = personId; }
  get person() { return this.system.get(this.personId); }
  get advisors() { return this.system.advisors.roster.forPerson(this.personId); }
  get activeBonusEffects() { return this.person.timedEffects.toJSON(); }
  get Management() { return this.stat("Management"); }
  get Diplomacy() { return this.stat("Diplomacy"); }
  get Wisdom() { return this.stat("Wisdom"); }
  get Speech() { return this.stat("Speech"); }
  get Intrigue() { return this.stat("Intrigue"); }
  stat(stat, context = {}) { return this.system.advisors.stat(this.personId, stat, context); }
  getTitle() { return this.person.getTitle(this.system.offices); }
  updateProfile(changes) { this.person.updateProfile(changes); this.system.changed(this.personId, "profile"); }
  setBaseStat(stat, value) { this.person.setBaseStat(stat, value); this.system.changed(this.personId, "stat"); }
  changeBaseStat(stat, delta) { this.person.changeBaseStat(stat, delta); this.system.changed(this.personId, "stat"); }
  deposit(amount) { this.person.deposit(amount); this.system.changed(this.personId, "money"); }
  spend(amount) { this.person.spend(amount); this.system.changed(this.personId, "money"); }
  addAdvisor(id) { return this.system.advisors.assign(this.personId, id); }
  removeAdvisor(id) { return this.system.advisors.dismiss(id, this.personId); }
  clearAdvisors() {
    this.system.advisors.roster.clear(this.personId);
    this.system.changed(this.personId, "advisors");
  }
  addTimedEffect(effect, turns) {
    this.person.timedEffects.add(effect, turns);
    this.system.changed(this.personId, "effect");
  }
}
