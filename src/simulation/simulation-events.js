export class SimulationEvents {
  #listeners = new Map();
  subscribe(event, listener) {
    if (typeof listener !== "function") throw new TypeError("An event listener must be a function.");
    if (!this.#listeners.has(event)) this.#listeners.set(event, new Set());
    this.#listeners.get(event).add(listener);
    return () => this.#listeners.get(event)?.delete(listener);
  }
  emit(event, payload) {
    // Observers cannot interrupt an already committed simulation command.
    const errors = [];
    for (const listener of [...(this.#listeners.get(event) ?? [])]) {
      try { listener(structuredClone(payload)); } catch (error) { errors.push(error); }
    }
    return errors;
  }
}
