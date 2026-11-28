import { renderIdeologyDistribution } from "./ideology-distribution.js";
import { calculateCityStatistics } from "../game-data.js";

const numberFormat = new Intl.NumberFormat("tr-TR");
const decimalFormat = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export class ProvincePanel {
  constructor(panel) {
    this.panel = panel;
    this.panelOpen = false;
    this.panelProgress = 0;
    this.panelScale = 1;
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
    const statistics = calculateCityStatistics(city.citizenGroups);
    document.querySelector("#province-name").textContent = city.name;
    document.querySelector("#population-value").textContent = numberFormat.format(
      statistics.population,
    );
    this.renderMetrics(statistics);
    renderIdeologyDistribution(this.panel, statistics.ideologies);
  }

  renderMetrics(statistics) {
    const metrics = [
      ["Zenginlik", statistics.wealth],
      ["Mutluluk", statistics.happiness],
      ["Eğitim", statistics.education],
      ["Partizanlık", statistics.partisanship],
    ];
    const container = document.querySelector("#metrics");
    container.replaceChildren();

    for (const [label, value] of metrics) {
      const item = document.createElement("div");
      item.className = "metric";
      const heading = document.createElement("div");
      heading.className = "metric-head";
      const name = document.createElement("span");
      name.textContent = label;
      const formattedValue = document.createElement("span");
      formattedValue.className = "metric-value";
      formattedValue.textContent = `${decimalFormat.format(value)} / 100`;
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
