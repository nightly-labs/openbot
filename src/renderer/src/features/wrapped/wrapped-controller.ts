import { SERVER_RECAP_EDITION, type ServerRecap, serverRecapEditionOpen } from "@openbot/contracts/ipc";
import type { WrappedEntryProps } from "@openbot/ui/features/wrapped/WrappedEntry";
import { recapShownFor } from "@openbot/ui/features/wrapped/wrapped-story";
import { createEffect, createMemo, createSignal, onSettled } from "solid-js";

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

const RECAP_STALE_MS = 60 * 60 * 1000;
const RECAP_RETRY_MS = 5 * 60 * 1000;

function promoSeenStorageKey(serverId: string): string {
  return `openbot:wrapped-card-dismissed:${SERVER_RECAP_EDITION.year}:${serverId}`;
}

function readPromoSeen(serverId: string): boolean {
  try {
    return window.localStorage.getItem(promoSeenStorageKey(serverId)) === "true";
  } catch {
    return false;
  }
}

function savePromoSeen(serverId: string): void {
  try {
    window.localStorage.setItem(promoSeenStorageKey(serverId), "true");
  } catch {
    return;
  }
}

export function createWrappedController(input: WrappedControllerInput): WrappedController {
  const [recaps, setRecaps] = createSignal<Readonly<Record<string, ServerRecap>>>({});
  const [failures, setFailures] = createSignal<ReadonlySet<string>>(new Set());
  const [dismissedIds, setDismissedIds] = createSignal<ReadonlySet<string>>(new Set());
  const [shownThisLaunch, setShownThisLaunch] = createSignal<ReadonlySet<string>>(new Set());
  const [openId, setOpenId] = createSignal<string | null>(null);
  const pending = new Set<string>();
  const attempts = new Map<string, number>();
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
    attempts.set(id, Date.now());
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
  createEffect(
    () => {
      const id = serverId();
      return id && !recaps()[id] ? id : null;
    },
    (id) => {
      if (id) load(id);
    },
  );
  const refresh = () => {
    const id = serverId();
    if (!id || openId() === id) return;
    const wait = recaps()[id] && !failures().has(id) ? RECAP_STALE_MS : RECAP_RETRY_MS;
    if (Date.now() - (attempts.get(id) ?? 0) >= wait) load(id);
  };
  onSettled(() => {
    const timer = window.setInterval(refresh, RECAP_RETRY_MS);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  });
  const recap = () => {
    const id = serverId();
    return id ? (recaps()[id] ?? null) : null;
  };
  const shown = () => {
    const loaded = recap();
    return loaded !== null && recapShownFor(loaded, new Date());
  };
  const promoId = createMemo(() => {
    const id = serverId();
    if (id === undefined || !shown() || dismissedIds().has(id)) return undefined;
    return shownThisLaunch().has(id) || !readPromoSeen(id) ? id : undefined;
  });
  createEffect(
    () => {
      const id = promoId();
      return id && !shownThisLaunch().has(id) ? id : undefined;
    },
    (id) => {
      if (!id) return;
      savePromoSeen(id);
      setShownThisLaunch((current) => new Set(current).add(id));
    },
  );
  const dismissPromo = (id: string) => {
    savePromoSeen(id);
    setDismissedIds((current) => new Set(current).add(id));
  };
  const openRecap = () => {
    const id = serverId();
    if (!id) return;
    dismissPromo(id);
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
    promoShown: () => promoId() !== undefined,
    dismissPromo: () => {
      const id = serverId();
      if (id) dismissPromo(id);
    },
    close: () => setOpenId(null),
    retry: () => {
      const id = serverId();
      if (id) load(id);
    },
  };
}
