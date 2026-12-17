import { sourceTextValues } from "@openbot/i18n";
import { type MeetAction, meetLine } from "@openbot/team-client/meet-transcript";
import {
  ArrowDown,
  AudioLines,
  Badge,
  Button,
  ChevronRight,
  CopyButton,
  IconButton,
  RefreshCw,
  Spinner,
  Split,
} from "@openbot/ui";
import type { AgentMessage, MeetTranscriptModel } from "@openbot/ui/data";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, Show, untrack } from "solid-js";

function MeetState(props: { call: MeetTranscriptModel }) {
  const { t } = useText();
  const status = createMemo(() => {
    const call = props.call;
    const spoken = call.lines.length;
    switch (call.phase) {
      case "partial":
        return { label: t("chat.meet.partial"), variant: "secondary" } as const;
      case "joining":
        return { label: t("chat.meet.joining"), variant: "info-light" } as const;
      case "live":
        return { label: t("chat.meet.live"), variant: "success-light" } as const;
      case "ended":
        return {
          label: spoken ? t("chat.steps.saved") : t("chat.marker.status.completed"),
          variant: "info-light",
        } as const;
      case "failed":
        if (
          call.notice &&
          (sourceTextValues(call.notice, "status.agent.meetDeclined") ||
            sourceTextValues(call.notice, "status.agent.meetAdmitTimeout"))
        )
          return { label: t("chat.meet.notAdmitted"), variant: "warning-light" } as const;
        return {
          label: spoken ? t("chat.marker.status.interrupted") : t("chat.marker.status.failed"),
          variant: "warning-light",
        } as const;
      case "leaving":
        return { label: t("chat.meet.leaving"), variant: "secondary" } as const;
    }
  });
  return (
    <Badge variant={status().variant}>
      <Show when={props.call.phase === "joining" || props.call.phase === "leaving"}>
        <Spinner size="sm" />
      </Show>
      {status().label}
    </Badge>
  );
}

export function MeetTranscript(props: { call: MeetTranscriptModel; time: string; onOpen: () => void }) {
  const { t, sourceText } = useText();
  const summary = () => {
    const call = props.call;
    if (call.phase === "live" && call.progress) return sourceText(call.progress);
    if (call.phase !== "joining") return props.time;
    if (!call.progress) return call.guest ?? props.time;
    const guest = sourceTextValues(call.progress, "status.agent.meetStepAdmit")?.guest;
    return guest ? t("chat.meet.admit", { guest }) : sourceText(call.progress);
  };
  return (
    <Button class="meet-transcript-card" type="button" variant="outline" onClick={props.onOpen}>
      <span class="meet-symbol">
        <AudioLines aria-hidden="true" />
      </span>
      <span class="meet-details">
        <span class="meet-title">{t("chat.meet.transcript")}</span>
        <span class="meet-summary">
          <span aria-live="polite">{summary()}</span>
          <Show when={props.call.lines.length > 0 && !props.call.progress}>
            <span aria-hidden="true">·</span>
            <span>{t("chat.meet.lines", { count: props.call.lines.length })}</span>
          </Show>
        </span>
        <MeetState call={props.call} />
      </span>
      <ChevronRight class="meet-open" aria-hidden="true" />
    </Button>
  );
}

export function MeetTranscriptPanel(props: {
  call: MeetTranscriptModel | undefined;
  modelControl?: JSX.Element;
  onOpenThread?: ((id: string) => void) | undefined;
  openingThread?: boolean;
  canRetry?: boolean;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  loadingLatest?: boolean | undefined;
  onLoadLatest?: (() => Promise<void>) | undefined;
  onControl?: ((action: MeetAction) => void) | undefined;
  pending?: MeetAction | undefined;
  error?: string | undefined;
  resizer: JSX.Element;
}) {
  const { t, format, sourceText } = useText();
  const lines = () => props.call?.lines ?? [];
  const phase = () => props.call?.phase;
  const connected = () => phase() === "live" || phase() === "joining";
  const reconnect = () => props.onControl?.("reconnect");
  const clock = (line: AgentMessage) =>
    line.createdAt
      ? format.date(new Date(line.createdAt), {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hourCycle: "h23",
        })
      : line.time;
  const transcript = createMemo(() =>
    lines().map((line) => {
      const entry = meetLine(line.itemType, line.body, props.call?.guest);
      const reply = line.itemType === "call-status";
      return {
        id: line.id,
        createdAt: line.createdAt,
        time: clock(line),
        speaker: entry.speaker ?? (reply ? t("chat.meet.openbot") : t("chat.meet.unknownSpeaker")),
        text: entry.notice ? sourceText(entry.text) : entry.text,
        reply,
      };
    }),
  );
  const text = createMemo(() =>
    transcript()
      .map((line) => `[${line.time}] ${line.speaker} — ${line.text}`)
      .join("\n"),
  );
  let list: HTMLOListElement | undefined;
  const [following, setFollowing] = createSignal(true);
  function latest() {
    if (list) list.scrollTop = list.scrollHeight;
    setFollowing(true);
  }
  createEffect(
    () => ({ first: props.call?.ids[0], last: lines().at(-1)?.id, live: props.call?.phase === "live" }),
    (state, previous) => {
      if (!list) return;
      if (!previous || (state.first !== previous.first && state.last !== previous.last)) {
        if (!state.live && state.last) {
          list.scrollTop = 0;
          setFollowing(false);
          return;
        }
        latest();
      } else if (untrack(following) && state.last !== previous?.last) latest();
    },
  );
  return (
    <aside
      id="meet-transcript-panel"
      class="browser-panel meet-transcript-panel"
      aria-label={t("chat.meet.transcript")}
    >
      {props.resizer}
      <div class="meet-panel-tools">
        <Show when={props.call}>{(call) => <MeetState call={call()} />}</Show>
        <span>{t("chat.meet.lines", { count: lines().length })}</span>
        <div class="meet-panel-actions">
          {props.modelControl}
          <CopyButton
            iconOnly
            label={t("chat.meet.copy")}
            disabled={!lines().length || props.loading || props.failed || props.call?.partial || phase() === "partial"}
            value={text()}
          />
          <Show when={props.call?.id && props.onControl && phase() !== "leaving" && phase() !== "partial"}>
            <Show
              when={connected()}
              fallback={
                <Button type="button" size="sm" variant="outline" disabled={!!props.pending} onClick={reconnect}>
                  <Show when={props.pending === "reconnect"} fallback={<RefreshCw aria-hidden="true" />}>
                    <Spinner size="sm" />
                  </Show>
                  {t("chat.meet.reconnect")}
                </Button>
              }
            >
              <Show when={phase() === "live"}>
                <IconButton
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  label={t("chat.meet.reconnect")}
                  disabled={!!props.pending}
                  onClick={reconnect}
                >
                  <Show when={props.pending === "reconnect"} fallback={<RefreshCw aria-hidden="true" />}>
                    <Spinner size="sm" />
                  </Show>
                </IconButton>
              </Show>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={!!props.pending}
                onClick={() => props.onControl?.("leave")}
              >
                <Show when={props.pending === "leave"}>
                  <Spinner size="sm" />
                </Show>
                {phase() === "joining" ? t("common.cancel") : t("chat.meet.leave")}
              </Button>
            </Show>
          </Show>
        </div>
      </div>
      <Show
        when={
          props.call?.taskId &&
          (props.onOpenThread ||
            (props.canRetry && props.onControl && phase() === "live" && props.call.interrupted?.length))
        }
      >
        <div class="meet-work">
          <Show when={props.onOpenThread && props.call?.taskId}>
            {(id) => (
              <Button
                type="button"
                variant="ghost"
                class="meet-thread-entry"
                aria-busy={props.openingThread ? "true" : undefined}
                disabled={props.openingThread}
                onClick={() => props.onOpenThread?.(id())}
              >
                <span class="meet-thread-symbol">
                  <Split aria-hidden="true" />
                </span>
                <span class="meet-thread-details">{t("chat.meet.thread")}</span>
                <Show when={props.openingThread} fallback={<ChevronRight class="meet-open" aria-hidden="true" />}>
                  <Spinner size="sm" />
                </Show>
              </Button>
            )}
          </Show>
          <Show when={props.canRetry && props.onControl && phase() === "live"}>
            <For each={props.call?.interrupted} keyed={(item) => item.id}>
              {(item) => (
                <div class="meet-interrupted">
                  <span>{t("chat.meet.interruptedRequest", { text: item().text })}</span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={!!props.pending}
                    onClick={() => props.onControl?.(`retry ${item().id}`)}
                  >
                    {t("common.retry")}
                  </Button>
                </div>
              )}
            </For>
          </Show>
        </div>
      </Show>
      <Show when={phase() === "live" && props.call?.modelFallback}>
        <div class="meet-panel-notice" role="status">
          {t("status.agent.meetModelFallback")}
        </div>
      </Show>
      <Show when={props.error}>
        {(error) => (
          <div class="meet-panel-notice" role="alert">
            {error()}
          </div>
        )}
      </Show>
      <Show when={phase() === "partial" && props.onLoadLatest}>
        {(load) => (
          <div class="meet-panel-notice">
            <Button variant="ghost" size="xs" disabled={props.loadingLatest} onClick={() => void load()()}>
              <Show when={props.loadingLatest}>
                <Spinner size="sm" />
              </Show>
              {t("chat.meet.loadFull")}
            </Button>
          </div>
        )}
      </Show>
      <Show when={props.loading}>
        <div class="meet-panel-notice">{t("chat.history.loadingOlder")}</div>
      </Show>
      <Show when={props.failed}>
        <div class="meet-panel-notice">
          {t("chat.history.olderFailed")}{" "}
          <Button variant="ghost" size="xs" onClick={props.retry}>
            {t("common.retry")}
          </Button>
        </div>
      </Show>
      <Show when={props.call?.progress ?? props.call?.notice}>
        {(notice) => (
          <div class="meet-panel-notice" role="status">
            {sourceText(notice())}
          </div>
        )}
      </Show>
      <ol
        class="meet-transcript-lines"
        aria-live="polite"
        aria-relevant="additions"
        ref={list}
        onScroll={(event) => {
          const el = event.currentTarget;
          setFollowing(el.scrollHeight - el.scrollTop - el.clientHeight < 24);
        }}
      >
        <For each={transcript()} keyed={(line) => line.id}>
          {(line) => (
            <li data-chat-search-message={line().id} class={{ "meet-reply": line().reply }}>
              <time datetime={line().createdAt}>{line().time}</time>
              <div>
                <strong class="meet-speaker" dir="auto">
                  {line().speaker}
                </strong>
                <span dir="auto">{line().text}</span>
              </div>
            </li>
          )}
        </For>
      </ol>
      <Show when={!following() && props.call?.phase === "live"}>
        <Button type="button" class="meet-latest" size="sm" variant="outline" onClick={latest}>
          <ArrowDown aria-hidden="true" />
          {t("chat.newMessages.scrollToLatest")}
        </Button>
      </Show>
    </aside>
  );
}
