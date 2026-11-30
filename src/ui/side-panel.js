// Shared geometry and animation for mutually exclusive right-side game panels.
export class SidePanel {
  constructor(panel) {
    this.panel = panel;
    this.panelOpen = false;
    this.panelProgress = 0;
    this.panelScale = 1;
    panel.inert = true;
  }
  get isOpen() { return this.panelOpen; }
  get reservedWidth() { return 376 * this.panelScale * this.ease; }
  get ease() { return this.panelProgress * this.panelProgress * (3 - 2 * this.panelProgress); }
  resize(width, height) {
    this.panelScale = Math.min(1, Math.max(1, height - 100) / 720, width / 380);
  }
  update(elapsed) {
    const step = elapsed / 0.22;
    this.panelProgress = Math.max(0, Math.min(1, this.panelProgress + (this.panelOpen ? step : -step)));
    this.panel.style.transform = `translate3d(${(1 - this.ease) * 112}%, -50%, 0) scale(${this.panelScale})`;
    this.panel.setAttribute("aria-hidden", String(!this.panelOpen && this.panelProgress === 0));
  }
  setOpen(open, { immediate = false } = {}) {
    this.panelOpen = open;
    this.panel.inert = !open;
    this.panel.style.pointerEvents = open ? "auto" : "none";
    if (immediate) this.panelProgress = open ? 1 : 0;
    this.update(0);
  }
}
