import { setIcon } from "obsidian";

export function iconButton(parent: HTMLElement, icon: string, label: string, click: () => void): HTMLButtonElement {
  const button = parent.createEl("button", {
    cls: "clickable-icon",
    attr: { type: "button", "aria-label": label, title: label },
  });
  setIcon(button, icon);
  button.onclick = click;
  return button;
}

export function select(parent: HTMLElement, label: string, change: (id: string) => void): HTMLSelectElement {
  const input = parent.createEl("select", { cls: "dropdown", attr: { "aria-label": label } });
  input.onchange = () => change(input.value);
  return input;
}
