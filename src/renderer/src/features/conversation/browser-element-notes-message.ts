import type { BrowserElementNote } from "@openbot/contracts/ipc";
import type { AppTranslate } from "@openbot/i18n";

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function inlineCode(value: string): string {
  const runs = value.match(/`+/g) ?? [];
  const fence = "`".repeat(Math.max(0, ...runs.map((run) => run.length)) + 1);
  const padding = value.startsWith("`") || value.endsWith("`") ? " " : "";
  return `${fence}${padding}${value}${padding}${fence}`;
}

function noteLines(t: AppTranslate, note: BrowserElementNote, index: number): string[] {
  const marker = `${index + 1}. `;
  const indent = " ".repeat(marker.length);
  const detail = (label: string, value: string) => (value ? [`${indent}- ${label}: ${value}`] : []);
  const codeDetail = (label: string, value: string) => detail(label, value && inlineCode(value));
  return [
    `${marker}${oneLine(note.text)}`,
    ...detail(t("browser.elementNotes.message.element"), oneLine(note.label)),
    ...detail(t("browser.elementNotes.message.page"), note.url),
    ...codeDetail(t("browser.elementNotes.message.selector"), note.selector),
    ...codeDetail(t("browser.elementNotes.message.html"), oneLine(note.html)),
    ...detail(t("browser.elementNotes.message.text"), oneLine(note.elementText)),
    ...codeDetail(t("browser.elementNotes.message.source"), note.source),
  ];
}

export function browserElementNotesMessage(
  t: AppTranslate,
  tabId: string,
  notes: readonly BrowserElementNote[],
): string {
  return [
    t("browser.elementNotes.message.heading", { tabId }),
    ...notes.flatMap((note, index) => noteLines(t, note, index)),
    "",
    t("browser.elementNotes.message.hint"),
  ].join("\n");
}
