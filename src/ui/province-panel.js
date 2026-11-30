import { i18n } from "../localization/localization.js";
import { renderIdeologyDistribution } from "./ideology-distribution.js";
import { calculateCityStatistics } from "../game-data.js";
import { renderPartyDistribution } from "./party-distribution.js";
import { ELECTORAL_PARTY_STYLES } from "../elections/electoral-parties.js";
import { DistributionTabs } from "./distribution-tabs.js";
import { SidePanel } from "./side-panel.js";

export class ProvincePanel extends SidePanel {
  constructor(panel) {
    super(panel);
    this.distributionTabs = new DistributionTabs(panel.querySelector("#distribution-section"));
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

}
