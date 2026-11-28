import { i18n } from "../localization/localization.js";

export function showLoadError(errorElement, error) {
  console.error("The game could not start.", error);
  errorElement.hidden = false;
  errorElement.dataset.i18n = "error.mapLoad";
  errorElement.textContent = i18n.t(errorElement.dataset.i18n);
}
