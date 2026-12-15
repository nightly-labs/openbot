import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  LOCAL_SERVER_ID,
  type ScreenAskRect,
  type ScreenAskReplies,
  type ScreenAskSnapshot,
  screenAskPanel,
} from "@openbot/contracts/ipc";
import { IconButton, Maximize2, Pencil, Scan, X } from "@openbot/ui";
import { type AgentDockChatVoice, AgentDockComposer } from "@openbot/ui/features/agent-dock/AgentDockChat";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { AgentSearchSelect } from "@openbot/ui/features/agents/AgentSearchSelect";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, flush, onCleanup, onSettled, Show } from "solid-js";
import { deviceSendShortcut } from "../../send-shortcut-preference";
import { createAgentDockVoice } from "../agent-dock/agent-dock-voice";
import { ScreenAskConversation } from "./ScreenAskConversation";
import { createScreenMarkup, ScreenEditor } from "./ScreenEditor";
import { ScreenSelection } from "./ScreenSelection";
import { markShortcutWelcomeSeen, needsShortcutWelcome } from "./ScreenShortcutWelcome";
import { screenAskPort, sendScreenQuestion } from "./screen-ask-port";
import { selectedImage, selectionPixels, showScreenImage } from "./screen-image";
import { paintMarks, type ScreenMark } from "./screen-markup";

type Preview = Pick<ScreenAskSnapshot, "cursor" | "workArea"> & Awaited<ReturnType<typeof showScreenImage>>;

interface QuestionState {
  agentId: string;
  draft: string;
  selection: ScreenAskRect | null;
  dragging: boolean;
  focus: number;
  sending: boolean;
  error: string | null;
  height: number;
  thumbnail: string;
  pending: { id: string; text: string }[];
}

export function ScreenAskSurface() {
  const { t, errorMessage } = useText();
  const port = screenAskPort();
  let canvas!: HTMLCanvasElement;
  let overlay!: HTMLCanvasElement;
  const [welcome, setWelcome] = createSignal(false);
  const [editing, setEditing] = createSignal(false);
  const markup = createScreenMarkup();
  let sending = false;
  let changedAgent = false;
  let retry: { key: string; id: string; marks: readonly ScreenMark[] } | undefined;
  const [preview, setPreview] = createSignal<Preview | null>(null);
  const [workspace, setWorkspace] = createSignal<ScreenAskSnapshot["workspace"]>();
  const [replies, setReplies] = createSignal<ScreenAskReplies>();
  const [chatting, setChatting] = createSignal(false);
  const [state, setState] = createStore<QuestionState>({
    agentId: "",
    draft: "",
    selection: null,
    dragging: false,
    focus: 0,
    sending: false,
    error: null,
    height: 56,
    thumbnail: "",
    pending: [],
  });
  const agent = createMemo(() => workspace()?.agents.find((item) => item.id === state.agentId));
  const voice = createAgentDockVoice(() => workspace()?.serverId ?? "");
  const blocked = () => state.sending || voice.phase !== "idle";
  const close = () => window.close();
  const focus = () =>
    setState((s) => {
      s.focus++;
    });
  const setDraft = (value: string) =>
    setState((s) => {
      s.draft = value;
    });
  const showError = (message: string) =>
    setState((s) => {
      s.error = message;
    });

  const area = createMemo(() => {
    const image = preview();
    if (image && state.selection) return selectionPixels(canvas, state.selection, image.view);
  });
  createEffect(
    () => preview() && markup.marks(),
    (marks) => {
      if (!marks?.length) {
        overlay.width = 0;
        return;
      }
      overlay.width = canvas.width;
      overlay.height = canvas.height;
      const drawing = overlay.getContext("2d");
      if (drawing) paintMarks(drawing, { x: 0, y: 0, width: canvas.width, height: canvas.height }, marks);
    },
  );

  function finishEditing() {
    setEditing(false);
    focus();
  }

  function select(selection: ScreenAskRect | null, prompt = true) {
    setWelcome(false);
    setEditing(false);
    setState((s) => {
      s.selection = selection;
      s.error = null;
      if (prompt) s.focus++;
    });
  }

  createEffect(
    () => {
      const current = workspace();
      if (!current || !preview() || state.sending) return;
      return {
        serverId: current.serverId,
        agentId: state.agentId,
        text: state.draft.slice(0, INPUT_LIMITS.messageText),
      };
    },
    (draft) => {
      if (draft) void port.screenAsk.rememberDraft(draft).catch(() => undefined);
    },
  );

  async function load() {
    const { workspace, png, cursor, workArea, draft } = await port.screenAsk.takeSnapshot();
    const { view, targets } = await showScreenImage(canvas, png);
    setState((s) => {
      s.agentId = workspace.agentId;
      s.draft = draft ?? "";
    });
    const firstUse = workspace.shortcut !== null && needsShortcutWelcome();
    setWelcome(firstUse);
    setWorkspace(workspace);
    setPreview({ cursor, workArea, view, targets });
    flush();
    await port.screenAsk.ready();
    if (firstUse) markShortcutWelcomeSeen();
  }

  onSettled(() => {
    const unsubscribe = port.screenAsk.onReplies((update) => {
      if (update.messageId !== replies()?.messageId) return;
      setReplies(update);
      setState((s) => {
        s.pending = s.pending.filter((row) => !update.messages.some((item) => item.id === row.id));
      });
    });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || sending) return;
      if (document.querySelector(".ui-action-menu, .mention-picker")) return;
      if (voice.phase !== "idle") voice.onCancel();
      else if (editing()) finishEditing();
      else close();
    };
    window.addEventListener("keydown", onKey);
    void load().catch(close);
    return () => {
      unsubscribe();
      window.removeEventListener("keydown", onKey);
    };
  });

  async function openChat(agentId = state.agentId) {
    const serverId = workspace()?.serverId;
    if (!serverId) return;
    try {
      if (chatting() && agentId === state.agentId) await port.screenAsk.openMainChat();
      else await port.openChatWindow({ agentId, serverId });
      close();
    } catch (error) {
      showError(errorMessage(error, t("error.backend.windowUnavailable")));
    }
  }

  async function submit(value: string) {
    const text = value.trim();
    const serverId = workspace()?.serverId;
    const { agentId, selection } = state;
    if (sending || !serverId || !agentId || !text || !selection) return;
    sending = true;
    setState((s) => {
      s.error = null;
      s.sending = true;
    });
    const image = preview();
    const key = JSON.stringify([agentId, text, image ? selection : null]);
    const marks = markup.marks();
    const previousId = retry?.key === key && retry.marks === marks ? retry.id : undefined;
    retry = { key, id: previousId ?? crypto.randomUUID(), marks };
    try {
      if (image) await port.screenAsk.setSending(true);
      const crop = image ? await selectedImage(canvas, selection, image.view, marks) : undefined;
      const messageId = await sendScreenQuestion(
        port.agent,
        { agentId, serverId, text, clientMessageId: retry.id },
        crop && { blob: crop.blob, retry: Boolean(previousId) },
      );
      retry = undefined;
      const delivered = replies()?.messages.some((message) => message.id === messageId);
      setState((s) => {
        s.draft = "";
        if (!delivered) s.pending.push({ id: messageId, text });
        if (crop) s.thumbnail = crop.thumbnail;
      });
      if (crop) {
        canvas.width = 0;
        setPreview(null);
        setEditing(false);
        markup.clear();
        setReplies({ serverId, agentId, messageId, messages: [], state: "working", wait: null });
        flush();
        try {
          await port.screenAsk.showChat({
            serverId,
            agentId,
            messageId,
            selection: { ...selection },
          });
        } catch {
          await openChat();
        }
        setChatting(true);
      }
    } catch (error) {
      if (image) await port.screenAsk.setSending(false).catch(() => undefined);
      showError(errorMessage(error, t("chat.errorStatus.send")));
    } finally {
      sending = false;
      setState((s) => {
        s.sending = false;
        s.focus++;
      });
    }
  }

  const microphone: AgentDockChatVoice = {
    get phase() {
      return voice.phase;
    },
    get levels() {
      return voice.levels;
    },
    get elapsedSeconds() {
      return voice.elapsedSeconds;
    },
    get liveText() {
      return voice.liveText;
    },
    get modelProgress() {
      return voice.modelProgress;
    },
    get blocked() {
      return state.sending;
    },
    onStart: () =>
      voice.onStart({
        seatKey: state.agentId,
        draft: () => state.draft,
        setDraft,
        send: (text) => void submit(text),
        showError,
        focus,
      }),
    onCancel: voice.onCancel,
    onFinish: voice.onFinish,
    onSend: voice.onSend,
  };
  const measure = new ResizeObserver(([entry]) => {
    if (!entry || !preview() || editing()) return;
    const height = Math.ceil(entry.borderBoxSize[0]?.blockSize ?? entry.target.getBoundingClientRect().height);
    if (height > 0)
      setState((s) => {
        s.height = height;
      });
  });
  onCleanup(() => measure.disconnect());
  const placement = () => {
    const image = preview();
    if (!image || !state.selection) return;
    const { workArea } = image;
    const barWidth = workspace()?.serverId === LOCAL_SERVER_ID ? 544 : 608;
    if (editing()) {
      const width = Math.min(workArea.width - 24, Math.max(barWidth + 16, Math.min(960, (area()?.width ?? 0) + 32)));
      const left = workArea.x + Math.round((workArea.width - width) / 2);
      const top = workArea.y + workArea.height / 2;
      return { top: `${top}px`, left: `${left}px`, width: `${width}px`, "max-height": `${workArea.height - 24}px` };
    }
    const panel = screenAskPanel(workArea, state.selection, { width: barWidth, height: state.height });
    return { top: `${panel.y}px`, left: `${panel.x}px`, width: `${panel.width}px` };
  };
  const placeholder = () =>
    chatting() ? t("composer.placeholder.message", { name: agent()?.name ?? "" }) : t("agent.screenAsk.question");
  const subtitle = () => {
    if (state.sending) return t("common.sending");
    const status = replies()?.state;
    if (status === "queued") return t("chat.marker.status.queued");
    if (status === "failed") return t("chat.marker.status.failed");
    if (status === "unavailable") return t("chat.messageUnavailable");
    if (status === "working") return t("agent.dock.working");
    return workspace()?.serverName;
  };
  return (
    <>
      <canvas ref={canvas} hidden={!preview()} inert class="screen-ask-image" />
      <canvas ref={overlay} hidden={!preview() || !markup.marks().length} inert class="screen-ask-image" />
      <Show when={editing()}>
        <div class="screen-editor-scrim" />
      </Show>
      <Show when={!editing() && preview()}>
        {(image) => (
          <ScreenSelection
            welcome={welcome()}
            onDismissWelcome={() => setWelcome(false)}
            view={image().view}
            targets={image().targets}
            cursor={image().cursor}
            agent={agent()}
            workArea={image().workArea}
            selection={state.selection}
            disabled={blocked()}
            onSelect={select}
            onDrag={(dragging) =>
              setState((s) => {
                s.dragging = dragging;
              })
            }
            onClose={close}
          />
        )}
      </Show>
      <Show when={state.selection && workspace()}>
        {(source) => (
          <section
            ref={(element) => measure.observe(element)}
            class="screen-ask-panel"
            aria-label={t("agent.screenAsk.title")}
            data-chat={chatting() ? "" : undefined}
            data-editing={editing() ? "" : undefined}
            data-hidden={state.dragging || (!preview() && !chatting()) ? "" : undefined}
            style={placement()}
          >
            <Show when={editing() && area()}>
              {(crop) => (
                <ScreenEditor
                  source={canvas}
                  area={crop()}
                  markup={markup}
                  disabled={blocked()}
                  onDone={finishEditing}
                />
              )}
            </Show>
            <Show when={chatting()}>
              <header class="screen-ask-header">
                <AgentAvatar agent={agent()} class="agent-dock-chat-avatar" motion="idle" />
                <div class="agent-dock-chat-title">
                  <strong>{agent()?.name}</strong>
                  <span title={source().serverName}>{subtitle()}</span>
                </div>
                <IconButton label={t("conversation.header.mainChat")} variant="ghost" onClick={() => void openChat()}>
                  <Maximize2 aria-hidden="true" />
                </IconButton>
                <IconButton label={t("common.close")} variant="ghost" disabled={state.sending} onClick={close}>
                  <X aria-hidden="true" />
                </IconButton>
              </header>
            </Show>
            <Show when={replies()}>
              {(chat) => (
                <ScreenAskConversation
                  replies={chat()}
                  agents={source().agents}
                  pending={state.pending}
                  thumbnail={state.thumbnail}
                  onOpenChat={(id) => void openChat(id)}
                />
              )}
            </Show>
            <Show when={state.error}>
              {(error) => (
                <p role="alert" class="agent-dock-error">
                  {error()}
                </p>
              )}
            </Show>
            <div class="screen-ask-compose">
              <Show when={!chatting()}>
                <div
                  class="screen-ask-agent"
                  title={source().serverName}
                  inert={blocked()}
                  onFocusIn={(event) => {
                    if (!changedAgent || !event.currentTarget.contains(event.target)) return;
                    changedAgent = false;
                    focus();
                  }}
                >
                  <AgentSearchSelect
                    agents={source().agents}
                    agentId={state.agentId}
                    caption={source().serverId === LOCAL_SERVER_ID ? undefined : source().serverName}
                    label={t("agent.dock.changeChat")}
                    onChange={(agentId) => {
                      changedAgent = true;
                      setState((s) => {
                        s.agentId = agentId;
                        s.focus++;
                      });
                    }}
                  />
                </div>
              </Show>
              <AgentDockComposer
                actions={
                  <Show when={!chatting()}>
                    <Show when={!editing()}>
                      <IconButton
                        type="button"
                        label={t("agent.screenAsk.markup")}
                        tooltip={t("agent.screenAsk.markup")}
                        variant="ghost"
                        disabled={blocked()}
                        onClick={() => setEditing(true)}
                      >
                        <Pencil aria-hidden="true" />
                      </IconButton>
                    </Show>
                    <IconButton
                      type="button"
                      label={t("agent.screenAsk.reselect")}
                      tooltip={t("agent.screenAsk.reselect")}
                      variant="ghost"
                      disabled={blocked()}
                      onClick={() => select(null)}
                    >
                      <Scan aria-hidden="true" />
                    </IconButton>
                  </Show>
                }
                chatId={state.agentId}
                agents={source().agents}
                draft={state.draft}
                placeholder={placeholder()}
                focusRequest={state.focus}
                sendShortcut={deviceSendShortcut()}
                sending={state.sending}
                disabled={state.sending}
                voice={microphone}
                onDraftChange={setDraft}
                onSend={() => void submit(state.draft)}
              />
              <Show when={!chatting()}>
                <IconButton label={t("common.close")} variant="ghost" disabled={state.sending} onClick={close}>
                  <X aria-hidden="true" />
                </IconButton>
              </Show>
            </div>
          </section>
        )}
      </Show>
    </>
  );
}
