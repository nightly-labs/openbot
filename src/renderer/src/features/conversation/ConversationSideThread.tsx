import { canPreviewAttachment, LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { classifyFailure } from "@openbot/telemetry";
import { Input } from "@openbot/ui";
import type { AgentMessage } from "@openbot/ui/data";
import { contextUsageView } from "@openbot/ui/features/conversation/ContextUsage";
import { AgentThreadView } from "@openbot/ui/features/conversation/threads/AgentThreadView";
import type { AgentThreadBranchSource } from "@openbot/ui/features/conversation/threads/BranchDivider";
import { TaskAnswerCard } from "@openbot/ui/features/tasks/TaskPanel";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createProjection, createSignal, onSettled, Show, untrack } from "solid-js";
import { useShowAcpNotes } from "../../acp-notes-preference";
import { actionToast } from "../../action-toast";
import { useShowAgentSteps } from "../../agent-steps-preference";
import { toAgentMessages } from "../../app-message-projection";
import { threadAwaitingReplies } from "../../awaiting-replies";
import { useChatBubbleStyle } from "../../chat-bubble-style-preference";
import { useCompactMessageActions } from "../../compact-message-actions-preference";
import { usePlatform } from "../../platform";
import { deviceQuoteShortcut } from "../../send-shortcut-preference";
import { remoteAgentError } from "../agents/agent-error-text";
import { useRemoteChatContent } from "../servers/remote-chat-content";
import { useThreadVisualReplyCard } from "./ChatVisualReply";
import { latestVisibleAgentMessageId } from "./conversation-read-state";
import { conversationRuntime } from "./conversation-runtime";
import { useConversationViewScope } from "./conversation-scope";
import type { SideThread } from "./conversation-types";
import { useThreadDashboardPageCard } from "./DashboardPageChatCard";
import { useThreadMarketplaceSuggestionCard } from "./MarketplaceSuggestionChatCard";
import { useThreadMcpSignInCard } from "./McpSignInChatCard";
import { useMessageBackdropAction } from "./message-backdrop";
import { useThreadNearPaymentCard } from "./NearPaymentThreadCard";
import { classicThreadRows, naturalThreadRows } from "./narration-rows";
import { nearWalletApi, useNearPaymentApproval } from "./near-payment-approval";
import { threadReadingPlaces } from "./reading-places";
import { useThreadSettingLinkCard } from "./SettingLinkChatCard";
import { createThreadQuestionCard } from "./ThreadQuestionCard";
import { createTurnSteps } from "./turn-steps";
import { createTurnStreamHold } from "./turn-stream-hold";
import { useTurnTrace } from "./turn-trace";

export function ConversationSideThread(props: { threadId: string; resizer: JSX.Element }) {
  const {
    props: view,
    openExternalMessageUrl,
    openFileFromThread,
    previewAttachment,
    attachmentAction,
    attachmentDownloads,
    imageCopies,
    openThreadFile,
    installedSkills,
    installedSkillsLoadFailed,
    mcpServers,
    taggableBrowserTabs,
    taggableThreads,
    openTaggedReference,
    threadComposer,
    threadQueue,
    threadVoice,
    besideFocusRequest,
    movePanelThreadToChat,
    copyMessage,
    copiedMessageId,
    branchThread,
    messagePins,
    changeMarkerActions,
    openWaitingAgent,
    shownSubagentId,
    toggleSubagentPanel,
  } = useConversationViewScope();
  const remoteChatContent = useRemoteChatContent();
  const backdropAction = useMessageBackdropAction(conversationRuntime(view));
  const threadBackgroundWorkSince = (taskId: string | undefined) =>
    taskId === undefined ? undefined : view.backgroundWorkSince?.(taskId);
  const { t, errorMessage } = useText();
  const { card: nearPaymentCard } = useNearPaymentApproval(() => nearWalletApi(view.server, view.runtime));
  const readingPlaces = createMemo(() => threadReadingPlaces(view.server?.id ?? LOCAL_SERVER_ID));
  const failureToast = (fallback: AppTextKey) => ({
    onError: (error: unknown) => {
      actionToast.error(errorMessage(error, t(fallback)), {
        report: { operation: "turn", source: "action", cause_code: classifyFailure(error) },
      });
    },
  });
  const thread = (): SideThread | undefined => view.threads?.side.thread(props.threadId);
  const item = () => view.threads?.side.tabs.find((tab) => tab.id === props.threadId);
  const awaiting = createMemo(() => threadAwaitingReplies(thread()?.task, view.agents, view.agentWaits));
  const convertedMessages = createMemo(() => {
    const messages = thread()?.conversation?.messages.filter((message) => message.questionPrompt?.resolution !== null);
    return messages ? toAgentMessages(messages, view.agent?.id) : [];
  });
  const messages = createProjection<AgentMessage[]>(() => convertedMessages(), [], { key: "id" });
  const streamHeld = createTurnStreamHold(() => thread()?.task.activeTurnId);
  const showAcpNotes = useShowAcpNotes();
  const shownMessages = createMemo(() =>
    view.responseStyle === "natural"
      ? naturalThreadRows(messages, view.agent?.provider, streamHeld, showAcpNotes())
      : classicThreadRows(messages, view.agent?.provider),
  );
  const turnSteps = createTurnSteps({
    messages: () => messages,
    lines: () => undefined,
    activeTurnId: () => thread()?.task.activeTurnId,
  });
  const turnTrace = useTurnTrace({
    turnSteps,
    agentName: () => view.agent?.name,
    agents: () => view.agents,
  });
  const showAgentSteps = useShowAgentSteps();
  const compactMessageActions = useCompactMessageActions();
  const bubbleStyle = useChatBubbleStyle();
  const { appFocused } = usePlatform();
  createEffect(
    () => ({
      messageId: appFocused() ? latestVisibleAgentMessageId(messages) : null,
      read: thread()?.onRead,
    }),
    ({ messageId, read }) => {
      if (messageId && read) read(messageId);
    },
  );
  const fromThread = (open: () => void) => openFileFromThread(props.threadId, open);
  const draftKey = () => threadComposer.sideDraftKey(props.threadId);
  const shownAt = untrack(besideFocusRequest);
  const focusRequest = () => {
    const request = besideFocusRequest();
    return request > shownAt ? request : undefined;
  };
  const rowImages = () => {
    const key = draftKey();
    return key ? threadComposer.rowImages(key) : [];
  };
  const draft = () => {
    const key = draftKey();
    return key ? threadComposer.draft(key) : undefined;
  };
  function attachFiles(files: File[]): void {
    if (!files.length) return;
    const end = (draft()?.text ?? "").length;
    void threadComposer.pasteFiles(files, { start: end, end }, draftKey());
  }
  const [panel, setPanel] = createSignal<HTMLElement>();
  const [picker, setPicker] = createSignal<HTMLInputElement>();
  const openPicker = () => {
    const input = picker();
    if (!input) return;
    input.value = "";
    input.click();
  };
  onSettled(() => {
    const conversation = panel()?.closest<HTMLElement>(".conversation-panel");
    if (!conversation) return;
    const takeDrop = (event: DragEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(SIDE_DROP_TARGETS)) return;
      const rect = panel()?.getBoundingClientRect();
      if (!rect || event.clientX < rect.left || event.clientX > rect.right) return;
      if (event.clientY < rect.top || event.clientY > rect.bottom) return;
      const files = droppedFiles(event.dataTransfer);
      if (!files.length) return;
      event.preventDefault();
      event.stopPropagation();
      attachFiles(files);
    };
    conversation.addEventListener("drop", takeDrop, { capture: true });
    return () => conversation.removeEventListener("drop", takeDrop, { capture: true });
  });
  function sendSide(side: SideThread, text: string): Promise<boolean> {
    const key = draftKey();
    if (!key) return Promise.resolve(false);
    return threadQueue.editOf(side.task.id)
      ? threadComposer.importsEnded(key).then(() => threadQueue.save(key))
      : threadComposer.send(side, text, key);
  }
  const waitsForAnswer = () => {
    const status = item()?.status;
    return status?.kind === "waiting" && status.reason !== "approval";
  };
  const answerCard = () =>
    waitsForAnswer() ? (
      <TaskAnswerCard agentName={view.agent?.name ?? ""} onAnswer={() => movePanelThreadToChat(props.threadId)} />
    ) : undefined;
  const mcpSignInCard = useThreadMcpSignInCard((body) => thread()?.onSend(body, [], null) ?? Promise.resolve(false));
  const marketplaceCard = useThreadMarketplaceSuggestionCard();
  const settingLinkCard = useThreadSettingLinkCard();
  const dashboardPageCard = useThreadDashboardPageCard();
  const paymentRecordCard = useThreadNearPaymentCard();
  const visualReplyCard = useThreadVisualReplyCard(draftKey, undefined, () => props.threadId);
  const questionCard = createThreadQuestionCard({
    agents: () => view.agents,
    onSelectAgent: (agentId) => view.onSelectAgent(agentId),
    onOpenLink: (url) => void openExternalMessageUrl(url, { fromThread: true }),
  });
  const branch = () => {
    if (!view.threads?.onBranch) return undefined;
    return (messageId: string) => void branchThread(props.threadId, messageId);
  };
  const threadPins = (taskId: string) => {
    if (!messagePins.available()) return undefined;
    return {
      isPinned: (messageId: string) => messagePins.isPinned(taskId, messageId),
      onToggle: (messageId: string, pinned: boolean) => messagePins.set(taskId, messageId, pinned),
    };
  };
  const deleteMessage = () => {
    const remove = view.threads?.onDeleteMessage;
    const taskId = thread()?.task.id;
    if (!remove || !taskId) return undefined;
    return (messageId: string) => remove(taskId, messageId);
  };
  const reply = () => {
    if (!view.threads?.acceptsReplies) return undefined;
    return (message: AgentMessage) => threadComposer.setReply(draftKey(), message.id);
  };
  const replyTo = () => {
    const id = view.threads?.acceptsReplies ? draft()?.replyToMessageId : null;
    return id ? messages.find((message) => message.id === id) : undefined;
  };
  const selectionActions = (side: SideThread) => ({
    onSend: (messageId: string, body: string) => side.onSend(body, [], view.threads?.acceptsReplies ? messageId : null),
    quoteShortcut: deviceQuoteShortcut(view.platform),
  });
  const branchSource = (side: SideThread, agentName: string): AgentThreadBranchSource | undefined => {
    const source = view.threads?.branchSource(side.task);
    if (!source) return undefined;
    return {
      throughMessageId: source.throughMessageId,
      label: source.deleted ? null : (source.title ?? agentName),
      onOpen: source.onOpen,
    };
  };
  const shown = () => {
    const agent = view.agent;
    const current = thread();
    return agent && current ? { agent, thread: current } : undefined;
  };
  return (
    <aside
      ref={setPanel}
      id="side-thread-panel"
      class="browser-panel side-thread-panel"
      aria-label={t("conversation.threads.view.label", { title: item()?.title ?? "" })}
    >
      {props.resizer}
      <Input
        ref={setPicker}
        type="file"
        multiple
        hidden
        tabindex={-1}
        onChange={(event) => attachFiles(Array.from(event.currentTarget.files ?? []))}
      />
      <Show when={shown()}>
        {(current) => (
          <AgentThreadView
            readOnly={view.threads?.readOnly}
            routineTasks={view.threads?.tasks}
            loadThreadMessage={view.threads?.loadThreadMessage}
            task={current().thread.task}
            readingPlaces={readingPlaces()}
            failureText={view.server && view.server.kind !== "local" ? remoteAgentError : undefined}
            limit={view.threads?.limit ?? 1}
            agent={current().agent}
            agents={view.agents}
            messages={shownMessages()}
            skills={installedSkills()}
            skillsLoadFailed={installedSkillsLoadFailed()}
            mcpServers={mcpServers()}
            browserTabs={taggableBrowserTabs()}
            threads={taggableThreads()}
            onOpenTag={openTaggedReference}
            draft={draft()?.text ?? ""}
            draftAttachments={draft()?.attachments}
            rowAttachments={rowImages()}
            pendingImages={threadComposer.pendingImages(draftKey())}
            onRemoveAttachment={(attachment) => threadComposer.removeAttachment(draftKey(), attachment.id)}
            onPasteFiles={(files, selection, text) => threadComposer.pasteFiles(files, selection, draftKey(), text)}
            onDraftChange={(text) => threadComposer.setText(draftKey(), text)}
            onOpenDraftAttachment={(attachment) =>
              fromThread(() =>
                canPreviewAttachment(attachment)
                  ? void previewAttachment(attachment)
                  : attachmentAction(attachment, "open"),
              )
            }
            onAttachFiles={view.threads?.acceptsFiles ? openPicker : undefined}
            voice={threadVoice(draftKey())}
            focusRequest={focusRequest()}
            mediaSource={view.runtime?.attachmentMedia}
            imageCopies={imageCopies()}
            downloads={attachmentDownloads}
            onSend={(text) => sendSide(current().thread, text)}
            onStop={() => current().thread.onStop()}
            onOpenLink={(url) => void openExternalMessageUrl(url, { fromThread: true })}
            onOpenFile={(kind, agentId, path, asWritten) =>
              fromThread(() => openThreadFile(kind, agentId, path, asWritten))
            }
            onSelectAgent={view.onSelectAgent}
            onOpenWaitingAgent={openWaitingAgent}
            changeMarkerActions={changeMarkerActions}
            onPreview={(attachment) => fromThread(() => void previewAttachment(attachment))}
            onAttachmentAction={(attachment, action) => fromThread(() => attachmentAction(attachment, action))}
            remoteContent={remoteChatContent.enabled(view.server?.id ?? LOCAL_SERVER_ID)}
            backdropAction={backdropAction}
            approval={current().thread.approval}
            media={view.mediaApproval}
            onRespondApproval={(decision) =>
              current().thread.onRespondApproval(decision, failureToast("prompt.approval.answerFailed"))
            }
            approvalCard={(approval) =>
              nearPaymentCard(
                approval,
                () => current().thread.onRespondApproval("accept", failureToast("prompt.approval.answerFailed")),
                () => current().thread.onRespondApproval("decline", failureToast("prompt.approval.answerFailed")),
              )
            }
            context={contextUsageView(current().thread.contextState)}
            onCompactContext={current().thread.onCompactContext}
            waitsForAnswer={waitsForAnswer()}
            attention={answerCard()}
            messageCard={(message, quote) =>
              visualReplyCard(message, quote) ??
              mcpSignInCard(message) ??
              marketplaceCard(message) ??
              settingLinkCard(message) ??
              dashboardPageCard(message) ??
              paymentRecordCard(message) ??
              questionCard(message)
            }
            olderMessages={current().thread.olderMessages}
            newerMessages={current().thread.newerMessages}
            focusMessage={current().thread.focusMessage}
            stepsAbove={turnSteps.stepsAbove}
            factsAbove={turnSteps.factsAbove}
            traceAbove={turnTrace}
            activeSteps={turnSteps.activeSteps()}
            backgroundWorkSince={threadBackgroundWorkSince(current().thread.task?.id)}
            stepsOpenByDefault={showAgentSteps()}
            onCopyMessage={(message) => void copyMessage(message)}
            copiedMessageId={copiedMessageId()}
            compactMessageActions={compactMessageActions()}
            bubbleStyle={bubbleStyle()}
            responseStyle={view.responseStyle}
            onBranch={branch()}
            onDeleteMessage={deleteMessage()}
            messagePins={threadPins(current().thread.task.id)}
            canDeleteMessage={view.canDeleteMessage}
            branchSource={branchSource(current().thread, current().agent.name)}
            onReply={reply()}
            replyTo={replyTo()}
            onCancelReply={() => threadComposer.setReply(draftKey(), null)}
            queue={threadQueue.view(current().thread.task, draftKey())}
            awaiting={awaiting()}
            selectionActions={selectionActions(current().thread)}
            subagents={{ selectedId: shownSubagentId(), onOpen: toggleSubagentPanel }}
          />
        )}
      </Show>
    </aside>
  );
}

const SIDE_DROP_TARGETS = "#side-thread-panel, .attachment-drop-overlay, .agent-folders-chat-drop";

function droppedFiles(transfer: DataTransfer | null): File[] {
  if (!transfer) return [];
  const items = Array.from(transfer.items).filter((item) => item.kind === "file");
  if (items.some((item) => item.webkitGetAsEntry()?.isDirectory === true)) return [];
  return items.flatMap((item) => {
    const file = item.getAsFile();
    return file ? [file] : [];
  });
}
