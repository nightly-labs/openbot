import {
  GOOGLE_APP_NAMES,
  GOOGLE_APPS_BLOCK_CREDITS,
  GOOGLE_APPS_FREE_CALLS,
  googleAppsLimitReached,
  googleAppsMonth,
} from "@openbot/contracts/google-apps-usage";
import { GOOGLE_APPS_USAGE_CAPABILITY } from "@openbot/contracts/team-protocol/google-apps-usage-v1";
import type { ChatActionMarkerModel } from "@openbot/ui/data";
import { ChatActionMarker } from "@openbot/ui/features/conversation/ChatActionMarker";
import { GoogleAppsStopCard } from "@openbot/ui/features/conversation/GoogleAppsStopCard";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import { googleAppsUsage, loadGoogleAppsUsage } from "../servers/google-apps-usage-store";
import { serverCanAdminister } from "../servers/server-capabilities";
import { useConversationViewScope } from "./conversation-scope";
import { dismissGoogleAppsStop, googleAppsStopDismissed } from "./google-apps-stop-dismissals";

type GoogleAppsStopMarker = Extract<ChatActionMarkerModel, { kind: "google-apps-stop" }>;

type Phase = "unknown" | "stopped" | "thanks" | "resolved";

type StopState = "unknown" | "stopped" | "clear";

function nextPhase(phase: Phase, state: StopState): Phase {
  if (phase === "unknown" && state !== "unknown") return state === "stopped" ? "stopped" : "resolved";
  if (phase === "stopped" && state === "clear") return "thanks";
  return phase;
}

export interface GoogleAppsStopChatCardProps {
  messageId: string;
  marker: GoogleAppsStopMarker;
  latest: boolean;
  onTryAgain: (body: string) => boolean;
}

export function GoogleAppsStopChatCard(props: GoogleAppsStopChatCardProps) {
  const { t } = useText();
  const { props: view } = useConversationViewScope();
  const server = () => view.server;
  const admin = () => serverCanAdminister(server(), GOOGLE_APPS_USAGE_CAPABILITY);
  const usage = () => {
    const serverId = server()?.id;
    return serverId ? googleAppsUsage(serverId) : undefined;
  };
  const balance = () => view.mediaApproval?.hold?.balance();
  const stopState = (): StopState => {
    if (props.marker.stop === "credits") {
      const credits = balance();
      if (typeof credits !== "number") return "unknown";
      return credits < GOOGLE_APPS_BLOCK_CREDITS ? "stopped" : "clear";
    }
    const current = usage();
    if (!current) return "unknown";
    return googleAppsLimitReached(current) ? "stopped" : "clear";
  };
  const [phase, setPhase] = createSignal<Phase>(nextPhase("unknown", untrack(stopState)));
  const [sending, setSending] = createSignal(false);
  createEffect(stopState, (state) => {
    setPhase((current) => nextPhase(current, state));
  });

  const thisMonth = () => props.marker.timestamp.slice(0, 7) === googleAppsMonth(new Date());
  const shown = () =>
    props.latest && thisMonth() && phase() !== "resolved" && !googleAppsStopDismissed(props.messageId);
  const limitCredits = () => usage()?.limitCredits;
  const usageServerId = () => {
    const serverId = server()?.id;
    return shown() && admin() && props.marker.stop === "limit" ? serverId : undefined;
  };
  createEffect(usageServerId, (serverId) => {
    const calls = untrack(() => view.googleAppsUsageCalls);
    if (serverId && calls) loadGoogleAppsUsage(serverId, calls).catch(() => undefined);
  });
  const buy = () => {
    const hold = view.mediaApproval?.hold;
    return admin() && hold ? () => hold.buy() : undefined;
  };
  const raiseLimit = () => {
    const open = view.onOpenGoogleAppsSettings;
    return admin() && open ? () => open() : undefined;
  };
  const tryAgain = () => {
    if (sending()) return;
    const app = GOOGLE_APP_NAMES[props.marker.app];
    const body =
      props.marker.stop === "limit"
        ? t("chat.googleAppsStop.limitMessage", { app })
        : t("chat.googleAppsStop.creditsMessage", { app });
    setSending(props.onTryAgain(body));
  };

  return (
    <Show
      when={shown()}
      fallback={<ChatActionMarker marker={props.marker} agents={view.agents} onSelectAgent={view.onSelectAgent} />}
    >
      <div class="requests-inbox-item">
        <GoogleAppsStopCard
          stop={props.marker.stop}
          app={props.marker.app}
          agent={view.agent}
          admin={admin()}
          phase={phase() === "thanks" ? "thanks" : "stopped"}
          freeCalls={usage()?.freeCalls ?? GOOGLE_APPS_FREE_CALLS}
          limitCredits={limitCredits()}
          balance={admin() ? balance() : undefined}
          onClose={() => dismissGoogleAppsStop(props.messageId)}
          onBuy={buy()}
          onRaiseLimit={raiseLimit()}
          onTryAgain={tryAgain}
        />
      </div>
    </Show>
  );
}
