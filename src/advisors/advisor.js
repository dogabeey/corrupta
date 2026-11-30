import { ADVISOR_TYPES } from "./advisor-types.js";
import { BonusEffect } from "../effects/bonus-effect.js";
import { requireCount, requireFinite, requireId } from "../simulation/validation.js";

export class Advisor {
  constructor({ id, typeId, name, portraitIndex = 0, costMultiplier = 1,
    effectBonusMultiplier = 1, apCostMultiplier = 1, salaryMultiplier = costMultiplier, bonusEffects = [] }) {
    this.id = requireId(id);
    if (!Object.hasOwn(ADVISOR_TYPES, typeId)) throw new RangeError("Unknown advisor type.");
    this.typeId = typeId;
    this.name = requireId(name, "Advisor name");
    this.portraitIndex = requireCount(portraitIndex, "Portrait index");
    if (portraitIndex >= 30) throw new RangeError("Advisor portrait index must be below 30.");
    for (const [field, value] of Object.entries({ costMultiplier, effectBonusMultiplier, apCostMultiplier, salaryMultiplier })) {
      if (requireFinite(value, field) <= 0) throw new RangeError("Advisor multipliers must be positive.");
      this[field] = value;
    }
    this.bonusEffects = Object.freeze(bonusEffects.map((effect) => new BonusEffect(effect)));
    Object.freeze(this);
  }
  get type() { return ADVISOR_TYPES[this.typeId]; }
  costMinor(baseCostMinor = 10_000) {
    requireCount(baseCostMinor, "Base advisor cost");
    const effectMultiplier = this.bonusEffects.reduce((product, effect) => product * (effect.costMultiplier > 0 ? effect.costMultiplier : 1), 1);
    // Unity rounded to whole money units; the migrated wallet stores kuruş.
    return requireCount(Math.ceil(baseCostMinor / 100 * this.type.costMultiplier * this.costMultiplier * effectMultiplier) * 100, "Advisor cost");
  }
  salaryMinor(baseSalaryMinor = 2000) {
    requireCount(baseSalaryMinor, "Base advisor salary");
    return requireCount(Math.ceil(baseSalaryMinor / 100 * this.type.costMultiplier * this.salaryMultiplier) * 100, "Advisor salary");
  }
  toJSON() { return { id: this.id, typeId: this.typeId, name: this.name, portraitIndex: this.portraitIndex,
    costMultiplier: this.costMultiplier, effectBonusMultiplier: this.effectBonusMultiplier,
    apCostMultiplier: this.apCostMultiplier, salaryMultiplier: this.salaryMultiplier,
    bonusEffects: this.bonusEffects.map((effect) => effect.toJSON()) }; }
}
