import {
  Button,
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SeekSlider,
  Spinner,
  Volume2,
  VolumeX,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, onCleanup, Show } from "solid-js";
import { useText } from "../../text";
import { mediaCrossOrigin } from "./media-origin";

const SEEK_STEP_SECONDS = 0.5;
const PLAYBACK_SPEEDS: readonly number[] = [1, 1.5, 2, 0.5];

export interface VideoPlayerProps {
  src: string | undefined;
  label: string;
  durationSeconds?: number | undefined;
  autoplay?: boolean | undefined;
  preload?: "none" | "metadata" | undefined;
  loading?: boolean | undefined;
  onLoad?: (() => void) | undefined;
  onMetadata?: ((video: HTMLVideoElement) => void) | undefined;
  onPlay?: (() => void) | undefined;
  onError?: (() => void) | undefined;
  ref?: ((video: HTMLVideoElement) => void) | undefined;
  fullControls?: boolean | undefined;
  onDownload?: (() => void) | undefined;
  children?: JSX.Element;
}

interface VideoPlayerState {
  playing: boolean;
  time: number;
  duration: number;
  dragged: number | null;
  muted: boolean;
  fullScreen: boolean;
  buffering: boolean;
  speed: number;
}

export function VideoPlayer(props: VideoPlayerProps) {
  const { t, format } = useText();
  const [player, setPlayer] = createStore<VideoPlayerState>({
    playing: false,
    time: 0,
    duration: 0,
    dragged: null,
    muted: false,
    fullScreen: false,
    buffering: false,
    speed: 1,
  });
  let video: HTMLVideoElement | undefined;
  let frame: HTMLDivElement | undefined;

  const clock = (seconds: number) => {
    const whole = Math.max(0, Math.round(seconds));
    return t("chat.voice.duration", { minutes: Math.floor(whole / 60), seconds: String(whole % 60).padStart(2, "0") });
  };
  const length = () => player.duration || props.durationSeconds || 0;
  const elapsed = () => player.dragged ?? player.time;
  const setPlaying = (playing: boolean) =>
    setPlayer((state) => {
      state.playing = playing;
      if (!playing) state.buffering = false;
    });
  const setBuffering = (buffering: boolean) =>
    setPlayer((state) => {
      state.buffering = buffering;
    });
  const waiting = () => player.playing && player.buffering;

  const toggle = () => {
    if (!props.src) {
      if (!props.loading) props.onLoad?.();
      return;
    }
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  };

  const applySpeed = (element: HTMLVideoElement, speed: number) => {
    element.defaultPlaybackRate = speed;
    element.playbackRate = speed;
  };
  const cycleSpeed = () => {
    const index = PLAYBACK_SPEEDS.indexOf(player.speed);
    const next = PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length] ?? 1;
    setPlayer((state) => {
      state.speed = next;
    });
    if (video) applySpeed(video, next);
  };
  const speedValue = () => format.number(player.speed);

  const toggleSound = () => {
    if (video) video.muted = !video.muted;
  };
  const toggleFullScreen = () => {
    if (!frame) return;
    if (frame.matches(":popover-open")) frame.hidePopover();
    else frame.showPopover();
  };
  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    frame?.hidePopover();
  };
  onCleanup(() => window.removeEventListener("keydown", onEscape));

  return (
    <div
      ref={frame}
      class="media-generation-player"
      data-playing={player.playing ? "" : undefined}
      aria-busy={waiting() || props.loading ? "true" : undefined}
      popover={props.fullControls ? "manual" : undefined}
      onToggle={(event) => {
        const open = event.newState === "open";
        if (open) window.addEventListener("keydown", onEscape);
        else window.removeEventListener("keydown", onEscape);
        setPlayer((state) => {
          state.fullScreen = open;
        });
      }}
    >
      <Show when={props.src}>
        {(url) => (
          <video
            ref={(element) => {
              video = element;
              applySpeed(element, player.speed);
              props.ref?.(element);
            }}
            crossorigin={mediaCrossOrigin(url())}
            src={url()}
            playsinline
            preload={props.preload ?? "metadata"}
            autoplay={props.autoplay}
            aria-label={props.label}
            onPlay={() => {
              setPlaying(true);
              props.onPlay?.();
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => setBuffering(false)}
            onCanPlay={() => setBuffering(false)}
            onVolumeChange={(event) => {
              const { muted } = event.currentTarget;
              setPlayer((state) => {
                state.muted = muted;
              });
            }}
            onTimeUpdate={(event) => {
              const time = event.currentTarget.currentTime;
              setPlayer((state) => {
                state.time = time;
              });
            }}
            onLoadedMetadata={(event) => {
              applySpeed(event.currentTarget, player.speed);
              const { duration } = event.currentTarget;
              setPlayer((state) => {
                if (Number.isFinite(duration)) state.duration = duration;
              });
              props.onMetadata?.(event.currentTarget);
            }}
            onError={() => {
              setBuffering(false);
              props.onError?.();
            }}
          >
            <track kind="captions" />
          </video>
        )}
      </Show>
      <Show when={!player.playing}>
        <Button
          variant="ghost"
          type="button"
          class="media-generation-play"
          aria-label={t("chat.video.play")}
          aria-busy={props.loading ? "true" : undefined}
          disabled={props.loading}
          onClick={toggle}
        >
          <Show when={props.loading} fallback={<Play aria-hidden="true" />}>
            <Spinner />
          </Show>
        </Button>
      </Show>
      <Show when={waiting()}>
        <span class="media-generation-wait">
          <Spinner label={t("common.loading")} />
        </span>
      </Show>
      <div class="media-generation-bar">
        <Button
          variant="ghost"
          size="icon-sm"
          type="button"
          aria-label={player.playing ? t("chat.video.pause") : t("chat.video.play")}
          disabled={props.loading}
          onClick={toggle}
        >
          {player.playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <SeekSlider
          class="media-generation-seek"
          label={t("chat.video.position")}
          value={elapsed()}
          maxValue={length()}
          step={SEEK_STEP_SECONDS}
          disabled={!props.src || player.duration <= 0}
          formatValue={(seconds) =>
            t("chat.voice.positionValue", { elapsed: clock(seconds), duration: clock(length()) })
          }
          onChange={(seconds) =>
            setPlayer((state) => {
              state.dragged = seconds;
            })
          }
          onChangeEnd={(seconds) => {
            setPlayer((state) => {
              state.dragged = null;
              state.time = seconds;
            });
            if (video) video.currentTime = seconds;
          }}
        >
          <span
            class="media-generation-seek-fill"
            style={{ "--media-generation-seek": `${length() > 0 ? (elapsed() / length()) * 100 : 0}%` }}
            aria-hidden="true"
          />
        </SeekSlider>
        <span class="media-generation-time" aria-hidden="true">
          {t("chat.video.time", { elapsed: clock(elapsed()), duration: clock(length()) })}
        </span>
        <Button
          variant="ghost"
          size="xs"
          type="button"
          class="media-generation-speed"
          aria-label={t("chat.voice.speedLabel", { speed: speedValue() })}
          title={t("chat.voice.speed")}
          disabled={!props.src}
          onClick={cycleSpeed}
        >
          {t("chat.voice.speedValue", { speed: speedValue() })}
        </Button>
        <Show when={props.fullControls}>
          <Button
            variant="ghost"
            size="icon-sm"
            type="button"
            aria-label={player.muted ? t("chat.video.unmute") : t("chat.video.mute")}
            aria-pressed={player.muted ? "true" : "false"}
            disabled={!props.src}
            onClick={toggleSound}
          >
            {player.muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            type="button"
            aria-label={player.fullScreen ? t("chat.visual.exitFullScreen") : t("chat.visual.fullScreen")}
            disabled={!props.src}
            onClick={toggleFullScreen}
          >
            {player.fullScreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
          </Button>
        </Show>
        <Show when={props.onDownload}>
          {(download) => (
            <Button
              variant="ghost"
              size="icon-sm"
              type="button"
              aria-label={t("attachment.download", { name: props.label })}
              onClick={() => download()()}
            >
              <Download aria-hidden="true" />
            </Button>
          )}
        </Show>
        {props.children}
      </div>
    </div>
  );
}
