import { loadGameAssets } from "./assets/load-game-assets.js";
import { prepareMap } from "./map/prepare-map.js";
import { ProvinceMapView } from "./map/province-map-view.js";
import { ProvincePanel } from "./ui/province-panel.js";
import { toggleFullscreen, updateFullscreenButton } from "./ui/fullscreen.js";

export class Game {
  constructor() {
    this.app = document.querySelector("#app");
    this.errorElement = document.querySelector("#load-error");
    this.panel = new ProvincePanel(
      document.querySelector("#province-panel"),
      document.querySelector("#map-hint"),
    );
    this.lastFrameTime = performance.now();
    this.resize = this.resize.bind(this);
    this.animate = this.animate.bind(this);
  }

  async start() {
    this.map = new ProvinceMapView(document.querySelector("#map"));
    const { image, cities } = await loadGameAssets();
    this.map.setMap(prepareMap(image, cities));
    this.resize();
    this.bindEvents();
    requestAnimationFrame(this.animate);
  }

  bindEvents() {
    window.addEventListener("resize", this.resize);
    this.map.element.addEventListener("click", (event) => this.selectAtPointer(event));
    document.querySelector("#close-panel").addEventListener("click", () => {
      this.panel.setOpen(false);
    });
    const fullscreenButton = document.querySelector("#fullscreen-button");
    fullscreenButton.addEventListener("click", () => {
      void toggleFullscreen(this.errorElement);
    });
    document.addEventListener("fullscreenchange", () => {
      updateFullscreenButton(fullscreenButton);
      this.resize();
    });
    document.addEventListener("keydown", (event) => {
      if ((event.key === "Escape" || event.key.toLowerCase() === "x") && this.panel.isOpen) {
        this.panel.setOpen(false);
      } else if (event.key === "F11") {
        event.preventDefault();
        void toggleFullscreen(this.errorElement);
      }
    });
  }

  selectAtPointer(event) {
    const city = this.map.cityAtPointer(event);
    if (!city) return;
    this.map.updateHighlight(city);
    this.panel.showCity(city);
    this.panel.setOpen(true);
    document.title = `Corrupta - ${city.name} (#${city.id}, #${city.color})`;
  }

  resize() {
    const width = Math.max(1, this.app.clientWidth);
    const height = Math.max(1, this.app.clientHeight);
    this.map.resize(width, height);
    this.panel.resize(width, height);
    this.panel.update(0);
    this.map.updateLayout(this.panel.reservedWidth);
  }

  animate(now) {
    const elapsed = Math.min(0.1, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.panel.update(elapsed);
    this.map.updateLayout(this.panel.reservedWidth);
    this.map.render();
    requestAnimationFrame(this.animate);
  }
}
