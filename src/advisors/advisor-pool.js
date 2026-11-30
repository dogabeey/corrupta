import { Advisor } from "./advisor.js";
import { ADVISOR_TYPES, DEFAULT_POOL_TYPES } from "./advisor-types.js";
import { requireCount } from "../simulation/validation.js";

export class AdvisorPool {
  #advisors = new Map();
  #nextId;
  constructor({ advisors = [], nextId = 1 } = {}) {
    this.#nextId = requireCount(nextId, "Next advisor ID");
    if (nextId === 0) throw new RangeError("Next advisor ID must be positive.");
    for (const advisor of advisors) this.add(advisor);
  }
  get advisors() { return [...this.#advisors.values()]; }
  get(id) { return this.#advisors.get(id) ?? null; }
  ofType(typeId) { return this.advisors.filter((advisor) => advisor.typeId === typeId); }
  byName(typeId, name) { return this.ofType(typeId).find((advisor) => advisor.name === name) ?? null; }
  add(data) {
    const advisor = data instanceof Advisor ? data : new Advisor(data);
    if (this.#advisors.has(advisor.id)) throw new RangeError("Duplicate advisor ID.");
    this.#advisors.set(advisor.id, advisor);
    return advisor;
  }
  generate(typeId, { names, effects = [], random = Math.random }) {
    if (!Object.hasOwn(ADVISOR_TYPES, typeId)) throw new RangeError("Unknown advisor type.");
    if (!Array.isArray(effects)) throw new TypeError("The bonus pool must be an array.");
    for (const list of [names.male, names.female, names.last]) {
      if (!Array.isArray(list) || !list.length || list.some((name) => typeof name !== "string" || !name.trim())) throw new TypeError("Name lists must contain nonempty names.");
    }
    const draw = () => {
      const value = random();
      if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError("Random source must return [0, 1).");
      return value;
    };
    const pick = (list) => list[Math.floor(draw() * list.length)];
    let id;
    do {
      id = `advisor-${this.#nextId}`;
      this.#nextId = requireCount(this.#nextId + 1, "Next advisor ID");
    } while (this.#advisors.has(id));
    const portraitIndex = Math.floor(draw() * 30);
    const name = `${pick(draw() < 0.5 ? names.male : names.female)} ${pick(names.last)}`;
    const bonusEffects = effects.length ? [pick(effects)] : [];
    return this.add({ id, typeId, portraitIndex, name, costMultiplier: 0.8 + draw() * 0.4,
      effectBonusMultiplier: 0.8 + draw() * 0.4, apCostMultiplier: 0.8 + draw() * 0.4, bonusEffects });
  }
  generateDefault(options) {
    for (const typeId of DEFAULT_POOL_TYPES) for (let index = 0; index < 5; index++) this.generate(typeId, options);
  }
  generateRoster(count, options) {
    requireCount(count, "Advisor count");
    const types = Object.keys(ADVISOR_TYPES);
    for (let index = 0; index < count; index++) this.generate(types[index % types.length], options);
  }
  toJSON() { return { nextId: this.#nextId, advisors: this.advisors.map((advisor) => advisor.toJSON()) }; }
}
