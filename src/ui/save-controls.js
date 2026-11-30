import { i18n } from "../localization/localization.js";

export class SaveControls {
  constructor(element, { save, load, onBusyChange = () => {} }) {
    this.element = element;
    this.buttons = [...element.querySelectorAll("[data-save-action]")];
    this.status = element.querySelector("#save-status");
    this.statusKey = null;
    for (const button of this.buttons) {
      button.addEventListener("click", async () => {
        if (this.busy) return;
        this.busy = true;
        onBusyChange(true);
        this.buttons.forEach((entry) => { entry.disabled = true; });
        const action = button.dataset.saveAction;
        this.statusKey = `save.${action}Pending`;
        this.refresh();
        try {
          const result = await (action === "save" ? save() : load());
          this.statusKey = action === "load" && result === false ? "save.empty" : `save.${action}Success`;
        } catch {
          this.statusKey = `save.${action}Failed`;
        } finally {
          this.busy = false;
          onBusyChange(false);
          this.buttons.forEach((entry) => { entry.disabled = false; });
          this.refresh();
        }
      });
    }
    this.unsubscribeLanguage = i18n.subscribe(() => this.refresh());
    this.refresh();
  }

  refresh() {
    for (const button of this.buttons) {
      const label = i18n.t(`save.${button.dataset.saveAction}`);
      button.title = label;
      button.setAttribute("aria-label", label);
    }
    this.status.hidden = !this.statusKey;
    this.status.textContent = this.statusKey ? i18n.t(this.statusKey) : "";
  }
}
