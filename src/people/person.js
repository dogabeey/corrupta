import { PERSON_TITLES, resolvePersonTitle } from "./person-titles.js";
import { IDEOLOGY_STYLES } from "../game-data.js";
import { requireId, requireFinite, requireCount } from "../simulation/validation.js";
import { TimedBonusEffects } from "../effects/timed-bonus-effects.js";
import { evaluateBonuses } from "../effects/bonus-effect.js";

export const PERSON_STATS = Object.freeze(["Management", "Diplomacy", "Wisdom", "Speech", "Intrigue"]);

export class Person {
  #moneyMinor;
  constructor({ id, firstName, lastName, age = 30, fame = 0, corruption = 0, ideologyId = null,
    baseStats = {}, personalMoneyMinor = 0, timedEffects = [], legacyId = null }) {
    this.id = requireId(id);
    this.legacyId = legacyId === null ? null : requireCount(legacyId, "Legacy person ID");
    this.firstName = requireId(firstName, "First name");
    this.lastName = requireId(lastName, "Last name");
    this.age = requireFinite(age, "Age");
    if (age < 0) throw new RangeError("Age cannot be negative.");
    for (const [field, value] of Object.entries({ fame, corruption })) {
      if (requireFinite(value, field) < 0 || value > 100) throw new RangeError(`${field} must be between 0 and 100.`);
      this[field] = value;
    }
    if (ideologyId !== null && !Object.hasOwn(IDEOLOGY_STYLES, ideologyId)) throw new RangeError("Unknown person ideology.");
    this.ideologyId = ideologyId;
    if (Object.keys(baseStats).some((stat) => !PERSON_STATS.includes(stat))) throw new RangeError("Unknown person stat.");
    this.baseStats = Object.freeze(Object.fromEntries(PERSON_STATS.map((stat) => {
      const value = requireFinite(baseStats[stat] ?? 0, stat);
      if (value < 0 || value > 100) throw new RangeError("Base person stats must be between 0 and 100.");
      return [stat, value];
    })));
    this.#moneyMinor = requireCount(personalMoneyMinor, "Personal money");
    this.timedEffects = new TimedBonusEffects(timedEffects);
  }
  updateProfile(changes) {
    const fields = ["firstName", "lastName", "age", "fame", "corruption", "ideologyId"];
    if (!changes || typeof changes !== "object" || Array.isArray(changes) || Object.keys(changes).some((key) => !fields.includes(key))) throw new RangeError("Unknown profile field.");
    const validated = new Person({ ...this.toJSON(), ...changes });
    for (const key of fields) this[key] = validated[key];
  }
  setBaseStat(stat, value) {
    if (!PERSON_STATS.includes(stat) || !Number.isFinite(value) || value < 0 || value > 100) throw new RangeError("Invalid base person stat.");
    this.baseStats = Object.freeze({ ...this.baseStats, [stat]: value });
  }
  changeBaseStat(stat, delta) {
    requireFinite(delta, "Stat change");
    if (!PERSON_STATS.includes(stat)) throw new RangeError("Unknown person stat.");
    this.setBaseStat(stat, Math.max(0, Math.min(100, this.baseStats[stat] + delta)));
  }
  getTitle(offices) { return resolvePersonTitle(this.id, offices); }
  titlePresentation(offices) {
    return { ...PERSON_TITLES[this.getTitle(offices)], countryNameKey: offices.country.nameKey };
  }
  get fullName() { return `${this.firstName} ${this.lastName}`; }
  get personalMoneyMinor() { return this.#moneyMinor; }
  deposit(amount) { this.#moneyMinor = requireCount(this.#moneyMinor + requireCount(amount), "Personal money"); }
  spend(amount) {
    requireCount(amount);
    if (amount > this.#moneyMinor) throw new RangeError("Insufficient personal funds.");
    this.#moneyMinor -= amount;
  }
  stat(stat, advisorBonuses = [], context = {}) {
    if (!PERSON_STATS.includes(stat)) throw new RangeError("Unknown person stat.");
    return evaluateBonuses(this.baseStats[stat], [...advisorBonuses, ...this.timedEffects.bonusEffects], stat,
      { ideologyId: this.ideologyId, ...context });
  }
  toJSON() {
    return { id: this.id, legacyId: this.legacyId, firstName: this.firstName, lastName: this.lastName, age: this.age,
      fame: this.fame, corruption: this.corruption, ideologyId: this.ideologyId,
      baseStats: { ...this.baseStats }, personalMoneyMinor: this.personalMoneyMinor, timedEffects: this.timedEffects.toJSON() };
  }
}
