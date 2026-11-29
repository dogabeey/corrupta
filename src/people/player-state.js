import { requireCount, requireId } from "../simulation/validation.js";

export class PlayerState {
  #remainingAP;
  constructor({ personId, remainingAP = 10 }) {
    this.personId = requireId(personId);
    this.#remainingAP = requireCount(remainingAP, "Action points");
  }
  get remainingAP() { return this.#remainingAP; }
  spendAP(cost) {
    requireCount(cost);
    if (cost > this.#remainingAP) throw new RangeError("Insufficient action points.");
    this.#remainingAP -= cost;
  }
  toJSON() { return { personId: this.personId, remainingAP: this.remainingAP }; }
}
