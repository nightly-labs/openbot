import { createSignal } from "solid-js";

const SHOW_AGENT_STEPS_STORAGE_KEY = "openbot:show-agent-steps";
const EXPAND_COMPLETED_STEPS_STORAGE_KEY = "openbot:expand-completed-agent-steps";

const unsavedPreferences = new Map<string, boolean>();

function readPreference(key: string): boolean | undefined {
  const unsaved = unsavedPreferences.get(key);
  if (unsaved !== undefined) return unsaved;
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? undefined : value === "true";
  } catch {
    return undefined;
  }
}

function writePreference(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, String(value));
    unsavedPreferences.delete(key);
  } catch {
    unsavedPreferences.set(key, value);
  }
}

export function readShowAgentSteps(): boolean {
  return readPreference(SHOW_AGENT_STEPS_STORAGE_KEY) ?? false;
}

function readExpandCompletedAgentSteps(): boolean {
  return readPreference(EXPAND_COMPLETED_STEPS_STORAGE_KEY) ?? readShowAgentSteps();
}

const [showAgentSteps, setShowAgentStepsSignal] = createSignal(readShowAgentSteps());
const [expandCompletedAgentSteps, setExpandCompletedAgentStepsSignal] = createSignal(readExpandCompletedAgentSteps());

function readStorageIntoSignal(event: StorageEvent): void {
  if (event.key === null || event.key === SHOW_AGENT_STEPS_STORAGE_KEY) setShowAgentStepsSignal(readShowAgentSteps());
  if (
    event.key === null ||
    event.key === SHOW_AGENT_STEPS_STORAGE_KEY ||
    event.key === EXPAND_COMPLETED_STEPS_STORAGE_KEY
  ) {
    setExpandCompletedAgentStepsSignal(readExpandCompletedAgentSteps());
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", readStorageIntoSignal);
  import.meta.hot?.dispose(() => {
    window.removeEventListener("storage", readStorageIntoSignal);
  });
}

export function useShowAgentSteps(): () => boolean {
  return showAgentSteps;
}

export function setShowAgentSteps(show: boolean): void {
  if (readPreference(EXPAND_COMPLETED_STEPS_STORAGE_KEY) === undefined) {
    writePreference(EXPAND_COMPLETED_STEPS_STORAGE_KEY, expandCompletedAgentSteps());
  }
  writePreference(SHOW_AGENT_STEPS_STORAGE_KEY, show);
  setShowAgentStepsSignal(show);
}

export function useExpandCompletedAgentSteps(): () => boolean {
  return expandCompletedAgentSteps;
}

export function setExpandCompletedAgentSteps(expand: boolean): void {
  writePreference(EXPAND_COMPLETED_STEPS_STORAGE_KEY, expand);
  setExpandCompletedAgentStepsSignal(expand);
}
