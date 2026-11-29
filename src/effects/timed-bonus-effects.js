import { BonusEffect } from "./bonus-effect.js";
import { requireCount } from "../simulation/validation.js";

export class TimedBonusEffects {
  #entries = [];
  constructor(entries = []) {
    for (const { effect, remainingTurns } of entries) this.add(effect, remainingTurns);
  }
  get bonusEffects() { return this.#entries.map((entry) => entry.effect); }
  add(effect, turns) {
    requireCount(turns, "Effect duration");
    if (turns === 0) throw new RangeError("An effect must last at least one turn.");
    this.#entries.push({ effect: new BonusEffect(effect), remainingTurns: turns });
  }
  advanceTurn() {
    this.#entries = this.#entries.map((entry) => ({ ...entry, remainingTurns: entry.remainingTurns - 1 }))
      .filter((entry) => entry.remainingTurns > 0);
  }
  toJSON() { return this.#entries.map(({ effect, remainingTurns }) => ({ effect: effect.toJSON(), remainingTurns })); }
}
