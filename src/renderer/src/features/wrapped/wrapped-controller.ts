import { SERVER_RECAP_EDITION, type ServerRecap, serverRecapEditionOpen } from "@openbot/contracts/ipc";
import type { WrappedEntryProps } from "@openbot/ui/features/wrapped/WrappedEntry";
import { recapShownFor } from "@openbot/ui/features/wrapped/wrapped-story";
import { createEffect, createMemo, createSignal } from "solid-js";

export interface WrappedControllerInput {
  serverId: () => string | undefined;
  supported: () => boolean;
  load: (serverId: string) => Promise<ServerRecap | null>;
}

export interface WrappedController {
  open: () => boolean;
  recap: () => ServerRecap | null;
  failed: () => boolean;
  entry: () => WrappedEntryProps | undefined;
  promoShown: () => boolean;
  dismissPromo: () => void;
  close: () => void;
  retry: () => void;
}

function dismissedStorageKey(serverId: string): string {
  return `openbot:wrapped-card-dismissed:${SERVER_RECAP_EDITION.year}:${serverId}`;
}

function readDismissed(serverId: string): boolean {
  try {
    return window.localStorage.getItem(dismissedStorageKey(serverId)) === "true";
  } catch {
    return false;
  }
}

function saveDismissed(serverId: string): void {
  try {
    window.localStorage.setItem(dismissedStorageKey(serverId), "true");
  } catch {
    return;
  }
}

export function createWrappedController(input: WrappedControllerInput): WrappedController {
  const [recaps, setRecaps] = createSignal<Readonly<Record<string, ServerRecap>>>({});
  const [failures, setFailures] = createSignal<ReadonlySet<string>>(new Set());
  const [dismissedIds, setDismissedIds] = createSignal<ReadonlySet<string>>(new Set());
  const [openId, setOpenId] = createSignal<string | null>(null);
  const pending = new Set<string>();
  const serverId = createMemo(() => {
    const id = input.serverId();
    return id && serverRecapEditionOpen(new Date()) && input.supported() ? id : undefined;
  });
  const failedFor = (id: string, failed: boolean) =>
    setFailures((current) => {
      const next = new Set(current);
      if (failed) next.add(id);
      else next.delete(id);
      return next;
    });
  const load = (id: string) => {
    if (pending.has(id)) return;
    pending.add(id);
    failedFor(id, false);
    Promise.resolve()
      .then(() => input.load(id))
      .then(
        (loaded) => {
          if (loaded) setRecaps((current) => ({ ...current, [id]: loaded }));
          else failedFor(id, true);
        },
        () => failedFor(id, true),
      )
      .finally(() => pending.delete(id));
  };
  createEffect(serverId, (id) => {
    if (id && !recaps()[id]) load(id);
  });
  const recap = () => {
    const id = serverId();
    return id ? (recaps()[id] ?? null) : null;
  };
  const shown = () => {
    const loaded = recap();
    return loaded !== null && recapShownFor(loaded, new Date());
  };
  const dismissed = createMemo(() => {
    const id = serverId();
    return id !== undefined && (dismissedIds().has(id) || readDismissed(id));
  });
  const openRecap = () => {
    const id = serverId();
    if (!id) return;
    setOpenId(id);
    if (!recaps()[id]) load(id);
  };
  return {
    open: () => {
      const id = serverId();
      return id !== undefined && openId() === id;
    },
    recap,
    failed: () => {
      const id = serverId();
      return id !== undefined && failures().has(id);
    },
    entry: () => (serverId() && shown() ? { year: SERVER_RECAP_EDITION.year, onOpen: openRecap } : undefined),
    promoShown: () => !dismissed() && shown(),
    dismissPromo: () => {
      const id = serverId();
      if (!id) return;
      saveDismissed(id);
      setDismissedIds((current) => new Set(current).add(id));
    },
    close: () => setOpenId(null),
    retry: () => {
      const id = serverId();
      if (id) load(id);
    },
  };
}
