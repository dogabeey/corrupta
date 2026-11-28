import "./styles.css";
import { Game } from "./game.js";
import { showLoadError } from "./ui/load-error.js";
import { i18n } from "./localization/localization.js";
import { initializeLocalization } from "./localization/browser-localization.js";

initializeLocalization();
const game = new Game();
i18n.subscribe(() => game.refreshLanguage());
game.start().catch((error) => showLoadError(game.errorElement, error));
