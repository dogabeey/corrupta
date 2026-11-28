import test from "node:test";
import assert from "node:assert/strict";
import { MapNavigation } from "./map-navigation.js";

function fixture() {
  const element = new EventTarget();
  element.dataset = {};
  let captured = null;
  element.setPointerCapture = (id) => { captured = id; };
  element.hasPointerCapture = (id) => captured === id;
  element.releasePointerCapture = () => { captured = null; };
  const pans = [], zooms = [], selections = [];
  const navigation = new MapNavigation({
    element, panBy: (...args) => pans.push(args), zoomAt: (...args) => zooms.push(args),
  }, (event) => selections.push(event));
  function dispatch(type, values = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      pointerId: 1, isPrimary: true, button: 0, clientX: 100, clientY: 100,
      deltaX: 0, deltaY: 0, deltaMode: 0, ...values,
    });
    element.dispatchEvent(event);
    return event;
  }
  return { element, navigation, pans, zooms, selections, dispatch };
}

test("mouse wheel and touchpad pinch zoom while two-finger and shift scrolling pan", () => {
  const { dispatch, pans, zooms } = fixture();
  assert.equal(dispatch("wheel", { deltaY: -100 }).defaultPrevented, true);
  assert.ok(zooms[0][2] > 1);
  dispatch("wheel", { deltaY: 3, deltaMode: 1 });
  assert.ok(zooms[1][2] < 1);
  dispatch("wheel", { deltaY: -2.5, ctrlKey: true });
  assert.ok(zooms[2][2] > 1);
  dispatch("wheel", { deltaX: 12, deltaY: 19.5 });
  dispatch("wheel", { deltaY: 100, shiftKey: true });
  assert.deepEqual(pans, [[-12, -19.5], [-100, 0]]);
});

test("small pointer motion still selects, dragging pans without selecting", () => {
  const { dispatch, pans, selections, element } = fixture();
  dispatch("pointerdown");
  dispatch("pointermove", { clientX: 102 });
  dispatch("pointerup", { clientX: 102 });
  assert.equal(selections.length, 1);
  assert.equal(pans.length, 0);
  dispatch("pointerdown");
  dispatch("pointermove", { clientX: 120, clientY: 110 });
  assert.equal(element.dataset.dragging, "true");
  dispatch("pointermove", { clientX: 130, clientY: 115 });
  dispatch("pointerup", { clientX: 130, clientY: 115 });
  assert.equal(selections.length, 1);
  assert.deepEqual(pans.slice(0, 2), [[20, 10], [10, 5]]);
  assert.equal(element.dataset.dragging, undefined);
});

test("middle/right drags and canceled gestures never select provinces", () => {
  const { dispatch, pans, selections, navigation } = fixture();
  for (const button of [1, 2]) {
    dispatch("pointerdown", { button });
    dispatch("pointerup", { button, clientX: 130 });
  }
  assert.equal(pans.length, 2);
  dispatch("pointerdown");
  dispatch("pointercancel");
  dispatch("pointerup");
  dispatch("pointerdown");
  dispatch("lostpointercapture");
  dispatch("pointerup");
  assert.equal(navigation.pointer, null);
  assert.equal(selections.length, 0);
});
