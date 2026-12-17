import { type AccountDeletionStatus, parseAccountDeletionStatus } from "@openbot/contracts/account-deletion";
import {
  decodeExtensionSignInAnswer,
  decodeExtensionSignInDenial,
  decodeExtensionSignInRequests,
  EXTENSION_SIGN_IN_BROWSER_PATH,
  type ExtensionSignInAnswer,
  type ExtensionSignInDenial,
  type ExtensionSignInRequests,
  type ExtensionSignInSnooze,
} from "@openbot/contracts/extension-sign-in";
import { type FollowUpPreferences, isFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import type { AccountSession, AvatarColor, AvatarImageInput } from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import type { AccountDeletionCalls } from "@openbot/ui/features/settings/AccountDeletionRow";
import { currentText } from "@openbot/ui/text";

export interface WebAccountCalls {
  updateName: (name: string) => Promise<void>;
  updateAnalytics: (enabled: boolean, ageMs: number) => Promise<boolean | null>;
  recordAnalyticsRegion: () => Promise<void>;
  updateAvatar: (image: AvatarImageInput | null) => Promise<void>;
  setChatColor: (color: AvatarColor | null) => Promise<void>;
  setFollowUpPreferences: (preferences: FollowUpPreferences) => Promise<FollowUpPreferences>;
  listSessions: () => Promise<AccountSession[]>;
  revokeSession: (sessionId: string) => Promise<void>;
  listExtensionSignIns: () => Promise<ExtensionSignInRequests>;
  answerExtensionSignIn: (id: string, number: number) => Promise<ExtensionSignInAnswer>;
  denyExtensionSignIn: (id: string, snooze: ExtensionSignInSnooze | null) => Promise<ExtensionSignInDenial>;
  unsnoozeExtensionSignIn: () => Promise<void>;
  accountDeletion: AccountDeletionCalls;
}

const REQUEST_TIMEOUT_MS = 15_000;
const ACCOUNT_DELETION_PATH = "v1/me/deletion";

export function createWebAccountCalls(
  accountFetch: typeof fetch,
  onAccountChanged: () => Promise<void>,
): WebAccountCalls {
  async function request(
    path: string,
    init: { method: string; body?: BodyInit; contentType?: string } = { method: "GET" },
  ): Promise<Response> {
    const response = await accountFetch(`/api/browser/${path}`, {
      method: init.method,
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers:
        init.method === "GET"
          ? {}
          : {
              "Content-Type": init.contentType ?? "application/json",
              "X-OpenBot-Browser": "1",
            },
      ...(init.body === undefined ? {} : { body: init.body }),
    }).catch(() => {
      throw new Error(errorMessage(null));
    });
    if (response.status === 409 && path === "v1/me/follow-ups") {
      await onAccountChanged();
      throw new Error(currentText().t("error.agent.followUpsStale"));
    }
    if (!response.ok) throw new Error(errorMessage(await response.json().catch(() => null)));
    return response;
  }

  async function accountDeletion(method: "GET" | "POST" | "DELETE"): Promise<AccountDeletionStatus> {
    const response = await request(ACCOUNT_DELETION_PATH, method === "GET" ? { method } : { method, body: "{}" });
    const status = parseAccountDeletionStatus(await response.json().catch(() => null));
    if (!status) throw new Error(errorMessage(null));
    return status;
  }

  return {
    async updateName(name) {
      await request("v1/me/profile", { method: "PATCH", body: JSON.stringify({ name }) });
      await onAccountChanged();
    },
    async updateAnalytics(enabled, ageMs) {
      const response = await request("v1/me/analytics", { method: "PUT", body: JSON.stringify({ enabled, ageMs }) });
      const user = await response.json().catch(() => null);
      await onAccountChanged();
      return isDynamicRecord(user) && isBoolean(user.analyticsEnabled) ? user.analyticsEnabled : null;
    },
    async recordAnalyticsRegion() {
      await request("v1/me/analytics", {
        method: "POST",
        body: JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
    },
    async updateAvatar(image) {
      await request(
        "v1/me/avatar",
        image
          ? { method: "PUT", body: new Uint8Array(image.bytes), contentType: image.mimeType }
          : { method: "DELETE", body: "{}" },
      );
      await onAccountChanged();
    },
    async setFollowUpPreferences(preferences) {
      const response = await request("v1/me/follow-ups", { method: "PUT", body: JSON.stringify({ preferences }) });
      const user = await response.json().catch(() => null);
      if (!isDynamicRecord(user) || !isFollowUpPreferences(user.followUpPreferences))
        throw new Error(currentText().t("error.agent.followUpsChange"));
      await onAccountChanged();
      return user.followUpPreferences;
    },
    async setChatColor(color) {
      await request("v1/me/chat-color", { method: "PUT", body: JSON.stringify({ chatColor: color }) });
      await onAccountChanged();
    },
    async listSessions() {
      const value = await (await request("v1/me/sessions")).json().catch(() => null);
      if (!isDynamicRecord(value) || !Array.isArray(value.sessions)) throw new Error(errorMessage(null));
      return value.sessions.map(decodeSession);
    },
    async revokeSession(sessionId) {
      await request(`v1/me/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE", body: "{}" });
    },
    async listExtensionSignIns() {
      const response = await request(`${EXTENSION_SIGN_IN_BROWSER_PATH}/requests`);
      return decodeExtensionSignInRequests(await response.json().catch(() => null));
    },
    async answerExtensionSignIn(id, number) {
      const response = await request(extensionSignInPath(id, "answer"), {
        method: "POST",
        body: JSON.stringify({ number }),
      });
      return decodeExtensionSignInAnswer(await response.json().catch(() => null));
    },
    async denyExtensionSignIn(id, snooze) {
      const response = await request(extensionSignInPath(id, "deny"), {
        method: "POST",
        body: JSON.stringify({ snooze }),
      });
      return decodeExtensionSignInDenial(await response.json().catch(() => null));
    },
    async unsnoozeExtensionSignIn() {
      await request(`${EXTENSION_SIGN_IN_BROWSER_PATH}/snooze`, { method: "DELETE", body: "{}" });
    },
    accountDeletion: {
      status: () => accountDeletion("GET"),
      schedule: () => accountDeletion("POST"),
      cancel: () => accountDeletion("DELETE"),
    },
  };
}

function extensionSignInPath(id: string, action: "answer" | "deny"): string {
  return `${EXTENSION_SIGN_IN_BROWSER_PATH}/requests/${encodeURIComponent(id)}/${action}`;
}

function errorMessage(value: unknown): string {
  if (isDynamicRecord(value) && isDynamicRecord(value.error) && isString(value.error.message))
    return value.error.message;
  return currentText().t("webClient.error.requestFailed");
}

function decodeSession(value: unknown): AccountSession {
  if (
    !isDynamicRecord(value) ||
    !isString(value.sessionId) ||
    !isString(value.name) ||
    (value.kind !== "desktop" && value.kind !== "mobile") ||
    !isBoolean(value.current) ||
    !isNumber(value.connectedAt) ||
    !isNumber(value.lastActiveAt) ||
    (value.hostedServer !== undefined && !isBoolean(value.hostedServer)) ||
    (value.revocable !== undefined && !isBoolean(value.revocable))
  )
    throw new Error(errorMessage(null));
  return {
    sessionId: value.sessionId,
    name: value.name,
    kind: value.kind,
    current: value.current,
    connectedAt: value.connectedAt,
    lastActiveAt: value.lastActiveAt,
    ...(value.hostedServer === undefined ? {} : { hostedServer: value.hostedServer }),
    ...(value.revocable === undefined ? {} : { revocable: value.revocable }),
  };
}
