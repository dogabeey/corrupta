import test from "node:test";
import assert from "node:assert/strict";
import { MainMenu } from "./main-menu.js";
import { i18n } from "../localization/localization.js";

function fixture(t, { saved = false, active = false } = {}) {
  const buttons = ["new", "load", "continue"].map((action) => Object.assign(new EventTarget(), { dataset: { menuAction: action } }));
  const status = {};
  const dialog = Object.assign(new EventTarget(), {
    open: false, querySelectorAll: () => buttons, querySelector: () => status,
    showModal() { this.open = true; }, close() { this.open = false; },
  });
  const world = { inert: false };
  const state = { active, saved, newCalls: 0, loadCalls: 0, cancellations: 0 };
  const menu = new MainMenu(dialog, world, {
    hasSession: () => state.active, hasSave: async () => state.saved,
    cancelInput: () => state.cancellations++,
    newGame: async () => { state.newCalls++; state.active = true; },
    loadGame: async () => { state.loadCalls++; if (!state.saved) return false; state.active = true; return true; },
  });
  t.after(() => menu.unsubscribeLanguage());
  return { menu, world, buttons, status, dialog, state };
}

test("startup menu blocks the world and Continue requires an existing session or save", async (t) => {
  const { menu, world, buttons, dialog, state } = fixture(t);
  await menu.open();
  assert.equal(menu.isOpen, true);
  assert.equal(world.inert, true);
  assert.equal(buttons[2].disabled, true);
  await menu.run("continue");
  assert.equal(state.loadCalls, 0);
  const cancel = new Event("cancel", { cancelable: true });
  dialog.dispatchEvent(cancel);
  assert.equal(cancel.defaultPrevented, true);
  assert.equal(menu.isOpen, true);
  await menu.run("new");
  assert.equal(state.newCalls, 1);
  assert.equal(menu.isOpen, false);
  assert.equal(world.inert, false);
});

test("Continue loads the saved session on startup and resumes an active session without reloading", async (t) => {
  const { menu, buttons, state, dialog, world } = fixture(t, { saved: true });
  await menu.open();
  assert.equal(buttons[2].disabled, false);
  await menu.run("continue");
  assert.equal(state.loadCalls, 1);
  assert.equal(menu.isOpen, false);
  await menu.open();
  await menu.run("continue");
  assert.equal(state.loadCalls, 1);
  await menu.open();
  dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
  assert.equal(menu.isOpen, false);
  assert.equal(world.inert, false);
});

test("failed or empty loads keep the menu and current session intact, and operations cannot overlap", async (t) => {
  const { menu, status, world, buttons, state } = fixture(t);
  await menu.open();
  await menu.run("load");
  assert.equal(menu.isOpen, true);
  assert.equal(status.textContent, i18n.t("save.empty"));
  let rejectLoad;
  menu.commands.load = () => new Promise((resolve, reject) => { rejectLoad = reject; });
  const loading = menu.run("load");
  assert.ok(buttons.every((button) => button.disabled));
  await menu.run("new");
  assert.equal(state.newCalls, 0);
  rejectLoad(new Error("Invalid save"));
  await loading;
  assert.equal(status.textContent, i18n.t("save.loadFailed"));
  assert.equal(menu.isOpen, true);
  assert.equal(world.inert, true);
  assert.equal(buttons[0].disabled, false);
});
