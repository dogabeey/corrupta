import { calculateCityStatistics, IDEOLOGY_STYLES } from "../game-data.js";
import { ELECTORAL_PARTY_STYLES } from "../elections/electoral-parties.js";

export const MAP_MODES = Object.freeze([
  { id: "province", labelKey: "mapMode.province", icon: "province" },
  { id: "party", labelKey: "mapMode.party", icon: "party" },
  { id: "ideology", labelKey: "mapMode.ideology", icon: "ideology" },
  { id: "wealth", labelKey: "mapMode.wealth", icon: "wealth" },
  { id: "education", labelKey: "mapMode.education", icon: "education" },
  { id: "happiness", labelKey: "mapMode.happiness", icon: "happiness" },
]);

const metricColors = { wealth: [0, 255, 0], education: [255, 255, 0], happiness: [255, 0, 0] };

export function provinceModeColors(cities, mode) {
  if (!MAP_MODES.some(({ id }) => id === mode)) throw new RangeError(`Unknown map mode '${mode}'.`);
  const statistics = new Map(cities.map((city) => [city.colorKey, calculateCityStatistics(city.citizenGroups)]));
  const values = metricColors[mode] ? [...statistics.values()].map((entry) => entry[mode]) : [];
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  return new Map(cities.map((city) => {
    const stats = statistics.get(city.colorKey);
    let color = city.colorKey;
    if (mode === "party") {
      color = cssColorToInteger(ELECTORAL_PARTY_STYLES[city.municipalityPartyId]?.color ?? "#9fa9b8");
    } else if (mode === "ideology") {
      color = cssColorToInteger(IDEOLOGY_STYLES[stats.ideologies[0]?.ideology]?.color ?? "#9fa9b8");
    } else if (metricColors[mode]) {
      // Relative to the current provinces: the lowest is black, the highest full color.
      // If every province is equal, use the middle shade for all of them.
      const strength = maximum === minimum ? 0.5 : (stats[mode] - minimum) / (maximum - minimum);
      const [red, green, blue] = metricColors[mode].map((channel) => Math.round(channel * strength));
      color = (red << 16) | (green << 8) | blue;
    }
    return [city.colorKey, color];
  }));
}

function cssColorToInteger(color) {
  if (/^#[\da-f]{6}$/i.test(color)) return Number.parseInt(color.slice(1), 16);
  // Minor historical parties use HSL colors in the shared presentation catalog.
  const [, hue, saturation, lightness] = /^hsl\(([\d.]+) ([\d.]+)% ([\d.]+)%\)$/.exec(color) ?? [];
  if (hue === undefined) throw new TypeError(`Unsupported map color '${color}'.`);
  const s = Number(saturation) / 100;
  const l = Number(lightness) / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n) => {
    const k = (n + Number(hue) / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (channel(0) << 16) | (channel(8) << 8) | channel(4);
}

export function colorMapPixels(colorByPixel, colors) {
  const pixels = new Uint8ClampedArray(colorByPixel.length * 4);
  colorByPixel.forEach((provinceColor, index) => {
    if (!colors.has(provinceColor)) return;
    const color = colors.get(provinceColor);
    const offset = index * 4;
    pixels[offset] = (color >> 16) & 255;
    pixels[offset + 1] = (color >> 8) & 255;
    pixels[offset + 2] = color & 255;
    pixels[offset + 3] = 255;
  });
  return pixels;
}
