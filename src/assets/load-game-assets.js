import { initializeProvinces } from "../game-data.js";
import { ElectionDatabase } from "../elections/election-database.js";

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
  const [response, image, electionResponse] = await Promise.all([
    fetch(`${assetBase}cities.json`).then((result) =>
      assertResponse(result, "Maps/cities.json"),
    ),
    loadImage(`${assetBase}turkey-provinces.png`),
    fetch(`${import.meta.env.BASE_URL}Data/latest-local-election.json`).then((result) =>
      assertResponse(result, "Data/latest-local-election.json"),
    ),
  ]);
  const elections = new ElectionDatabase(await electionResponse.json());
  const cities = initializeProvinces(await response.json(), Math.random, elections);
  return { image, cities, elections };
}
