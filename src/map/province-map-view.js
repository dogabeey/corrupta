import { i18n } from "../localization/localization.js";
import { MapViewport } from "./map-viewport.js";
import { provinceModeColors, colorMapPixels } from "./map-modes.js";
import * as THREE from "three";

export class ProvinceMapView {
  constructor(container) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x181c20);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
    this.camera.position.set(0, 0, 10);
    this.layout = null;
    this.viewport = new MapViewport();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x181c20, 1);
    this.renderer.domElement.dataset.i18nAriaLabel = "map.description";
    this.renderer.domElement.setAttribute("aria-label", i18n.t("map.description"));
    this.renderer.domElement.setAttribute("role", "img");
    container.append(this.renderer.domElement);
  }

  get element() {
    return this.renderer.domElement;
  }

  setMap({ mapCanvas, labelCanvas, colorByPixel, citiesByColor, width, height }) {
    this.colorByPixel = colorByPixel;
    this.citiesByColor = citiesByColor;
    this.mapWidth = width;
    this.mapHeight = height;
    this.buildProvinceMap(mapCanvas, labelCanvas);
    this.mapCanvas = mapCanvas;
    this.activeMode = "province";
    this.displayColors = new Map([...citiesByColor.keys()].map((color) => [color, color]));
  }

  setMode(mode) {
    const colors = provinceModeColors([...this.citiesByColor.values()], mode);
    const context = this.mapCanvas.getContext("2d");
    const pixels = context.createImageData(this.mapWidth, this.mapHeight);
    pixels.data.set(colorMapPixels(this.colorByPixel, colors));
    context.putImageData(pixels, 0, 0);
    this.mapTexture.needsUpdate = true;
    this.displayColors = colors;
    this.activeMode = mode;
    if (this.selectedCity) this.updateHighlight(this.selectedCity);
  }

  resize(width, height) {
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.layout = { width, height };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  buildProvinceMap(mapCanvas, labelCanvas) {
    const mapTexture = new THREE.CanvasTexture(mapCanvas);
    this.mapTexture = mapTexture;
    mapTexture.colorSpace = THREE.SRGBColorSpace;
    mapTexture.minFilter = THREE.LinearFilter;
    mapTexture.magFilter = THREE.LinearFilter;
    const mapMaterial = new THREE.MeshBasicMaterial({
      map: mapTexture,
      transparent: true,
      alphaTest: 0.01,
      depthTest: false,
    });
    this.mapMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.mapWidth, this.mapHeight),
      mapMaterial,
    );
    this.mapMesh.renderOrder = 0;
    this.scene.add(this.mapMesh);

    this.highlightCanvas = document.createElement("canvas");
    this.highlightCanvas.width = this.mapWidth;
    this.highlightCanvas.height = this.mapHeight;
    this.highlightContext = this.highlightCanvas.getContext("2d");
    if (!this.highlightContext) {
      throw new Error("The browser could not create the selection overlay.");
    }
    this.highlightTexture = new THREE.CanvasTexture(this.highlightCanvas);
    this.highlightTexture.colorSpace = THREE.SRGBColorSpace;
    const highlightMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.mapWidth, this.mapHeight),
      new THREE.MeshBasicMaterial({
        map: this.highlightTexture,
        transparent: true,
        depthTest: false,
      }),
    );
    highlightMesh.position.z = 0.02;
    highlightMesh.renderOrder = 1;
    this.scene.add(highlightMesh);

    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    const labelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.mapWidth, this.mapHeight),
      new THREE.MeshBasicMaterial({
        map: labelTexture,
        transparent: true,
        depthTest: false,
      }),
    );
    labelMesh.position.z = 0.04;
    labelMesh.renderOrder = 2;
    this.scene.add(labelMesh);
  }

  updateHighlight(city) {
    this.selectedCity = city;
    if (!city) {
      this.highlightContext.clearRect(0, 0, this.mapWidth, this.mapHeight);
      this.highlightTexture.needsUpdate = true;
      return;
    }
    const imageData = this.highlightContext.createImageData(this.mapWidth, this.mapHeight);
    const displayColor = this.displayColors?.get(city.colorKey) ?? city.colorKey;
    const inverseRed = 255 - ((displayColor >> 16) & 0xff);
    const inverseGreen = 255 - ((displayColor >> 8) & 0xff);
    const inverseBlue = 255 - (displayColor & 0xff);

    for (let y = 0; y < this.mapHeight; y++) {
      for (let x = 0; x < this.mapWidth; x++) {
        const index = y * this.mapWidth + x;
        if (this.colorByPixel[index] !== city.colorKey) {
          continue;
        }

        let isBoundary = false;
        for (let offsetY = -2; offsetY <= 2 && !isBoundary; offsetY++) {
          for (let offsetX = -2; offsetX <= 2; offsetX++) {
            if (offsetX === 0 && offsetY === 0) {
              continue;
            }
            const neighborX = x + offsetX;
            const neighborY = y + offsetY;
            if (
              neighborX < 0 ||
              neighborY < 0 ||
              neighborX >= this.mapWidth ||
              neighborY >= this.mapHeight ||
              this.colorByPixel[neighborY * this.mapWidth + neighborX] !== city.colorKey
            ) {
              isBoundary = true;
              break;
            }
          }
        }

        const pixelOffset = index * 4;
        imageData.data[pixelOffset] = inverseRed;
        imageData.data[pixelOffset + 1] = inverseGreen;
        imageData.data[pixelOffset + 2] = inverseBlue;
        imageData.data[pixelOffset + 3] = isBoundary
          ? 255
          : (x + y) % 12 === 0
            ? 48
            : 0;
      }
    }

    this.highlightContext.putImageData(imageData, 0, 0);
    this.highlightTexture.needsUpdate = true;
  }

  updateLayout(reservedWidth = 0) {
    if (!this.layout || !this.mapMesh) {
      return;
    }

    const { rectangle, scale } = this.viewport.update(
      this.layout.width, this.layout.height, this.mapWidth, this.mapHeight, reservedWidth,
    );
    const { left, top, width: displayWidth, height: displayHeight } = rectangle;
    const centerX = left + displayWidth / 2 - this.layout.width / 2;
    const centerY = this.layout.height / 2 - (top + displayHeight / 2);

    this.mapMesh.position.set(centerX, centerY, 0);
    this.mapMesh.scale.setScalar(scale);
    for (const mesh of this.scene.children) {
      if (mesh !== this.mapMesh) {
        mesh.position.x = centerX;
        mesh.position.y = centerY;
        mesh.scale.setScalar(scale);
      }
    }

    this.layout.mapRectangle = rectangle;
  }

  panBy(x, y) {
    this.viewport.panBy(x, y);
    this.updateLayout(this.viewport.reservedWidth);
  }

  zoomAt(clientX, clientY, factor) {
    const bounds = this.element.getBoundingClientRect();
    this.viewport.zoomAt(clientX - bounds.left, clientY - bounds.top, factor);
    this.updateLayout(this.viewport.reservedWidth);
  }

  cityAtPointer(event) {
    if (!this.layout?.mapRectangle || !this.mapWidth || !this.mapHeight) {
      return;
    }
    const rectangle = this.renderer.domElement.getBoundingClientRect();
    const x = event.clientX - rectangle.left - this.layout.mapRectangle.left;
    const y = event.clientY - rectangle.top - this.layout.mapRectangle.top;
    if (
      x < 0 ||
      y < 0 ||
      x >= this.layout.mapRectangle.width ||
      y >= this.layout.mapRectangle.height
    ) {
      return;
    }

    const mapX = Math.min(this.mapWidth - 1, Math.floor((x / this.layout.mapRectangle.width) * this.mapWidth));
    const mapY = Math.min(this.mapHeight - 1, Math.floor((y / this.layout.mapRectangle.height) * this.mapHeight));
    const color = this.colorByPixel[mapY * this.mapWidth + mapX];
    const city = this.citiesByColor.get(color);
    return city;
  }
}
