import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Localization, catalogs, resolveLanguage } from "./localization.js";
import { OCCUPATION_KEYS, IDEOLOGY_STYLES, generateCitizenGroups } from "../game-data.js";

test("both catalogs cover all presentation keys and use matching placeholders", () => {
  assert.deepEqual(Object.keys(catalogs.en).sort(), Object.keys(catalogs.tr).sort());
  for (const key of Object.keys(catalogs.en)) {
    for (const catalog of Object.values(catalogs)) {
      assert.equal(typeof catalog[key], "string");
      assert.ok(catalog[key].trim(), key);
      assert.ok(!catalog[key].includes("?"), `Damaged translation: ${key}`);
    }
    const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    assert.deepEqual(placeholders(catalogs.en[key]), placeholders(catalogs.tr[key]), key);
  }
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const keys = [
    ...OCCUPATION_KEYS,
    ...Object.values(IDEOLOGY_STYLES).map((style) => style.labelKey),
    ...[...html.matchAll(/data-i18n(?:-aria-label|-content)?="([^"]+)"/g)].map((m) => m[1]),
  ];
  for (const key of keys) assert.ok(Object.hasOwn(catalogs.en, key), key);
});

test("language switching translates and formats values without changing game identifiers", () => {
  const localization = new Localization("tr-TR");
  assert.equal(localization.t("metric.education"), "Eğitim");
  assert.equal(localization.numberFormat.format(1234567), "1.234.567");
  assert.equal(localization.decimalFormat.format(42.5), "42,5");
  assert.equal(localization.percentFormat.format(0.425), "%42,5");
  assert.equal(localization.moneyFormat.format(1234.56), "₺1.234,56");
  const groups = generateCitizenGroups(1000, {
    AKP: 1, CHP: 1, MHP: 1, IYI: 1, YSP: 1, YRP: 1, ZAFER: 1, TIP: 1, OTHER: 1,
  }, () => 0.25);
  const before = structuredClone(groups);
  localization.setLanguage("en-US");
  assert.equal(localization.t("metric.education"), "Education");
  assert.equal(localization.numberFormat.format(1234567), "1,234,567");
  assert.equal(localization.decimalFormat.format(42.5), "42.5");
  assert.equal(localization.percentFormat.format(0.425), "42.5%");
  assert.equal(localization.moneyFormat.format(1234.56), "TRY 1,234.56");
  assert.deepEqual(groups, before);
  assert.ok(groups.every((group) => Object.hasOwn(catalogs.en, group.occupationKey)));
});

test("parameters are substituted as plain values and missing keys stay identifiable", () => {
  const localization = new Localization("en");
  assert.equal(localization.t("game.provinceTitle", { city: "İzmir {city}" }), "Corrupta — İzmir {city}");
  assert.equal(localization.t("metric.value", { value: "42.5", maximum: 100 }), "42.5 / 100");
  assert.equal(localization.t("missing.key"), "missing.key");
  assert.equal(localization.t("__proto__"), "__proto__");
  assert.equal(resolveLanguage("TR_tr"), "tr");
  assert.equal(resolveLanguage("de-DE"), null);
  assert.throws(() => localization.setLanguage("de"), RangeError);
  assert.equal(localization.language, "en");
});

test("language changes notify renderers once and allow unsubscribing", () => {
  const localization = new Localization("en");
  const changes = [];
  const unsubscribe = localization.subscribe((language) => changes.push(language));
  localization.setLanguage("tr");
  localization.setLanguage("tr-TR");
  unsubscribe();
  localization.setLanguage("en");
  assert.deepEqual(changes, ["tr"]);
});
