export function showLoadError(errorElement, error) {
  console.error("The web game could not start.", error);
  errorElement.hidden = false;
  errorElement.textContent =
    `The map failed to load. ${error instanceof Error ? error.message : String(error)} ` +
    "Run the project with npm run dev so the map files can be served.";
}
