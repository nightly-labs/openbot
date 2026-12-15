import { agentSteersTurns } from "@openbot/contracts/agent-providers";
import {
  BROWSER_DOCK_LIMITS,
  BROWSER_ELEMENT_NOTE_LIMITS,
  type BrowserDockAction,
  type BrowserDockAgent,
  type BrowserDockIsland,
  type BrowserDockMcpServer,
  type BrowserDockNote,
  type BrowserDockPresentation,
  type BrowserDockSkill,
  type BrowserTab,
  isBrowserDockIsland,
  queueHoldWorker,
  routineRunsTurn,
} from "@openbot/contracts/ipc";
import { BROWSER_USER_CONTROL_CAPABILITY } from "@openbot/contracts/team-protocol/browser-user-control-v1";
import type { ComposerAgent, ComposerMcpServer, ComposerSkill } from "@openbot/ui/data";
import { BrowserDock, type BrowserIslandContent } from "@openbot/ui/features/browser/BrowserDock";
import { browserActionLabel } from "@openbot/ui/features/browser/browser-action-labels";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, Show, snapshot, untrack } from "solid-js";
import { deviceSendShortcut } from "../../send-shortcut-preference";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { browserElementNotesMessage } from "./browser-element-notes-message";
import { browserSecretVault } from "./browser-secret-vault";
import { conversationPort } from "./conversation-port";
import { conversationRuntime } from "./conversation-runtime";
import { type BrowserThreadTarget, useConversationViewScope } from "./conversation-scope";
import type { ComposerContextHold } from "./stores/composer-actions";

export function BrowserDockAdapter(adapterProps: { tab: BrowserTab | undefined; overlay: boolean }) {
  const {
    props,
    currentDraft,
    currentTarget,
    currentComposerError,
    clearSubmittedDraft,
    updateCurrentDraft,
    submitComposer,
    submitComposerWithContext,
    changeBrowserElementNotes,
    takeBrowserElementNotes,
    browserThread,
    closeBrowserFullView,
    agentReady,
    composerFocusRequest,
    installedSkills,
    mcpServers,
    presentedQueueDeliveries,
    editingDeliveryId,
    editQueuedMessage,
    cancelQueuedMessageEdit,
    reorderPresentedQueue,
    browserControlForTab,
    respondToBrowserTakeover,
    takeBrowserControl,
    releaseBrowserControl,
    localSignIn,
    openExternalMessageUrl,
  } = useConversationViewScope();
  const { t } = useText();
  const control = () => (adapterProps.tab ? browserControlForTab(adapterProps.tab) : undefined);
  const inMainChat = () => browserThread() === undefined;
  const turnWorking = () => browserThread()?.working() ?? Boolean(props.activeTurnId);
  const working = () => turnWorking() || control()?.phase === "acting";
  const dockText = () => browserThread()?.text() ?? currentDraft().text;
  const setDockText = (text: string) => {
    const thread = browserThread();
    if (thread) thread.setText(text);
    else updateCurrentDraft({ text });
  };
  const dockEditingId = () => (inMainChat() ? editingDeliveryId() : null);
  const stopTurn = () => {
    const thread = browserThread();
    if (thread?.working()) thread.stop();
    else props.onStop();
  };
  const [handoffPending, setHandoffPending] = createSignal(false);
  const [dismissedReplies, setDismissedReplies] = createSignal<ReadonlySet<string>>(new Set());
  const [openedAfter, setOpenedAfter] = createSignal<ReadonlyMap<string, string | null>>(new Map());
  createEffect(
    () => ({ agentId: props.agent?.id, loaded: props.loaded }),
    ({ agentId, loaded }) => {
      if (!agentId || !loaded || untrack(openedAfter).has(agentId)) return;
      const last = untrack(() => props.messages.at(-1)?.id) ?? null;
      setOpenedAfter((markers) => new Map(markers).set(agentId, last));
    },
  );

  const takeover = () => {
    const request = props.browserTakeover;
    return request && request.tabId === adapterProps.tab?.id ? request : undefined;
  };
  const [answered, setAnswered] = createSignal<ReadonlySet<string>>(new Set());
  const [attempt, setAttempt] = createSignal(0);
  const question = createMemo(() => {
    const prompt = props.prompt;
    if (!prompt || prompt.agentId !== props.agent?.id || prompt.questions.length === 0) return undefined;
    if (answered().has(promptCardKey(prompt))) return undefined;
    const [first] = prompt.questions;
    const fromField =
      inMainChat() && prompt.questions.length === 1 && first && first.options === null && !first.isSecret;
    const card: BrowserIslandContent = {
      kind: "prompt",
      requestId: prompt.requestId,
      questions: prompt.questions,
      attempt: attempt(),
    };
    const inDock =
      !fromField &&
      !props.promptUiBlock &&
      prompt.questions.every((entry) => !entry.isSecret) &&
      isBrowserDockIsland(card);
    return { prompt, first: fromField ? first : undefined, card: inDock ? card : undefined };
  });
  const approval = createMemo(() => {
    const current = props.approval;
    if (!current || current.agentId !== props.agent?.id) return undefined;
    if (answered().has(approvalCardKey(current))) return undefined;
    const card: BrowserIslandContent = { kind: "approval", approval: current, attempt: attempt() };
    return isBrowserDockIsland(card) ? card : undefined;
  });
  const reply = createMemo(() => {
    if (!inMainChat()) return undefined;
    const agentId = props.agent?.id;
    const marker = agentId ? openedAfter().get(agentId) : undefined;
    if (marker === undefined) return undefined;
    const messages = props.messages;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (!message || message.id === marker) return undefined;
      if (message.author !== "agent") return undefined;
      if (message.streaming || message.itemType === "commentary") continue;
      if ((message.kind ?? "text") !== "text" || !message.body.trim()) continue;
      return dismissedReplies().has(message.id) ? undefined : message;
    }
    return undefined;
  });

  const island = createMemo((): BrowserIslandContent | null => {
    const request = takeover();
    if (request?.secret) return { kind: "secret", request };
    if (request) return { kind: "activity", control: "request" };
    if (adapterProps.tab?.userControl) return { kind: "activity", control: "user" };
    const approvalCard = approval();
    if (approvalCard) return approvalCard;
    const asked = question();
    if (asked?.card) return asked.card;
    if (asked) {
      const id = `prompt:${asked.prompt.requestId}`;
      const body = asked.prompt.questions.map((entry) => entry.question).join("\n\n");
      return dismissedReplies().has(id)
        ? null
        : { kind: "reply", id, body, question: true, answerInChat: asked.first === undefined };
    }
    const session = control();
    if (session?.phase === "acting") {
      return { kind: "activity", control: "agent", label: t(browserActionLabel(session)) };
    }
    if (working()) {
      return {
        kind: "activity",
        control: "agent",
        label: (inMainChat() && props.activityDetail) || t("chat.activity.workingOnIt"),
      };
    }
    const answer = reply();
    return answer ? { kind: "reply", id: answer.id, body: answer.body } : null;
  });

  const handoffAction = (): (() => Promise<void>) | undefined => {
    const tab = adapterProps.tab;
    const content = island();
    if (!tab || content?.kind !== "activity") return undefined;
    if (content.control === "request") {
      if (localSignIn.needsDesktopForTakeover()) return undefined;
      if (takeover()?.reason === "sign-in-blocked" && localSignIn.canStart(tab)) return undefined;
      return async () => void (await respondToBrowserTakeover("complete"));
    }
    if (content.control === "user") return () => releaseBrowserControl(tab.id);
    if (!serverSupportsCapability(props.server, BROWSER_USER_CONTROL_CAPABILITY)) return undefined;
    return () => takeBrowserControl(tab.id);
  };

  const deliveries = () => (inMainChat() ? presentedQueueDeliveries() : []);
  const canSteer = () =>
    inMainChat() && Boolean(props.activeTurnId) && !routineRunsTurn(props.queue?.deliveries, props.activeTurnId);
  const hold = () => {
    const current = props.queue?.hold;
    return current && queueHoldWorker(current) !== props.agent?.id ? current : null;
  };
  const dismissReply = (id: string) => setDismissedReplies((ids) => new Set(ids).add(id));
  const elementNotes = () => adapterProps.tab?.elementNotes?.notes ?? [];
  const dockNotes = createMemo((): BrowserDockNote[] =>
    elementNotes()
      .slice(0, BROWSER_ELEMENT_NOTE_LIMITS.notes)
      .map((note) => ({ id: note.id, text: note.text.slice(0, BROWSER_ELEMENT_NOTE_LIMITS.text) })),
  );
  const [heldReason, setHeldReason] = createSignal<string | null>(null);
  const heldContext = createMemo(
    () =>
      `${props.agent?.id ?? ""}\n${dockText()}\n${elementNotes()
        .map((note) => note.id)
        .join("\n")}`,
  );
  const [staleComposerError, setStaleComposerError] = createSignal<string | null>(null);
  createEffect(heldContext, () => {
    setHeldReason(null);
    setStaleComposerError(untrack(currentComposerError));
  });
  const freshComposerError = () => {
    const error = currentComposerError();
    return error === staleComposerError() ? null : error;
  };
  const dockError = () => (heldReason() ?? freshComposerError())?.slice(0, BROWSER_DOCK_LIMITS.error) || null;
  const holdText = (hold: ComposerContextHold): string => {
    switch (hold) {
      case "uploading":
        return t("browser.dock.held.uploading");
      case "upload-failed":
        return t("browser.dock.held.uploadFailed");
      case "voice":
        return t("browser.dock.held.voice");
      case "agent":
        return t("browser.dock.held.agent", { name: props.agent?.name ?? "" });
      case "key":
        return t("browser.dock.held.key");
      case "sending":
        return t("browser.dock.held.sending");
      case "too-long":
        return t("error.agent.messageTooLong");
    }
  };
  const changeNote = (kind: "open" | "remove", noteId: string) => {
    const tab = adapterProps.tab;
    if (tab) void changeBrowserElementNotes({ tabId: tab.id, kind, noteId });
  };

  async function handoff(action: () => Promise<void>) {
    if (handoffPending()) return;
    setHandoffPending(true);
    try {
      await action();
    } finally {
      setHandoffPending(false);
    }
  }

  const onHandoff = createMemo(() => {
    const action = handoffAction();
    return action ? () => void handoff(action) : undefined;
  });

  const [threadSending, setThreadSending] = createSignal(false);
  function sendToThread(thread: BrowserThreadTarget, context: string, onSent: () => void): void {
    const held = !agentReady() ? "agent" : threadSending() ? "sending" : thread.fits(context) ? undefined : "too-long";
    if (held) {
      setHeldReason(holdText(held));
      return;
    }
    setThreadSending(true);
    void thread
      .send(context)
      .then((sent) => {
        if (sent) onSent();
        else setHeldReason(holdText("sending"));
      })
      .catch(() => setHeldReason(holdText("sending")))
      .finally(() => setThreadSending(false));
  }

  function send(text: string) {
    setHeldReason(null);
    const tab = adapterProps.tab;
    const notes = elementNotes();
    const asked = question();
    const thread = browserThread();
    const editing = dockEditingId();
    if (tab && notes.length > 0 && !asked?.first) {
      const tabId = tab.id;
      const takeNotes = () => void takeBrowserElementNotes(tabId);
      const context = browserElementNotesMessage(t, tabId, notes);
      if (thread) {
        sendToThread(thread, context, takeNotes);
        return;
      }
      const hold = (reason: ComposerContextHold) => setHeldReason(holdText(reason));
      if (submitComposerWithContext(context, takeNotes, hold)) return;
    }
    if (notes.length > 0 && !text.trim() && !editing) {
      setHeldReason(t("browser.dock.held.question"));
      return;
    }
    if (asked?.first && !editing) {
      const answer = text.trim();
      if (!answer) return;
      const target = currentTarget();
      const draft = currentDraft();
      const prompt = asked.prompt;
      void props.onAnswerPrompt({ [asked.first.id]: [answer] }).then((done) => {
        if (!done) return;
        presentResolution(prompt);
        if (target) clearSubmittedDraft(target, { ...draft, attachments: [] });
      });
      return;
    }
    if (thread) {
      if (text.trim()) sendToThread(thread, "", () => undefined);
      return;
    }
    void submitComposer();
  }

  async function answerPrompt(requestId: string | number, answers: Record<string, string[]>): Promise<boolean> {
    const asked = question();
    if (asked?.card?.kind !== "prompt" || String(asked.prompt.requestId) !== String(requestId)) return false;
    const prompt = asked.prompt;
    const done = await sendAnswer(promptCardKey(prompt), () => props.onAnswerPrompt(answers));
    if (done) presentResolution(prompt);
    return done;
  }

  async function respondApproval(requestId: string | number, decision: "accept" | "decline"): Promise<boolean> {
    const current = approval();
    if (current?.kind !== "approval" || String(current.approval.requestId) !== String(requestId)) return false;
    const key = approvalCardKey(current.approval);
    const done = await sendAnswer(key, () => props.onRespondToApproval(decision));
    if (done) forgetAnswered(key);
    return done;
  }

  function presentResolution(prompt: NonNullable<typeof props.prompt>) {
    props.onPromptResolutionPresented?.(prompt.agentId, prompt.turnId, prompt.requestId);
  }

  function forgetAnswered(key: string) {
    setAnswered((keys) => {
      const next = new Set(keys);
      next.delete(key);
      return next;
    });
  }

  async function sendAnswer(key: string, respond: () => Promise<boolean>): Promise<boolean> {
    setAnswered((keys) => new Set(keys).add(key));
    let done = false;
    try {
      done = await respond();
      return done;
    } finally {
      if (!done) {
        forgetAnswered(key);
        setAttempt((value) => value + 1);
      }
    }
  }

  let overlayText: string | undefined;
  let draftText = untrack(dockText);
  let draftRevision = 0;
  const presentation = createMemo((): BrowserDockPresentation | null => {
    const agent = props.agent;
    if (!adapterProps.overlay || !adapterProps.tab || !agent) return null;
    const text = dockText();
    if (text !== draftText) {
      draftText = text;
      if (text !== overlayText) draftRevision += 1;
      overlayText = undefined;
    }
    return snapshot({
      agent: dockAgent(agent),
      agents: props.agents.map(dockAgent),
      skills: installedSkills()
        .filter((skill) => skill.problem === undefined)
        .slice(0, BROWSER_DOCK_LIMITS.skills)
        .map(dockSkill),
      mcpServers: mcpServers().map(dockMcpServer),
      notes: dockNotes(),
      draft: { text, revision: draftRevision },
      focusRequest: composerFocusRequest(),
      sendShortcut: deviceSendShortcut(props.platform),
      working: working(),
      deliveries: deliveries().slice(0, BROWSER_DOCK_LIMITS.deliveries),
      hold: hold(),
      editingDeliveryId: dockEditingId() ?? null,
      canSteer: canSteer(),
      steerSupported: agentSteersTurns(agent, props.modelOptions),
      canRunAsTask: inMainChat() && Boolean(props.threads?.onRunQueuedMessage),
      island: dockIsland(island()),
      handoffPending: handoffPending(),
      canHandoff: Boolean(onHandoff()),
      error: dockError(),
    });
  });
  const [overlayShown, setOverlayShown] = createSignal(false);

  const publish = (value: BrowserDockPresentation | null) =>
    void conversationPort()
      .browserDock.publishPresentation(value)
      .catch(() => undefined);
  createEffect(
    () => ({ overlay: adapterProps.overlay, value: presentation() }),
    ({ overlay, value }) => {
      if (overlay) publish(value);
    },
  );

  function act(action: BrowserDockAction) {
    switch (action.type) {
      case "value-change":
        overlayText = action.text;
        setDockText(action.text);
        return;
      case "send":
        send(action.text);
        return;
      case "stop":
        stopTurn();
        return;
      case "steer":
        props.onSteerQueuedMessage(action.deliveryId);
        return;
      case "run-as-task":
        props.threads?.onRunQueuedMessage?.(action.deliveryId);
        return;
      case "cancel":
        props.onCancelQueuedMessage(action.deliveryId);
        return;
      case "edit": {
        const delivery = deliveries().find((entry) => entry.id === action.deliveryId);
        if (delivery) void editQueuedMessage(delivery);
        return;
      }
      case "cancel-edit":
        void cancelQueuedMessageEdit();
        return;
      case "reorder":
        reorderPresentedQueue(action.deliveryIds);
        return;
      case "handoff":
        onHandoff()?.();
        return;
      case "dismiss-reply":
        dismissReply(action.id);
        return;
      case "open-note":
        changeNote("open", action.id);
        return;
      case "remove-note":
        changeNote("remove", action.id);
        return;
      case "answer-prompt":
        void answerPrompt(action.requestId, action.answers);
        return;
      case "respond-approval":
        void respondApproval(action.requestId, action.decision);
        return;
      case "open-chat":
        closeBrowserFullView();
        return;
      case "select-agent":
        props.onSelectAgent(action.agentId);
        return;
      case "open-link":
        void openExternalMessageUrl(action.url);
        return;
    }
  }

  createEffect(
    () => adapterProps.overlay,
    (overlay) => {
      if (!overlay) return;
      const stopAction = conversationPort().browserDock.onAction(act);
      const stopShown = conversationPort().browserDock.onShown(setOverlayShown);
      return () => {
        stopAction();
        stopShown();
        setOverlayShown(false);
        publish(null);
      };
    },
  );

  return (
    <Show when={!overlayShown() && props.agent}>
      {(agent) => {
        const shownAt = untrack(composerFocusRequest);
        return (
          <BrowserDock
            agent={agent()}
            agents={props.agents}
            skills={installedSkills()}
            mcpServers={mcpServers()}
            value={dockText()}
            focusRequest={composerFocusRequest() > shownAt ? composerFocusRequest() : undefined}
            sendShortcut={deviceSendShortcut(props.platform)}
            working={working()}
            deliveries={deliveries()}
            hold={hold()}
            editingDeliveryId={dockEditingId()}
            canSteer={canSteer()}
            island={island()}
            handoffPending={handoffPending()}
            onValueChange={setDockText}
            onSend={send}
            onStop={stopTurn}
            onSteer={agentSteersTurns(agent(), props.modelOptions) ? props.onSteerQueuedMessage : undefined}
            onRunAsTask={inMainChat() ? props.threads?.onRunQueuedMessage : undefined}
            onCancel={props.onCancelQueuedMessage}
            onEdit={(delivery) => void editQueuedMessage(delivery)}
            onCancelEdit={() => void cancelQueuedMessageEdit()}
            onReorder={reorderPresentedQueue}
            onHandoff={onHandoff()}
            vault={browserSecretVault(props.server)}
            onRespondSecret={(input) => conversationRuntime(props).agent.respondToBrowserSecret(input)}
            onAnswerPrompt={answerPrompt}
            onRespondApproval={respondApproval}
            media={props.mediaApproval}
            onDismissReply={dismissReply}
            notes={dockNotes()}
            error={dockError()}
            onOpenNote={(id) => changeNote("open", id)}
            onRemoveNote={(id) => changeNote("remove", id)}
            onOpenChat={closeBrowserFullView}
            onSelectAgent={props.onSelectAgent}
            onOpenLink={(url) => void openExternalMessageUrl(url)}
          />
        );
      }}
    </Show>
  );
}

function promptCardKey(prompt: { agentId: string; turnId: string; requestId: string | number }): string {
  return JSON.stringify(["prompt", prompt.agentId, prompt.turnId, String(prompt.requestId)]);
}

function approvalCardKey(approval: { agentId: string; requestId: string | number }): string {
  return JSON.stringify(["approval", approval.agentId, String(approval.requestId)]);
}

function dockIsland(island: BrowserDockIsland | null): BrowserDockIsland | null {
  if (island?.kind === "activity" && island.control === "agent")
    return { ...island, label: island.label.slice(0, BROWSER_DOCK_LIMITS.label) };
  if (island?.kind === "reply") return { ...island, body: island.body.slice(0, BROWSER_DOCK_LIMITS.replyBody) };
  return island;
}

function dockAgent(agent: ComposerAgent): BrowserDockAgent {
  return {
    id: agent.id,
    name: agent.name,
    title: agent.title,
    description: agent.description,
    avatarSeed: agent.avatarSeed,
    avatarHue: agent.avatarHue,
    avatarUrl: agent.avatarUrl,
  };
}

function dockSkill(skill: ComposerSkill): BrowserDockSkill {
  return {
    skillId: skill.skillId,
    slug: skill.slug,
    name: skill.name,
    state: skill.state,
    ...(skill.enabled === undefined ? {} : { enabled: skill.enabled }),
    ...(skill.origin === undefined ? {} : { origin: skill.origin }),
    ...(skill.description === undefined ? {} : { description: skill.description }),
  };
}

function dockMcpServer(server: ComposerMcpServer): BrowserDockMcpServer {
  return {
    id: server.id,
    name: server.name,
    enabled: server.enabled,
    transport: server.transport,
    command: server.command,
    args: [...server.args],
    url: server.url,
  };
}
