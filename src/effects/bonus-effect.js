import { requireFinite, requireId } from "../simulation/validation.js";

export const BONUS_STATS = Object.freeze([
  "None", "Management", "Diplomacy", "Wisdom", "Speech", "Intrigue",
  "AllCostReduction", "AdvisorCostReduction", "AdvisorSalaryReduction",
  "MonthlyPopularity", "CountryDiplomacy",
]);
export const BONUS_SCOPE = Object.freeze({ Global: 0, Occupation: 1, Ideology: 2, Province: 4 });

export class BonusEffect {
  constructor({ target, operation = "Add", value, scope = 0, occupationKey = null,
    ideologyId = null, provinceId = null, costMultiplier = 0, labelKey = null }) {
    if (!BONUS_STATS.includes(target)) throw new RangeError("Unknown bonus stat.");
    if (!["Add", "Multiply"].includes(operation)) throw new RangeError("Unknown bonus operation.");
    if (!Number.isInteger(scope) || scope < 0 || scope > 7) throw new RangeError("Invalid bonus scope flags.");
    requireFinite(value);
    if (operation === "Multiply" && value < 0) throw new RangeError("Multiplicative factors cannot be negative.");
    if (occupationKey !== null) requireId(occupationKey);
    if (ideologyId !== null) requireId(ideologyId);
    if (provinceId !== null && (!Number.isSafeInteger(provinceId) || provinceId <= 0)) throw new RangeError("Invalid province ID.");
    if (labelKey !== null) requireId(labelKey);
    Object.assign(this, { target, operation, value, scope, occupationKey, ideologyId, provinceId,
      costMultiplier: requireFinite(costMultiplier), labelKey });
    Object.freeze(this);
  }

  appliesTo({ occupationKey = null, ideologyId = null, provinceId = null } = {}) {
    return (!(this.scope & BONUS_SCOPE.Occupation) || (this.occupationKey !== null && this.occupationKey === occupationKey)) &&
      (!(this.scope & BONUS_SCOPE.Ideology) || (this.ideologyId !== null && this.ideologyId === ideologyId)) &&
      (!(this.scope & BONUS_SCOPE.Province) || (this.provinceId !== null && this.provinceId === provinceId));
  }

  toJSON() { return { ...this }; }
}

export function collectBonuses(sources = []) {
  return [...(sources ?? [])].flatMap((source) => source?.bonusEffects ?? []);
}

export function evaluateBonuses(baseValue, effects, target, context = {}) {
  requireFinite(baseValue);
  let add = 0;
  const multipliers = [];
  for (const effect of effects) {
    if (effect.target !== target || !effect.appliesTo(context)) continue;
    if (effect.operation === "Add") add += effect.value;
    else multipliers.push(effect.value); // Unity runtime convention: 100 = neutral, 40 = 0.4x.
  }
  // Multiply before dividing to avoid introducing repeating binary fractions early.
  // This also avoids rounding a mathematically integral discounted price upward.
  let result = baseValue + add;
  for (const percent of multipliers) result = result * percent / 100;
  return requireFinite(result, "Effective stat");
}
