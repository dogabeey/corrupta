import { i18n } from "../localization/localization.js";

export class MainMenu {
  constructor(dialog, world, { newGame, loadGame, hasSession, hasSave, cancelInput }) {
    this.dialog = dialog;
    this.world = world;
    this.commands = { new: newGame, load: loadGame };
    this.hasSession = hasSession;
    this.hasSave = hasSave;
    this.cancelInput = cancelInput;
    this.buttons = [...dialog.querySelectorAll("[data-menu-action]")];
    this.status = dialog.querySelector("#menu-status");
    this.savedGameAvailable = false;
    for (const button of this.buttons) button.addEventListener("click", () => void this.run(button.dataset.menuAction));
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (this.hasSession() && !this.busy) this.close();
    });
    this.unsubscribeLanguage = i18n.subscribe(() => this.refresh());
    this.refresh();
  }

  get isOpen() { return this.dialog.open; }

  async open() {
    if (this.isOpen) return;
    this.cancelInput();
    this.statusKey = null;
    this.world.inert = true;
    this.dialog.showModal();
    this.refresh();
    try { this.savedGameAvailable = await this.hasSave(); }
    catch { this.savedGameAvailable = false; }
    this.refresh();
  }

  close() {
    this.world.inert = false;
    this.dialog.close();
  }

  async run(action) {
    if (this.busy || (action === "continue" && !this.hasSession() && !this.savedGameAvailable)) return;
    if (action === "continue" && this.hasSession()) { this.close(); return; }
    const command = action === "continue" ? "load" : action;
    if (!this.commands[command]) return;
    this.busy = true;
    this.statusKey = command === "load" ? "save.loadPending" : null;
    this.refresh();
    try {
      const result = await this.commands[command]();
      if (result === false) this.statusKey = "save.empty";
      else { this.statusKey = null; this.close(); }
    } catch { this.statusKey = command === "load" ? "save.loadFailed" : "menu.newFailed"; }
    finally { this.busy = false; this.refresh(); }
  }

  refresh() {
    for (const button of this.buttons) {
      button.disabled = Boolean(this.busy) || (button.dataset.menuAction === "continue" && !this.hasSession() && !this.savedGameAvailable);
    }
    this.status.hidden = !this.statusKey;
    this.status.textContent = this.statusKey ? i18n.t(this.statusKey) : "";
  }
}
