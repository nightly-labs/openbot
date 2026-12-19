import { execFile } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { chmod, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { VOICE_AUDIO_LIMITS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Option, Schema, Semaphore } from "effect";
import { BrowserWindow, session as electronSession, net, type Session } from "electron";
import {
  type VideoReaderHost,
  VideoReadFailed,
  type VideoReading,
  type VideoReadRequest,
} from "../backend/agent/video-reader";
import { agentLaunchPath } from "../backend/cli";
import { runCauseEffect } from "../backend/effect-boundary";
import { fileResponse } from "./file-response";
import { downloadArchive } from "./onepassword-cli-installer";
import type { RuntimeTarget } from "./provider-runtime-descriptors";

const logger = createOpenBotLogger("video-reader");
const execFileAsync = promisify(execFile);

const YT_DLP_VERSION = "2026.10.26";
const YT_DLP_RELEASES: Record<RuntimeTarget, { name: string; sha256: string }> = {
  "darwin-arm64": { name: "yt-dlp_macos", sha256: "0f922c15ccc0b83eefa1c8bc9104e434318c4bf16e408e1ee93b7745a6efe0aa" },
  "darwin-x64": { name: "yt-dlp_macos", sha256: "0f922c15ccc0b83eefa1c8bc9104e434318c4bf16e408e1ee93b7745a6efe0aa" },
  "linux-x64": { name: "yt-dlp_linux", sha256: "767ba9dce7052aa196f8b12652f433d76de128ba168966fa84b6394d5e6c6795" },
  "linux-arm64": {
    name: "yt-dlp_linux_aarch64",
    sha256: "e87e9533e89fe5889abaa21f5114dfe7756d6aa6219b83551add04d48b18e483",
  },
  "win32-x64": { name: "yt-dlp.exe", sha256: "f5389d3698ecde4ef06f4e6b1ce0294fe9ac1396228c8990b8d3416d6d177a7d" },
};

const VIDEO_PARTITION = "openbot-video-reader";
const VIDEO_SCHEME = "openbot-video";
const READ_TIMEOUT = "15 minutes";
const INFO_TIMEOUT_MS = 2 * 60_000;
const DOWNLOAD_TIMEOUT_MS = 8 * 60_000;
const DECODE_TIMEOUT = "2 minutes";
const MAX_FILE_SIZE = "500M";
const FRAME_LONG_SIDE = 768;
const MAX_HEIGHT = 720;
const TRANSCRIPT_PART_SECONDS = 60;
const MAX_TRANSCRIPT_SECONDS = 30 * 60;
const MAX_DECODE_SECONDS = 90 * 60;
const MAX_CAPTION_LENGTH = 200_000;
const MAX_DESCRIPTION_LENGTH = 4_000;
const MAX_REASON_LENGTH = 300;
const SAMPLE_RATE = VOICE_AUDIO_LIMITS.sampleRate;

const DECODER_SCRIPT = `window.openbotVideo = {
  async frames(url, count, knownDuration, longSide) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("The video file did not load.");
    const source = URL.createObjectURL(await response.blob());
    try {
      const video = document.createElement("video");
      video.muted = true;
      video.preload = "auto";
      await new Promise((resolve, reject) => {
        video.onloadeddata = resolve;
        video.onerror = () => reject(new Error("OpenBot cannot decode the picture of this video."));
        video.src = source;
      });
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : knownDuration;
      const scale = Math.min(1, longSide / Math.max(video.videoWidth, video.videoHeight, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext("2d");
      const frames = [];
      const times = duration > 0 ? Array.from({ length: count }, (_, index) => (duration * (index + 0.5)) / count) : [0];
      for (const time of times) {
        if (Math.abs(video.currentTime - time) > 0.01) {
          await new Promise((resolve) => {
            video.onseeked = resolve;
            video.currentTime = time;
          });
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        frames.push({ seconds: Math.round(time * 10) / 10, imageUrl: canvas.toDataURL("image/jpeg", 0.8) });
      }
      return { duration: duration > 0 ? duration : null, frames };
    } finally {
      URL.revokeObjectURL(source);
    }
  },
  async sound(url, sampleRate, maxSeconds) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("The sound file did not load.");
    const data = await response.arrayBuffer();
    let buffer;
    try {
      buffer = await new OfflineAudioContext(1, 1, sampleRate).decodeAudioData(data);
    } catch {
      return 0;
    }
    const length = Math.min(buffer.length, Math.floor(maxSeconds * sampleRate));
    const pcm = new Int16Array(length);
    const channels = buffer.numberOfChannels;
    const channelData = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
    for (let index = 0; index < length; index++) {
      let sample = 0;
      for (const channel of channelData) sample += channel[index];
      sample = Math.max(-1, Math.min(1, sample / channels));
      pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    this.pcm = pcm;
    return buffer.length;
  },
  part(start, length) {
    const end = Math.min(this.pcm.length, start + length);
    const bytes = new Uint8Array(this.pcm.buffer, start * 2, Math.max(0, end - start) * 2);
    let text = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      text += String.fromCharCode.apply(null, bytes.subarray(index, index + 0x8000));
    }
    return btoa(text);
  },
};
true`;

function wav(pcm: Uint8Array): Uint8Array {
  const file = new Uint8Array(44 + pcm.byteLength);
  const view = new DataView(file.buffer);
  const ascii = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index++) file[offset + index] = text.charCodeAt(index);
  };
  ascii(0, "RIFF");
  view.setUint32(4, 36 + pcm.byteLength, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, pcm.byteLength, true);
  file.set(pcm, 44);
  return file;
}

function failure(reason: string) {
  return new VideoReadFailed({ reason: reason.slice(0, MAX_REASON_LENGTH) });
}

const YOUTUBE_BOT_CHECK = /^ERROR:\s*\[youtube[^\]]*\].*Sign in to confirm you/iu;

function ytDlpReason(error: unknown): string {
  const stderr =
    typeof error === "object" && error !== null && "stderr" in error && typeof error.stderr === "string"
      ? error.stderr
      : "";
  const line = stderr
    .split(/\r?\n/u)
    .reverse()
    .find((entry) => entry.startsWith("ERROR:"));
  if (!line) return "OpenBot could not get the video from this link.";
  if (YOUTUBE_BOT_CHECK.test(line)) {
    return "YouTube does not let this computer download its videos: it asks for a sign-in to show that this is not a bot. This often happens on a server. Open the video page with openbot_browser to read it.";
  }
  const message = line.replace(/^ERROR:\s*(\[[^\]]*\]\s*)?([^:\s]+:\s+)?/u, "").trim();
  return `OpenBot could not get the video: ${message}`;
}

const Info = Schema.Record(Schema.String, Schema.Unknown);
type Info = typeof Info.Type;
const decodeInfo = Schema.decodeUnknownOption(Schema.fromJsonString(Info));
const decodeFields = Schema.decodeUnknownOption(Info);

interface Format {
  id: string;
  hasVideo: boolean;
  hasAudio: boolean;
  height: number;
  streamed: boolean;
  hevc: boolean;
  m4a: boolean;
  bitrate: number;
}

const PROTOCOLS = new Set(["https", "http", "m3u8_native", "m3u8"]);
const HEVC_CODEC = /^(?:hvc1|hev1|h265|hevc)/iu;

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function formats(info: Info): Format[] {
  if (!Array.isArray(info.formats)) return [];
  return info.formats.flatMap((entry: unknown): Format[] => {
    const decoded = decodeFields(entry);
    if (Option.isNone(decoded)) return [];
    const format = decoded.value;
    const id = text(format.format_id);
    const protocol = text(format.protocol) ?? "https";
    if (!id || !PROTOCOLS.has(protocol) || format.ext === "mhtml") return [];
    const hasVideo = format.vcodec !== "none";
    const hasAudio = format.acodec !== "none";
    if (!hasVideo && !hasAudio) return [];
    return [
      {
        id,
        hasVideo,
        hasAudio,
        height: count(format.height) ?? 0,
        streamed: protocol.startsWith("m3u8"),
        hevc: HEVC_CODEC.test(text(format.vcodec) ?? ""),
        m4a: format.ext === "m4a",
        bitrate: count(format.tbr) ?? count(format.abr) ?? 0,
      },
    ];
  });
}

function bestPicture(candidates: Format[]): Format | undefined {
  const score = (format: Format) => (format.height <= MAX_HEIGHT ? format.height : -format.height);
  return candidates.toSorted(
    (a, b) =>
      Number(a.streamed) - Number(b.streamed) ||
      Number(a.hevc) - Number(b.hevc) ||
      score(b) - score(a) ||
      a.bitrate - b.bitrate,
  )[0];
}

function chooseFormats(info: Info): { video: string | null; audio: string | null } {
  const available = formats(info);
  if (available.length === 0) return { video: null, audio: null };
  const both = bestPicture(available.filter((format) => format.hasVideo && format.hasAudio));
  if (both) return { video: both.id, audio: both.id };
  const picture = bestPicture(available.filter((format) => format.hasVideo));
  const sound = available
    .filter((format) => !format.hasVideo && format.hasAudio)
    .toSorted(
      (a, b) => Number(a.streamed) - Number(b.streamed) || Number(b.m4a) - Number(a.m4a) || b.bitrate - a.bitrate,
    )[0];
  return { video: picture?.id ?? null, audio: sound?.id ?? null };
}

function vttTracks(value: unknown): string[] {
  const decoded = decodeFields(value);
  if (Option.isNone(decoded)) return [];
  return Object.entries(decoded.value).flatMap(([key, entries]) =>
    key !== "live_chat" &&
    Array.isArray(entries) &&
    entries.some(
      (entry: unknown) => typeof entry === "object" && entry !== null && "ext" in entry && entry.ext === "vtt",
    )
      ? [key]
      : [],
  );
}

function captionTrack(info: Info): { key: string; automatic: boolean } | null {
  const language = text(info.language)?.toLowerCase().split("-")[0] ?? null;
  const inLanguage = (key: string, code: string) =>
    key.toLowerCase() === code || key.toLowerCase().startsWith(`${code}-`);
  const written = vttTracks(info.subtitles);
  const automatic = vttTracks(info.automatic_captions);
  const writtenKey = language === null ? undefined : written.find((key) => inLanguage(key, language));
  if (writtenKey) return { key: writtenKey, automatic: false };
  const originals = automatic.filter((key) => key.endsWith("-orig"));
  const automaticKey =
    originals.find((key) => language !== null && inLanguage(key, language)) ??
    (originals.length === 1 ? originals[0] : undefined) ??
    automatic.find((key) => key.toLowerCase() === language);
  if (automaticKey) return { key: automaticKey, automatic: true };
  if (language !== null) return null;
  const otherKey = written.length === 1 ? written[0] : written.find((key) => inLanguage(key, "en"));
  return otherKey ? { key: otherKey, automatic: false } : null;
}

const CUE_TIME = /^(?:(\d+):)?(\d{2}):(\d{2})[.,]\d{3}\s+-->/u;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function entity(match: string, name: string): string {
  if (!name.startsWith("#")) return ENTITIES[name.toLowerCase()] ?? match;
  const code = name[1] === "x" || name[1] === "X" ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
}

function captionTranscript(vtt: string, automatic: boolean): Pick<VideoReading, "transcript" | "transcriptNote"> {
  const transcript: VideoReading["transcript"] = [];
  let start: number | null = null;
  let last = "";
  let length = 0;
  for (const line of vtt.split(/\r?\n/u)) {
    const time = CUE_TIME.exec(line);
    if (time) {
      start = Number(time[1] ?? 0) * 3600 + Number(time[2]) * 60 + Number(time[3]);
      continue;
    }
    if (line.length === 0) start = null;
    if (start === null) continue;
    const words = line
      .replace(/<[^>]*>/gu, "")
      .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/giu, entity)
      .replace(/\s+/gu, " ")
      .trim();
    if (!words || (automatic && words === last)) continue;
    last = words;
    const seconds = Math.floor(start / TRANSCRIPT_PART_SECONDS) * TRANSCRIPT_PART_SECONDS;
    const part = transcript.at(-1);
    if (part?.seconds === seconds) part.text += ` ${words}`;
    else if (length >= MAX_CAPTION_LENGTH)
      return { transcript, transcriptNote: `Only the captions of the first ${seconds / 60} minutes are given.` };
    else transcript.push({ seconds, text: words });
    length += words.length + 1;
  }
  return { transcript, transcriptNote: null };
}

function uploadDate(value: unknown): string | null {
  const date = text(value);
  return date && /^\d{8}$/u.test(date) ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}` : date;
}

const MEDIA_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  m4a: "audio/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  weba: "audio/webm",
  mov: "video/quicktime",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  opus: "audio/ogg",
};

interface Media {
  video: string | null;
  audio: string | null;
}

type Decoded = Pick<VideoReading, "frames" | "framesNote" | "transcript" | "transcriptNote"> & {
  duration: number | null;
};

const NO_MEDIA: Decoded = { duration: null, frames: [], framesNote: null, transcript: [], transcriptNote: null };

type YtDlp = (args: string[], timeout: number) => Effect.Effect<unknown, VideoReadFailed>;

const FramesResult = Schema.Struct({
  duration: Schema.NullOr(Schema.Number),
  frames: Schema.Array(Schema.Struct({ seconds: Schema.Number, imageUrl: Schema.String })),
});

interface VideoReaderOptions {
  runtimeDirectory: string;
  target: RuntimeTarget | null;
  transcribe: (wav: Uint8Array) => Effect.Effect<{ text: string }, { readonly cause: unknown }>;
}

export class VideoReader implements VideoReaderHost {
  readonly #options: VideoReaderOptions;
  readonly #lock = Semaphore.makeUnsafe(1);
  readonly #media = new Map<string, Media>();
  #session: Session | null = null;

  constructor(options: VideoReaderOptions) {
    this.#options = options;
  }

  readonly read = Effect.fn("VideoReader.read")(function* (
    this: VideoReader,
    request: VideoReadRequest,
  ): Effect.fn.Return<VideoReading, VideoReadFailed> {
    return yield* this.#lock.withPermit(
      Effect.acquireUseRelease(
        Effect.tryPromise({
          try: () => mkdtemp(join(tmpdir(), "openbot-video-")),
          catch: () => failure("OpenBot could not make a temporary folder for the video."),
        }),
        (directory) => this.#readInto(directory, request),
        (directory) => Effect.promise(() => rm(directory, { recursive: true, force: true }).catch(() => undefined)),
      ).pipe(
        Effect.timeoutOrElse({
          duration: READ_TIMEOUT,
          orElse: () => Effect.fail(failure("The video took more than 15 minutes to read.")),
        }),
      ),
    );
  });

  readonly #readInto = Effect.fn("VideoReader.readInto")(function* (
    this: VideoReader,
    directory: string,
    request: VideoReadRequest,
  ): Effect.fn.Return<VideoReading, VideoReadFailed> {
    const executable = yield* this.#ytDlp();
    const env = yield* this.#environment();
    const run = (args: string[], timeout: number) =>
      Effect.tryPromise({
        try: (signal) =>
          execFileAsync(executable, ["--ignore-config", "--no-warnings", "--no-playlist", ...args], {
            signal,
            timeout,
            env,
            cwd: directory,
            maxBuffer: 64 * 1024 * 1024,
            windowsHide: true,
          }),
        catch: (error) => failure(ytDlpReason(error)),
      });
    const { stdout } = yield* run(["--dump-single-json", "--", request.url], INFO_TIMEOUT_MS);
    const decodedInfo = decodeInfo(stdout);
    if (Option.isNone(decodedInfo)) return yield* failure("OpenBot could not read the details of the video.");
    const info = decodedInfo.value;
    if (info._type === "playlist") return yield* failure("This link is a list of videos. Give the link of one video.");
    const infoPath = join(directory, "info.json");
    yield* Effect.tryPromise({
      try: () => writeFile(infoPath, stdout, { mode: 0o600 }),
      catch: () => failure("OpenBot could not save the details of the video."),
    });
    const captions = yield* this.#captions(run, info, infoPath, directory);
    const decoded: Decoded = !captions
      ? yield* this.#downloadAndDecode(run, info, infoPath, directory, request.frames, true)
      : request.frames === 0
        ? NO_MEDIA
        : yield* this.#downloadAndDecode(run, info, infoPath, directory, request.frames, false).pipe(
            Effect.catchTag("VideoReadFailed", (error) => Effect.succeed({ ...NO_MEDIA, framesNote: error.reason })),
          );
    const { transcript, transcriptNote } = captions ?? decoded;
    const description = text(info.description);
    return {
      title: text(info.title) ?? text(info.fulltitle),
      uploader: text(info.uploader) ?? text(info.channel) ?? text(info.uploader_id),
      pageUrl: text(info.webpage_url),
      durationSeconds: count(info.duration) ?? (decoded.duration === null ? null : Math.round(decoded.duration)),
      uploadDate: uploadDate(info.upload_date),
      viewCount: count(info.view_count),
      likeCount: count(info.like_count),
      commentCount: count(info.comment_count),
      description: description ? description.slice(0, MAX_DESCRIPTION_LENGTH) : null,
      transcript,
      transcriptNote,
      frames: decoded.frames,
      framesNote: decoded.framesNote,
    };
  });

  readonly #downloadAndDecode = Effect.fn("VideoReader.downloadAndDecode")(function* (
    this: VideoReader,
    run: YtDlp,
    info: Info,
    infoPath: string,
    directory: string,
    frames: number,
    withSound: boolean,
  ): Effect.fn.Return<Decoded, VideoReadFailed> {
    const chosen = chooseFormats(info);
    if (!withSound && chosen.video === null && chosen.audio !== null)
      return { ...NO_MEDIA, framesNote: "The video has no picture." };
    const ids = [...new Set([chosen.video, withSound ? chosen.audio : null].filter((id) => id !== null))];
    yield* run(
      [
        "--load-info-json",
        infoPath,
        ...(ids.length > 0 ? ["--format", ids.join(",")] : []),
        "--output",
        join(directory, "media.%(format_id)s.%(ext)s"),
        "--no-progress",
        "--no-part",
        "--no-mtime",
        "--max-filesize",
        MAX_FILE_SIZE,
      ],
      DOWNLOAD_TIMEOUT_MS,
    );
    const files = yield* Effect.tryPromise({
      try: () => readdir(directory),
      catch: () => failure("OpenBot could not find the downloaded video."),
    });
    const fileOf = (prefix: string) => {
      const name = files.find((file) => file.startsWith(prefix));
      return name ? join(directory, name) : null;
    };
    const chosenFile = (id: string | null) => (id === null ? null : fileOf(`media.${id}.`));
    const media: Media =
      ids.length > 0
        ? { video: chosenFile(chosen.video), audio: chosenFile(chosen.audio) }
        : { video: fileOf("media."), audio: fileOf("media.") };
    if (!media.video && !media.audio)
      return yield* failure("The video is larger than 500 MB, or the site gave no file to download.");
    return yield* this.#decode(withSound ? media : { ...media, audio: null }, frames, count(info.duration));
  });

  readonly #captions = Effect.fn("VideoReader.captions")(function* (
    run: YtDlp,
    info: Info,
    infoPath: string,
    directory: string,
  ) {
    const track = captionTrack(info);
    if (!track) return null;
    const args = [
      "--load-info-json",
      infoPath,
      "--skip-download",
      track.automatic ? "--write-auto-subs" : "--write-subs",
      "--sub-langs",
      track.key.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"),
      "--sub-format",
      "vtt",
      "--output",
      join(directory, "captions.%(ext)s"),
    ];
    return yield* run(args, INFO_TIMEOUT_MS).pipe(
      Effect.flatMap(() =>
        Effect.tryPromise(async () => {
          const name = (await readdir(directory)).find((file) => file.startsWith("captions.") && file.endsWith(".vtt"));
          return name ? captionTranscript(await readFile(join(directory, name), "utf8"), track.automatic) : null;
        }),
      ),
      Effect.map((captions) => (captions && captions.transcript.length > 0 ? captions : null)),
      Effect.catch(() => {
        logger.warn("Video captions did not download; the sound is transcribed instead.");
        return Effect.succeed(null);
      }),
    );
  });

  readonly #ytDlp = Effect.fn("VideoReader.ytDlp")(function* (this: VideoReader) {
    const { target, runtimeDirectory } = this.#options;
    if (!target) return yield* failure("OpenBot cannot read videos on this computer.");
    const release = YT_DLP_RELEASES[target];
    const folder = join(runtimeDirectory, YT_DLP_VERSION);
    const executable = join(folder, target === "win32-x64" ? "yt-dlp.exe" : "yt-dlp");
    const installed = yield* Effect.tryPromise(() => stat(executable)).pipe(
      Effect.map((entry) => entry.isFile()),
      Effect.orElseSucceed(() => false),
    );
    if (installed) return executable;
    logger.info(`Installing yt-dlp ${YT_DLP_VERSION} for video reading.`);
    const staging = join(folder, `.download-${randomBytes(8).toString("hex")}`);
    const unavailable =
      "OpenBot could not download its video tool from github.com. Make sure that this computer can open github.com, then try again.";
    return yield* Effect.tryPromise({
      try: async (signal) => {
        await mkdir(folder, { recursive: true });
        try {
          const sha256 = await downloadArchive({
            url: `https://github.com/yt-dlp/yt-dlp/releases/download/${YT_DLP_VERSION}/${release.name}`,
            archive: staging,
            failed: unavailable,
            signal,
            fetch: (url, init) => net.fetch(url, init),
          });
          if (sha256 !== release.sha256) throw new Error("The yt-dlp download does not match its pinned hash.");
          await chmod(staging, 0o755);
          await rename(staging, executable);
          return executable;
        } finally {
          await rm(staging, { force: true }).catch(() => undefined);
        }
      },
      catch: (error) => {
        logger.warn("yt-dlp install failed.", error instanceof Error ? error.message : "unknown");
        return failure(unavailable);
      },
    });
  });

  readonly #environment = Effect.fn("VideoReader.environment")(function* () {
    const path = yield* agentLaunchPath();
    return { ...process.env, ...(path ? { PATH: path } : {}) };
  });

  #decoderSession(): Session {
    if (this.#session) return this.#session;
    const session = electronSession.fromPartition(VIDEO_PARTITION);
    session.protocol.handle(VIDEO_SCHEME, async (request) => {
      const url = new URL(request.url);
      const media = this.#media.get(url.hostname);
      const name = url.pathname.slice(1);
      if (!media) return new Response("Not found", { status: 404 });
      if (name === "page")
        return new Response("<!doctype html><meta charset=utf-8><title>Video</title>", {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      const path = name === "video" ? media.video : name === "audio" ? media.audio : null;
      if (!path) return new Response("Not found", { status: 404 });
      const extension = path.split(".").at(-1) ?? "";
      try {
        return await runCauseEffect(
          fileResponse(path, {
            "Content-Type": MEDIA_TYPES[extension] ?? "application/octet-stream",
            "Cache-Control": "no-store",
          }),
        );
      } catch {
        return new Response("Not found", { status: 404 });
      }
    });
    session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    session.setPermissionCheckHandler(() => false);
    session.on("will-download", (event) => event.preventDefault());
    this.#session = session;
    return session;
  }

  readonly #decode = Effect.fn("VideoReader.decode")(function* (
    this: VideoReader,
    media: Media,
    frameCount: number,
    knownDuration: number | null,
  ) {
    return yield* Effect.acquireUseRelease(
      Effect.try({
        try: () => {
          this.#decoderSession();
          const window = new BrowserWindow({
            show: false,
            width: 320,
            height: 240,
            webPreferences: {
              sandbox: true,
              contextIsolation: true,
              nodeIntegration: false,
              backgroundThrottling: false,
              partition: VIDEO_PARTITION,
            },
          });
          const token = randomUUID().replaceAll("-", "");
          this.#media.set(token, media);
          return { token, window };
        },
        catch: () => failure("OpenBot could not open a window to decode the video."),
      }),
      ({ token, window }) => this.#decodeIn(window, token, media, frameCount, knownDuration),
      ({ token, window }) =>
        Effect.sync(() => {
          this.#media.delete(token);
          if (!window.isDestroyed()) window.destroy();
        }),
    );
  });

  readonly #decodeIn = Effect.fn("VideoReader.decodeIn")(function* (
    this: VideoReader,
    window: BrowserWindow,
    token: string,
    media: Media,
    frameCount: number,
    knownDuration: number | null,
  ) {
    const contents = window.webContents;
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-navigate", (event) => event.preventDefault());
    contents.on("will-redirect", (event) => event.preventDefault());
    const origin = `${VIDEO_SCHEME}://${token}`;
    const script = <A>(code: string, schema: Schema.Decoder<A>, reason: string) =>
      Effect.tryPromise({
        try: () => contents.executeJavaScript(code),
        catch: (error) => {
          logger.warn("Video decode step failed.", error instanceof Error ? error.message : "unknown");
          return failure(reason);
        },
      }).pipe(
        Effect.flatMap((value) => Schema.decodeUnknownEffect(schema)(value)),
        Effect.mapError((error) => (error instanceof VideoReadFailed ? error : failure(reason))),
        Effect.timeoutOrElse({ duration: DECODE_TIMEOUT, orElse: () => Effect.fail(failure(reason)) }),
      );
    yield* Effect.tryPromise({
      try: () => contents.loadURL(`${origin}/page`),
      catch: () => failure("OpenBot could not open its video decoder."),
    });
    yield* script(DECODER_SCRIPT, Schema.Literal(true), "OpenBot could not open its video decoder.");

    let duration = knownDuration;
    let frames: VideoReading["frames"] = [];
    let framesNote: string | null = null;
    if (media.video && frameCount > 0) {
      const result = yield* script(
        `openbotVideo.frames(${JSON.stringify(`${origin}/video`)}, ${frameCount}, ${knownDuration ?? 0}, ${FRAME_LONG_SIDE})`,
        FramesResult,
        "OpenBot cannot decode the picture of this video.",
      ).pipe(Effect.catchTag("VideoReadFailed", (error) => Effect.succeed(error)));
      if (result instanceof VideoReadFailed) framesNote = result.reason;
      else {
        frames = [...result.frames];
        duration ??= result.duration;
      }
    } else if (frameCount > 0) framesNote = "The video has no picture.";

    const transcript: VideoReading["transcript"] = [];
    let transcriptNote: string | null = null;
    if (!media.audio) {
      transcriptNote = "The video has no sound.";
    } else {
      const decoded = yield* script(
        `openbotVideo.sound(${JSON.stringify(`${origin}/audio`)}, ${SAMPLE_RATE}, ${MAX_TRANSCRIPT_SECONDS})`,
        Schema.Number,
        "OpenBot cannot decode the sound of this video.",
      ).pipe(Effect.catchTag("VideoReadFailed", (error) => Effect.succeed(error)));
      if (decoded instanceof VideoReadFailed) transcriptNote = decoded.reason;
      const samples = decoded instanceof VideoReadFailed ? 0 : decoded;
      if (samples === 0 && (knownDuration ?? 0) > MAX_DECODE_SECONDS)
        transcriptNote =
          "The video is too long for OpenBot to decode its sound, and OpenBot found no captions for it. The video page can show a transcript.";
      if (samples === 0 && !transcriptNote) transcriptNote = "The video has no sound that OpenBot can decode.";
      duration ??= samples / SAMPLE_RATE;
      const heard = Math.min(samples, MAX_TRANSCRIPT_SECONDS * SAMPLE_RATE);
      const partLength = TRANSCRIPT_PART_SECONDS * SAMPLE_RATE;
      let speechNotUnderstood = false;
      for (let start = 0; start < heard; start += partLength) {
        const encoded = yield* script(
          `openbotVideo.part(${start}, ${partLength})`,
          Schema.String,
          "OpenBot cannot decode the sound of this video.",
        ).pipe(Effect.catchTag("VideoReadFailed", (error) => Effect.succeed(error)));
        if (encoded instanceof VideoReadFailed) {
          transcriptNote = encoded.reason;
          break;
        }
        const heardPart = yield* this.#options.transcribe(wav(Buffer.from(encoded, "base64"))).pipe(
          Effect.map(({ text }) => ({ text: text.trim(), note: null, speechNotUnderstood: false })),
          Effect.catch((error) =>
            Effect.succeed(
              notUnderstood(error.cause)
                ? { text: "", note: null, speechNotUnderstood: true }
                : {
                    text: "",
                    note: `The sound could not be transcribed: ${error.cause instanceof Error ? error.cause.message : "the voice model failed."}`,
                    speechNotUnderstood: false,
                  },
            ),
          ),
        );
        if (heardPart.speechNotUnderstood) speechNotUnderstood = true;
        if (heardPart.note) {
          transcriptNote = heardPart.note.slice(0, MAX_REASON_LENGTH);
          break;
        }
        if (heardPart.text) transcript.push({ seconds: start / SAMPLE_RATE, text: heardPart.text });
      }
      if (!transcriptNote && samples > heard)
        transcriptNote = `Only the first ${MAX_TRANSCRIPT_SECONDS / 60} minutes are transcribed.`;
      if (!transcriptNote && speechNotUnderstood)
        transcriptNote =
          transcript.length === 0
            ? "The speech in the video could not be understood."
            : "Some speech in the video could not be understood.";
      if (!transcriptNote && samples > 0 && transcript.length === 0)
        transcriptNote =
          "The voice model wrote no words for the sound. This does not prove that the video has no speech: the selected model can miss speech in a language that it does not know. Another model can be selected in Settings → Voice.";
    }
    return { duration, frames, framesNote, transcript, transcriptNote };
  });
}

function notUnderstood(cause: unknown): boolean {
  return cause instanceof Error && cause.message === sourceText("error.voice.notUnderstood");
}
