import test from "node:test";
import assert from "node:assert/strict";
import { SidePanel } from "./side-panel.js";

test("shared side panels scale, animate and immediately relinquish their layout", () => {
  const attributes = {};
  const element = { style: {}, setAttribute(key, value) { attributes[key] = value; } };
  const panel = new SidePanel(element);
  assert.equal(element.inert, true);
  panel.resize(1200, 820);
  panel.setOpen(true);
  assert.equal(element.inert, false);
  panel.update(0.22);
  assert.equal(panel.reservedWidth, 376);
  assert.equal(attributes["aria-hidden"], "false");
  panel.setOpen(false, { immediate: true });
  assert.equal(panel.reservedWidth, 0);
  assert.equal(element.inert, true);
  assert.equal(element.style.pointerEvents, "none");
  assert.equal(attributes["aria-hidden"], "true");
  panel.resize(320, 460);
  panel.setOpen(true, { immediate: true });
  assert.equal(panel.reservedWidth, 188);
});
