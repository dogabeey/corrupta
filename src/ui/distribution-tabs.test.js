import test from "node:test";
import assert from "node:assert/strict";
import { DistributionTabs } from "./distribution-tabs.js";

class Tab extends EventTarget {
  constructor(id, panelId) { super(); this.id = id; this.attributes = { "aria-controls": panelId }; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name]; }
  focus() { this.focused = true; }
}

test("distribution tabs switch panels using clicks and accessible keyboard navigation", () => {
  const tabs = [new Tab("ideology-tab", "ideology-panel"), new Tab("party-tab", "party-panel")];
  const panels = [{ id: "ideology-panel" }, { id: "party-panel" }];
  const controller = new DistributionTabs({ querySelectorAll: (selector) => selector === '[role="tab"]' ? tabs : panels });
  assert.equal(panels[0].hidden, false);
  assert.equal(panels[1].hidden, true);
  tabs[1].dispatchEvent(new Event("click"));
  assert.equal(controller.selectedId, "party-tab");
  assert.equal(tabs[1].getAttribute("aria-selected"), "true");
  assert.equal(tabs[0].tabIndex, -1);
  assert.equal(panels[0].hidden, true);
  assert.equal(panels[1].hidden, false);
  for (const [key, expected] of [["ArrowRight", 0], ["End", 1], ["Home", 0], ["ArrowLeft", 1]]) {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key });
    tabs.find((tab) => tab.id === controller.selectedId).dispatchEvent(event);
    assert.equal(controller.selectedId, tabs[expected].id);
    assert.equal(tabs[expected].focused, true);
    assert.equal(event.defaultPrevented, true);
  }
});
