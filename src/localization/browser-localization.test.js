import test from "node:test";
import assert from "node:assert/strict";
import { i18n } from "./localization.js";
import { initializeLocalization } from "./browser-localization.js";

function browserFixture(t, { query = "", saved = null, languages = ["en-US"], blocked = false } = {}) {
  const heading = { dataset: { i18n: "province.heading" }, textContent: "" };
  const error = { dataset: { i18n: "error.mapLoad" }, textContent: "" };
  const attributes = {};
  const map = {
    getAttribute: () => "map.description",
    setAttribute: (name, value) => { attributes[name] = value; },
  };
  const savedValues = [];
  const document = {
    documentElement: {},
    querySelectorAll: (selector) => ({
      "[data-i18n]": [heading, error],
      "[data-i18n-aria-label]": [map],
      "[data-i18n-content]": [],
    })[selector],
  };
  const globals = {
    document,
    window: { location: { search: query } },
    navigator: { languages },
    localStorage: {
      getItem() { if (blocked) throw new Error("Storage blocked"); return saved; },
      setItem(key, value) { if (blocked) throw new Error("Storage blocked"); savedValues.push([key, value]); },
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const originalLanguage = i18n.language;
  const unsubscribe = initializeLocalization();
  t.after(() => { unsubscribe(); i18n.setLanguage(originalLanguage); });
  return { document, heading, error, attributes, savedValues };
}

test("URL selection overrides saved language and updates static text, errors and accessibility on switching", (t) => {
  const fixture = browserFixture(t, { query: "?lang=tr", saved: "en" });
  assert.equal(fixture.heading.textContent, "İLİN POLİTİK DURUMU");
  assert.equal(fixture.document.documentElement.lang, "tr");
  assert.equal(fixture.attributes["aria-label"], "Türkiye il haritası");
  i18n.setLanguage("en");
  assert.equal(fixture.heading.textContent, "PROVINCE POLITICS");
  assert.equal(fixture.document.documentElement.lang, "en");
  assert.equal(fixture.error.textContent, "The map could not be loaded. Please restart the game.");
  assert.deepEqual(fixture.savedValues.at(-1), ["corrupta.language", "en"]);
});

test("saved preference overrides browser language when a URL language is unsupported", (t) => {
  browserFixture(t, { query: "?lang=de", saved: "tr", languages: ["en-US"] });
  assert.equal(i18n.language, "tr");
});

test("blocked storage still allows the first supported browser language", (t) => {
  browserFixture(t, { blocked: true, languages: ["de-DE", "tr-TR", "en-US"] });
  assert.equal(i18n.language, "tr");
});

test("unsupported preferences fall back to English", (t) => {
  browserFixture(t, { saved: "invalid", languages: ["de-DE"] });
  assert.equal(i18n.language, "en");
});
