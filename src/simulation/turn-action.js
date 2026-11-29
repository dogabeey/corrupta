import { requireCount, requireId } from "./validation.js";

// Engine-independent replacement for ITurnAction / CharacterAbility / AdvisorAbility.
// Unity supplied no concrete advisor abilities; handlers remain scenario extensions.
export class TurnAction {
  constructor({ id, labelKey, actionPointCost, completionTime, execute }) {
    this.id = requireId(id);
    this.labelKey = requireId(labelKey, "Action label key");
    this.actionPointCost = requireCount(actionPointCost, "Action point cost");
    this.completionTime = requireCount(completionTime, "Completion time");
    if (typeof execute !== "function") throw new TypeError("An action needs an execution handler.");
    this.execute = execute;
    Object.freeze(this);
  }
}
