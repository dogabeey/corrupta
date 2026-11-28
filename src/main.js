import * as THREE from "three";
import "./styles.css";
import {
  IDEOLOGY_STYLES,
  calculateCityStatistics,
  initializeProvinces,
} from "./game-data.js";

const app = document.querySelector("#app");
const mapElement = document.querySelector("#map");
const panel = document.querySelector("#province-panel");
const hint = document.querySelector("#map-hint");
const errorElement = document.querySelector("#load-error");
const numberFormat = new Intl.NumberFormat("tr-TR");
const decimalFormat = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const ideologyLabels = Object.fromEntries(
  Object.entries(IDEOLOGY_STYLES).map(([ideology, style]) => [
    ideology,
    style.label,
  ]),
);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181c20);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
camera.position.set(0, 0, 10);
let renderer;

let mapMesh;
let highlightTexture;
let highlightCanvas;
let highlightContext;
let mapWidth = 0;
let mapHeight = 0;
let colorByPixel;
let citiesByColor;
let panelOpen = false;
let panelProgress = 0;
let panelScale = 1;
let layout = null;
let lastFrameTime = performance.now();

function assertResponse(response, path) {
  if (!response.ok) {
    throw new Error(`Could not load ${path} (${response.status} ${response.statusText}).`);
  }
  return response;
}

async function loadImage(path) {
  const image = new Image();
  image.src = path;
  await image.decode();
  return image;
}

function createTextCanvas(width, height, cities, extents) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("The browser could not create a 2D canvas for province labels.");
  }

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "bold 24px Arial, sans-serif";

  for (const city of cities) {
    if (!city.name?.trim()) {
      continue;
    }

    const bounds = extents.get(city.colorKey);
    const startX = bounds.minX - extents.mapBounds.minX;
    const endX = bounds.maxX - extents.mapBounds.minX;
    const startY = bounds.minXY - extents.mapBounds.minY;
    const endY = bounds.maxXY - extents.mapBounds.minY;
    const cityTop = bounds.minY - extents.mapBounds.minY;
    const cityBottom = bounds.maxY - extents.mapBounds.minY;
    const centerY = (startY + endY + 1) / 2;
    const rotation = Math.atan2(endY - startY, endX - startX);
    const measured = context.measureText(city.name);
    const textWidth = measured.width;
    const textHeight = 28;
    const absoluteCosine = Math.abs(Math.cos(rotation));
    const absoluteSine = Math.abs(Math.sin(rotation));
    const rotatedTextWidth =
      absoluteCosine * textWidth + absoluteSine * textHeight;
    const rotatedTextHeight =
      absoluteSine * textWidth + absoluteCosine * textHeight;
    const availableHeight =
      2 * Math.min(centerY - cityTop, cityBottom - centerY);
    const maximumWidth = (endX - startX + 1) * 0.9;
    const maximumHeight = Math.min(
      (cityBottom - cityTop + 1) * 0.8,
      availableHeight * 0.8,
    );
    const textScale = Math.min(
      0.8,
      maximumWidth / rotatedTextWidth,
      maximumHeight / rotatedTextHeight,
    );
    if (textScale < 0.2) {
      continue;
    }

    const centerX = (startX + endX + 1) / 2;
    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.font = `bold ${24 * textScale}px Arial, sans-serif`;
    context.fillStyle = "#000";
    context.fillText(city.name, 1, 1);
    context.fillStyle = "#fff";
    context.fillText(city.name, 0, 0);
    context.restore();
  }
  return canvas;
}

function prepareMap(image, cities) {
  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = image.naturalWidth;
  sourceCanvas.height = image.naturalHeight;
  const sourceContext = sourceCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!sourceContext) {
    throw new Error("The browser could not read the province map image.");
  }
  sourceContext.drawImage(image, 0, 0);
  const source = sourceContext.getImageData(
    0,
    0,
    sourceCanvas.width,
    sourceCanvas.height,
  );
  const sourceWidth = source.width;
  const sourceHeight = source.height;
  const colorToCity = new Map(cities.map((city) => [city.colorKey, city]));
  const extents = new Map(
    cities.map((city) => [
      city.colorKey,
      {
        minX: sourceWidth,
        minY: sourceHeight,
        maxX: -1,
        maxY: -1,
        minXY: -1,
        maxXY: -1,
      },
    ]),
  );
  let minX = sourceWidth;
  let minY = sourceHeight;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < sourceHeight; y++) {
    for (let x = 0; x < sourceWidth; x++) {
      const offset = (y * sourceWidth + x) * 4;
      if (source.data[offset + 3] === 0) {
        continue;
      }

      const colorKey =
        (source.data[offset] << 16) |
        (source.data[offset + 1] << 8) |
        source.data[offset + 2];
      const bounds = extents.get(colorKey);
      if (!bounds) {
        continue;
      }

      if (x < bounds.minX) {
        bounds.minX = x;
        bounds.minXY = y;
      }
      if (x > bounds.maxX) {
        bounds.maxX = x;
        bounds.maxXY = y;
      }
      bounds.minY = Math.min(bounds.minY, y);
      bounds.maxY = Math.max(bounds.maxY, y);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error("The province map image contains no known province colors.");
  }
  const missingCity = cities.find((city) => extents.get(city.colorKey).maxY < 0);
  if (missingCity) {
    throw new Error(
      `The map image does not contain color '#${missingCity.color}' for ${missingCity.name}.`,
    );
  }

  const mapBounds = { minX, minY, maxX, maxY };
  mapBounds.width = maxX - minX + 1;
  mapBounds.height = maxY - minY + 1;
  const cropped = new ImageData(mapBounds.width, mapBounds.height);
  colorByPixel = new Uint32Array(mapBounds.width * mapBounds.height);
  for (let y = 0; y < mapBounds.height; y++) {
    for (let x = 0; x < mapBounds.width; x++) {
      const sourceOffset = ((minY + y) * sourceWidth + minX + x) * 4;
      const colorKey =
        (source.data[sourceOffset] << 16) |
        (source.data[sourceOffset + 1] << 8) |
        source.data[sourceOffset + 2];
      if (source.data[sourceOffset + 3] === 0 || !colorToCity.has(colorKey)) {
        continue;
      }

      const localOffset = y * mapBounds.width + x;
      colorByPixel[localOffset] = colorKey;
      const pixelOffset = localOffset * 4;
      cropped.data[pixelOffset] = source.data[sourceOffset];
      cropped.data[pixelOffset + 1] = source.data[sourceOffset + 1];
      cropped.data[pixelOffset + 2] = source.data[sourceOffset + 2];
      cropped.data[pixelOffset + 3] = 255;
    }
  }

  const mapCanvas = document.createElement("canvas");
  mapCanvas.width = mapBounds.width;
  mapCanvas.height = mapBounds.height;
  const mapContext = mapCanvas.getContext("2d");
  if (!mapContext) {
    throw new Error("The browser could not create the province map canvas.");
  }
  mapContext.putImageData(cropped, 0, 0);

  extents.mapBounds = mapBounds;
  const labelCanvas = createTextCanvas(
    mapBounds.width,
    mapBounds.height,
    cities,
    extents,
  );
  citiesByColor = colorToCity;
  mapWidth = mapBounds.width;
  mapHeight = mapBounds.height;
  return { mapCanvas, labelCanvas };
}

function buildProvinceMap(mapCanvas, labelCanvas) {
  const mapTexture = new THREE.CanvasTexture(mapCanvas);
  mapTexture.colorSpace = THREE.SRGBColorSpace;
  mapTexture.minFilter = THREE.LinearFilter;
  mapTexture.magFilter = THREE.LinearFilter;
  const mapMaterial = new THREE.MeshBasicMaterial({
    map: mapTexture,
    transparent: true,
    alphaTest: 0.01,
    depthTest: false,
  });
  mapMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(mapWidth, mapHeight),
    mapMaterial,
  );
  mapMesh.renderOrder = 0;
  scene.add(mapMesh);

  highlightCanvas = document.createElement("canvas");
  highlightCanvas.width = mapWidth;
  highlightCanvas.height = mapHeight;
  highlightContext = highlightCanvas.getContext("2d");
  if (!highlightContext) {
    throw new Error("The browser could not create the selection overlay.");
  }
  highlightTexture = new THREE.CanvasTexture(highlightCanvas);
  highlightTexture.colorSpace = THREE.SRGBColorSpace;
  const highlightMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(mapWidth, mapHeight),
    new THREE.MeshBasicMaterial({
      map: highlightTexture,
      transparent: true,
      depthTest: false,
    }),
  );
  highlightMesh.position.z = 0.02;
  highlightMesh.renderOrder = 1;
  scene.add(highlightMesh);

  const labelTexture = new THREE.CanvasTexture(labelCanvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  const labelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(mapWidth, mapHeight),
    new THREE.MeshBasicMaterial({
      map: labelTexture,
      transparent: true,
      depthTest: false,
    }),
  );
  labelMesh.position.z = 0.04;
  labelMesh.renderOrder = 2;
  scene.add(labelMesh);
}

function updateHighlight(city) {
  const imageData = highlightContext.createImageData(mapWidth, mapHeight);
  const inverseRed = 255 - ((city.colorKey >> 16) & 0xff);
  const inverseGreen = 255 - ((city.colorKey >> 8) & 0xff);
  const inverseBlue = 255 - (city.colorKey & 0xff);

  for (let y = 0; y < mapHeight; y++) {
    for (let x = 0; x < mapWidth; x++) {
      const index = y * mapWidth + x;
      if (colorByPixel[index] !== city.colorKey) {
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
            neighborX >= mapWidth ||
            neighborY >= mapHeight ||
            colorByPixel[neighborY * mapWidth + neighborX] !== city.colorKey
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

  highlightContext.putImageData(imageData, 0, 0);
  highlightTexture.needsUpdate = true;
}

function setSelectedCity(city) {
  updateHighlight(city);
  showProvincePanel(city);
  document.title = `Corrupta - ${city.name} (#${city.id}, #${city.color})`;
}

function showProvincePanel(city) {
  const statistics = calculateCityStatistics(city.citizenGroups);
  document.querySelector("#province-name").textContent = city.name;
  document.querySelector("#population-value").textContent = numberFormat.format(
    statistics.population,
  );
  renderMetrics(statistics);
  renderIdeologies(statistics.ideologies);
}

function renderMetrics(statistics) {
  const metrics = [
    ["Zenginlik", statistics.wealth],
    ["Mutluluk", statistics.happiness],
    ["Eğitim", statistics.education],
    ["Partizanlık", statistics.partisanship],
  ];
  const container = document.querySelector("#metrics");
  container.replaceChildren();

  for (const [label, value] of metrics) {
    const item = document.createElement("div");
    item.className = "metric";
    const heading = document.createElement("div");
    heading.className = "metric-head";
    const name = document.createElement("span");
    name.textContent = label;
    const formattedValue = document.createElement("span");
    formattedValue.className = "metric-value";
    formattedValue.textContent = `${decimalFormat.format(value)} / 100`;
    heading.append(name, formattedValue);

    const track = document.createElement("div");
    track.className = "metric-track";
    const fill = document.createElement("div");
    fill.className = "metric-fill";
    fill.style.width = `${Math.max(0, Math.min(100, value))}%`;
    track.append(fill);
    item.append(heading, track);
    container.append(item);
  }
}

function renderIdeologies(ideologies) {
  const chart = document.querySelector("#ideology-chart");
  const count = document.querySelector("#ideology-count");
  const legend = document.querySelector("#ideology-legend");
  const sections = [];
  let angle = 0;

  for (const share of ideologies) {
    const style = IDEOLOGY_STYLES[share.ideology] ?? {
      label: share.ideology,
      color: "#acb7c0",
    };
    const nextAngle = angle + share.share * 360;
    sections.push(`${style.color} ${angle}deg ${nextAngle}deg`);
    angle = nextAngle;
  }
  chart.style.background = ideologies.length
    ? `conic-gradient(${sections.join(", ")})`
    : "#2b3945";
  chart.setAttribute(
    "aria-label",
    `Population shares by ideology: ${ideologies
      .map((item) => `${ideologyLabels[item.ideology] ?? item.ideology} ${decimalFormat.format(item.share * 100)} percent`)
      .join(", ")}`,
  );
  count.textContent = `${ideologies.length} ideoloji`;
  legend.replaceChildren();
  const rowHeight = Math.min(22, 96 / Math.max(1, ideologies.length));
  legend.style.setProperty("--legend-row-height", `${rowHeight}px`);
  legend.style.setProperty(
    "--legend-font-size",
    `${Math.min(11, rowHeight)}px`,
  );

  for (const share of ideologies) {
    const style = IDEOLOGY_STYLES[share.ideology] ?? {
      label: share.ideology,
      color: "#acb7c0",
    };
    const row = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "legend-swatch";
    swatch.style.backgroundColor = style.color;
    const name = document.createElement("span");
    name.className = "legend-name";
    name.textContent = style.label;
    const percentage = document.createElement("span");
    percentage.className = "legend-share";
    percentage.textContent = `%${decimalFormat.format(share.share * 100)}`;
    row.append(swatch, name, percentage);
    legend.append(row);
  }
}

function setPanelOpen(open) {
  panelOpen = open;
  panel.setAttribute("aria-hidden", String(!open && panelProgress === 0));
  panel.style.pointerEvents = open ? "auto" : "none";
  hint.style.opacity = open ? "0" : "";
}

function resize() {
  const width = Math.max(1, app.clientWidth);
  const height = Math.max(1, app.clientHeight);
  camera.left = -width / 2;
  camera.right = width / 2;
  camera.top = height / 2;
  camera.bottom = -height / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  panelScale = Math.min(
    1,
    Math.max(1, height - 32) / 720,
    width / 380,
  );
  layout = { width, height };
  updateMapLayout();
}

function updateMapLayout() {
  if (!layout || !mapMesh) {
    return;
  }

  const ease =
    panelProgress * panelProgress * (3 - 2 * panelProgress);
  const reservedWidth = 376 * panelScale * ease;
  const availableWidth = Math.max(1, layout.width - reservedWidth);
  const scale = Math.min(
    Math.max(1, availableWidth - 48) / mapWidth,
    Math.max(1, layout.height - 48) / mapHeight,
  );
  const displayWidth = mapWidth * scale;
  const displayHeight = mapHeight * scale;
  const left = (availableWidth - displayWidth) / 2;
  const top = (layout.height - displayHeight) / 2;
  const centerX = left + displayWidth / 2 - layout.width / 2;
  const centerY = layout.height / 2 - (top + displayHeight / 2);

  mapMesh.position.set(centerX, centerY, 0);
  mapMesh.scale.setScalar(scale);
  for (const mesh of scene.children) {
    if (mesh !== mapMesh) {
      mesh.position.x = centerX;
      mesh.position.y = centerY;
      mesh.scale.setScalar(scale);
    }
  }

  panel.style.transform =
    `translate3d(${(1 - ease) * 112}%, -50%, 0) scale(${panelScale})`;
  if (panelOpen) {
    panel.setAttribute("aria-hidden", "false");
  } else if (panelProgress === 0) {
    panel.setAttribute("aria-hidden", "true");
  }
  if (!panelOpen && panelProgress === 0) {
    hint.style.opacity = "";
  }
  layout.mapRectangle = {
    left,
    top,
    width: displayWidth,
    height: displayHeight,
  };
}

function selectAtPointer(event) {
  if (!layout?.mapRectangle || !mapWidth || !mapHeight) {
    return;
  }
  const rectangle = renderer.domElement.getBoundingClientRect();
  const x = event.clientX - rectangle.left - layout.mapRectangle.left;
  const y = event.clientY - rectangle.top - layout.mapRectangle.top;
  if (
    x < 0 ||
    y < 0 ||
    x >= layout.mapRectangle.width ||
    y >= layout.mapRectangle.height
  ) {
    return;
  }

  const mapX = Math.min(mapWidth - 1, Math.floor((x / layout.mapRectangle.width) * mapWidth));
  const mapY = Math.min(mapHeight - 1, Math.floor((y / layout.mapRectangle.height) * mapHeight));
  const color = colorByPixel[mapY * mapWidth + mapX];
  const city = citiesByColor.get(color);
  if (city) {
    setSelectedCity(city);
    setPanelOpen(true);
  }
}

function animate(now) {
  const elapsed = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  const step = elapsed / 0.22;
  panelProgress = Math.max(
    0,
    Math.min(1, panelProgress + (panelOpen ? step : -step)),
  );
  updateMapLayout();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch (error) {
    console.error("Could not change fullscreen mode.", error);
    errorElement.hidden = false;
    errorElement.textContent =
      "Fullscreen could not be enabled. Check your browser's permissions and try again.";
  }
}

function showLoadError(error) {
  console.error("The web game could not start.", error);
  errorElement.hidden = false;
  errorElement.textContent =
    `The map failed to load. ${error instanceof Error ? error.message : String(error)} ` +
    "Run the project with npm run dev so the map files can be served.";
}

async function start() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x181c20, 1);
  renderer.domElement.setAttribute("aria-label", "Interactive map of Türkiye");
  renderer.domElement.setAttribute("role", "img");
  mapElement.append(renderer.domElement);

  const assetBase = `${import.meta.env.BASE_URL}Maps/`;
  const [response, image] = await Promise.all([
    fetch(`${assetBase}cities.json`).then((result) =>
      assertResponse(result, "Maps/cities.json"),
    ),
    loadImage(`${assetBase}turkey-provinces.png`),
  ]);
  const definitions = await response.json();
  const cities = initializeProvinces(definitions);
  const { mapCanvas, labelCanvas } = prepareMap(image, cities);
  buildProvinceMap(mapCanvas, labelCanvas);
  resize();
  window.addEventListener("resize", resize);
  renderer.domElement.addEventListener("click", selectAtPointer);
  document.querySelector("#close-panel").addEventListener("click", () => {
    setPanelOpen(false);
  });
  document.querySelector("#fullscreen-button").addEventListener("click", toggleFullscreen);
  document.addEventListener("fullscreenchange", () => {
    const button = document.querySelector("#fullscreen-button");
    const isFullscreen = Boolean(document.fullscreenElement);
    button.setAttribute(
      "aria-label",
      isFullscreen ? "Exit fullscreen" : "Enter fullscreen",
    );
    button.title = isFullscreen ? "Exit fullscreen (F11)" : "Fullscreen (F11)";
    resize();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panelOpen) {
      setPanelOpen(false);
    } else if (event.key.toLowerCase() === "x" && panelOpen) {
      setPanelOpen(false);
    } else if (event.key === "F11") {
      event.preventDefault();
      void toggleFullscreen();
    }
  });
  requestAnimationFrame(animate);
}

start().catch(showLoadError);
