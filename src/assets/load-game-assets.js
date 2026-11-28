import { initializeProvinces } from "../game-data.js";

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

export async function loadGameAssets() {
  const assetBase = `${import.meta.env.BASE_URL}Maps/`;
  const [response, image] = await Promise.all([
    fetch(`${assetBase}cities.json`).then((result) =>
      assertResponse(result, "Maps/cities.json"),
    ),
    loadImage(`${assetBase}turkey-provinces.png`),
  ]);
  const cities = initializeProvinces(await response.json());
  return { image, cities };
}
