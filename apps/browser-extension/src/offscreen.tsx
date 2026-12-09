import type { XReplyPayload } from "@openbot/contracts/browser-extension-x";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { formatLocale, loadLocale, resolveLocale } from "@openbot/i18n";
import type { RemoteTeamHost } from "@openbot/team-client/remote-directory";
import { currentText, TextProvider } from "@openbot/ui/text";
import { render } from "@solidjs/web";
import { type ClientBrowserLink, createClientBrowserLink } from "./client-browser-link";
import {
  BROWSER_HOLD_MESSAGE,
  nextOffscreenHoldDelayMs,
  nextOffscreenRetryDelayMs,
  OFFSCREEN_TARGET_RETRY_MAX_MS,
  OFFSCREEN_TARGET_RETRY_MS,
} from "./client-browser-messages";
import {
  type ExtensionSession,
  readServerId,
  readSession,
  readSharingEnabled,
  useStorageArea,
} from "./extension-storage";
import { canRetryConnection, createHostConnection, type HostConnection, isRefusedSession } from "./host-connection";
import { createReconnectLoop } from "./reconnect-loop";
import { xSend, xStatus } from "./x-agent";
import {
  decodeXRequest,
  isStoredItems,
  STORAGE_MESSAGE,
  X_OFFSCREEN_MESSAGE,
  type XSendResult,
  type XStatusAnswer,
} from "./x-messages";

useStorageArea({
  get: async (keys) => {
    const answer = await chrome.runtime.sendMessage({ kind: STORAGE_MESSAGE, op: "get", keys });
    const items = isDynamicRecord(answer) ? answer.items : null;
    if (!isStoredItems(items)) throw new Error(currentText().t("extension.connection.requestFailed"));
    return items;
  },
  set: async (items) => {
    await chrome.runtime.sendMessage({ kind: STORAGE_MESSAGE, op: "set", items });
  },
  remove: async (keys) => {
    await chrome.runtime.sendMessage({ kind: STORAGE_MESSAGE, op: "remove", keys });
  },
});

const locale = resolveLocale("system", navigator.language);
const started = loadLocale(locale)
  .catch(() => undefined)
  .then(() => {
    const root = document.getElementById("root");
    if (root)
      render(() => <TextProvider locale={locale} formatLocale={formatLocale("system", navigator.language)} />, root);
  });

interface Target {
  saved: string | null;
  host: RemoteTeamHost;
  hostId: string;
  connection: HostConnection;
  capabilities: string[];
  link: ClientBrowserLink;
}

interface OwnedConnection {
  token: string;
  value: HostConnection;
}

interface FailedTarget {
  token: string;
  saved: string | null;
  at: number;
  baseDelayMs: number;
  delayMs: number;
  refused: boolean;
  error: unknown;
}

let target: Target | null = null;
let owned: OwnedConnection | null = null;
let failed: FailedTarget | null = null;
let queue: Promise<unknown> = Promise.resolve();
let holdTimer: ReturnType<typeof setTimeout> | undefined;

const reconnects = createReconnectLoop({
  async connectAgain(hostId, connected) {
    const current = target;
    if (!current || current.hostId !== hostId) return;
    await current.connection.connect(current.host);
    if (target === current) connected();
  },
  retryable: canRetryConnection,
  fail: () => dropTarget(),
});

function dropTarget() {
  reconnects.stop();
  target?.link.dispose();
  target = null;
}

function drop() {
  dropTarget();
  void owned?.value.dispose();
  owned = null;
}

async function hostConnection(session: ExtensionSession): Promise<HostConnection> {
  if (owned?.token === session.token) return owned.value;
  drop();
  const value: HostConnection = await createHostConnection(session, {
    event: (event) => {
      if (target?.connection === value) target.link.handleEvent(event);
    },
    state: (update) => {
      const current = target;
      if (current?.connection !== value || update.hostId !== current.hostId) return;
      if (update.state === "online") {
        reconnects.reset();
        current.link.refresh();
      } else if (update.state === "offline" && !update.code) void reconnects.reconnect(update.hostId);
    },
    sessionEnded: () => {
      if (owned?.value === value) drop();
    },
  });
  owned = { token: session.token, value };
  return value;
}

function sameAttempt(attempt: FailedTarget | null, token: string, saved: string | null): attempt is FailedTarget {
  return attempt !== null && attempt.token === token && attempt.saved === saved;
}

function failTarget(token: string, saved: string | null, error: unknown): FailedTarget {
  const previous = sameAttempt(failed, token, saved) ? failed : null;
  const { baseDelayMs, delayMs } = nextOffscreenRetryDelayMs(previous?.baseDelayMs ?? null);
  return { token, saved, at: Date.now(), baseDelayMs, delayMs, refused: isRefusedSession(error), error };
}

function stillFailing(attempt: FailedTarget, maxWaitMs: number): boolean {
  return attempt.refused || Date.now() < attempt.at + Math.min(attempt.delayMs, maxWaitMs);
}

async function currentTarget(maxWaitMs = OFFSCREEN_TARGET_RETRY_MAX_MS): Promise<Target | null> {
  const session = await readSession();
  if (!session) {
    drop();
    failed = null;
    return null;
  }
  const saved = await readServerId();
  if (target && owned?.token === session.token && (!saved || saved === target.hostId || saved === target.saved))
    return target;
  if (sameAttempt(failed, session.token, saved) && stillFailing(failed, maxWaitMs)) throw failed.error;
  dropTarget();
  const connection = await hostConnection(session);
  try {
    const hosts = await connection.listHosts();
    const host = hosts.find((entry) => entry.hostId === saved) ?? hosts[0];
    if (!host) throw new Error(currentText().t("extension.connection.noServers"));
    const capabilities = await connection.connect(host);
    const link = createClientBrowserLink({ request: connection.request, capabilities });
    target = { saved, host, hostId: host.hostId, connection, capabilities, link };
    failed = null;
    return target;
  } catch (error) {
    failed = failTarget(session.token, saved, error);
    throw error;
  }
}

async function status(): Promise<XStatusAnswer> {
  try {
    const current = await currentTarget(OFFSCREEN_TARGET_RETRY_MS);
    if (!current) return { ready: false, reason: "signed-out" };
    return await xStatus({
      hostId: current.hostId,
      request: current.connection.request,
      capabilities: current.capabilities,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 160) : "";
    return { ready: false, reason: detail ? `server-failed (${detail})` : "server-failed" };
  }
}

async function send(payload: XReplyPayload, clientMessageId: string): Promise<XSendResult> {
  const { t } = currentText();
  try {
    const current = await currentTarget(0);
    if (!current) return { ok: false, error: t("extension.x.signedOut"), reached: false };
    return await xSend(
      { hostId: current.hostId, request: current.connection.request, capabilities: current.capabilities },
      payload,
      clientMessageId,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error && error.message ? error.message : t("extension.chat.sendFailed"),
      reached: false,
    };
  }
}

function scheduleHoldShared() {
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => {
    holdTimer = undefined;
    holdShared();
  }, nextOffscreenHoldDelayMs());
}

function holdShared() {
  const work = queue
    .then(() => started)
    .then(async () => {
      const sharing = await readSharingEnabled().catch(() => false);
      if (!sharing) return;
      const current = target ?? (await currentTarget());
      if (!current) return;
      scheduleHoldShared();
    });
  queue = work.catch(() => {
    void Promise.all([readSharingEnabled().catch(() => false), readSession().catch(() => null)])
      .then(([sharing, session]) => {
        if (sharing && session) scheduleHoldShared();
      })
      .catch(() => undefined);
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (isDynamicRecord(message) && message.kind === BROWSER_HOLD_MESSAGE && !sender.tab) {
    holdShared();
    return undefined;
  }
  const request = decodeXRequest(message, X_OFFSCREEN_MESSAGE);
  if (!request || sender.tab || request.action === "rules") return undefined;
  const next = (): Promise<XStatusAnswer | XSendResult> =>
    request.action === "status" ? status() : send(request.payload, request.clientMessageId ?? crypto.randomUUID());
  const work = queue.then(() => started).then(next);
  queue = work.catch(() => undefined);
  void work.then(sendResponse, () => sendResponse({}));
  return true;
});
