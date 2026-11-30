import { ADVISOR_TYPES } from "../advisors/advisor-types.js";
import { i18n } from "../localization/localization.js";
import { SidePanel } from "./side-panel.js";
import { DistributionTabs } from "./distribution-tabs.js";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function portrait() {
  const image = node("img", "advisor-portrait");
  image.src = `${import.meta.env.BASE_URL}UI/advisors/unknown-portrait.png`;
  image.alt = "";
  image.draggable = false;
  return image;
}

export class AdvisorPanel extends SidePanel {
  constructor(panel, openButton, system, onToggle) {
    super(panel);
    this.openButton = openButton;
    this.system = system;
    this.tabs = new DistributionTabs(panel);
    this.slots = panel.querySelector("#advisor-slots");
    this.poolBody = panel.querySelector("#advisor-candidates");
    this.poolPanel = panel.querySelector("#advisor-pool-panel");
    openButton.addEventListener("click", onToggle);
    panel.querySelector("#close-advisors").addEventListener("click", () => this.setOpen(false));
    this.poolBody.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-advisor-id]");
      if (!button || button.disabled) return;
      const id = button.dataset.advisorId;
      if (system.hireStatus(id) !== "available") { this.refresh(); return; }
      system.hire(id);
      panel.querySelector("#advisor-pool-tab").focus();
    });
    this.unsubscribe = system.events.subscribe("advisors.changed", () => this.refresh());
    this.unsubscribeLanguage = i18n.subscribe(() => this.refresh());
    this.refresh();
  }

  setOpen(open, options) {
    const hadFocus = this.panel.contains(document.activeElement);
    super.setOpen(open, options);
    this.openButton.setAttribute("aria-expanded", String(open));
    if (open) {
      this.refresh();
      this.panel.querySelector(`#${this.tabs.selectedId}`).focus();
    } else if (hadFocus) this.openButton.focus();
  }

  updateToggleLayout(reservedWidth, width) {
    this.openButton.style.left = `${width / 2}px`;
    this.openButton.style.bottom = width / 2 - reservedWidth < 340 ? "80px" : "16px";
  }

  refresh() {
    this.renderCurrent();
    this.renderPool();
  }

  renderCurrent() {
    const assigned = new Map(this.system.roster.forPerson(this.system.player.personId).map((advisor) => [advisor.typeId, advisor]));
    const slots = Object.values(ADVISOR_TYPES).map((type) => {
      const advisor = assigned.get(type.id);
      const slot = node("article", `advisor-slot${advisor ? " is-filled" : ""}`);
      slot.dataset.typeId = type.id;
      const heading = node("h3", "advisor-role", i18n.t(type.labelKey));
      const details = node("div", "advisor-slot-details");
      const name = node("strong", "advisor-name", advisor?.name ?? i18n.t("advisor.vacant"));
      const actions = node("div", "advisor-actions");
      actions.setAttribute("aria-label", i18n.t("advisor.actions"));
      details.append(name, actions);
      slot.append(heading, portrait(), details);
      return slot;
    });
    this.slots.replaceChildren(...slots);
  }

  renderPool() {
    const scroll = this.poolPanel.scrollTop;
    const rows = this.system.availableAdvisors.map((advisor) => {
      const row = node("li", "advisor-candidate");
      const identity = node("div", "advisor-identity-cell");
      const identityContent = node("div", "advisor-identity");
      const text = node("div", "advisor-identity-text");
      text.append(node("strong", "advisor-name", advisor.name), node("span", "advisor-pool-role", i18n.t(advisor.type.labelKey)));
      identityContent.append(portrait(), text);
      identity.append(identityContent);
      const salary = node("div", "advisor-contract-value", i18n.moneyFormat.format(this.system.salaryQuote(advisor.id) / 100));
      const cost = node("div", "advisor-contract-value advisor-upfront", i18n.moneyFormat.format(this.system.quote(advisor.id) / 100));
      const action = node("div", "advisor-hire-cell");
      const status = this.system.hireStatus(advisor.id);
      const hire = node("button", "advisor-hire", i18n.t(status === "occupied" ? "advisor.slotFilled" : "advisor.hire"));
      hire.type = "button";
      hire.dataset.advisorId = advisor.id;
      hire.disabled = status !== "available";
      hire.setAttribute("aria-label", i18n.t("advisor.hireNamed", { name: advisor.name }));
      if (status === "insufficientFunds") hire.title = i18n.t("advisor.insufficientCash");
      if (status === "occupied") hire.title = i18n.t("advisor.slotFilled");
      action.append(hire);
      salary.prepend(node("span", "advisor-contract-label", i18n.t("advisor.salary")));
      cost.prepend(node("span", "advisor-contract-label", i18n.t("advisor.upfront")));
      row.append(identity, salary, cost, action);
      return row;
    });
    this.poolBody.replaceChildren(...rows);
    this.poolPanel.scrollTop = scroll;
  }
}
