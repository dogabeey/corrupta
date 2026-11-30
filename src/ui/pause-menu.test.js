import test from "node:test";
import assert from "node:assert/strict";
import { PauseMenu } from "./pause-menu.js";

function fixture(t) {
  const button = (dataset = {}) => Object.assign(new EventTarget(), { dataset, setAttribute() {} });
  const resume = button(), main = button(), save = button({ saveAction: "save" }), load = button({ saveAction: "load" });
  const status = {};
  const saves = { querySelectorAll: () => [save, load], querySelector: () => status };
  const dialog = Object.assign(new EventTarget(), { open: false,
    querySelector: (selector) => selector === "#pause-saves" ? saves : selector.includes('"resume"') ? resume : main,
    showModal() { this.open = true; }, close() { this.open = false; },
  });
  const world = { inert: false };
  const state = { mainCalls: 0, cancellations: 0 };
  const commands = { save: async () => {}, load: async () => true };
  const menu = new PauseMenu(dialog, world, { save: () => commands.save(), load: () => commands.load(),
    mainMenu: () => state.mainCalls++, cancelInput: () => state.cancellations++ });
  t.after(() => menu.controls.unsubscribeLanguage());
  return { menu, dialog, world, resume, main, save, load, commands, state };
}

test("pause menu blocks input and resumes or returns to the separate main menu", (t) => {
  const { menu, dialog, world, resume, main, state } = fixture(t);
  menu.open();
  assert.equal(world.inert, true);
  assert.equal(menu.isOpen, true);
  resume.dispatchEvent(new Event("click"));
  assert.equal(world.inert, false);
  menu.open();
  dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
  assert.equal(menu.isOpen, false);
  menu.open();
  main.dispatchEvent(new Event("click"));
  assert.equal(menu.isOpen, false);
  assert.equal(state.mainCalls, 1);
});

test("save/load operations keep the pause menu open and prevent leaving until completion", async (t) => {
  const { menu, dialog, world, main, resume, save, commands, state } = fixture(t);
  let complete;
  commands.save = () => new Promise((resolve) => { complete = resolve; });
  menu.open();
  save.dispatchEvent(new Event("click"));
  assert.equal(resume.disabled, true);
  assert.equal(main.disabled, true);
  dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
  main.dispatchEvent(new Event("click"));
  assert.equal(world.inert, true);
  assert.equal(menu.isOpen, true);
  assert.equal(state.mainCalls, 0);
  complete();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(menu.controls.statusKey, "save.saveSuccess");
  assert.equal(resume.disabled, false);
  assert.equal(menu.isOpen, true);
});
