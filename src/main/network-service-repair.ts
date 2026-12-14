import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import { app, type Details, type Event, type Session } from "electron";

const NETWORK_SERVICE = "network.mojom.NetworkService";
const PROBE_HOST = "localhost";
const PROBE_TIMEOUT_MS = 3_000;
const PROBE_ATTEMPTS = 2;
const PROBE_GAP_MS = 2_000;
const EXIT_WAIT_MS = 5_000;
const REPAIR_INTERVAL_MS = 10 * 60_000;

const logger = createOpenBotLogger("network-service");

let paused = false;
let lastRepairAt: number | null = null;
let pendingRepair: Promise<boolean> | null = null;

export function pauseNetworkServiceRepair(pause: boolean): void {
  paused = pause;
}

export const repairStalledNetworkService = Effect.fn("NetworkService.repairStalled")((probe: Session) =>
  Effect.promise(() => {
    pendingRepair ??= repairOnce(probe).finally(() => {
      pendingRepair = null;
    });
    return pendingRepair;
  }),
);

async function repairOnce(probe: Session): Promise<boolean> {
  if (paused || repairedRecently()) return false;
  if (!(await stalled(probe))) return false;
  if (paused) return false;
  const service = runningNetworkService();
  if (!service) return false;
  lastRepairAt = performance.now();
  logger.warn(`The network service (pid ${service.pid}) does not answer, so OpenBot restarts it.`);
  const exit = waitForExit();
  try {
    process.kill(service.pid, "SIGKILL");
  } catch (error) {
    exit.cancel();
    logger.warn("Unable to stop the network service:", toLogValue(error));
    return false;
  }
  if (!(await exit.done)) {
    logger.warn("The network service did not stop in time.");
    return false;
  }
  const answers = await answered(probe);
  if (answers) logger.warn("The new network service answers.");
  else logger.warn("The new network service does not answer either.");
  return answers;
}

function repairedRecently(): boolean {
  return lastRepairAt !== null && performance.now() - lastRepairAt < REPAIR_INTERVAL_MS;
}

async function stalled(probe: Session): Promise<boolean> {
  for (let attempt = 0; attempt < PROBE_ATTEMPTS; attempt += 1) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, PROBE_GAP_MS));
    if (await answered(probe)) return false;
  }
  return true;
}

function answered(probe: Session): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), PROBE_TIMEOUT_MS);
    const settle = () => {
      clearTimeout(timer);
      resolve(true);
    };
    probe.resolveHost(PROBE_HOST, { cacheUsage: "disallowed" }).then(settle, settle);
  });
}

function runningNetworkService() {
  return app.getAppMetrics().find((metric) => metric.type === "Utility" && metric.serviceName === NETWORK_SERVICE);
}

function waitForExit(): { done: Promise<boolean>; cancel: () => void } {
  let finish: (stopped: boolean) => void = () => {};
  const done = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  const gone = (_event: Event, details: Details) => {
    if (details.type === "Utility" && details.serviceName === NETWORK_SERVICE) end(true);
  };
  const timer = setTimeout(() => end(false), EXIT_WAIT_MS);
  const end = (stopped: boolean) => {
    clearTimeout(timer);
    app.off("child-process-gone", gone);
    finish(stopped);
  };
  app.on("child-process-gone", gone);
  return { done, cancel: () => end(false) };
}
