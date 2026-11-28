import { i18n } from "../localization/localization.js";

export async function toggleFullscreen(errorElement) {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch (error) {
    console.error("Could not change fullscreen mode.", error);
    errorElement.hidden = false;
    errorElement.dataset.i18n = "error.fullscreen";
    errorElement.textContent = i18n.t(errorElement.dataset.i18n);
  }
}
