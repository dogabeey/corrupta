import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "./game.js";

test("game input suppresses browser interactions and preserves province controls", (t) => {
  const app = new EventTarget();
  const map = new EventTarget();
  const close = new EventTarget();
  map.dataset = {};
  map.setPointerCapture = () => {};
  map.hasPointerCapture = () => false;
  const document = new EventTarget();
  document.querySelector = (selector) => {
    assert.equal(selector, "#close-panel");
    return close;
  };
  for (const [name, value] of Object.entries({ document, window: new EventTarget() })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    });
  }
  const selected = [];
  const game = {
    app,
    map: { element: map },
    panel: { isOpen: true, setOpen(open) { this.isOpen = open; } },
    advisorPanel: { isOpen: false, setOpen(open) { this.isOpen = open; } },
    menu: { isOpen: false },
    pauseMenu: { isOpen: false, opens: 0, open() { this.isOpen = true; this.opens++; } },
    resize() {},
    selectAtPointer(event) { selected.push(event); },
  };
  Game.prototype.bindEvents.call(game);

  for (const type of ["contextmenu", "selectstart", "dragstart"]) {
    const event = new Event(type, { cancelable: true });
    assert.equal(app.dispatchEvent(event), false);
    assert.equal(event.defaultPrevented, true);
  }
  const pointerEvent = (type) => Object.assign(new Event(type), {
    isPrimary: true, pointerId: 1, button: 0, clientX: 100, clientY: 100,
  });
  map.dispatchEvent(pointerEvent("pointerdown"));
  const release = pointerEvent("pointerup");
  map.dispatchEvent(release);
  assert.deepEqual(selected, [release]);
  close.dispatchEvent(new Event("click"));
  assert.equal(game.panel.isOpen, false);
  game.advisorPanel.isOpen = true;
  for (const key of ["Escape", "x", "X"]) {
    game.panel.isOpen = true;
    const event = new Event("keydown");
    Object.defineProperty(event, "key", { value: key });
    document.dispatchEvent(event);
    assert.equal(game.panel.isOpen, false);
  }
  const escape = () => Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
  document.dispatchEvent(escape());
  assert.equal(game.pauseMenu.opens, 1);
  game.panel.isOpen = true;
  document.dispatchEvent(escape());
  assert.equal(game.pauseMenu.opens, 1);
  assert.equal(game.panel.isOpen, true);
});

test("advisor toggle and province selection keep side panels mutually exclusive", (t) => {
  const panel = () => ({ isOpen: true, setOpen(open, options) { this.isOpen = open; this.options = options; }, showCity(city) { this.city = city; } });
  const city = { name: "Ankara" };
  const game = { panel: panel(), advisorPanel: panel(), navigation: { cancel() {} }, map: { cityAtPointer: () => city, updateHighlight() {} } };
  game.advisorPanel.isOpen = false;
  Game.prototype.toggleAdvisors.call(game);
  assert.equal(game.panel.isOpen, false);
  assert.deepEqual(game.panel.options, { immediate: true });
  assert.equal(game.advisorPanel.isOpen, true);
  Game.prototype.toggleAdvisors.call(game);
  assert.equal(game.advisorPanel.isOpen, false);
  game.advisorPanel.isOpen = true;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: {} });
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, "document", descriptor); else delete globalThis.document; });
  Game.prototype.selectAtPointer.call(game, {});
  assert.equal(game.panel.isOpen, true);
  assert.equal(game.panel.city, city);
  assert.equal(game.advisorPanel.isOpen, false);
  assert.deepEqual(game.advisorPanel.options, { immediate: true });
});
