import { IDEOLOGY_STYLES, calculateCityStatistics } from "../game-data.js";

const numberFormat = new Intl.NumberFormat("tr-TR");
const decimalFormat = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const ideologyLabels = Object.fromEntries(
  Object.entries(IDEOLOGY_STYLES).map(([ideology, style]) => [
    ideology,
    style.label,
  ]),
);

export class ProvincePanel {
  constructor(panel, hint) {
    this.panel = panel;
    this.hint = hint;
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
      this.hint.style.opacity = "";
    }
  }

  showCity(city) {
    const statistics = calculateCityStatistics(city.citizenGroups);
    document.querySelector("#province-name").textContent = city.name;
    document.querySelector("#population-value").textContent = numberFormat.format(
      statistics.population,
    );
    this.renderMetrics(statistics);
    this.renderIdeologies(statistics.ideologies);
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

  renderIdeologies(ideologies) {
    const chart = document.querySelector("#ideology-chart");
    const count = document.querySelector("#ideology-count");
    const legend = document.querySelector("#ideology-legend");
    const sections = [];
    let angle = 0;

    for (const share of ideologies) {
      const style = IDEOLOGY_STYLES[share.ideology] ?? {
        label: share.ideology,
        color: "#acb7c0",
      };
      const nextAngle = angle + share.share * 360;
      sections.push(`${style.color} ${angle}deg ${nextAngle}deg`);
      angle = nextAngle;
    }
    chart.style.background = ideologies.length
      ? `conic-gradient(${sections.join(", ")})`
      : "#2b3945";
    chart.setAttribute(
      "aria-label",
      `Population shares by ideology: ${ideologies
        .map((item) => `${ideologyLabels[item.ideology] ?? item.ideology} ${decimalFormat.format(item.share * 100)} percent`)
        .join(", ")}`,
    );
    count.textContent = `${ideologies.length} ideoloji`;
    legend.replaceChildren();
    const rowHeight = Math.min(22, 96 / Math.max(1, ideologies.length));
    legend.style.setProperty("--legend-row-height", `${rowHeight}px`);
    legend.style.setProperty(
      "--legend-font-size",
      `${Math.min(11, rowHeight)}px`,
    );

    for (const share of ideologies) {
      const style = IDEOLOGY_STYLES[share.ideology] ?? {
        label: share.ideology,
        color: "#acb7c0",
      };
      const row = document.createElement("li");
      const swatch = document.createElement("span");
      swatch.className = "legend-swatch";
      swatch.style.backgroundColor = style.color;
      const name = document.createElement("span");
      name.className = "legend-name";
      name.textContent = style.label;
      const percentage = document.createElement("span");
      percentage.className = "legend-share";
      percentage.textContent = `%${decimalFormat.format(share.share * 100)}`;
      row.append(swatch, name, percentage);
      legend.append(row);
    }
  }

  setOpen(open) {
    this.panelOpen = open;
    this.panel.setAttribute("aria-hidden", String(!open && this.panelProgress === 0));
    this.panel.style.pointerEvents = open ? "auto" : "none";
    this.hint.style.opacity = open ? "0" : "";
  }
}
