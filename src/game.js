import { i18n } from "./localization/localization.js";
import { loadGameAssets } from "./assets/load-game-assets.js";
import { prepareMap } from "./map/prepare-map.js";
import { ProvinceMapView } from "./map/province-map-view.js";
import { MapNavigation } from "./map/map-navigation.js";
import { ProvincePanel } from "./ui/province-panel.js";
import { toggleFullscreen } from "./ui/fullscreen.js";
import { createPoliticalParties } from "./politics/party-definitions.js";
import { MapModeMenu } from "./ui/map-mode-menu.js";
import { createAdvisorSystem } from "./advisors/create-advisor-system.js";
import { AdvisorPanel } from "./ui/advisor-panel.js";
import { PlayerHud } from "./ui/player-hud.js";

export class Game {
  constructor() {
    this.parties = createPoliticalParties();
    this.advisors = createAdvisorSystem();
    this.app = document.querySelector("#app");
    this.errorElement = document.querySelector("#load-error");
    this.panel = new ProvincePanel(document.querySelector("#province-panel"));
    this.playerHud = new PlayerHud(document.querySelector("#player-hud"), this.advisors);
    this.advisorPanel = new AdvisorPanel(document.querySelector("#advisor-window"),
      document.querySelector("#open-advisors"), this.advisors, () => this.toggleAdvisors());
    this.lastFrameTime = performance.now();
    this.resize = this.resize.bind(this);
    this.animate = this.animate.bind(this);
  }

  async start() {
    this.map = new ProvinceMapView(document.querySelector("#map"));
    const { image, cities, elections } = await loadGameAssets();
    this.elections = elections;
    this.map.setMap(prepareMap(image, cities));
    this.mapModes = new MapModeMenu(document.querySelector("#map-modes"), (mode) => this.map.setMode(mode));
    this.resize();
    this.bindEvents();
    requestAnimationFrame(this.animate);
  }

  bindEvents() {
    window.addEventListener("resize", this.resize);
    this.navigation = new MapNavigation(this.map, (event) => this.selectAtPointer(event));
    document.querySelector("#close-panel").addEventListener("click", () => {
      this.panel.setOpen(false);
    });
    document.addEventListener("fullscreenchange", this.resize);
    this.app.addEventListener("contextmenu", (event) => event.preventDefault());
    this.app.addEventListener("selectstart", (event) => event.preventDefault());
    this.app.addEventListener("dragstart", (event) => event.preventDefault());
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.advisorPanel?.setOpen(false);
      if ((event.key === "Escape" || event.key.toLowerCase() === "x") && this.panel.isOpen) {
        this.panel.setOpen(false);
      } else if (event.key === "F11") {
        event.preventDefault();
        void toggleFullscreen(this.errorElement);
      }
    });
  }

  toggleAdvisors() {
    const open = !this.advisorPanel.isOpen;
    if (open) {
      this.panel.setOpen(false, { immediate: true });
      this.navigation?.cancel();
    }
    this.advisorPanel.setOpen(open);
  }

  get reservedPanelWidth() {
    return Math.max(this.panel.reservedWidth, this.advisorPanel.reservedWidth);
  }

  selectAtPointer(event) {
    const city = this.map.cityAtPointer(event);
    if (!city) return;
    this.advisorPanel?.setOpen(false, { immediate: true });
    this.map.updateHighlight(city);
    this.panel.showCity(city);
    this.panel.setOpen(true);
    document.title = i18n.t("game.provinceTitle", { city: city.name });
  }

  refreshLanguage() {
    const city = this.panel.city;
    if (city) this.panel.showCity(city);
    document.title = city
      ? i18n.t("game.provinceTitle", { city: city.name })
      : i18n.t("game.title");
  }

  resize() {
    const width = Math.max(1, this.app.clientWidth);
    const height = Math.max(1, this.app.clientHeight);
    this.map.resize(width, height);
    this.panel.resize(width, height);
    this.advisorPanel.resize(width, height);
    this.panel.update(0);
    this.advisorPanel.update(0);
    this.map.updateLayout(this.reservedPanelWidth);
    this.mapModes?.updateLayout(this.reservedPanelWidth);
    this.advisorPanel.updateToggleLayout(this.reservedPanelWidth, this.app.clientWidth);
  }

  animate(now) {
    const elapsed = Math.min(0.1, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.panel.update(elapsed);
    this.advisorPanel.update(elapsed);
    this.map.updateLayout(this.reservedPanelWidth);
    this.mapModes?.updateLayout(this.reservedPanelWidth);
    this.advisorPanel.updateToggleLayout(this.reservedPanelWidth, this.app.clientWidth);
    this.navigation.update(elapsed);
    this.map.render();
    requestAnimationFrame(this.animate);
  }
}
