export class DistributionTabs {
  constructor(section) {
    this.tabs = [...section.querySelectorAll('[role="tab"]')];
    this.panels = [...section.querySelectorAll('[role="tabpanel"]')];
    this.selectedId = this.tabs[0].id;
    for (const tab of this.tabs) {
      tab.addEventListener("click", () => this.select(tab.id));
      tab.addEventListener("keydown", (event) => {
        const index = this.tabs.indexOf(tab);
        const target = ({
          ArrowRight: (index + 1) % this.tabs.length,
          ArrowLeft: (index + this.tabs.length - 1) % this.tabs.length,
          Home: 0,
          End: this.tabs.length - 1,
        })[event.key];
        if (target === undefined) return;
        event.preventDefault();
        this.select(this.tabs[target].id);
        this.tabs[target].focus();
      });
    }
    this.select(this.selectedId);
  }

  select(id) {
    const selected = this.tabs.find((tab) => tab.id === id);
    if (!selected) return;
    this.selectedId = id;
    for (const tab of this.tabs) {
      const active = tab === selected;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    for (const panel of this.panels) panel.hidden = panel.id !== selected.getAttribute("aria-controls");
  }
}
