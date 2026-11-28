import "./styles.css";
import { Game } from "./game.js";
import { showLoadError } from "./ui/load-error.js";

const game = new Game();
game.start().catch((error) => showLoadError(game.errorElement, error));
