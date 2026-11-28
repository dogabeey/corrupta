import { createTextCanvas } from "./province-labels.js";

export function prepareMap(image, cities) {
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
  const colorByPixel = new Uint32Array(mapBounds.width * mapBounds.height);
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

  const labelCanvas = createTextCanvas(
    mapBounds.width,
    mapBounds.height,
    cities,
    extents,
    mapBounds,
  );
  return {
    mapCanvas,
    labelCanvas,
    colorByPixel,
    citiesByColor: colorToCity,
    width: mapBounds.width,
    height: mapBounds.height,
  };
}
