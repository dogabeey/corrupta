import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { ProvinceMapView } from "./province-map-view.js";

// Exercise layout and picking without requiring a browser WebGL context.
function createView() {
  const view = Object.create(ProvinceMapView.prototype);
  view.scene = new THREE.Scene();
  view.mapMesh = new THREE.Object3D();
  view.scene.add(view.mapMesh, new THREE.Object3D());
  view.mapWidth = 2;
  view.mapHeight = 1;
  view.colorByPixel = new Uint32Array([0x123456, 0]);
  view.citiesByColor = new Map([[0x123456, { name: "Ankara" }]]);
  view.layout = { width: 800, height: 600 };
  view.renderer = {
    domElement: { getBoundingClientRect: () => ({ left: 10, top: 20 }) },
  };
  return view;
}

test("province picking follows map movement and scaling as the panel opens", () => {
  const view = createView();
  for (const reservedWidth of [0, 188, 376]) {
    view.updateLayout(reservedWidth);
    const rectangle = view.layout.mapRectangle;
    const city = view.cityAtPointer({
      clientX: 10 + rectangle.left + rectangle.width / 4,
      clientY: 20 + rectangle.top + rectangle.height / 2,
    });
    assert.equal(city.name, "Ankara");
    assert.ok(rectangle.left >= 0);
    assert.ok(rectangle.left + rectangle.width <= 800 - reservedWidth);
    assert.equal(view.scene.children[1].position.x, view.mapMesh.position.x);
    assert.equal(view.scene.children[1].scale.x, view.mapMesh.scale.x);
  }
});

test("transparent pixels and clicks outside the map do not select a province", () => {
  const view = createView();
  view.updateLayout();
  const { left, top, width, height } = view.layout.mapRectangle;
  for (const [x, y] of [
    [left + width * 0.75, top + height / 2],
    [left - 1, top],
    [left + width, top],
    [left, top - 1],
    [left, top + height],
  ]) {
    assert.equal(view.cityAtPointer({ clientX: 10 + x, clientY: 20 + y }), undefined);
  }
});
