import { type ConnectorMessagingPlatform, messagingPage } from "@openbot/contracts/ipc";
import { DISCORD_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/discord-access-v1";
import { MESSAGING_STATUS_CAPABILITY } from "@openbot/contracts/team-protocol/messaging-status-v1";
import {
  decodeWebMessagingInstallGrant,
  decodeWebMessagingInstallMark,
  encodeWebMessagingInstallMark,
  WEB_MESSAGING_INSTALL_CHANNEL,
  WEB_MESSAGING_INSTALL_KEY_PREFIX,
  WEB_MESSAGING_INSTALL_TTL_MS,
  type WebMessagingInstallPlatform,
  webMessagingInstallKey,
  webMessagingInstallReceipt,
} from "@openbot/contracts/web-messaging-install";
import { sourceText } from "@openbot/i18n/source";
import { runTeamEffect } from "@openbot/team-client";
import {
  discordAccess,
  discordRoles,
  type MessagingConnectorPage,
  messagingConnectorAddOrchestrator,
  messagingConnectorComplete,
  messagingConnectorConnect,
  messagingConnectorDisconnect,
  messagingConnectorOverview,
  messagingConnectorReconnect,
  messagingConnectorSetEnabled,
  messagingStatusMessages,
  setDiscordAccess,
  type TeamAdminRequestError,
} from "@openbot/team-client/team-admin-requests";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { classifyFailure } from "@openbot/telemetry";
import { currentText } from "@openbot/ui/text";
import { Effect } from "effect";
import { actionToast } from "../../action-toast";
import type { HostMessagingApi } from "../connectors/host-messaging-port";

function withStorage(action: (storage: Storage) => void): boolean {
  try {
    action(localStorage);
    return true;
  } catch {
    return false;
  }
}

export function webHostMessaging(
  request: (serverId: string) => TeamApiRequest,
  has: (capability: string) => boolean,
): {
  api: HostMessagingApi;
  dispose: () => void;
} {
  const pending = new Map<string, { platform: WebMessagingInstallPlatform; serverId: string; expiresAt: number }>();
  let channel: BroadcastChannel | null = null;

  const run = <T>(serverId: string, call: (target: TeamApiRequest) => Effect.Effect<T, TeamAdminRequestError>) =>
    runTeamEffect(Effect.suspend(() => call(request(serverId))).pipe(Effect.mapError((error) => error.cause)));

  const access = <T>(serverId: string, call: (target: TeamApiRequest) => Effect.Effect<T, TeamAdminRequestError>) =>
    has(DISCORD_ACCESS_CAPABILITY)
      ? run(serverId, call)
      : Promise.reject(new Error(sourceText("error.team.discordAccessUnsupported")));

  const forget = (nonce: string) => {
    pending.delete(nonce);
    withStorage((storage) => storage.removeItem(webMessagingInstallKey(nonce)));
  };
  const prune = (now: number) => {
    for (const [nonce, install] of pending) if (install.expiresAt <= now) pending.delete(nonce);
    withStorage((storage) => {
      for (const key of Object.keys(storage))
        if (
          key.startsWith(WEB_MESSAGING_INSTALL_KEY_PREFIX) &&
          !decodeWebMessagingInstallMark(storage.getItem(key), now)
        )
          storage.removeItem(key);
    });
  };
  const receive = (event: MessageEvent) => {
    const install = decodeWebMessagingInstallGrant(event.data);
    const waiting = install ? pending.get(install.nonce) : undefined;
    if (!install || waiting?.platform !== install.platform) return;
    let target: TeamApiRequest;
    try {
      target = request(waiting.serverId);
    } catch {
      return;
    }
    forget(install.nonce);
    channel?.postMessage(webMessagingInstallReceipt(install.nonce));
    void runTeamEffect(messagingConnectorComplete(target, install).pipe(Effect.mapError((error) => error.cause))).catch(
      (error: unknown) => {
        const { t, errorMessage } = currentText();
        const title = t(`connector.${install.platform}.actionFailed`);
        actionToast.error(title, {
          description: errorMessage(error, title),
          report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
        });
      },
    );
  };
  const remember = (platform: WebMessagingInstallPlatform, nonce: string, serverId: string) => {
    const now = Date.now();
    prune(now);
    if (
      !withStorage((storage) =>
        storage.setItem(webMessagingInstallKey(nonce), encodeWebMessagingInstallMark(platform, now)),
      )
    )
      return;
    pending.set(nonce, { platform, serverId, expiresAt: now + WEB_MESSAGING_INSTALL_TTL_MS });
    if (channel) return;
    channel = new BroadcastChannel(WEB_MESSAGING_INSTALL_CHANNEL);
    channel.onmessage = receive;
  };

  const withTab = async (
    serverId: string,
    platform: ConnectorMessagingPlatform,
    open: (target: TeamApiRequest) => Effect.Effect<MessagingConnectorPage, TeamAdminRequestError>,
  ) => {
    const tab = window.open("about:blank", "_blank");
    if (!tab) throw new Error(currentText().t("browser.popupBlocked.title"));
    tab.opener = null;
    try {
      const page = await run(serverId, open);
      const address = messagingPage(platform, page.url);
      if (page.url !== null && !address) throw new Error(sourceText("error.team.connectorPageRefused"));
      if (address && platform !== "telegram" && page.nonce !== null) remember(platform, page.nonce, serverId);
      if (address) tab.location.href = address;
      else tab.close();
    } catch (error) {
      tab.close();
      throw error;
    }
  };

  return {
    api: {
      hostStatusMessages: (input, serverId) =>
        has(MESSAGING_STATUS_CAPABILITY)
          ? run(serverId, (target) => messagingStatusMessages(target, input))
          : Promise.resolve(null),
      hostOverview: (input, serverId) => run(serverId, (target) => messagingConnectorOverview(target, input)),
      hostConnect: (input, serverId) =>
        withTab(serverId, input.platform, (target) => messagingConnectorConnect(target, input)),
      hostDisconnect: (input, serverId) => run(serverId, (target) => messagingConnectorDisconnect(target, input)),
      hostReconnect: (input, serverId) =>
        withTab(serverId, input.platform, (target) => messagingConnectorReconnect(target, input)),
      hostSetEnabled: (input, serverId) => run(serverId, (target) => messagingConnectorSetEnabled(target, input)),
      hostAddOrchestrator: (input, serverId) =>
        run(serverId, (target) => messagingConnectorAddOrchestrator(target, input)),
      hostGetDiscordAccess: (input, serverId) => access(serverId, (target) => discordAccess(target, input)),
      hostListDiscordRoles: (input, serverId) => access(serverId, (target) => discordRoles(target, input)),
      hostSetDiscordAccess: (input, serverId) => access(serverId, (target) => setDiscordAccess(target, input)),
    },
    dispose: () => {
      for (const nonce of [...pending.keys()]) forget(nonce);
      channel?.close();
      channel = null;
    },
  };
}
