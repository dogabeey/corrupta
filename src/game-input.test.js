import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "./game.js";

test("game input suppresses browser interactions and preserves province controls", (t) => {
  const app = new EventTarget();
  const map = new EventTarget();
  const close = new EventTarget();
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
    resize() {},
    selectAtPointer(event) { selected.push(event); },
  };
  Game.prototype.bindEvents.call(game);

  for (const type of ["contextmenu", "selectstart", "dragstart"]) {
    const event = new Event(type, { cancelable: true });
    assert.equal(app.dispatchEvent(event), false);
    assert.equal(event.defaultPrevented, true);
  }
  const click = new Event("click");
  map.dispatchEvent(click);
  assert.deepEqual(selected, [click]);
  close.dispatchEvent(new Event("click"));
  assert.equal(game.panel.isOpen, false);
  for (const key of ["Escape", "x", "X"]) {
    game.panel.isOpen = true;
    const event = new Event("keydown");
    Object.defineProperty(event, "key", { value: key });
    document.dispatchEvent(event);
    assert.equal(game.panel.isOpen, false);
  }
});
