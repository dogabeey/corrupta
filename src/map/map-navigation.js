export class MapNavigation {
  constructor(map, onSelect) {
    this.map = map;
    this.onSelect = onSelect;
    this.pointer = null;
    this.hover = null;
    const element = map.element;
    element.addEventListener("wheel", (event) => this.wheel(event), { passive: false });
    element.addEventListener("pointerdown", (event) => this.pointerDown(event));
    element.addEventListener("pointermove", (event) => this.pointerMove(event));
    element.addEventListener("pointerup", (event) => this.pointerUp(event));
    element.addEventListener("pointercancel", () => this.cancel());
    element.addEventListener("lostpointercapture", () => this.cancel());
    element.addEventListener("pointerleave", () => { this.hover = null; });
    element.ownerDocument?.defaultView?.addEventListener("blur", () => this.cancel());
    element.ownerDocument?.addEventListener("visibilitychange", () => {
      if (element.ownerDocument.hidden) this.cancel();
    });
  }

  wheel(event) {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16
      : event.deltaMode === 2 ? this.map.element.clientHeight : 1;
    const y = event.deltaY * unit;
    if (y === 0) return;
    const sensitivity = event.ctrlKey || event.metaKey ? 0.01 : 0.0015;
    this.map.zoomAt(event.clientX, event.clientY, Math.exp(Math.max(-2, Math.min(2, -y * sensitivity))));
  }

  pointerDown(event) {
    if (this.pointer || !event.isPrimary || ![0, 1].includes(event.button)) return;
    event.preventDefault();
    this.pointer = {
      id: event.pointerId, button: event.button,
      startX: event.clientX, startY: event.clientY,
      lastX: event.clientX, lastY: event.clientY, dragged: false,
    };
    this.map.element.setPointerCapture(event.pointerId);
    if (event.button === 1) this.map.element.dataset.panning = "true";
  }

  pointerMove(event) {
    this.hover = event.pointerType === "touch" ? null : { x: event.clientX, y: event.clientY };
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    if (pointer.button === 1 && typeof event.buttons === "number" && !(event.buttons & 4)) {
      this.cancel();
      return;
    }
    if (!pointer.dragged && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 5) return;
    pointer.dragged = true;
    if (pointer.button === 1) {
      this.map.panBy(event.clientX - pointer.lastX, event.clientY - pointer.lastY);
    }
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
  }

  pointerUp(event) {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    this.pointerMove(event);
    const select = !pointer.dragged && pointer.button === 0;
    this.cancel();
    if (select) this.onSelect(event);
  }

  cancel() {
    const pointer = this.pointer;
    this.pointer = null;
    this.hover = null;
    delete this.map.element.dataset.panning;
    if (pointer && this.map.element.hasPointerCapture(pointer.id)) {
      this.map.element.releasePointerCapture(pointer.id);
    }
  }

  update(elapsed) {
    if (!this.hover || this.pointer) return;
    const bounds = this.map.element.getBoundingClientRect();
    const width = Math.max(1, bounds.width - this.map.viewport.reservedWidth);
    const height = bounds.height;
    const x = this.hover.x - bounds.left;
    const y = this.hover.y - bounds.top;
    if (x < 0 || y < 0 || x > width || y > height) return;
    const band = Math.min(28, width / 4, height / 4);
    if (band <= 0) return;
    const strength = (distance) => Math.max(0, 1 - distance / band);
    const edgeStrength = Math.max(strength(x), strength(width - x), strength(y), strength(height - y));
    if (edgeStrength > 0) {
      const horizontal = 1 - 2 * x / width;
      const vertical = 1 - 2 * y / height;
      // Preserve full speed on the primary axis while steering toward the pointer.
      const factor = edgeStrength / Math.max(Math.abs(horizontal), Math.abs(vertical));
      const distance = 650 * Math.max(0, Math.min(0.1, elapsed));
      this.map.panBy(horizontal * factor * distance, vertical * factor * distance);
    }
  }
}
