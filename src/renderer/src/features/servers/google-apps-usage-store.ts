import type { GoogleAppsUsage } from "@openbot/contracts/google-apps-usage";
import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { createStore } from "solid-js";

export type HostGoogleAppsUsageCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getGoogleAppsUsage" | "setGoogleAppsLimit"
>;

const [usages, setUsages] = createStore<Record<string, GoogleAppsUsage>>({});

function keep(serverId: string, next: GoogleAppsUsage): GoogleAppsUsage {
  setUsages((draft) => {
    draft[serverId] = next;
  });
  return next;
}

function keepLimit(serverId: string, limitCredits: number | null): void {
  setUsages((draft) => {
    const current = draft[serverId];
    if (current) current.limitCredits = limitCredits;
  });
}

export function googleAppsUsage(serverId: string): GoogleAppsUsage | undefined {
  return usages[serverId];
}

export function forgetGoogleAppsUsage(serverId: string): void {
  setUsages((draft) => {
    delete draft[serverId];
  });
}

export async function loadGoogleAppsUsage(serverId: string, calls: HostGoogleAppsUsageCalls): Promise<GoogleAppsUsage> {
  return keep(serverId, await calls.getGoogleAppsUsage(serverId));
}

export async function saveGoogleAppsLimit(
  serverId: string,
  limitCredits: number | null,
  calls: HostGoogleAppsUsageCalls,
): Promise<GoogleAppsUsage> {
  const current = usages[serverId];
  const before = current ? current.limitCredits : undefined;
  keepLimit(serverId, limitCredits);
  try {
    return keep(serverId, await calls.setGoogleAppsLimit({ limitCredits }, serverId));
  } catch (error) {
    if (before !== undefined) keepLimit(serverId, before);
    throw error;
  }
}
