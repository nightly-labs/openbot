import { avatarHeadColor } from "@openbot/brand/bloub-avatar";
import { useEffect, useRef, useState } from "react";
import { liveVoicePhase } from "@/features/chat/components/composer-voice";
import { voiceCallActivity } from "@/features/live-activity/voice-call-activity";
import type {
  VoiceCallActivityInstance,
  VoiceCallActivityProps,
} from "@/features/live-activity/voice-call-activity.types";
import { useShortcutVoiceCall } from "@/features/shortcuts/model/shortcut-voice-request";
import { useMobileWorkspaceReader } from "@/features/workspace/context/mobile-workspace-context";
import { agentAvatarDataUrl, savedAgentAvatar } from "@/features/workspace/model/agent-avatar-cache";
import { useText } from "@/shared/lib/text";
import { useVoiceCall, type VoiceCallSpeaker } from "../model/voice-call";

const STALE_AFTER_MS = 120_000;
const REFRESH_MS = 60_000;
const LEFTOVER_WAIT_MS = 30_000;

type ShownAvatar = { file: string; photo: boolean };

const staleAfterNow = () => new Date(Date.now() + STALE_AFTER_MS);

function photoVersion(avatarUrl: string | null): string {
  if (!avatarUrl) return "plush";
  try {
    return new URL(avatarUrl).searchParams.get("v") ?? "photo";
  } catch {
    return "photo";
  }
}

function speakerKey(speaker: VoiceCallSpeaker): string {
  const version = photoVersion(speaker.avatarUrl);
  return [speaker.serverId, speaker.id, version, speaker.seed, speaker.hue ?? "", speaker.color ?? ""].join("-");
}

function useSpeakerAvatar(speaker: VoiceCallSpeaker | null): ShownAvatar | null {
  const workspace = useMobileWorkspaceReader();
  const [avatar, setAvatar] = useState<{ key: string; shown: ShownAvatar | null } | null>(null);
  const key = speaker ? speakerKey(speaker) : null;
  const speakerRef = useRef(speaker);
  speakerRef.current = speaker;
  useEffect(() => {
    const native = voiceCallActivity();
    const current = speakerRef.current;
    if (!native || !key || !current) return;
    let cancelled = false;
    void (async () => {
      let photo: string | null = null;
      if (current.avatarUrl) {
        try {
          const uri =
            savedAgentAvatar(current.serverId, current.id, current.avatarUrl) ??
            (await workspace().loadAgentAvatar(current.id, current.avatarUrl, current.serverId));
          photo = await agentAvatarDataUrl(uri);
        } catch {
          photo = null;
        }
      }
      const shown = await native
        .saveAvatar({ key, seed: current.seed, hue: current.hue, color: current.color, photo })
        .catch(() => null);
      if (cancelled) return;
      native.removeAvatars(shown?.file ?? null);
      setAvatar({ key, shown });
    })();
    return () => {
      cancelled = true;
    };
  }, [key, workspace]);
  return avatar?.key === key ? avatar.shown : null;
}

export function VoiceCallActivitySync() {
  const { t } = useText();
  const [native] = useState(voiceCallActivity);
  const request = useVoiceCall((state) => state.request);
  const live = useVoiceCall((state) => state.live);
  const display = useVoiceCall((state) => state.display);
  const avatar = useSpeakerAvatar(display?.speaker ?? null);
  const activity = useRef<{ callId: string; instance: VoiceCallActivityInstance } | null>(null);
  const lastProps = useRef<VoiceCallActivityProps | null>(null);

  useEffect(() => {
    if (!native) return;
    let timer: ReturnType<typeof setTimeout>;
    const clearLeftovers = () => {
      if (activity.current) return;
      if (useVoiceCall.getState().request || useShortcutVoiceCall.getState().request) {
        timer = setTimeout(clearLeftovers, LEFTOVER_WAIT_MS);
        return;
      }
      native.endAll();
      native.removeAvatars(null);
    };
    timer = setTimeout(clearLeftovers, LEFTOVER_WAIT_MS);
    return () => clearTimeout(timer);
  }, [native]);

  useEffect(() => {
    if (!native) return;
    return native.onCommand((command) => {
      const current = useVoiceCall.getState();
      if (current.request?.id !== command.callId || !current.live?.open) return;
      if (command.action === "end") current.live.end();
      else if ((command.action === "mute") !== current.live.muted) current.live.toggleMute();
    });
  }, [native]);

  const shown = Boolean(request && live?.open && !live.exit && display);
  useEffect(() => {
    if (!shown) return;
    const timer = setInterval(() => {
      const props = lastProps.current;
      if (props && activity.current?.callId === props.callId)
        void activity.current.instance.update(props, staleAfterNow()).catch(() => undefined);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [shown]);

  const callId = request?.id ?? null;
  const startedAt = request?.startedAt ?? 0;
  const name = display?.name ?? "";
  const speaker = display?.speaker ?? null;
  const tint = speaker ? avatarHeadColor(speaker.seed, speaker.hue, speaker.color) : "#FFFFFF";
  const muted = live?.muted ?? false;
  const status = live ? liveVoicePhase(live, t) : "";
  const endedLabel = t("mobile.chat.liveVoice.ended");
  const avatarFile = avatar?.file ?? "";
  const photo = avatar?.photo ?? false;

  useEffect(() => {
    if (!native) return;
    const current = activity.current;
    if (!shown || !callId) {
      lastProps.current = null;
      if (current) {
        activity.current = null;
        void current.instance.end().catch(() => undefined);
      }
      return;
    }
    const props: VoiceCallActivityProps = {
      callId,
      name,
      status,
      endedLabel,
      startedAt,
      muted,
      avatar: avatarFile,
      photo,
      tint,
    };
    lastProps.current = props;
    if (current?.callId === callId) {
      void current.instance.update(props, staleAfterNow()).catch(() => undefined);
      return;
    }
    if (current) {
      activity.current = { callId, instance: current.instance };
      void current.instance.update(props, staleAfterNow()).catch(() => undefined);
      return;
    }
    try {
      activity.current = { callId, instance: native.start(props, staleAfterNow()) };
    } catch {
      activity.current = null;
    }
  }, [native, shown, callId, name, status, endedLabel, startedAt, muted, avatarFile, photo, tint]);

  useEffect(
    () => () => {
      const current = activity.current;
      activity.current = null;
      if (current) void current.instance.end().catch(() => undefined);
      native?.removeAvatars(null);
    },
    [native],
  );

  return null;
}
