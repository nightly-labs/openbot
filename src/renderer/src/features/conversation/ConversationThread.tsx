import { canPreviewAttachment, LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { classifyFailure } from "@openbot/telemetry";
import { Input } from "@openbot/ui";
import type { AgentMessage } from "@openbot/ui/data";
import { ChatSearch } from "@openbot/ui/features/conversation/ChatSearch";
import { contextUsageView } from "@openbot/ui/features/conversation/ContextUsage";
import { AgentThreadView } from "@openbot/ui/features/conversation/threads/AgentThreadView";
import type { AgentThreadBranchSource } from "@openbot/ui/features/conversation/threads/BranchDivider";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createProjection, createSignal, Show, untrack } from "solid-js";
import { useShowAcpNotes } from "../../acp-notes-preference";
import { actionToast } from "../../action-toast";
import { useShowAgentSteps } from "../../agent-steps-preference";
import { toAgentMessages } from "../../app-message-projection";
import { threadAwaitingReplies } from "../../awaiting-replies";
import { useChatBubbleStyle } from "../../chat-bubble-style-preference";
import { useCompactMessageActions } from "../../compact-message-actions-preference";
import { usePlatform } from "../../platform";
import { deviceQuoteShortcut, deviceSendShortcut } from "../../send-shortcut-preference";
import { remoteAgentError } from "../agents/agent-error-text";
import { useRemoteChatContent } from "../servers/remote-chat-content";
import { useThreadVisualReplyCard } from "./ChatVisualReply";
import { ConversationBrowserActivity } from "./ConversationBrowserActivity";
import { ConversationBrowserLocation } from "./ConversationBrowserLocation";
import { ConversationBrowserTakeover } from "./ConversationBrowserTakeover";
import { ConversationQuestionPrompt } from "./ConversationQuestionPrompt";
import { chatSearchOpensMessage } from "./chat-search";
import { latestVisibleAgentMessageId } from "./conversation-read-state";
import { conversationRuntime } from "./conversation-runtime";
import { useConversationViewScope } from "./conversation-scope";
import type { ConversationThreads } from "./conversation-types";
import { useThreadDashboardPageCard } from "./DashboardPageChatCard";
import { useThreadMarketplaceSuggestionCard } from "./MarketplaceSuggestionChatCard";
import { useThreadMcpSignInCard } from "./McpSignInChatCard";
import { useMessageBackdropAction } from "./message-backdrop";
import { useThreadNearPaymentCard } from "./NearPaymentThreadCard";
import { classicThreadRows, naturalThreadRows, questionContextRows } from "./narration-rows";
import { nearWalletApi, useNearPaymentApproval } from "./near-payment-approval";
import { threadReadingPlaces } from "./reading-places";
import { useThreadSettingLinkCard } from "./SettingLinkChatCard";
import { withQuestionContext } from "./stores/scroll-store";
import { createThreadQuestionCard } from "./ThreadQuestionCard";
import { createTurnSteps } from "./turn-steps";
import { createTurnStreamHold } from "./turn-stream-hold";
import { useTurnTrace } from "./turn-trace";

export function ConversationThread() {
  const {
    props,
    openExternalMessageUrl,
    openFileFromThread,
    previewAttachment,
    attachmentAction,
    attachmentDownloads,
    imageCopies,
    openThreadFile,
    browserTakeoverResolution,
    installedSkills,
    installedSkillsLoadFailed,
    mcpServers,
    taggableBrowserTabs,
    taggableThreads,
    openTaggedReference,
    threadComposer,
    threadQueue,
    threadFocusRequest,
    requestThreadFocus,
    messagePins,
    threadVoice,
    sideQuestionAvailable,
    openSideQuestion,
    threadSearch,
    threadSearchOpen,
    threadSearchQuery,
    threadSearchMatches,
    activeThreadSearchIndex,
    setThreadSearchQuery,
    setThreadScrollElement,
    threadSearchReveal,
    copyMessage,
    copiedMessageId,
    branchThread,
    changeMarkerActions,
    shownSubagentId,
    toggleSubagentPanel,
    browserTabs,
    channel,
    canTeachBrowserTask,
    openBrowserTeach,
  } = useConversationViewScope();
  const remoteChatContent = useRemoteChatContent();
  const backdropAction = useMessageBackdropAction(conversationRuntime(props));
  const threadBackgroundWorkSince = (taskId: string | undefined) =>
    taskId === undefined ? undefined : props.backgroundWorkSince?.(taskId);
  const { t, errorMessage } = useText();
  const { card: nearPaymentCard } = useNearPaymentApproval(() => nearWalletApi(props.server, props.runtime));
  const readingPlaces = createMemo(() => threadReadingPlaces(props.server?.id ?? LOCAL_SERVER_ID));
  const [picker, setPicker] = createSignal<HTMLInputElement>();
  const failureToast = (fallback: AppTextKey) => ({
    onError: (error: unknown) => {
      actionToast.error(errorMessage(error, t(fallback)), {
        report: { operation: "turn", source: "action", cause_code: classifyFailure(error) },
      });
    },
  });
  const fromThread = (open: () => void) => openFileFromThread(props.threads?.open?.id, open);
  const takeoverShown = () => props.browserTakeover !== undefined || browserTakeoverResolution() !== null;
  const locationAsked = () => browserTabs().some((tab) => tab.permissionRequest !== undefined);
  const hasAttention = createMemo(() => takeoverShown() || locationAsked() || props.prompt !== undefined);
  const convertedMessages = createMemo(() => {
    const conversation = props.threads?.conversation;
    const messages = conversation?.messages.filter((message) => message.questionPrompt?.resolution !== null);
    return messages ? toAgentMessages(messages, props.agent?.id) : [];
  });
  const messages = createProjection<AgentMessage[]>(() => convertedMessages(), [], { key: "id" });
  const streamHeld = createTurnStreamHold(() => props.threads?.open?.activeTurnId);
  const showAcpNotes = useShowAcpNotes();
  const shownMessages = createMemo(() =>
    withQuestionContext(
      props.responseStyle === "natural"
        ? naturalThreadRows(messages, props.agent?.provider, streamHeld, showAcpNotes())
        : classicThreadRows(messages, props.agent?.provider),
      messages,
      props.prompt?.turnId,
      (thinking) => questionContextRows(thinking, props.agent?.provider),
    ),
  );
  const turnSteps = createTurnSteps({
    messages: () => messages,
    lines: () => undefined,
    activeTurnId: () => props.threads?.open?.activeTurnId,
  });
  const turnTrace = useTurnTrace({
    turnSteps,
    agentName: () => props.agent?.name,
    agents: () => props.agents,
  });
  const showAgentSteps = useShowAgentSteps();
  const compactMessageActions = useCompactMessageActions();
  const bubbleStyle = useChatBubbleStyle();
  const { appFocused } = usePlatform();
  createEffect(
    () => ({
      taskId: props.threads?.open?.id,
      messageId: appFocused() ? latestVisibleAgentMessageId(messages) : null,
      read: props.threads?.onRead,
    }),
    ({ taskId, messageId, read }) => {
      if (taskId && messageId && read) read(messageId);
    },
  );
  const awaiting = createMemo(() => threadAwaitingReplies(props.threads?.open, props.agents, props.agentWaits));
  const view = () => {
    const agent = props.agent;
    const threads = props.threads;
    return agent && threads ? { agent, threads } : undefined;
  };
  const draft = () => {
    const key = threadComposer.openDraftKey();
    return key ? threadComposer.draft(key) : undefined;
  };
  const rowImages = () => {
    const key = threadComposer.openDraftKey();
    return key ? threadComposer.rowImages(key) : [];
  };
  const openPicker = () => {
    const input = picker();
    if (!input) return;
    input.value = "";
    input.click();
  };
  const attachPickedFiles = (files: File[]) => {
    if (!files.length) return;
    const end = (draft()?.text ?? "").length;
    void threadComposer.pasteFiles(files, { start: end, end });
  };
  const askSideQuestion = () => {
    if (!sideQuestionAvailable()) return undefined;
    return () => {
      const current = draft();
      const text = current?.attachments.length === 0 ? current.text : "";
      if (text) threadComposer.setText(threadComposer.openDraftKey(), "");
      openSideQuestion(text);
    };
  };
  const teachTask = (threads: ConversationThreads) => {
    const threadId = threads.open?.id;
    if (channel || !threadId || !canTeachBrowserTask()) return undefined;
    return () => void openBrowserTeach(threadId);
  };
  const shownAt = untrack(threadFocusRequest);
  const focusRequest = () => {
    const request = threadFocusRequest();
    return request > shownAt ? request : undefined;
  };
  const branch = (threads: ConversationThreads) => {
    const taskId = threads.open?.id;
    if (!threads.onBranch || !taskId) return undefined;
    return (messageId: string) => void branchThread(taskId, messageId);
  };
  const threadPins = (taskId: string | undefined) => {
    if (!messagePins.available() || !taskId) return undefined;
    return {
      isPinned: (messageId: string) => messagePins.isPinned(taskId, messageId),
      onToggle: (messageId: string, pinned: boolean) => messagePins.set(taskId, messageId, pinned),
    };
  };
  const deleteMessage = (threads: ConversationThreads) => {
    const remove = threads.onDeleteMessage;
    const taskId = threads.open?.id;
    if (!remove || !taskId) return undefined;
    return (messageId: string) => remove(taskId, messageId);
  };
  const reply = (threads: ConversationThreads) => {
    if (!threads.acceptsReplies || !threads.open) return undefined;
    return (message: AgentMessage) => threadComposer.setReply(threadComposer.openDraftKey(), message.id);
  };
  const replyTo = () => {
    const id = props.threads?.acceptsReplies ? draft()?.replyToMessageId : null;
    return id ? messages.find((message) => message.id === id) : undefined;
  };
  const selectionActions = (threads: ConversationThreads) => ({
    onSend: (messageId: string, body: string) => threads.onSend(body, [], threads.acceptsReplies ? messageId : null),
    quoteShortcut: deviceQuoteShortcut(props.platform),
  });
  const branchSource = (threads: ConversationThreads, agentName: string): AgentThreadBranchSource | undefined => {
    const source = threads.open ? threads.branchSource(threads.open) : undefined;
    if (!source) return undefined;
    return {
      throughMessageId: source.throughMessageId,
      label: source.deleted ? null : (source.title ?? agentName),
      onOpen: source.onOpen,
    };
  };
  const focusMessage = (threads: ConversationThreads) => {
    const focus = threads.focusMessage;
    return focus && focus.taskId === threads.open?.id ? focus : undefined;
  };
  const mcpSignInCard = useThreadMcpSignInCard(
    (body) => props.threads?.onSend(body, [], null) ?? Promise.resolve(false),
  );
  const marketplaceCard = useThreadMarketplaceSuggestionCard();
  const settingLinkCard = useThreadSettingLinkCard();
  const dashboardPageCard = useThreadDashboardPageCard();
  const paymentRecordCard = useThreadNearPaymentCard();
  const visualReplyCard = useThreadVisualReplyCard(
    threadComposer.openDraftKey,
    requestThreadFocus,
    () => props.threads?.open?.id,
  );
  const questionCard = createThreadQuestionCard({
    agents: () => props.agents,
    onSelectAgent: (agentId) => props.onSelectAgent(agentId),
    onOpenLink: (url) => void openExternalMessageUrl(url, { fromThread: true }),
  });
  const attention = () => {
    if (!hasAttention()) return undefined;
    return (
      <>
        <ConversationQuestionPrompt
          onAnswer={(answers, options) =>
            props.onAnswerPrompt(answers, options ?? failureToast("uiBlock.error.answerFailed"))
          }
        />
        <ConversationBrowserTakeover />
        <ConversationBrowserLocation />
      </>
    );
  };
  return (
    <Show when={view()}>
      {(current) => (
        <>
          <Show when={current().threads.acceptsFiles}>
            <Input
              ref={setPicker}
              type="file"
              multiple
              hidden
              tabindex={-1}
              data-openbot-attachment-picker={props.runtime ? undefined : "true"}
              onChange={(event) => {
                if (props.runtime) attachPickedFiles(Array.from(event.currentTarget.files ?? []));
              }}
            />
          </Show>
          <Show when={threadSearchOpen()}>
            <ChatSearch
              query={threadSearchQuery()}
              current={activeThreadSearchIndex()}
              total={threadSearchMatches().length}
              inputRef={threadSearch.setChatSearchInputElement}
              onQueryChange={setThreadSearchQuery}
              onPrevious={() => threadSearch.moveChatSearch(-1)}
              onNext={() => threadSearch.moveChatSearch(1)}
              onClose={threadSearch.closeChatSearch}
            />
          </Show>
          <AgentThreadView
            readOnly={current().threads.readOnly}
            routineTasks={current().threads.tasks}
            loadThreadMessage={current().threads.loadThreadMessage}
            scrollRef={setThreadScrollElement}
            readingPlaces={readingPlaces()}
            leaveLatestRequest={threadSearchReveal()}
            failureText={props.server && props.server.kind !== "local" ? remoteAgentError : undefined}
            showFullMessage={(message) =>
              threadSearchOpen() && chatSearchOpensMessage(message.body, threadSearchQuery())
            }
            task={current().threads.open ?? null}
            limit={current().threads.limit}
            agent={current().agent}
            agents={props.agents}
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
            pendingImages={threadComposer.pendingImages(threadComposer.openDraftKey())}
            onRemoveAttachment={(attachment) =>
              threadComposer.removeAttachment(threadComposer.openDraftKey(), attachment.id)
            }
            onDraftChange={(text) => threadComposer.setText(threadComposer.openDraftKey(), text)}
            onPasteFiles={(files, selection, text) => threadComposer.pasteFiles(files, selection, undefined, text)}
            onOpenDraftAttachment={(attachment) =>
              fromThread(() =>
                canPreviewAttachment(attachment)
                  ? void previewAttachment(attachment)
                  : attachmentAction(attachment, "open"),
              )
            }
            onAttachFiles={current().threads.acceptsFiles ? openPicker : undefined}
            onTeach={teachTask(current().threads)}
            onSideQuestion={askSideQuestion()}
            voice={threadVoice(threadComposer.openDraftKey())}
            focusRequest={focusRequest()}
            onSend={(text) => {
              const key = threadComposer.openDraftKey();
              return key && threadQueue.editOf(current().threads.open?.id)
                ? threadComposer.importsEnded(key).then(() => threadQueue.save(key))
                : threadComposer.send(current().threads, text);
            }}
            onStop={() => current().threads.onStop()}
            onOpenLink={(url) => void openExternalMessageUrl(url, { fromThread: true })}
            onOpenFile={(kind, agentId, path, asWritten) =>
              fromThread(() => openThreadFile(kind, agentId, path, asWritten))
            }
            onSelectAgent={props.onSelectAgent}
            changeMarkerActions={changeMarkerActions}
            onPreview={(attachment) => fromThread(() => void previewAttachment(attachment))}
            onAttachmentAction={(attachment, action) => fromThread(() => attachmentAction(attachment, action))}
            mediaSource={props.runtime?.attachmentMedia}
            imageCopies={imageCopies()}
            downloads={attachmentDownloads}
            macWindowControls={props.platform === "darwin"}
            remoteContent={remoteChatContent.enabled(props.server?.id ?? LOCAL_SERVER_ID)}
            approval={current().threads.approval}
            media={props.mediaApproval}
            onRespondApproval={(decision) =>
              current().threads.onRespondApproval(decision, failureToast("prompt.approval.answerFailed"))
            }
            approvalCard={(approval) =>
              nearPaymentCard(
                approval,
                () => current().threads.onRespondApproval("accept", failureToast("prompt.approval.answerFailed")),
                () => current().threads.onRespondApproval("decline", failureToast("prompt.approval.answerFailed")),
              )
            }
            context={contextUsageView(current().threads.contextState)}
            onCompactContext={current().threads.onCompactContext}
            waitsForAnswer={props.prompt !== undefined || props.browserTakeover !== undefined}
            attention={attention()}
            messageCard={(message, quote) =>
              visualReplyCard(message, quote) ??
              mcpSignInCard(message) ??
              marketplaceCard(message) ??
              settingLinkCard(message) ??
              dashboardPageCard(message) ??
              paymentRecordCard(message) ??
              questionCard(message)
            }
            olderMessages={current().threads.olderMessages}
            newerMessages={current().threads.newerMessages}
            stepsAbove={turnSteps.stepsAbove}
            factsAbove={turnSteps.factsAbove}
            traceAbove={turnTrace}
            activeSteps={turnSteps.activeSteps()}
            backgroundWorkSince={threadBackgroundWorkSince(current().threads.open?.id)}
            stepsOpenByDefault={showAgentSteps()}
            sendShortcut={deviceSendShortcut(props.platform)}
            onCopyMessage={(message) => void copyMessage(message)}
            copiedMessageId={copiedMessageId()}
            compactMessageActions={compactMessageActions()}
            bubbleStyle={bubbleStyle()}
            responseStyle={props.responseStyle}
            onBranch={branch(current().threads)}
            onDeleteMessage={deleteMessage(current().threads)}
            messagePins={threadPins(current().threads.open?.id)}
            canDeleteMessage={props.canDeleteMessage}
            backdropAction={backdropAction}
            branchSource={branchSource(current().threads, current().agent.name)}
            focusMessage={focusMessage(current().threads)}
            onReply={reply(current().threads)}
            replyTo={replyTo()}
            onCancelReply={() => threadComposer.setReply(threadComposer.openDraftKey(), null)}
            queue={threadQueue.view(current().threads.open, threadComposer.openDraftKey())}
            awaiting={awaiting()}
            browserActivity={<ConversationBrowserActivity />}
            selectionActions={selectionActions(current().threads)}
            subagents={{ selectedId: shownSubagentId(), onOpen: toggleSubagentPanel }}
          />
        </>
      )}
    </Show>
  );
}
