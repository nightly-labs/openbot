import type { EventStatus } from "@openbot/contracts/ipc-events";
import { createEffect } from "solid-js";
import type { EventRoutinesApi } from "./routine-webhooks-api";

const FIRST_RETRY_MS = 2_000;
const LONGEST_RETRY_MS = 30_000;

export function createWebhookStatusRetry(
  offlineApi: () => Pick<EventRoutinesApi, "getStatus"> | undefined,
  onStatus: (status: EventStatus) => void,
): void {
  createEffect(offlineApi, (offline) => {
    if (!offline) return;
    const api = offline;
    let stopped = false;
    let delay = FIRST_RETRY_MS;
    let timer = window.setTimeout(read, delay);
    function schedule(nextDelay: number): void {
      if (stopped) return;
      delay = nextDelay;
      timer = window.setTimeout(read, delay);
    }
    function readLater(): void {
      schedule(Math.min(delay * 2, LONGEST_RETRY_MS));
    }
    function read(): void {
      if (stopped) return;
      if (document.hidden) {
        schedule(delay);
        return;
      }
      void api.getStatus().then((status) => {
        if (stopped) return;
        onStatus(status);
        readLater();
      }, readLater);
    }
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  });
}
