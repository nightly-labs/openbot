import type { AgentLiveActivityProps } from "@openbot/team-client/live-activity-props";
import { File, Paths } from "expo-file-system";
import { PLUSH_STYLE, renderPlushPicture } from "@/features/agents/model/plush/plush-picture";
import { writeKeysFile } from "@/features/push-notifications/push-notification-files";
import { pushNotificationsNative } from "@/features/push-notifications/push-notifications-native";
import type { AgentLiveActivityLoader, AgentLiveActivityNative } from "./agent-live-activity.types";
import { avatarNameIndex } from "./model/avatar-name-index";
import { fittedAvatar, LIVE_ACTIVITY_AVATAR_PIXELS } from "./model/fitted-avatar";
import type { LiveActivityInstance } from "./model/live-activity-sync";
import { liveUpdateAvatarFiles, liveUpdateAvatarFolder, liveUpdatesModule } from "./model/live-updates-module.android";

const AVATAR_PREFIX = "avatar-";
const AVATAR_EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const KEYS_FILE = "live-update-keys.json";
const STYLE_FILE = "plush-style.txt";

type LiveUpdatesModule = NonNullable<ReturnType<typeof liveUpdatesModule>>;

function removeOldAvatars(): void {
  try {
    const style = new File(liveUpdateAvatarFolder(), STYLE_FILE);
    if (style.exists && style.textSync() === PLUSH_STYLE) return;
    for (const file of liveUpdateAvatarFiles()) {
      if (file.name.startsWith(AVATAR_PREFIX)) file.delete();
    }
    style.writeSync(PLUSH_STYLE);
  } catch {}
}

function watchDeviceToken(receive: (token: string) => void): () => void {
  const push = pushNotificationsNative;
  if (!push) return () => undefined;
  let stopped = false;
  const stop = push.onDeviceToken((token) => {
    if (!stopped && token) receive(token);
  });
  void push.deviceToken().then(
    (token) => {
      if (!stopped && token) receive(token);
    },
    () => undefined,
  );
  return () => {
    stopped = true;
    stop();
  };
}

function toInstance(module: LiveUpdatesModule, startedAt: number): LiveActivityInstance<AgentLiveActivityProps> {
  return {
    startedAt,
    isActive: () => module.agentShown() || module.agentEndedByHost(),
    async update(props, staleDate) {
      if (!module.updateAgent(JSON.stringify(props), staleDate?.getTime() ?? null)) {
        throw new Error("The Live Update is no longer shown.");
      }
    },
    async end() {
      module.endAgent();
    },
    watchPushToken: watchDeviceToken,
  };
}

let native: AgentLiveActivityNative | undefined;
const savedAvatars = avatarNameIndex(() => liveUpdateAvatarFolder().uri, AVATAR_PREFIX);

export const agentLiveActivity: AgentLiveActivityLoader = () => {
  if (native) return native;
  const module = liveUpdatesModule();
  if (!module) return null;
  removeOldAvatars();
  native = {
    starter: {
      start: (props, staleDate) =>
        toInstance(module, module.showAgent(JSON.stringify(props), staleDate?.getTime() ?? null)),
      getInstances: () => {
        const startedAt = module.agentStartedAt();
        return startedAt === null ? [] : [toInstance(module, startedAt)];
      },
    },
    setSealKeys(keys, fallback) {
      const text = JSON.stringify({ version: 1, seal: keys?.seal ?? "", tag: keys?.tag ?? "", fallback });
      try {
        writeKeysFile(new File(Paths.document, KEYS_FILE), text);
      } catch {}
    },
    saveAvatar(name, dataUrl) {
      const match = /^data:([a-z/]+);base64,(.+)$/u.exec(dataUrl);
      const extension = match?.[1] ? AVATAR_EXTENSIONS[match[1]] : undefined;
      if (!match?.[2] || !extension) return null;
      const picture = fittedAvatar(match[2], extension);
      if (!picture) return null;
      const fileName = `${AVATAR_PREFIX}${name}.${picture.extension}`;
      try {
        const file = new File(liveUpdateAvatarFolder(), fileName);
        if (!(savedAvatars.has(fileName) ?? file.exists)) file.writeSync(picture.data, { encoding: "base64" });
        savedAvatars.add(fileName);
        return fileName;
      } catch {
        return null;
      }
    },
    hasAvatar: async (fileName) => (await savedAvatars.listed()).has(fileName),
    renderBloub: async (seed, hue, mood, color) =>
      `data:image/png;base64,${await renderPlushPicture({ seed, hue, color, mood, pixels: LIVE_ACTIVITY_AVATAR_PIXELS, saturation: 1 })}`,
    removeAvatars(keep) {
      void savedAvatars.listed().then((known) => {
        for (const name of [...known]) {
          if (keep.has(name)) continue;
          savedAvatars.remove(name);
          try {
            new File(liveUpdateAvatarFolder(), name).delete();
          } catch {}
        }
      });
    },
  };
  return native;
};
