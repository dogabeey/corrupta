import test from "node:test";
import assert from "node:assert/strict";
import { MAP_MODES, provinceModeColors, colorMapPixels } from "./map-modes.js";
import { IDEOLOGY_STYLES } from "../game-data.js";
import { ELECTORAL_PARTY_STYLES } from "../elections/electoral-parties.js";
import { catalogs } from "../localization/localization.js";

const city = (colorKey, value, ideology, party) => ({
  colorKey, municipalityPartyId: party,
  citizenGroups: [{ population: 100, wealth: value, education: value, happiness: value, partisanship: 0, ideology }],
});
const cities = [city(0x123456, 10, "Autonomism", "DEM"), city(0xabcdef, 30, "Republicanism", "CHP"), city(0x778899, 20, "Socialism", "TIP")];

test("province mode restores original colors and categorical modes use local winners", () => {
  assert.deepEqual([...provinceModeColors(cities, "province").values()], cities.map((city) => city.colorKey));
  assert.equal(provinceModeColors(cities, "party").get(0x123456), parseInt(ELECTORAL_PARTY_STYLES.DEM.color.slice(1), 16));
  assert.equal(provinceModeColors(cities, "ideology").get(0x123456), parseInt(IDEOLOGY_STYLES.Autonomism.color.slice(1), 16));
  assert.throws(() => provinceModeColors(cities, "unknown"), RangeError);
});

test("metric modes map weighted province extrema to black and their full target colors", () => {
  for (const [mode, highest, middle] of [["wealth", 0x00ff00, 0x008000], ["education", 0xffff00, 0x808000], ["happiness", 0xff0000, 0x800000]]) {
    assert.deepEqual([...provinceModeColors(cities, mode).values()], [0, highest, middle]);
    assert.equal(provinceModeColors([cities[0]], mode).get(0x123456), middle);
  }
  const weighted = structuredClone(cities);
  weighted[2].citizenGroups = [
    { ...cities[0].citizenGroups[0], population: 1 },
    { ...cities[1].citizenGroups[0], population: 3 },
  ];
  assert.equal(provinceModeColors(weighted, "wealth").get(0x778899), 0x00bf00);
});

test("recoloring preserves transparent sea, black provinces, and original picking IDs", () => {
  const ids = new Uint32Array([0, 0x123456, 0xabcdef]);
  const original = ids.slice();
  assert.deepEqual([...colorMapPixels(ids, new Map([[0x123456, 0], [0xabcdef, 0x00ff00]]))], [
    0, 0, 0, 0, 0, 0, 0, 255, 0, 255, 0, 255,
  ]);
  assert.deepEqual(ids, original);
});

test("all map mode labels exist in English and Turkish", () => {
  assert.equal(MAP_MODES[0].id, "province");
  for (const mode of MAP_MODES) for (const catalog of Object.values(catalogs)) assert.ok(catalog[mode.labelKey]);
});
