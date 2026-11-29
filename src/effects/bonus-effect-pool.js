import { BonusEffect } from "./bonus-effect.js";

export class BonusEffectPool {
  #effects;
  constructor(effects = []) { this.#effects = effects.map((effect) => new BonusEffect(effect)); }
  get bonusEffects() { return [...this.#effects]; }
  add(effect) { const entry = new BonusEffect(effect); this.#effects.push(entry); return entry; }
  toJSON() { return this.#effects.map((effect) => effect.toJSON()); }
}
