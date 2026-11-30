import { i18n } from "../localization/localization.js";

export class PlayerHud {
  constructor(element, system) {
    this.cash = element.querySelector("#personal-cash");
    this.system = system;
    this.refresh();
    this.unsubscribe = system.events.subscribe("advisors.changed", () => this.refresh());
    this.unsubscribeLanguage = i18n.subscribe(() => this.refresh());
  }
  refresh() {
    this.cash.textContent = i18n.moneyFormat.format(this.system.person().personalMoneyMinor / 100);
  }
}
