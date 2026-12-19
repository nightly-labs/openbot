import { DEFAULT_VOICE_MODEL_ID, isMeetModelId, type MeetModelId } from "@openbot/contracts/ipc";
import { sourceText, sourceTextValues } from "@openbot/i18n/source";

interface MeetMessage {
  id: string;
  itemType?: string | undefined;
  replyToMessageId?: string | null | undefined;
}

export interface MeetTranscript<Line> {
  taskId?: string;
  modelId?: MeetModelId;
  modelFallback?: boolean;
  interrupted?: { id: string; text: string }[];
  id?: string | undefined;
  guest?: string | undefined;
  ids: string[];
  lines: Line[];
  phase: "joining" | "live" | "leaving" | "ended" | "failed" | "partial";
  partial: boolean;
  notice?: string | undefined;
  progress?: string | undefined;
}

export function markMeetWindowEnd<Line>(call: MeetTranscript<Line> | undefined) {
  if (!call || call.phase === "ended" || call.phase === "failed") return;
  call.phase = "partial";
  call.notice = undefined;
  call.progress = undefined;
}

export function meetWorkNote(message: {
  author: string;
  source?: string | undefined;
  itemType?: string | undefined;
  text: string;
}) {
  if (message.author !== "system" || message.source !== "system" || message.itemType) return;
  const { text } = message;
  const request =
    sourceTextValues(text, "status.agent.meetRequest") ?? sourceTextValues(text, "status.agent.meetChatRequest");
  if (request?.text && request.speaker) return { text: request.text, speaker: request.speaker };
  if (
    text === sourceText("status.agent.meetRetryNote") ||
    text === sourceText("status.agent.meetWorkStopped") ||
    sourceTextValues(text, "status.agent.meetSources")
  )
    return { text };
}

export type MeetAction = "leave" | "reconnect" | `retry ${string}`;

const invite = /(?:^|\s)https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})\/?(?:[?#]\S*)?[.,]?(?=\s|$)/iu;
const joinEnglish =
  /^(?:(?:can|could) you )?(?:please )?join(?: here| (?:(?:the|this) )?(?:call|meeting))?(?: and take notes)?$/iu;
const joinPolish =
  /^(?:prosz[ęe],? )?(?:do[łl][ąa]cz|wejd[źz])(?: prosz[ęe])?(?: tutaj| do (?:tej )?rozmowy| do (?:tego )?(?:spotkania|calla)| na (?:to )?spotkanie| na (?:ten )?calla?)?(?: i (?:zr[óo]b notatki|notuj))?$/iu;

export function meetCode(text: string) {
  const match = invite.exec(text);
  if (!match) return;
  const before = text.slice(0, match.index).trim();
  const after = text.slice(match.index + match[0].length).trim();
  if (before && after) return;
  const request = (before || after).replace(/\s+/gu, " ").replace(/[.!?:]$/u, "");
  if ((!before && !after) || /^\/meet$/iu.test(before) || joinEnglish.test(request) || joinPolish.test(request))
    return match[1]?.toLowerCase();
}

export function meetCommand(input: {
  text: string;
  taskId?: string | null | undefined;
  replyToMessageId?: string | null | undefined;
  attachmentDraftIds?: readonly string[] | undefined;
  voiceRecordingDraftId?: string | null | undefined;
}) {
  const text = input.text.trim();
  if (/^\/meet(?:\s|$)/iu.test(text)) return true;
  return (
    !input.taskId &&
    !input.replyToMessageId &&
    !input.attachmentDraftIds?.length &&
    !input.voiceRecordingDraftId &&
    !!meetCode(text)
  );
}

export function meetActionSupported(
  text: string,
  supports: (capability: "agent-meet-v1" | "agent-meet-recovery-v1") => boolean,
) {
  if (!supports("agent-meet-v1")) return false;
  const command = text.trim();
  if (removedMeetCommand(command)) return false;
  return !meetAction(command)?.startsWith("retry ") || supports("agent-meet-recovery-v1");
}

export function removedMeetCommand(text: string) {
  return /^\/meet\s+(?:keep|share-link|share-text)(?:\s|$)/iu.test(text);
}

const meetId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/u;

export function meetAction(text: string): MeetAction | undefined {
  if (/^\/meet\s+(?:leave|quit|cancel)$/iu.test(text)) return "leave";
  if (/^\/meet\s+reconnect$/iu.test(text)) return "reconnect";
  const [command, verb, id, extra] = text.split(" ");
  if (command === "/meet" && verb === "retry" && id && meetId.test(id) && extra === undefined) return `retry ${id}`;
}

export function isMeetSpeech(message: { itemType?: string | undefined }) {
  return message.itemType === "call-transcript" || message.itemType === "call-transcript-speaker";
}

export function meetLine(itemType: string | undefined, text: string, guest: string | undefined) {
  if (itemType === "call-status") {
    const reply = sourceTextValues(text, "status.agent.meetPosted")?.text;
    return { speaker: guest, text: reply ?? text, notice: reply === undefined };
  }
  const at = itemType === "call-transcript-speaker" ? text.indexOf("\n") : -1;
  return { speaker: at > 0 ? text.slice(0, at) : undefined, text: text.slice(at + 1), notice: false };
}

function meetEvent(message: MeetMessage, body: string) {
  if (isMeetSpeech(message)) return "line";
  if (message.itemType !== "call-status") return;
  const joining = sourceTextValues(body, "status.agent.meetJoining");
  if (joining) return { kind: "joining" as const, guest: joining.guest };
  const modelId = sourceTextValues(body, "status.agent.meetModel")?.modelId;
  if (isMeetModelId(modelId)) return { kind: "model" as const, modelId, fallback: false };
  if (body === sourceText("status.agent.meetModelFallback"))
    return { kind: "model" as const, modelId: DEFAULT_VOICE_MODEL_ID, fallback: true };
  const taskId = sourceTextValues(body, "status.agent.meetThread")?.id;
  if (taskId?.startsWith("openbot-thread-") && meetId.test(taskId.slice("openbot-thread-".length)))
    return { kind: "thread" as const, taskId };
  const interrupted = sourceTextValues(body, "status.agent.meetWorkInterrupted");
  if (interrupted?.id && meetId.test(interrupted.id) && interrupted.text)
    return { kind: "interrupted" as const, id: interrupted.id, text: interrupted.text };
  const retried = sourceTextValues(body, "status.agent.meetWorkRetried")?.id;
  if (retried && meetId.test(retried)) return { kind: "retried" as const, id: retried };
  if (
    sourceTextValues(body, "status.agent.meetFile") ||
    sourceTextValues(body, "status.agent.meetFilePublished") ||
    sourceTextValues(body, "status.agent.meetFileShared") ||
    sourceTextValues(body, "status.agent.meetFileKept")
  )
    return { kind: "legacy-file" as const };
  if (body === sourceText("status.agent.meetLeaving")) return "leaving";
  if (body === sourceText("status.agent.meetEnded")) return "ended";
  if (
    body === sourceText("status.agent.meetReviewing") ||
    body === sourceText("status.agent.meetThinking") ||
    body === sourceText("status.agent.meetUpdating") ||
    sourceTextValues(body, "status.agent.meetSwitching") ||
    body === sourceText("status.agent.meetResearching") ||
    body === sourceText("status.agent.meetReadingSources") ||
    body === sourceText("status.agent.meetWritingDocument") ||
    body === sourceText("status.agent.meetMakingSheet") ||
    body === sourceText("status.agent.meetSending")
  )
    return "responding";
  if (body === sourceText("status.agent.meetListening")) return "live";
  if (
    body === sourceText("status.agent.meetStepCamera") ||
    body === sourceText("status.agent.meetStepOpen") ||
    sourceTextValues(body, "status.agent.meetStepName") ||
    sourceTextValues(body, "status.agent.meetStepRequest") ||
    sourceTextValues(body, "status.agent.meetStepAdmit")
  )
    return "progress";
  if (
    body === sourceText("status.agent.meetDeclined") ||
    body === sourceText("status.agent.meetFailed") ||
    body === sourceText("status.agent.meetInterrupted") ||
    body === sourceText("status.agent.meetFormTimeout") ||
    sourceTextValues(body, "status.agent.meetRequestTimeout") ||
    sourceTextValues(body, "status.agent.meetGuestBlocked") ||
    sourceTextValues(body, "status.agent.meetAdmitTimeout")
  )
    return "failed";
  if (
    body === sourceText("status.agent.meetGap") ||
    body === sourceText("status.agent.meetReplyFailed") ||
    sourceTextValues(body, "status.agent.meetPosted")
  )
    return "line";
  if (
    body === sourceText("status.agent.meetJoined") ||
    body.split(".")[0] === sourceText("status.agent.meetJoined").split(".")[0]
  )
    return "live";
}

export function appendMeetMessage<Line extends MeetMessage>(
  previous: MeetTranscript<Line> | undefined,
  message: Line,
  text: string,
): MeetTranscript<Line> | undefined {
  const event = meetEvent(message, text);
  if (!event) return;
  const joining = typeof event === "object" && event.kind === "joining";
  let call = previous;
  if (call?.phase === "ended" || call?.phase === "failed") call = undefined;
  if (call && (joining || (message.replyToMessageId && call.id && call.id !== message.replyToMessageId))) {
    call.phase = "ended";
    call.notice = undefined;
    call.progress = undefined;
    call = undefined;
  }
  call ??= {
    id: joining ? message.id : (message.replyToMessageId ?? undefined),
    ids: [],
    lines: [],
    phase: "live",
    partial: !joining,
    guest: joining ? event.guest : undefined,
  };
  call.ids.push(message.id);
  if (typeof event === "object" && event.kind !== "joining") {
    if (event.kind === "thread") call.taskId = event.taskId;
    else if (event.kind === "model") {
      call.modelId = event.modelId;
      call.modelFallback = event.fallback;
    } else if (event.kind === "interrupted") {
      call.interrupted ??= [];
      if (!call.interrupted.some((item) => item.id === event.id))
        call.interrupted.push({ id: event.id, text: event.text });
    } else if (event.kind === "retried") {
      if (call.interrupted) call.interrupted = call.interrupted.filter((item) => item.id !== event.id);
    }
  } else if (event === "line") {
    call.lines.push(message);
    if (message.itemType === "call-status" && text !== sourceText("status.agent.meetGap")) call.progress = undefined;
  } else if (event === "responding") {
    call.progress = text;
  } else if (event === "progress") {
    call.progress = text;
    if (call.partial && !call.lines.length) call.phase = "joining";
  } else {
    call.phase = typeof event === "object" ? "joining" : event;
    call.progress = undefined;
    call.notice = joining || event === "failed" || event === "leaving" ? text : undefined;
  }
  return call;
}
