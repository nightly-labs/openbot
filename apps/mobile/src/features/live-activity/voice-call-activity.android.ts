import { File } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import { renderPlushPicture } from "@/features/agents/model/plush/plush-picture";
import { VOICE_CALL_LINK } from "@/features/voice/model/voice-call-link";
import { currentText } from "@/shared/lib/text";
import { fittedAvatar, LIVE_ACTIVITY_AVATAR_PIXELS } from "./model/fitted-avatar";
import { liveUpdateAvatarFiles, liveUpdateAvatarFolder, liveUpdatesModule } from "./model/live-updates-module.android";
import type {
  VoiceCallActivityLoader,
  VoiceCallActivityNative,
  VoiceCallActivityProps,
} from "./voice-call-activity.types";

const AVATAR_PREFIX = "voice-call-";
const DATA_URL = /^data:([a-z/]+);base64,(.+)$/u;
const AVATAR_EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

let native: VoiceCallActivityNative | undefined;

export const voiceCallActivity: VoiceCallActivityLoader = () => {
  if (native) return native;
  const module = liveUpdatesModule();
  if (!module) return null;
  const show = (props: VoiceCallActivityProps, staleDate: Date) => {
    const { t } = currentText();
    module.showVoiceCall(
      JSON.stringify({ ...props, url: VOICE_CALL_LINK }),
      staleDate.getTime(),
      t("mobile.liveActivity.voiceCall.mute"),
      t("mobile.liveActivity.voiceCall.unmute"),
      t("mobile.liveActivity.voiceCall.end"),
    );
  };
  native = {
    start(props, staleDate) {
      show(props, staleDate);
      let ended = false;
      return {
        async update(next, nextStale) {
          if (!ended) show(next, nextStale);
        },
        async end() {
          ended = true;
          module.endVoiceCall();
        },
      };
    },
    endAll() {
      module.endVoiceCall();
    },
    async saveAvatar({ key, seed, hue, color, photo }) {
      const match = photo ? DATA_URL.exec(photo) : null;
      const photoExtension = match?.[1] ? AVATAR_EXTENSIONS[match[1]] : undefined;
      const usesPhoto = Boolean(match?.[2] && photoExtension);
      const base = `${AVATAR_PREFIX}${key.replace(/[^A-Za-z0-9._-]/gu, "_")}-${usesPhoto ? "photo" : "plush"}.`;
      const saved = liveUpdateAvatarFiles().find((file) => file.name.startsWith(base));
      if (saved) return { file: saved.name, photo: usesPhoto };
      const source =
        match?.[2] && photoExtension
          ? { data: match[2], extension: photoExtension }
          : {
              data: await renderPlushPicture({
                seed,
                hue,
                color,
                mood: "idle",
                pixels: LIVE_ACTIVITY_AVATAR_PIXELS,
                saturation: 1,
              }),
              extension: "png",
            };
      const picture = fittedAvatar(source.data, source.extension);
      if (!picture) return null;
      const file = new File(liveUpdateAvatarFolder(), `${base}${picture.extension}`);
      file.writeSync(picture.data, { encoding: "base64" });
      return { file: file.name, photo: usesPhoto };
    },
    removeAvatars(keep) {
      const folder = liveUpdateAvatarFolder();
      void FileSystem.readDirectoryAsync(folder.uri)
        .then((names) => {
          for (const name of names)
            if (name.startsWith(AVATAR_PREFIX) && name !== keep) new File(folder, name).delete();
        })
        .catch(() => undefined);
    },
    onCommand(receive) {
      const subscription = module.addListener("onVoiceCallCommand", ({ command, callId }) => {
        if (command === "mute" || command === "unmute" || command === "end") receive({ action: command, callId });
      });
      return () => subscription.remove();
    },
  };
  return native;
};
