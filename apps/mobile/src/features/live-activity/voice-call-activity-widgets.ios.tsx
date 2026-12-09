import { Button, HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
  activityBackgroundTint,
  background,
  buttonStyle,
  clipShape,
  fixedSize,
  font,
  foregroundStyle,
  frame,
  layoutPriority,
  lineLimit,
  monospacedDigit,
  padding,
  privacySensitive,
  resizable,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { Directory, File } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import {
  addUserInteractionListener,
  createLiveActivity,
  type LiveActivityEnvironment,
  type LiveActivityLayout,
  widgetsDirectory,
} from "expo-widgets";
import { renderPlushPicture } from "@/features/agents/model/plush/plush-picture";
import { VOICE_CALL_LINK } from "@/features/voice/model/voice-call-link";
import { fittedAvatar } from "./model/fitted-avatar";
import type {
  VoiceCallActivityCommand,
  VoiceCallActivityLoader,
  VoiceCallActivityNative,
  VoiceCallActivityProps,
} from "./voice-call-activity.types";

type VoiceCallLayoutProps = VoiceCallActivityProps & { dir: string };

function voiceCallLayout(props: VoiceCallLayoutProps, environment: LiveActivityEnvironment): LiveActivityLayout {
  "widget";
  const stale = environment.isStale === true;
  const ink = "#FFFFFF";
  const faint = "#FFFFFF99";
  const islandTimerWidth = 64;
  const avatar = (size: number) =>
    props.avatar ? (
      <Image
        uiImage={props.dir + props.avatar}
        modifiers={
          props.photo
            ? [resizable(), frame({ width: size, height: size }), clipShape("circle")]
            : [resizable(), frame({ width: size, height: size })]
        }
      />
    ) : (
      <Image systemName="waveform" color={props.tint} size={size * 0.6} />
    );
  const timer = (size: number, color: string, width?: number) =>
    stale ? (
      <Text modifiers={[font({ size, weight: "medium" }), foregroundStyle(faint), lineLimit(1)]}>
        {props.endedLabel}
      </Text>
    ) : (
      <Text
        timerInterval={{ lower: new Date(props.startedAt), upper: new Date(props.startedAt + 86_400_000) }}
        countsDown={false}
        modifiers={[
          font({ size, weight: "medium" }),
          monospacedDigit(),
          foregroundStyle(color),
          lineLimit(1),
          ...(width === undefined ? [] : [frame({ width, alignment: "leading" })]),
        ]}
      />
    );
  const name = (size: number, whole = false) => (
    <Text
      modifiers={[
        font({ size, weight: "semibold" }),
        foregroundStyle(ink),
        lineLimit(1),
        ...(whole ? [fixedSize({ horizontal: true, vertical: false }), layoutPriority(1)] : []),
        privacySensitive(),
      ]}
    >
      {props.name}
    </Text>
  );
  const status = (size: number) => (
    <HStack spacing={0}>
      {stale ? null : (
        <Text modifiers={[font({ size }), foregroundStyle(faint), lineLimit(1)]}>{`${props.status} · `}</Text>
      )}
      {timer(size, faint)}
    </HStack>
  );
  const control = (key: string, target: string, symbol: "mic.slash.fill" | "xmark", size: number, active: boolean) => (
    <Button key={key} target={target} modifiers={[buttonStyle("plain")]}>
      <Image
        systemName={symbol}
        color={active ? "#000000" : ink}
        size={size * 0.42}
        modifiers={[frame({ width: size, height: size }), background(active ? ink : "#FFFFFF2E", shapes.circle())]}
      />
    </Button>
  );
  const controls = (size: number) =>
    stale ? null : (
      <HStack spacing={10}>
        {control(
          "mute",
          `voice-call:${props.muted ? "unmute" : "mute"}:${props.callId}`,
          "mic.slash.fill",
          size,
          props.muted,
        )}
        {control("end", `voice-call:end:${props.callId}`, "xmark", size, false)}
      </HStack>
    );
  const state = props.muted ? "mic.slash.fill" : "waveform";
  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ horizontal: 16, vertical: 14 }), activityBackgroundTint("#000000")]}>
        {avatar(48)}
        <VStack alignment="leading" spacing={2}>
          {name(16)}
          {status(14)}
        </VStack>
        <Spacer />
        {controls(44)}
      </HStack>
    ),
    bannerSmall: (
      <HStack spacing={10} modifiers={[padding({ horizontal: 12, vertical: 10 }), activityBackgroundTint("#000000")]}>
        {avatar(36)}
        <VStack alignment="leading" spacing={1}>
          {name(15)}
          {timer(13, faint)}
        </VStack>
        <Spacer />
      </HStack>
    ),
    compactLeading: <HStack modifiers={[padding({ leading: 4 })]}>{avatar(22)}</HStack>,
    compactTrailing: (
      <HStack modifiers={[padding({ trailing: 4 })]}>
        <Image systemName={stale ? "phone.down.fill" : state} color={props.muted ? "#FF9F0A" : props.tint} size={14} />
      </HStack>
    ),
    minimal: avatar(22),
    expandedLeading: (
      <HStack spacing={10} modifiers={[padding({ leading: 6, top: 4 })]}>
        {avatar(44)}
        <VStack alignment="leading" spacing={1}>
          {timer(15, ink, islandTimerWidth)}
          {name(15, true)}
        </VStack>
      </HStack>
    ),
    expandedTrailing: <HStack modifiers={[padding({ trailing: 6, top: 6 })]}>{controls(40)}</HStack>,
  };
}

const ACTIVITY_NAME = "VoiceCall";
const AVATAR_PREFIX = "voice-call-";
const AVATAR_PIXELS = 132;
const COMMAND = /^voice-call:(mute|unmute|end):(.+)$/u;
const DATA_URL = /^data:([a-z/]+);base64,(.+)$/u;
const AVATAR_EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

function readCommand(target: string): VoiceCallActivityCommand | null {
  const match = COMMAND.exec(target);
  const action = match?.[1];
  const callId = match?.[2];
  if (!callId || (action !== "mute" && action !== "unmute" && action !== "end")) return null;
  return { action, callId };
}

let native: VoiceCallActivityNative | undefined;
const endedIds = new Set<string>();

function endActivity(activity: { getId(): string; end(policy: "immediate"): Promise<void> }): Promise<void> {
  endedIds.add(activity.getId());
  return activity.end("immediate").catch(() => undefined);
}

export const voiceCallActivity: VoiceCallActivityLoader = () => {
  if (native) return native;
  const dir = widgetsDirectory ?? "";
  const factory = createLiveActivity<VoiceCallLayoutProps>(ACTIVITY_NAME, voiceCallLayout);
  native = {
    start(props, staleDate) {
      const [existing, ...others] = factory.getInstances().filter((instance) => !endedIds.has(instance.getId()));
      for (const other of others) void endActivity(other);
      if (existing) void existing.update({ ...props, dir }, staleDate).catch(() => undefined);
      const activity = existing ?? factory.start({ ...props, dir }, VOICE_CALL_LINK, staleDate);
      return {
        update: (next, nextStale) => activity.update({ ...next, dir }, nextStale),
        end: () => endActivity(activity),
      };
    },
    endAll() {
      for (const activity of factory.getInstances()) void endActivity(activity);
    },
    async saveAvatar({ key, seed, hue, color, photo }) {
      if (!widgetsDirectory) return null;
      const match = photo ? DATA_URL.exec(photo) : null;
      const photoExtension = match?.[1] ? AVATAR_EXTENSIONS[match[1]] : undefined;
      const usesPhoto = Boolean(match?.[2] && photoExtension);
      const base = `${AVATAR_PREFIX}${key.replace(/[^A-Za-z0-9._-]/gu, "_")}-${usesPhoto ? "photo" : "plush"}.`;
      const saved = new Directory(widgetsDirectory)
        .list()
        .find((entry) => entry instanceof File && entry.name.startsWith(base));
      if (saved) return { file: saved.name, photo: usesPhoto };
      const source =
        match?.[2] && photoExtension
          ? { data: match[2], extension: photoExtension }
          : {
              data: await renderPlushPicture({ seed, hue, color, mood: "idle", pixels: AVATAR_PIXELS, saturation: 1 }),
              extension: "png",
            };
      const picture = fittedAvatar(source.data, source.extension);
      if (!picture) return null;
      const file = new File(widgetsDirectory, `${base}${picture.extension}`);
      file.writeSync(picture.data, { encoding: "base64" });
      return { file: file.name, photo: usesPhoto };
    },
    removeAvatars(keep) {
      const directory = widgetsDirectory;
      if (!directory) return;
      void FileSystem.readDirectoryAsync(directory)
        .then((names) => {
          for (const name of names)
            if (name.startsWith(AVATAR_PREFIX) && name !== keep) new File(directory, name).delete();
        })
        .catch(() => undefined);
    },
    onCommand(receive) {
      const subscription = addUserInteractionListener((event) => {
        const command = readCommand(event.target);
        if (command) receive(command);
      });
      return () => subscription.remove();
    },
  };
  return native;
};
