import { AdvisorPool } from "./advisor-pool.js";
import { AdvisorRoster } from "./advisor-roster.js";
import { Person } from "../people/person.js";
import { PlayerState } from "../people/player-state.js";
import { BonusEffectPool } from "../effects/bonus-effect-pool.js";
import { collectBonuses, evaluateBonuses } from "../effects/bonus-effect.js";
import { SimulationEvents } from "../simulation/simulation-events.js";
import { requireCount } from "../simulation/validation.js";

export class AdvisorSystem {
  constructor({ people = [], player, pool = {}, assignments = [], effectPool = [], turn = 0,
    baseAdvisorCostMinor = 10_000, baseAdvisorSalaryMinor = 2000 }) {
    this.people = new Map();
    const legacyIds = new Set();
    for (const data of people) {
      const person = new Person(data);
      if (this.people.has(person.id)) throw new RangeError("Duplicate person ID.");
      if (person.legacyId !== null && legacyIds.has(person.legacyId)) throw new RangeError("Duplicate legacy person ID.");
      if (person.legacyId !== null) legacyIds.add(person.legacyId);
      this.people.set(person.id, person);
    }
    this.player = new PlayerState(player);
    if (!this.people.has(this.player.personId)) throw new RangeError("Player must reference an existing person.");
    this.pool = new AdvisorPool(pool);
    this.roster = new AdvisorRoster(this.people, this.pool, assignments);
    this.effectPool = new BonusEffectPool(effectPool);
    this.turn = requireCount(turn, "Turn");
    this.baseAdvisorCostMinor = requireCount(baseAdvisorCostMinor, "Base advisor cost");
    this.baseAdvisorSalaryMinor = requireCount(baseAdvisorSalaryMinor, "Base advisor salary");
    this.events = new SimulationEvents();
  }
  setPlayer(personId, remainingAP = 10) {
    this.person(personId);
    const player = new PlayerState({ personId, remainingAP });
    this.player = player;
    this.events.emit("people.changed", { personId, action: "player" });
    this.events.emit("advisors.changed", { personId, action: "player" });
  }
  get availableAdvisors() { return this.pool.advisors.filter((advisor) => this.roster.ownerOf(advisor.id) === null); }
  person(personId = this.player.personId) {
    const person = this.people.get(personId);
    if (!person) throw new RangeError("Unknown person.");
    return person;
  }
  bonuses(personId = this.player.personId) {
    return [...collectBonuses(this.roster.forPerson(personId)), ...this.person(personId).timedEffects.bonusEffects];
  }
  stat(personId, stat, context = {}) {
    return this.person(personId).stat(stat, collectBonuses(this.roster.forPerson(personId)), context);
  }
  evaluate(personId, target, baseValue, context = {}) {
    return evaluateBonuses(baseValue, this.bonuses(personId), target, { ideologyId: this.person(personId).ideologyId, ...context });
  }
  quote(advisorId, personId = this.player.personId) {
    this.person(personId);
    const advisor = this.pool.get(advisorId);
    if (!advisor) throw new RangeError("Unknown advisor.");
    let cost = advisor.costMinor(this.baseAdvisorCostMinor);
    cost = this.evaluate(personId, "AllCostReduction", cost);
    cost = this.evaluate(personId, "AdvisorCostReduction", cost);
    return requireCount(Math.ceil(Math.max(0, cost) / 100) * 100, "Advisor cost");
  }
  hire(advisorId, personId = this.player.personId) {
    const person = this.person(personId);
    const status = this.hireStatus(advisorId, personId);
    if (status === "insufficientFunds") throw new RangeError("Insufficient personal funds.");
    if (status !== "available") throw new RangeError("Advisor is unavailable or the role is occupied.");
    const cost = this.quote(advisorId, personId);
    person.spend(cost);
    this.roster.assign(personId, advisorId);
    this.events.emit("advisors.changed", { personId, advisorId, action: "hired", costMinor: cost });
    return this.pool.get(advisorId);
  }
  hireStatus(advisorId, personId = this.player.personId) {
    const person = this.person(personId);
    const advisor = this.pool.get(advisorId);
    if (!advisor || this.roster.ownerOf(advisorId) !== null) return "unavailable";
    if (this.roster.forPerson(personId).some((assigned) => assigned.typeId === advisor.typeId)) return "occupied";
    if (person.personalMoneyMinor < this.quote(advisorId, personId)) return "insufficientFunds";
    return "available";
  }
  salaryQuote(advisorId, personId = this.player.personId) {
    const advisor = this.pool.get(advisorId);
    if (!advisor) throw new RangeError("Unknown advisor.");
    let salary = advisor.salaryMinor(this.baseAdvisorSalaryMinor);
    salary = this.evaluate(personId, "AllCostReduction", salary);
    salary = this.evaluate(personId, "AdvisorSalaryReduction", salary);
    return requireCount(Math.ceil(Math.max(0, salary) / 100) * 100, "Advisor salary");
  }
  assign(personId, advisorId) {
    const changed = this.roster.assign(personId, advisorId);
    if (changed) this.events.emit("advisors.changed", { personId, advisorId, action: "assigned" });
    return changed;
  }
  dismiss(advisorId, personId = this.player.personId) {
    this.person(personId);
    const changed = this.roster.remove(personId, advisorId);
    if (changed) this.events.emit("advisors.changed", { personId, advisorId, action: "dismissed" });
    return changed;
  }
  advanceTurn() {
    const nextTurn = requireCount(this.turn + 1, "Turn");
    for (const person of this.people.values()) person.timedEffects.advanceTurn();
    this.turn = nextTurn;
    this.events.emit("turn.passed", { turn: this.turn });
  }
  toJSON() {
    return { schemaVersion: 1, people: [...this.people.values()].map((person) => person.toJSON()),
      player: this.player.toJSON(), pool: this.pool.toJSON(), assignments: this.roster.toJSON(),
      effectPool: this.effectPool.toJSON(), turn: this.turn, baseAdvisorCostMinor: this.baseAdvisorCostMinor,
      baseAdvisorSalaryMinor: this.baseAdvisorSalaryMinor };
  }
  static fromJSON(snapshot) {
    if (snapshot?.schemaVersion !== 1) throw new RangeError("Unknown advisor save schema.");
    return new AdvisorSystem(snapshot);
  }
}
