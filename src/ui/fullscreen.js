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
    errorElement.textContent =
      "Fullscreen could not be enabled. Check your browser's permissions and try again.";
  }
}
