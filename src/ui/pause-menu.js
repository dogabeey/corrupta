import { SaveControls } from "./save-controls.js";

export class PauseMenu {
  constructor(dialog, world, { save, load, mainMenu, cancelInput }) {
    this.dialog = dialog;
    this.world = world;
    this.cancelInput = cancelInput;
    this.resumeButton = dialog.querySelector('[data-pause-action="resume"]');
    this.mainButton = dialog.querySelector('[data-pause-action="main"]');
    this.controls = new SaveControls(dialog.querySelector("#pause-saves"), {
      save, load, onBusyChange: (busy) => {
        this.resumeButton.disabled = busy;
        this.mainButton.disabled = busy;
      },
    });
    this.resumeButton.addEventListener("click", () => this.close());
    this.mainButton.addEventListener("click", () => {
      if (this.controls.busy) return;
      this.close();
      void mainMenu();
    });
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); this.close(); });
  }
  get isOpen() { return this.dialog.open; }
  open() {
    if (this.isOpen) return;
    this.cancelInput();
    this.controls.statusKey = null;
    this.controls.refresh();
    this.world.inert = true;
    this.dialog.showModal();
  }
  close() {
    if (this.controls.busy) return;
    this.world.inert = false;
    this.dialog.close();
  }
}
