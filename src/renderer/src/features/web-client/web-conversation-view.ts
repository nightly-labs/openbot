import {
  type AgentEvent,
  agentPermissionLevel,
  agentPermissionUpdate,
  type ConversationMessage,
  type ConversationSnapshot,
  type RespondToApprovalInput,
  type RespondToPromptInput,
} from "@openbot/contracts/ipc";
import { APPROVAL_REQUEST_SCOPE_CAPABILITY } from "@openbot/contracts/team-protocol/approval-request-scope-v1";
import { withWholePromptText } from "@openbot/team-client/runtime-attention";
import type { AgentMessage } from "@openbot/ui/data";
import { createEffect, createMemo, createProjection, createSignal, mapArray } from "solid-js";
import { toAgentMessage, toAgentMessages } from "../../app-message-projection";
import type { createRemoteAgentAdmin } from "../agents/remote-agent-admin";
import { messagePromptRequestKey, promptRequestKey } from "../conversation/conversation-keys";
import type { PromptAnswerOptions } from "../conversation/conversation-types";
import type { WebWorkspace } from "./web-client-context";

type PromptEvent = Extract<AgentEvent, { type: "prompt" }>;

function withoutPreviewUrls(message: AgentMessage): AgentMessage {
  const { voiceRecording, ...rest } = message;
  if (!message.attachments && !voiceRecording) return message;
  return {
    ...rest,
    ...(message.attachments
      ? { attachments: message.attachments.map((attachment) => ({ ...attachment, previewUrl: null })) }
      : {}),
    ...(voiceRecording ? { voiceRecording: { ...voiceRecording, previewUrl: null } } : {}),
  };
}

export function createWebConversationView(options: {
  workspace: Pick<WebWorkspace, "state" | "selected" | "conversation" | "answer" | "approve">;
  remoteAgentAdmin: Pick<ReturnType<typeof createRemoteAgentAdmin>, "settings" | "update">;
  hidden: () => boolean;
  thread: () => ConversationSnapshot | null | undefined;
}) {
  const { workspace, remoteAgentAdmin } = options;
  const approval = createMemo(() =>
    workspace.state.approvals.find(
      (item) => item.agentId === workspace.state.selectedId && item.threadId === workspace.selected()?.threadId,
    ),
  );
  const alwaysAllowApproval = createMemo(() => {
    const agent = workspace.selected();
    const item = approval();
    const settings = remoteAgentAdmin.settings();
    if (!agent || !item || !settings || agentPermissionLevel(settings) !== "ask") return undefined;
    return async () => {
      await workspace.approve({ requestId: item.requestId, decision: "accept" });
      await remoteAgentAdmin.update(agentPermissionUpdate(agent.id, "full"));
      return true;
    };
  });
  const allowForRequestApproval = createMemo(() => {
    const item = approval();
    if (!item || !workspace.state.capabilities.includes(APPROVAL_REQUEST_SCOPE_CAPABILITY)) return undefined;
    return async () => {
      await workspace.approve({ requestId: item.requestId, decision: "accept", scope: "request" });
      return true;
    };
  });
  const [answeredPrompt, setAnsweredPrompt] = createSignal<{ prompt: PromptEvent; presented: boolean }>();
  const [answeredRequests, setAnsweredRequests] = createSignal<ReadonlySet<string | null>>(new Set());
  const isLastAnswered = (turnId: string, requestId: string | number) => {
    const answered = answeredPrompt()?.prompt;
    return answered?.turnId === turnId && String(answered.requestId) === String(requestId);
  };
  const isAnswered = (turnId: string, requestId: string | number) =>
    isLastAnswered(turnId, requestId) || answeredRequests().has(promptRequestKey(turnId, requestId));
  createEffect(
    () => ({ agentId: workspace.state.selectedId, hidden: options.hidden() }),
    () => {
      setAnsweredPrompt(undefined);
      setAnsweredRequests(new Set<string | null>());
    },
  );
  const promptPage = () => {
    const thread = options.thread();
    return thread === undefined ? workspace.conversation()?.page : thread;
  };
  const openPrompts = createMemo<PromptEvent[]>(() => {
    if (workspace.state.status !== "online") return [];
    const page = promptPage();
    if (!page?.threadId) return [];
    return workspace.state.prompts.filter(
      (item) =>
        item.agentId === page.agentId && item.threadId === page.threadId && !isAnswered(item.turnId, item.requestId),
    );
  });
  const promptMoreWaiting = () => openPrompts().length > 1;
  const prompt = createMemo<PromptEvent | undefined>(() => {
    if (workspace.state.status !== "online") return;
    const page = promptPage();
    if (!page?.threadId) return;
    const pending = openPrompts()[0];
    if (pending) {
      const requestKey = promptRequestKey(pending.turnId, pending.requestId);
      const saved = page.messages.findLast((item) => messagePromptRequestKey(item) === requestKey);
      return withWholePromptText(pending, saved?.questionPrompt?.questions);
    }
    const answered = answeredPrompt();
    if (
      answered &&
      !answered.presented &&
      answered.prompt.agentId === page.agentId &&
      answered.prompt.threadId === page.threadId
    )
      return answered.prompt;
    const activeTurnId = page.activeTurnId;
    const message = page.messages.findLast(
      (item) =>
        item.turnId === activeTurnId &&
        item.questionPrompt &&
        !item.questionPrompt.resolution &&
        !(activeTurnId && isAnswered(activeTurnId, item.questionPrompt.requestId)),
    );
    if (!message?.questionPrompt || !page.activeTurnId) return;
    return {
      type: "prompt",
      agentId: page.agentId,
      threadId: page.threadId,
      turnId: page.activeTurnId,
      requestId: message.questionPrompt.requestId,
      questions: message.questionPrompt.questions,
    };
  });
  const storedMessages = () => workspace.conversation()?.page?.messages ?? [];
  const row = (message: ConversationMessage) =>
    withoutPreviewUrls(toAgentMessage(message, workspace.state.selectedId ?? undefined));
  const rows = mapArray(storedMessages, (message) => createMemo(() => row(message())), {
    keyed: (message) => message.id,
  });
  const convertedMessages = createMemo(() => {
    const converted = rows();
    const convert = (message: ConversationMessage, index: number) => converted[index]?.() ?? row(message);
    return toAgentMessages(storedMessages(), workspace.state.selectedId ?? undefined, convert, convert);
  });
  const messages = createProjection<AgentMessage[]>(() => convertedMessages(), [], { key: "id" });
  const promptUiBlock = createMemo(() => {
    const question = prompt();
    const page = promptPage();
    if (!question || !page) return undefined;
    const requestKey = promptRequestKey(question.turnId, question.requestId);
    return page.messages.findLast((message) => messagePromptRequestKey(message) === requestKey)?.uiBlock;
  });
  const messageReferences = createMemo(() => {
    const page = workspace.conversation()?.page;
    if (!page) return {};
    return Object.fromEntries(
      Object.entries(page.references).map(([id, reference]) => [
        id,
        withoutPreviewUrls(toAgentMessage(reference, page.agentId)),
      ]),
    );
  });
  const missingMessageReferences = () => workspace.conversation()?.missingReferences;
  async function answerPrompt(
    answers: RespondToPromptInput["answers"],
    options?: PromptAnswerOptions,
  ): Promise<boolean> {
    const question = prompt();
    if (!question) return false;
    const requestKey = promptRequestKey(question.turnId, question.requestId);
    setAnsweredPrompt({ prompt: question, presented: false });
    setAnsweredRequests((current) => new Set(current).add(requestKey));
    try {
      await workspace.answer({ requestId: question.requestId, answers });
    } catch (error) {
      setAnsweredPrompt(undefined);
      setAnsweredRequests((current) => {
        const next = new Set(current);
        next.delete(requestKey);
        return next;
      });
      if (!options?.onError) throw error;
      options.onError(error);
      return false;
    }
    return true;
  }
  function presentPromptResolution(turnId: string, requestId: string | number): void {
    const answered = answeredPrompt();
    if (answered && isLastAnswered(turnId, requestId)) setAnsweredPrompt({ ...answered, presented: true });
  }
  async function respondToApproval(decision: RespondToApprovalInput["decision"]): Promise<boolean> {
    const item = approval();
    if (!item) return false;
    await workspace.approve({ requestId: item.requestId, decision });
    return true;
  }
  function reset(): void {
    setAnsweredPrompt(undefined);
  }
  return {
    approval,
    alwaysAllowApproval,
    allowForRequestApproval,
    prompt,
    promptMoreWaiting,
    promptUiBlock,
    messages,
    messageReferences,
    missingMessageReferences,
    answerPrompt,
    presentPromptResolution,
    respondToApproval,
    reset,
  };
}
