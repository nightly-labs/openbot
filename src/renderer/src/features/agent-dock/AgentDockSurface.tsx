import { chatVisualItemType } from "@openbot/contracts/chat-visual";
import type {
  AgentApproval,
  AgentDockAction,
  AgentDockApproval,
  AgentDockChannel,
  AgentDockExtent,
  AgentDockPresentation,
  AgentDockSeatRef as AgentDockSeatContract,
  AgentRuntimeApproval,
} from "@openbot/contracts/ipc";
import { AGENT_DOCK_LIMITS, LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import type { AgentMessage } from "@openbot/ui/data";
import {
  AgentDock,
  type AgentDockChatAnswers,
  type AgentDockChatModel,
  type AgentDockFiles,
  type AgentDockSeat,
  type AgentDockSeatRef,
  type AgentDockShapeRect,
  type AgentDockChannel as AgentDockUiChannel,
  agentDockBody,
  agentDockSeatKey,
} from "@openbot/ui/features/agent-dock/AgentDock";
import { DRAFT_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, onSettled, Show } from "solid-js";
import { currentDevicePlatform } from "../../send-shortcut-preference";
import { windowExtent, windowShape } from "../../window-shape";
import { importPastedFiles } from "../conversation/stores/composer-actions";
import { openScreenAsk } from "../screen-ask/screen-ask-preference";
import {
  AGENT_DOCK_STRIP_FEEL,
  AGENT_DOCK_STRIP_REST,
  AGENT_DOCK_STRIP_WIDTH,
  AgentDockEdgeStrip,
} from "./AgentDockEdgeStrip";
import { agentDockPort } from "./agent-dock-port";
import { createAgentDockVoice } from "./agent-dock-voice";

const TUCK_DELAY_MS = 900;
const EDGE_STRIP = 4;
const SHAPED_WINDOW = currentDevicePlatform() === "linux" || currentDevicePlatform() === "win32";
const FITTED_WINDOW = currentDevicePlatform() === "darwin";
const POINTER_ZONE_WHILE_MOVING = currentDevicePlatform() === "win32";
const WIDEN_WAIT_MS = 250;
const EXTENT_SETTLE_MS = 700;
const EXTENT_SLACK = 4;
const EXTENT_SIDES = ["inward", "above", "below"] as const;

function extentChange(
  current: AgentDockExtent | null | undefined,
  next: AgentDockExtent | null,
): "keep" | "grow" | "shrink" {
  if (current === undefined) return "grow";
  if (current === null) return next === null ? "keep" : "shrink";
  if (next === null || EXTENT_SIDES.some((side) => next[side] > current[side])) return "grow";
  return EXTENT_SIDES.every((side) => current[side] - next[side] <= EXTENT_SLACK) ? "keep" : "shrink";
}

function grownExtent(current: AgentDockExtent | null | undefined, next: AgentDockExtent | null) {
  if (!current || !next) return next;
  return {
    inward: Math.max(current.inward, next.inward),
    above: Math.max(current.above, next.above),
    below: Math.max(current.below, next.below),
  };
}

function nextGrowth(): Promise<void> {
  return new Promise((resolve) => {
    let width = window.innerWidth;
    let height = window.innerHeight;
    const done = () => {
      window.removeEventListener("resize", resized);
      clearTimeout(timer);
      resolve();
    };
    const resized = () => {
      const grew = window.innerWidth > width || window.innerHeight > height;
      width = window.innerWidth;
      height = window.innerHeight;
      if (grew) done();
    };
    const timer = setTimeout(done, WIDEN_WAIT_MS);
    window.addEventListener("resize", resized);
  });
}

export function AgentDockSurface() {
  const { t, errorMessage } = useText();
  const [presentation, setPresentation] = createSignal<AgentDockPresentation | null>(null);
  const [closeRequest, setCloseRequest] = createSignal(0);
  const [threadError, setThreadError] = createSignal<{ agentId: string; message: string } | null>(null);
  const [screenChat, setScreenChat] = createSignal<AgentDockSeatRef | null>(null);
  const [blurRequest, setBlurRequest] = createSignal(0);
  const [tucked, setTuckedSignal] = createSignal(false);
  let isTucked = false;
  let tuckMoving = false;
  const setTucked = (value: boolean) => {
    if (isTucked === value) return;
    isTucked = value;
    tuckMoving = true;
    setTuckedSignal(value);
    syncShape();
  };
  let received = false;
  let chatOpen = false;
  let pointerIn = false;
  let menuWanted = false;
  let widening: Promise<void> | null = null;
  let dragging = false;
  let shelfShown = false;
  let autoHide = false;
  let edgeStrip = false;
  let near = false;
  let tuckTimer: ReturnType<typeof setTimeout> | undefined;
  let sent: { interactive: boolean; keyboard: boolean } | null = null;
  let dockShape: readonly AgentDockShapeRect[] | null = null;
  let sentShape = "";
  let sentExtent: AgentDockExtent | null | undefined;
  let shrinkTimer: ReturnType<typeof setTimeout> | undefined;
  let failed: { seatKey: string; taskId: string | undefined; text: string; clientMessageId: string } | null = null;

  const apply = (next: AgentDockPresentation | null) => {
    received = true;
    setPresentation(next);
  };

  const perform = (action: AgentDockAction) => agentDockPort().agentDock.performAction(action);

  const menuOpen = () => document.querySelector(".ui-action-menu") !== null;
  const inUse = () => pointerIn || near || chatOpen || dragging || shelfShown || menuOpen();
  const stopTuckTimer = () => {
    clearTimeout(tuckTimer);
    tuckTimer = undefined;
  };

  const updateTuck = () => {
    if (!autoHide || inUse()) {
      stopTuckTimer();
      setTucked(false);
      return;
    }
    if (isTucked || tuckTimer !== undefined) return;
    tuckTimer = setTimeout(() => {
      tuckTimer = undefined;
      if (autoHide && !inUse()) setTucked(true);
    }, TUCK_DELAY_MS);
  };
  createEffect(
    () => presentation()?.autoHide ?? false,
    (value) => {
      autoHide = value;
      updateTuck();
      syncShape();
    },
  );
  createEffect(
    () => presentation()?.edgeStrip ?? false,
    (value) => {
      edgeStrip = value;
      syncShape();
    },
  );
  const stripOn = () => (presentation()?.autoHide ?? false) && (presentation()?.edgeStrip ?? false);
  const asks = createMemo(() => (presentation()?.seats ?? []).some((seat) => seat.state?.kind === "waiting"));

  function tuckedStrip(body: DOMRect | undefined, reach: number): AgentDockShapeRect {
    const width = body ? AGENT_DOCK_STRIP_WIDTH + reach : EDGE_STRIP;
    const x = presentation()?.edge === "left" ? 0 : window.innerWidth - width;
    if (!body) {
      return {
        x,
        y: window.innerHeight / 2 - AGENT_DOCK_LIMITS.inputExtent,
        width,
        height: AGENT_DOCK_LIMITS.inputExtent * 2,
      };
    }
    return {
      x,
      y: Math.round(body.top + (body.height * (1 - AGENT_DOCK_STRIP_REST)) / 2) - reach,
      width,
      height: Math.round(body.height * AGENT_DOCK_STRIP_REST) + reach * 2,
    };
  }

  const fitted = () => sentExtent !== undefined && sentExtent !== null;
  const stopShrink = () => {
    clearTimeout(shrinkTimer);
    shrinkTimer = undefined;
  };

  function syncExtent(settled = false) {
    const withStrip = isTucked || stripOn();
    const body = withStrip && edgeStrip ? agentDockBody()?.getBoundingClientRect() : undefined;
    if (menuOpen()) menuWanted = false;
    const extent =
      dockShape === null || chatOpen || menuWanted || menuOpen() || (pointerIn && !fitted())
        ? null
        : windowExtent(
            withStrip ? [...dockShape, tuckedStrip(body, AGENT_DOCK_STRIP_FEEL)] : dockShape,
            presentation()?.edge ?? "right",
          );
    const change = extentChange(sentExtent, extent);
    if (change === "keep") return stopShrink();
    if (change === "shrink" && !settled) {
      shrinkTimer ??= setTimeout(() => {
        shrinkTimer = undefined;
        syncExtent(true);
      }, EXTENT_SETTLE_MS);
      return;
    }
    stopShrink();
    const next = change === "grow" ? grownExtent(sentExtent, extent) : extent;
    if (next === null && fitted()) {
      const resized = nextGrowth();
      widening = resized;
      void resized.then(() => {
        if (widening === resized) widening = null;
      });
    }
    sentExtent = next;
    void agentDockPort()
      .agentDock.setExtent(next)
      .catch(() => undefined);
  }

  function syncShape() {
    if (FITTED_WINDOW) syncExtent();
    if (!SHAPED_WINDOW) return;
    const whole = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
    const parts = dockShape === null || menuOpen() ? [whole] : [...dockShape];
    if (isTucked) {
      const body = edgeStrip ? agentDockBody()?.getBoundingClientRect() : undefined;
      parts.push(tuckedStrip(body, 0));
    }
    const shape = POINTER_ZONE_WHILE_MOVING && dockShape === null && !menuOpen() ? [] : windowShape(parts);
    const key = JSON.stringify(shape);
    if (key === sentShape) return;
    sentShape = key;
    void agentDockPort()
      .agentDock.setInputRegion(shape)
      .catch(() => undefined);
  }

  const sync = () => {
    updateTuck();
    if (FITTED_WINDOW) syncExtent();
    const next = { interactive: pointerIn, keyboard: chatOpen || menuOpen() };
    if (next.interactive === sent?.interactive && next.keyboard === sent.keyboard) return;
    sent = next;
    void agentDockPort()
      .agentDock.setInteractive(next)
      .catch(() => undefined);
  };

  onSettled(() => {
    const unsubscribe = agentDockPort().agentDock.onPresentation(apply);
    const stopCloseChat = agentDockPort().agentDock.onCloseChat(() => setCloseRequest((value) => value + 1));
    const stopScreenChat = agentDockPort().agentDock.onScreenChat((question) => {
      if (presentation()?.serverId === question.serverId) setScreenChat({ kind: "agent", id: question.agentId });
    });
    void agentDockPort()
      .agentDock.getPresentation()
      .then((value) => {
        if (!received) apply(value);
      })
      .catch(() => undefined);

    const onPointer = (event: MouseEvent) => {
      if (isTucked && !edgeStrip && atEdge(event)) {
        stopTuckTimer();
        setTucked(false);
      }
      const target = event.target;
      pointerIn =
        target instanceof Element &&
        target !== document.documentElement &&
        target !== document.body &&
        target.id !== "root";
      if (event.type === "mousemove" && !pointerIn) menuWanted = false;
      sync();
    };
    const onLeave = () => {
      pointerIn = false;
      menuWanted = false;
      sync();
    };
    const onContextMenu = (event: MouseEvent) => {
      const target = event.target;
      if (!FITTED_WINDOW || !event.isTrusted || !(target instanceof Element)) return;
      if (fitted()) {
        menuWanted = true;
        syncExtent();
      }
      const resized = widening;
      if (!resized) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const before = agentDockBody()?.getBoundingClientRect();
      void resized.then(() => {
        if (!target.isConnected) return;
        const after = agentDockBody()?.getBoundingClientRect();
        target.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            button: event.button,
            buttons: event.buttons,
            screenX: event.screenX,
            screenY: event.screenY,
            clientX: event.clientX + (before && after ? after.left - before.left : 0),
            clientY: event.clientY + (before && after ? after.top - before.top : 0),
            ctrlKey: event.ctrlKey,
            shiftKey: event.shiftKey,
            altKey: event.altKey,
            metaKey: event.metaKey,
          }),
        );
      });
    };
    const onBlur = () => setBlurRequest((value) => value + 1);
    const menus = new MutationObserver(() => {
      sync();
      syncShape();
    });
    menus.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role"] });
    document.addEventListener("mouseover", onPointer);
    document.addEventListener("mousemove", onPointer);
    document.documentElement.addEventListener("mouseleave", onLeave);
    window.addEventListener("contextmenu", onContextMenu, true);
    window.addEventListener("blur", onBlur);
    return () => {
      unsubscribe();
      stopCloseChat();
      stopScreenChat();
      menus.disconnect();
      document.removeEventListener("mouseover", onPointer);
      document.removeEventListener("mousemove", onPointer);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("contextmenu", onContextMenu, true);
      window.removeEventListener("blur", onBlur);
      stopTuckTimer();
      stopShrink();
    };
  });

  const atEdge = (event: MouseEvent) =>
    presentation()?.edge === "left" ? event.clientX < EDGE_STRIP : event.clientX >= window.innerWidth - EDGE_STRIP;

  const seats = createMemo((): AgentDockSeat[] => {
    const dock = presentation();
    const shown = (dock?.seats ?? []).map(
      (seat): AgentDockSeat =>
        seat.kind === "agent"
          ? {
              kind: "agent",
              agent: seat.agent,
              mood: seat.mood,
              state: seat.state ?? undefined,
              temporary: seat.temporary,
            }
          : {
              kind: "channel",
              channel: uiChannel(seat.channel),
              state: seat.state ?? undefined,
              temporary: seat.temporary,
            },
    );
    const request = screenChat();
    const visitor = request && dock?.available.find((agent) => agent.id === request.id);
    if (visitor) shown.push({ kind: "agent", agent: visitor, mood: "idle", state: undefined, temporary: true });
    return shown;
  });
  const availableChannels = createMemo(() => (presentation()?.availableChannels ?? []).map(uiChannel));
  const chats = createMemo(() => {
    const bySeat = new Map<string, AgentDockChatModel>();
    const dock = presentation();
    if (!dock) return bySeat;
    for (const chat of dock.chats) {
      const request = (type: "archive-thread" | "request-delete-thread", threadId: string) => {
        setThreadError(null);
        void perform({ type, serverId: dock.serverId, agentId: chat.seat.id, threadId }).catch((error: unknown) => {
          const label =
            type === "archive-thread"
              ? t("conversation.threads.error.archive")
              : t("conversation.threads.error.delete");
          setThreadError({ agentId: chat.seat.id, message: errorMessage(error, label) });
        });
      };
      const messages = chat.messages.map(
        (message): AgentMessage => ({
          id: message.id,
          author: message.author,
          ...(message.senderAgentId ? { senderAgentId: message.senderAgentId } : {}),
          ...(message.senderMember ? { senderMember: message.senderMember } : {}),
          kind: message.kind,
          body: message.body,
          time: "",
          attachments: message.attachments,
          ...(message.visual ? { itemType: chatVisualItemType() } : {}),
        }),
      );
      bySeat.set(agentDockSeatKey(chat.seat), {
        thread: chat.thread ?? null,
        threadError: threadError()?.agentId === chat.seat.id ? threadError()?.message : undefined,
        threads: chat.threads
          ? {
              activeId: chat.threads.activeId,
              threads: chat.threads.threads.map((thread) => ({ ...thread, kind: "side" as const })),
              onArchive: chat.threads.canArchive ? (id) => request("archive-thread", id) : undefined,
              onDelete: chat.threads.canDelete ? (id) => request("request-delete-thread", id) : undefined,
            }
          : null,
        messages,
        working: chat.working,
        wait: chat.wait,
        approval: chat.approval ? { approval: shownApproval(chat.approval), attempt: chat.approval.attempt } : null,
        prompt: chat.prompt,
        takeover: chat.takeover,
        usageLimit: chat.usageLimit,
      });
    }
    return bySeat;
  });
  const agents = createMemo(() => [...(presentation()?.agents ?? [])]);
  const results = createMemo(() => [...(presentation()?.results ?? [])]);
  const chat = (seat: AgentDockSeatRef): AgentDockChatModel =>
    chats().get(agentDockSeatKey(seat)) ?? {
      messages: [],
      working: false,
      wait: null,
      approval: null,
      prompt: null,
      takeover: null,
      usageLimit: null,
    };
  const filesFor = (server: string): AgentDockFiles => ({
    accepts: (seat) =>
      presentation()?.chats.find((chat) => agentDockSeatKey(chat.seat) === agentDockSeatKey(seat))?.files !== false,
    import: (picked, attached) =>
      importPastedFiles(
        picked,
        () => attached,
        (data) => agentDockPort().agent.importAttachmentData(data, server),
      ),
    discard: (attachments) => {
      for (const attachment of attachments)
        void agentDockPort()
          .agent.discardDraftAttachment(attachment.id, server)
          .catch(() => undefined);
    },
  });
  const answersFor = (server: string): AgentDockChatAnswers => ({
    approval: async (approval, decision) => {
      await perform({
        type: "respond-approval",
        serverId: server,
        agentId: approval.agentId,
        requestId: approval.requestId,
        decision,
      });
      return true;
    },
    prompt: async (prompt, answers) => {
      await perform({
        type: "answer-prompt",
        serverId: server,
        agentId: prompt.agentId,
        threadId: prompt.threadId,
        requestId: prompt.requestId,
        answers,
      });
      return true;
    },
    takeover: async ({ request }, decision) => {
      await perform({
        type: "respond-takeover",
        serverId: server,
        agentId: request.agentId,
        threadId: request.threadId,
        requestId: request.requestId,
        decision,
      });
      return true;
    },
    takeoverDone: ({ request }) => server === LOCAL_SERVER_ID || request.reason !== "sign-in-blocked",
    openTakeover: ({ request }) =>
      void perform({
        type: "open-browser-takeover",
        serverId: server,
        agentId: request.agentId,
        tabId: request.tabId,
      }).catch(() => undefined),
    secret: (_takeover, input) => agentDockPort().agent.respondToBrowserSecret(input, server),
    usageLimitSend: async (limit, option, remember) => {
      await perform({
        type: "usage-limit-send",
        serverId: server,
        agentId: limit.agentId,
        optionKey: option.key,
        remember,
      });
      await new Promise<never>(() => undefined);
    },
    usageLimitWait: (limit) =>
      void perform({ type: "usage-limit-wait", serverId: server, agentId: limit.agentId }).catch(() => undefined),
  });

  const serverId = createMemo(() => presentation()?.serverId ?? null);
  const askScreen = () => {
    const server = serverId();
    if (server && presentation()?.canAskScreen) return (agentId: string) => openScreenAsk(server, agentId);
  };
  const voice = createAgentDockVoice(() => serverId() ?? "local");
  createEffect(serverId, () => {
    setScreenChat(null);
    chatOpen = false;
    shelfShown = false;
    dragging = false;
    sync();
  });

  return (
    <Show when={serverId()} keyed>
      {(server) => (
        <>
          <AgentDock
            seats={seats()}
            available={presentation()?.available.filter((agent) => agent.id !== screenChat()?.id) ?? []}
            availableChannels={availableChannels()}
            chat={chat}
            closeRequest={closeRequest()}
            openRequest={screenChat()}
            blurRequest={blurRequest()}
            voice={voice}
            side={presentation()?.edge ?? "right"}
            tucked={tucked()}
            onShapeChange={
              SHAPED_WINDOW || FITTED_WINDOW
                ? (parts) => {
                    const keepRestShape = FITTED_WINDOW && tuckMoving && stripOn() && dockShape !== null;
                    if (parts === null && keepRestShape) return;
                    if (parts !== null) tuckMoving = false;
                    dockShape = parts;
                    syncShape();
                  }
                : undefined
            }
            onDrag={(phase) => {
              dragging = phase !== "end";
              updateTuck();
              void agentDockPort()
                .agentDock.drag(phase)
                .catch(() => undefined);
            }}
            onOpenChange={(seat) => {
              setThreadError(null);
              if (seat?.kind !== "agent" || seat.id !== screenChat()?.id) setScreenChat(null);
              chatOpen = seat !== null;
              sync();
              void perform({ type: "open-chat", serverId: server, seat: seat && contractSeat(seat) }).catch(
                () => undefined,
              );
            }}
            onAdd={(seat) =>
              void perform({ type: "add", serverId: server, seat: contractSeat(seat) }).catch(() => undefined)
            }
            onRemove={(seat) =>
              void perform({ type: "remove", serverId: server, seat: contractSeat(seat) }).catch(() => undefined)
            }
            onMove={async (seat, before) => {
              await perform({
                type: "move",
                serverId: server,
                seat: contractSeat(seat),
                before: before ? contractSeat(before) : null,
              });
            }}
            files={filesFor(server)}
            onSend={async (seat, text, attachmentDraftIds) => {
              const seatKey = agentDockSeatKey(seat);
              const shown = presentation()?.chats.find((chat) => agentDockSeatKey(chat.seat) === seatKey);
              const draft = seat.kind === "agent" && shown?.threads?.activeId === DRAFT_THREAD_ID;
              const taskId = draft ? DRAFT_THREAD_ID : shown?.thread?.taskId;
              const clientMessageId =
                failed && failed.seatKey === seatKey && failed.taskId === taskId && failed.text === text
                  ? failed.clientMessageId
                  : crypto.randomUUID();
              const files = attachmentDraftIds.length > 0 ? { attachmentDraftIds } : {};
              try {
                await perform(
                  draft
                    ? { type: "start-thread", serverId: server, agentId: seat.id, text, ...files, clientMessageId }
                    : {
                        type: "send",
                        serverId: server,
                        seat: contractSeat(seat),
                        ...(taskId ? { taskId } : {}),
                        text,
                        ...files,
                        clientMessageId,
                      },
                );
                failed = null;
                return { messageId: clientMessageId };
              } catch (error) {
                failed = { seatKey, taskId, text, clientMessageId };
                return {
                  error: errorMessage(error, t(draft ? "conversation.threads.error.start" : "chat.errorStatus.send")),
                };
              }
            }}
            onOpenInMain={(seat) =>
              void perform(
                seat.kind === "channel"
                  ? { type: "open-channel", serverId: server, channelId: seat.id }
                  : { type: "open-agent", serverId: server, agentId: seat.id },
              ).catch(() => undefined)
            }
            onAskScreen={askScreen()}
            onOpenWindow={(agentId) =>
              void perform({ type: "open-window", serverId: server, agentId }).catch(() => undefined)
            }
            onOpenThread={(seat, threadId) =>
              void perform({ type: "open-thread", serverId: server, agentId: seat.id, threadId }).catch(() => undefined)
            }
            onNewThread={(seat) =>
              void perform({ type: "new-thread", serverId: server, agentId: seat.id }).catch(() => undefined)
            }
            answers={answersFor(server)}
            agents={agents()}
            onSelectAgent={(agentId) =>
              void perform({ type: "open-agent", serverId: server, agentId }).catch(() => undefined)
            }
            onOpenLink={(url) => void perform({ type: "open-link", url }).catch(() => undefined)}
            onOpenSettings={() => void perform({ type: "open-settings" }).catch(() => undefined)}
            onHide={() => void perform({ type: "hide" }).catch(() => undefined)}
            results={results()}
            onShelfChange={(shown) => {
              shelfShown = shown;
              sync();
            }}
          />
          <Show when={stripOn()}>
            <AgentDockEdgeStrip
              side={presentation()?.edge ?? "right"}
              shown={tucked()}
              asks={asks()}
              onNearChange={(value) => {
                near = value;
                sync();
              }}
              onShow={() => {
                stopTuckTimer();
                setTucked(false);
              }}
            />
          </Show>
        </>
      )}
    </Show>
  );
}

function uiChannel(channel: AgentDockChannel): AgentDockUiChannel {
  return { ...channel, members: channel.members.map((agentId) => ({ agentId })) };
}

function contractSeat(seat: AgentDockSeatRef): AgentDockSeatContract {
  return seat.kind === "channel" ? { kind: "channel", id: seat.id } : { kind: "agent", id: seat.id };
}

function shownApproval(current: AgentDockApproval): AgentApproval {
  if (!current.cut) return current.approval;
  const cut: AgentRuntimeApproval = { ...current.approval, truncated: true };
  return cut;
}
