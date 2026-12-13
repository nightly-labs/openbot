import { createSignal } from "solid-js";
import { z } from "zod";

const GOOGLE_APPS_STOP_DISMISSALS_KEY = "openbot:google-apps-stop-dismissals:v1";
const MAX_DISMISSALS = 100;

const dismissalsSchema = z.array(z.string().min(1)).max(MAX_DISMISSALS);

function readDismissals(): string[] {
  try {
    const parsed = dismissalsSchema.safeParse(
      JSON.parse(window.localStorage.getItem(GOOGLE_APPS_STOP_DISMISSALS_KEY) ?? "[]"),
    );
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

const [dismissals, setDismissals] = createSignal<readonly string[]>(readDismissals());

export function googleAppsStopDismissed(messageId: string): boolean {
  return dismissals().includes(messageId);
}

export function dismissGoogleAppsStop(messageId: string): void {
  const next = [...dismissals().filter((id) => id !== messageId), messageId].slice(-MAX_DISMISSALS);
  setDismissals(next);
  try {
    window.localStorage.setItem(GOOGLE_APPS_STOP_DISMISSALS_KEY, JSON.stringify(next));
  } catch {}
}
