import { MAP_MODES } from "../map/map-modes.js";
import { i18n } from "../localization/localization.js";

export class MapModeMenu {
  constructor(element, onSelect) {
    this.element = element;
    this.selectedMode = "province";
    this.buttons = MAP_MODES.map((mode) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "map-mode-button";
      button.dataset.mode = mode.id;
      const icon = document.createElement("img");
      icon.src = `${import.meta.env.BASE_URL}UI/map-modes/${mode.icon}.svg`;
      icon.alt = "";
      icon.draggable = false;
      const tooltip = document.createElement("span");
      tooltip.className = "map-mode-tooltip";
      tooltip.setAttribute("aria-hidden", "true");
      button.append(icon, tooltip);
      button.addEventListener("click", () => {
        if (mode.id === this.selectedMode) return;
        onSelect(mode.id);
        this.selectedMode = mode.id;
        this.refresh();
      });
      element.append(button);
      return button;
    });
    this.refresh();
    this.unsubscribe = i18n.subscribe(() => this.refresh());
  }

  refresh() {
    this.buttons.forEach((button, index) => {
      const mode = MAP_MODES[index];
      const label = i18n.t(mode.labelKey);
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(mode.id === this.selectedMode));
      button.querySelector("span").textContent = label;
    });
  }

  updateLayout(reservedWidth) {
    if (this.reservedWidth === reservedWidth) return;
    this.reservedWidth = reservedWidth;
    this.element.style.setProperty("--panel-width", `${reservedWidth}px`);
  }
}
