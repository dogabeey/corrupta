import { i18n } from "../localization/localization.js";

export class PlayerHud {
  constructor(element, system) {
    this.cash = element.querySelector("#personal-cash");
    this.setSystem(system);
    this.unsubscribeLanguage = i18n.subscribe(() => this.refresh());
  }
  setSystem(system) {
    this.unsubscribe?.();
    this.system = system;
    this.unsubscribe = system.events.subscribe("advisors.changed", () => this.refresh());
    this.refresh();
  }
  refresh() {
    this.cash.textContent = i18n.moneyFormat.format(this.system.person().personalMoneyMinor / 100);
  }
}
