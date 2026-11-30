import test from "node:test";
import assert from "node:assert/strict";
import { PlayerHud } from "./player-hud.js";
import { createAdvisorSystem } from "../advisors/create-advisor-system.js";
import { i18n } from "../localization/localization.js";

test("personal cash HUD follows hiring and selected language", (t) => {
  const language = i18n.language;
  t.after(() => i18n.setLanguage(language));
  const cash = {};
  const system = createAdvisorSystem({ random: () => 0.5 });
  const hud = new PlayerHud({ querySelector: () => cash }, system);
  t.after(() => { hud.unsubscribe(); hud.unsubscribeLanguage(); });
  i18n.setLanguage("en");
  assert.equal(cash.textContent, i18n.moneyFormat.format(1000));
  const advisor = system.availableAdvisors[0];
  const cost = system.quote(advisor.id);
  system.hire(advisor.id);
  assert.equal(cash.textContent, i18n.moneyFormat.format((100000 - cost) / 100));
  i18n.setLanguage("tr");
  assert.equal(cash.textContent, i18n.moneyFormat.format((100000 - cost) / 100));
  assert.ok(cash.textContent.startsWith("₺"));
});
