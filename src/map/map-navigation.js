// Browsers expose wheel deltas, but no reliable mouse/touchpad device identifier.
function isSteppedWheel(event) {
  const delta = Math.abs(event.deltaY);
  return event.deltaMode !== 0 || (
    event.deltaX === 0 && delta > 0 && (delta % 100 === 0 || delta % 120 === 0)
  );
}

export class MapNavigation {
  constructor(map, onSelect) {
    this.map = map;
    this.onSelect = onSelect;
    this.pointer = null;
    const element = map.element;
    element.addEventListener("wheel", (event) => this.wheel(event), { passive: false });
    element.addEventListener("pointerdown", (event) => this.pointerDown(event));
    element.addEventListener("pointermove", (event) => this.pointerMove(event));
    element.addEventListener("pointerup", (event) => this.pointerUp(event));
    element.addEventListener("pointercancel", () => this.cancel());
    element.addEventListener("lostpointercapture", () => this.cancel());
  }

  wheel(event) {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16
      : event.deltaMode === 2 ? this.map.element.clientHeight : 1;
    const x = event.deltaX * unit;
    const y = event.deltaY * unit;
    if (event.ctrlKey || event.metaKey || (!event.shiftKey && isSteppedWheel(event))) {
      const sensitivity = event.ctrlKey || event.metaKey ? 0.01 : 0.0015;
      this.map.zoomAt(event.clientX, event.clientY, Math.exp(Math.max(-2, Math.min(2, -y * sensitivity))));
    } else {
      this.map.panBy(event.shiftKey && x === 0 ? -y : -x, event.shiftKey && x === 0 ? 0 : -y);
    }
  }

  pointerDown(event) {
    if (this.pointer || !event.isPrimary || ![0, 1, 2].includes(event.button)) return;
    event.preventDefault();
    this.pointer = {
      id: event.pointerId, button: event.button,
      startX: event.clientX, startY: event.clientY,
      lastX: event.clientX, lastY: event.clientY, dragged: false,
    };
    this.map.element.setPointerCapture(event.pointerId);
  }

  pointerMove(event) {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    if (!pointer.dragged && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 5) return;
    pointer.dragged = true;
    this.map.element.dataset.dragging = "true";
    this.map.panBy(event.clientX - pointer.lastX, event.clientY - pointer.lastY);
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
  }

  pointerUp(event) {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    this.pointerMove(event);
    const select = !pointer.dragged && pointer.button === 0;
    this.cancel();
    if (this.map.element.hasPointerCapture(event.pointerId)) {
      this.map.element.releasePointerCapture(event.pointerId);
    }
    if (select) this.onSelect(event);
  }

  cancel() {
    this.pointer = null;
    delete this.map.element.dataset.dragging;
  }
}
