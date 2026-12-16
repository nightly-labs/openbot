import { locations, parseConfiguredServer } from "@openbot/contracts/configured-server";
import type { AppTranslate } from "@openbot/i18n";

export function configuredServerDescription(configuration: string | undefined, t: AppTranslate) {
  const order = parseConfiguredServer(configuration);
  if (!order) return null;
  return t("settings.hostedServers.planSpec", {
    plan: t(order.location.city),
    vcpu: order.machine.cpu,
    memory: order.machine.ram,
    disk: order.storageGb,
  });
}

export async function measureRegionalLatency(code: string, cancel?: AbortSignal) {
  const location = locations.find((item) => item.code === code);
  if (!location) return null;
  const url = `https://${location.regionalProbe}/`;
  const deadline = AbortSignal.timeout(6000);
  const signal = cancel ? AbortSignal.any([cancel, deadline]) : deadline;
  async function roundTrip() {
    const start = performance.now();
    await fetch(url, {
      method: "HEAD",
      mode: "no-cors",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal,
    });
    return Math.max(1, Math.round(performance.now() - start));
  }
  try {
    await roundTrip();
    const samples = [await roundTrip(), await roundTrip(), await roundTrip()];
    return samples.sort((a, b) => a - b)[1] ?? null;
  } catch {
    return null;
  }
}
