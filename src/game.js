import { captureGame, restoreGame } from "./saves/game-save.js";
import { SaveRepository } from "./saves/save-repository.js";
import { SaveControls } from "./ui/save-controls.js";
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
    this.cities = cities;
    this.map.setMap(prepareMap(image, cities));
    this.mapModes = new MapModeMenu(document.querySelector("#map-modes"), (mode) => this.map.setMode(mode));
    this.resize();
    this.bindEvents();
    this.saves = new SaveRepository();
    this.saveControls = new SaveControls(document.querySelector("#save-controls"), {
      save: () => this.saves.save(captureGame(this)),
      load: () => this.loadSavedGame(),
    });
    requestAnimationFrame(this.animate);
  }

  async loadSavedGame() {
    const snapshot = await this.saves.load();
    if (snapshot === null) return false;
    const restored = restoreGame(snapshot, this);
    this.navigation.cancel();
    this.panel.setOpen(false, { immediate: true });
    this.advisorPanel.setOpen(false, { immediate: true });
    this.advisors = restored.advisors;
    this.parties = restored.parties;
    for (const province of restored.provinces) {
      const city = this.cities.find(({ id }) => id === province.id);
      city.citizenGroups = province.citizenGroups;
      city.municipalityPartyId = province.municipalityPartyId;
      this.elections.recordProvince(city.id, city.citizenGroups);
    }
    this.playerHud.setSystem(this.advisors);
    this.advisorPanel.setSystem(this.advisors);
    const { view } = restored;
    this.panel.distributionTabs.select(view.provinceTab);
    this.advisorPanel.tabs.select(view.advisorTab);
    this.map.setMode(view.mapMode);
    this.mapModes.selectedMode = view.mapMode;
    this.mapModes.refresh();
    const city = this.cities.find(({ id }) => id === view.selectedProvinceId) ?? null;
    this.panel.city = city;
    if (city) this.panel.showCity(city);
    this.map.updateHighlight(city);
    this.panel.setOpen(view.panel === "province", { immediate: true });
    this.advisorPanel.setOpen(view.panel === "advisors", { immediate: true });
    Object.assign(this.map.viewport, { zoom: view.zoom, centerX: view.centerX, centerY: view.centerY });
    this.resize();
    this.refreshLanguage();
    return true;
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
  }

  animate(now) {
    const elapsed = Math.min(0.1, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.panel.update(elapsed);
    this.advisorPanel.update(elapsed);
    this.map.updateLayout(this.reservedPanelWidth);
    this.mapModes?.updateLayout(this.reservedPanelWidth);
    this.navigation.update(elapsed);
    this.map.render();
    requestAnimationFrame(this.animate);
  }
}
