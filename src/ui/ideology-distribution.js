import { i18n } from "../localization/localization.js";
import { IDEOLOGY_STYLES } from "../game-data.js";

export function renderIdeologyDistribution(panel, ideologies) {
  renderDistribution(panel, ideologies.map(({ ideology, share }) => ({ id: ideology, share })), IDEOLOGY_STYLES, "ideology");
}

export function renderDistribution(panel, entries, styles, prefix) {
  const balance = panel.querySelector(`#${prefix}-balance`);
  const forces = panel.querySelector(`#${prefix}-forces`);
  balance.replaceChildren();
  forces.replaceChildren();

  for (const { id, share } of entries) {
    const style = styles[id] ?? { labelKey: "ideology.unknown", color: "#acb7c0" };
    const segment = document.createElement("div");
    segment.className = "ideology-segment";
    segment.style.setProperty("--ideology-color", style.color);
    segment.style.setProperty("--share", String(share));
    balance.append(segment);

    const row = document.createElement("li");
    row.className = "ideology-force";
    row.style.setProperty("--ideology-color", style.color);
    row.style.setProperty("--share", `${share * 100}%`);
    const marker = document.createElement("span");
    marker.className = "ideology-marker";
    marker.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "ideology-name";
    name.textContent = i18n.t(style.labelKey);
    const percentage = document.createElement("span");
    percentage.className = "ideology-share";
    percentage.textContent = i18n.percentFormat.format(share);
    const strength = document.createElement("div");
    strength.className = "ideology-strength";
    strength.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "ideology-strength-fill";
    strength.append(fill);
    row.append(marker, name, percentage, strength);
    forces.append(row);
  }
}
