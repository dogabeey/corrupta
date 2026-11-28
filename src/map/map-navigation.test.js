import test from "node:test";
import assert from "node:assert/strict";
import { MapNavigation } from "./map-navigation.js";

function fixture() {
  const element = new EventTarget();
  element.dataset = {};
  element.getBoundingClientRect = () => ({ left: 10, top: 20, width: 800, height: 600 });
  element.ownerDocument = new EventTarget();
  element.ownerDocument.defaultView = new EventTarget();
  let captured = null;
  element.setPointerCapture = (id) => { captured = id; };
  element.hasPointerCapture = (id) => captured === id;
  element.releasePointerCapture = () => { captured = null; };
  const pans = [], zooms = [], selections = [];
  const map = {
    element, panBy: (...args) => pans.push(args), zoomAt: (...args) => zooms.push(args),
    viewport: { reservedWidth: 0 },
  };
  const navigation = new MapNavigation(map, (event) => selections.push(event));
  function dispatch(type, values = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      pointerId: 1, isPrimary: true, button: 0, clientX: 100, clientY: 100,
      deltaX: 0, deltaY: 0, deltaMode: 0, ...values,
    });
    element.dispatchEvent(event);
    return event;
  }
  return { map, element, navigation, pans, zooms, selections, dispatch };
}

test("mouse wheel and touchpad gestures zoom without scrolling the map", () => {
  const { dispatch, pans, zooms } = fixture();
  assert.equal(dispatch("wheel", { deltaY: -100 }).defaultPrevented, true);
  assert.ok(zooms[0][2] > 1);
  dispatch("wheel", { deltaY: 3, deltaMode: 1 });
  assert.ok(zooms[1][2] < 1);
  dispatch("wheel", { deltaY: -2.5, ctrlKey: true });
  assert.ok(zooms[2][2] > 1);
  dispatch("wheel", { deltaX: 12, deltaY: 19.5 });
  dispatch("wheel", { deltaY: 100, shiftKey: true });
  assert.ok(zooms[3][2] < 1);
  assert.ok(zooms[4][2] < 1);
  assert.deepEqual(pans, []);
});

test("left clicks select but left/right drags do not pan or show a hand", () => {
  const { dispatch, pans, selections, element } = fixture();
  dispatch("pointerdown");
  dispatch("pointermove", { clientX: 102 });
  dispatch("pointerup", { clientX: 102 });
  assert.equal(selections.length, 1);
  assert.equal(pans.length, 0);
  dispatch("pointerdown");
  dispatch("pointermove", { clientX: 120, clientY: 110 });
  assert.equal(element.dataset.panning, undefined);
  dispatch("pointermove", { clientX: 130, clientY: 115 });
  dispatch("pointerup", { clientX: 130, clientY: 115 });
  assert.equal(selections.length, 1);
  dispatch("pointerdown", { button: 2 });
  dispatch("pointermove", { clientX: 150 });
  dispatch("pointerup", { button: 2, clientX: 150 });
  assert.deepEqual(pans, []);
  assert.equal(element.dataset.panning, undefined);
});

test("middle button shows the hand while held and pans without selecting", () => {
  const { dispatch, element, pans, selections } = fixture();
  dispatch("pointerdown", { button: 1 });
  assert.equal(element.dataset.panning, "true");
  dispatch("pointermove", { clientX: 130 });
  dispatch("pointerup", { button: 1, clientX: 130 });
  assert.deepEqual(pans[0], [30, 0]);
  assert.equal(element.dataset.panning, undefined);
  assert.equal(selections.length, 0);
});

test("canceled gestures and loss of focus stop scrolling and release the hand", () => {
  const { dispatch, selections, navigation, element, pans } = fixture();
  dispatch("pointerdown");
  dispatch("pointercancel");
  dispatch("pointerup");
  dispatch("pointerdown");
  dispatch("lostpointercapture");
  dispatch("pointerup");
  dispatch("pointerdown", { button: 1 });
  element.ownerDocument.defaultView.dispatchEvent(new Event("blur"));
  assert.equal(navigation.pointer, null);
  assert.equal(element.dataset.panning, undefined);
  assert.equal(selections.length, 0);
  navigation.update(0.016);
  assert.equal(pans.length, 0);
});

test("releasing the middle button restores the cursor even if another button stays down", () => {
  const { dispatch, navigation, element, pans } = fixture();
  dispatch("pointerdown", { button: 1, buttons: 4 });
  dispatch("pointermove", { buttons: 1, clientX: 130 });
  assert.equal(navigation.pointer, null);
  assert.equal(element.dataset.panning, undefined);
  assert.equal(pans.length, 0);
});

test("edge scrolling is time-based, stops away from edges, and ignores the panel", () => {
  const { dispatch, navigation, pans, map } = fixture();
  dispatch("pointermove", { clientX: 10, clientY: 320 });
  navigation.update(0.016);
  navigation.update(0.032);
  assert.ok(pans[0][0] > 0);
  assert.equal(pans[1][0], 2 * pans[0][0]);
  dispatch("pointermove", { clientX: 410, clientY: 320 });
  navigation.update(0.016);
  assert.equal(pans.length, 2);
  map.viewport.reservedWidth = 376;
  dispatch("pointermove", { clientX: 434, clientY: 320 });
  navigation.update(0.016);
  assert.ok(pans.at(-1)[0] < 0);
  dispatch("pointermove", { clientX: 800, clientY: 320 });
  navigation.update(0.016);
  dispatch("pointerleave");
  navigation.update(0.016);
  assert.equal(pans.length, 3);
});

test("corners retain full speed on both axes and middle dragging suspends edge scrolling", () => {
  const { dispatch, navigation, pans } = fixture();
  dispatch("pointermove", { clientX: 10, clientY: 20 });
  navigation.update(0.016);
  assert.deepEqual(pans[0], [650 * 0.016, 650 * 0.016]);
  dispatch("pointerdown", { button: 1 });
  navigation.update(0.016);
  assert.equal(pans.length, 1);
});

test("every edge steers along the other axis according to pointer position", () => {
  const { dispatch, navigation, pans } = fixture();
  const distance = 650 * 0.016;
  for (const [x, y, expectedX, expectedY] of [
    [0, 150, 1, 0.5], [0, 300, 1, 0], [0, 450, 1, -0.5],
    [800, 150, -1, 0.5], [800, 450, -1, -0.5],
    [200, 0, 0.5, 1], [400, 0, 0, 1], [600, 0, -0.5, 1],
    [200, 600, 0.5, -1], [600, 600, -0.5, -1],
  ]) {
    dispatch("pointermove", { clientX: 10 + x, clientY: 20 + y });
    navigation.update(0.016);
    assert.ok(Math.abs(pans.at(-1)[0] - expectedX * distance) < 1e-10);
    assert.ok(Math.abs(pans.at(-1)[1] - expectedY * distance) < 1e-10);
  }
});

test("steering uses the playable area center and fades smoothly inside the edge band", () => {
  const { dispatch, navigation, pans, map } = fixture();
  map.viewport.reservedWidth = 376;
  dispatch("pointermove", { clientX: 10, clientY: 170 });
  navigation.update(0.016);
  const full = pans.at(-1);
  dispatch("pointermove", { clientX: 24, clientY: 170 });
  navigation.update(0.016);
  assert.equal(pans.at(-1)[0], full[0] / 2);
  dispatch("pointermove", { clientX: 10 + 424 / 2, clientY: 20 });
  navigation.update(0.016);
  assert.equal(pans.at(-1)[0], 0);
  assert.equal(pans.at(-1)[1], 650 * 0.016);
});
