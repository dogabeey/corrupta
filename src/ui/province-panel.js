import { i18n } from "../localization/localization.js";
import { renderIdeologyDistribution } from "./ideology-distribution.js";
import { calculateCityStatistics } from "../game-data.js";
import { renderPartyDistribution } from "./party-distribution.js";
import { ELECTORAL_PARTY_STYLES } from "../elections/electoral-parties.js";
import { DistributionTabs } from "./distribution-tabs.js";

export class ProvincePanel {
  constructor(panel) {
    this.panel = panel;
    this.panelOpen = false;
    this.panelProgress = 0;
    this.panelScale = 1;
    this.distributionTabs = new DistributionTabs(panel.querySelector("#distribution-section"));
  }

  get isOpen() {
    return this.panelOpen;
  }

  get reservedWidth() {
    return 376 * this.panelScale * this.ease;
  }

  get ease() {
    return this.panelProgress * this.panelProgress * (3 - 2 * this.panelProgress);
  }

  resize(width, height) {
    this.panelScale = Math.min(1, Math.max(1, height - 32) / 720, width / 380);
  }

  update(elapsed) {
    const step = elapsed / 0.22;
    this.panelProgress = Math.max(
      0,
      Math.min(1, this.panelProgress + (this.panelOpen ? step : -step)),
    );
    this.panel.style.transform =
      `translate3d(${(1 - this.ease) * 112}%, -50%, 0) scale(${this.panelScale})`;
    if (this.panelOpen) {
      this.panel.setAttribute("aria-hidden", "false");
    } else if (this.panelProgress === 0) {
      this.panel.setAttribute("aria-hidden", "true");
    }
  }

  showCity(city) {
    this.city = city;
    const statistics = calculateCityStatistics(city.citizenGroups);
    this.panel.querySelector("#province-name").textContent = city.name;
    this.panel.querySelector("#population-value").textContent = i18n.numberFormat.format(
      statistics.population,
    );
    this.renderMetrics(statistics);
    renderIdeologyDistribution(this.panel, statistics.ideologies);
    renderPartyDistribution(this.panel, city.citizenGroups);
    const municipality = this.panel.querySelector("#municipality-party");
    const style = ELECTORAL_PARTY_STYLES[city.municipalityPartyId];
    municipality.textContent = style ? i18n.t(style.labelKey) : i18n.t("ideology.unknown");
    municipality.style.setProperty("--party-color", style?.color ?? "#9fa9b8");
  }

  renderMetrics(statistics) {
    const metrics = [
      ["metric.wealth", statistics.wealth],
      ["metric.happiness", statistics.happiness],
      ["metric.education", statistics.education],
    ];
    const container = this.panel.querySelector("#metrics");
    container.replaceChildren();

    for (const [labelKey, value] of metrics) {
      const item = document.createElement("div");
      item.className = "metric";
      const heading = document.createElement("div");
      heading.className = "metric-head";
      const name = document.createElement("span");
      name.textContent = i18n.t(labelKey);
      const formattedValue = document.createElement("span");
      formattedValue.className = "metric-value";
      formattedValue.textContent = i18n.t("metric.value", {
        value: i18n.decimalFormat.format(value),
        maximum: i18n.numberFormat.format(100),
      });
      heading.append(name, formattedValue);

      const track = document.createElement("div");
      track.className = "metric-track";
      const fill = document.createElement("div");
      fill.className = "metric-fill";
      fill.style.width = `${Math.max(0, Math.min(100, value))}%`;
      track.append(fill);
      item.append(heading, track);
      container.append(item);
    }
  }

  setOpen(open) {
    this.panelOpen = open;
    this.panel.setAttribute("aria-hidden", String(!open && this.panelProgress === 0));
    this.panel.style.pointerEvents = open ? "auto" : "none";
  }
}
