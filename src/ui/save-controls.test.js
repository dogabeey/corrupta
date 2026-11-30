import test from "node:test";
import assert from "node:assert/strict";
import { SaveControls } from "./save-controls.js";
import { i18n } from "../localization/localization.js";

const flush = () => new Promise((resolve) => setImmediate(resolve));
function button(action) {
  return Object.assign(new EventTarget(), { dataset: { saveAction: action }, setAttribute() {} });
}

test("save controls serialize operations and show localized outcomes, including failures and empty slots", async (t) => {
  const save = button("save"), load = button("load"), status = {};
  let finishSave, loads = 0;
  const commands = {
    save: () => new Promise((resolve) => { finishSave = resolve; }),
    load: async () => { loads++; return false; },
  };
  const controls = new SaveControls({ querySelectorAll: () => [save, load], querySelector: () => status }, {
    save: () => commands.save(), load: () => commands.load(),
  });
  t.after(() => controls.unsubscribeLanguage());
  save.dispatchEvent(new Event("click"));
  assert.equal(save.disabled, true);
  assert.equal(load.disabled, true);
  load.dispatchEvent(new Event("click"));
  assert.equal(loads, 0);
  finishSave();
  await flush();
  assert.equal(status.textContent, i18n.t("save.saveSuccess"));
  assert.equal(save.disabled, false);
  load.dispatchEvent(new Event("click"));
  await flush();
  assert.equal(status.textContent, i18n.t("save.empty"));
  commands.save = async () => { throw new Error("Storage full"); };
  save.dispatchEvent(new Event("click"));
  await flush();
  assert.equal(status.textContent, i18n.t("save.saveFailed"));
  assert.equal(save.disabled, false);
  commands.load = async () => { throw new Error("Invalid snapshot"); };
  load.dispatchEvent(new Event("click"));
  await flush();
  assert.equal(status.textContent, i18n.t("save.loadFailed"));
  commands.load = async () => true;
  load.dispatchEvent(new Event("click"));
  await flush();
  assert.equal(status.textContent, i18n.t("save.loadSuccess"));
  assert.equal(status.hidden, false);
});
