import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import type { WatchWait } from "@openbot/contracts/watch-protocol";
import type { LiveConversationPhase } from "@/features/chat/model/live-conversation";
import type { MobileText } from "@/shared/lib/text";
import type { CarButton, CarButtonId, CarScreen, CarSheet, CarVoiceState } from "./car-protocol";

export type CarCallStage = "starting" | "listening" | "muted" | "thinking" | "speaking" | "offline";

type CarCallState = "connecting" | "listening" | "muted" | "thinking" | "speaking";

export type CarFlow =
  | { kind: "call"; session: string; serverId: string; agentId: string; name: string; started: boolean }
  | {
      kind: "channel";
      session: string;
      serverId: string;
      channelId: string;
      name: string;
      stage: "reading" | "call";
      started: boolean;
    }
  | {
      kind: "wait";
      session: string;
      serverId: string;
      agentId: string;
      name: string;
      wait: WatchWait;
      stage: "reading" | "ready" | "sending";
      question: number;
      answers: Record<string, string[]>;
      sheet: boolean;
    }
  | {
      kind: "workflow";
      session: string;
      serverId: string;
      workflowId: string;
      name: string;
      stage: "confirm" | "running" | "done" | "failed" | "approval";
      runId: string | null;
    };

export function questionSheetId(flow: { session: string; question: number }): string {
  return `${flow.session}:${flow.question}`;
}

export interface CarCallView {
  open: boolean;
  phase: LiveConversationPhase;
  muted: boolean;
}

export type CarPictureOf = (mood: AvatarMood) => string | null;

const BUTTON_SYMBOLS = {
  mute: "mic.fill",
  unmute: "mic.slash.fill",
  end: "xmark",
  stop: "stop.fill",
  allow: "checkmark",
  deny: "xmark",
  repeat: "arrow.counterclockwise",
  answer: "list.bullet",
  later: "clock",
  start: "play.fill",
  cancel: "xmark",
  done: "checkmark",
} as const satisfies Record<CarButtonId, string>;

const BUTTON_KEYS = {
  mute: "mobile.car.action.mute",
  unmute: "mobile.car.action.unmute",
  end: "mobile.car.action.end",
  stop: "mobile.car.action.stop",
  allow: "mobile.car.action.allow",
  deny: "mobile.car.action.deny",
  repeat: "mobile.car.action.repeat",
  answer: "mobile.car.action.answer",
  later: "mobile.car.action.later",
  start: "mobile.car.action.start",
  cancel: "mobile.car.action.cancel",
  done: "mobile.car.action.done",
} as const satisfies Record<CarButtonId, string>;

const CALL_STAGE_KEYS = {
  starting: "mobile.chat.liveVoice.phase.starting",
  listening: "mobile.chat.liveVoice.phase.listening",
  muted: "mobile.chat.liveVoice.phase.muted",
  thinking: "mobile.chat.liveVoice.phase.thinking",
  speaking: "mobile.chat.liveVoice.phase.speaking",
  offline: "mobile.chat.liveVoice.phase.offline",
} as const satisfies Record<CarCallStage, string>;

const CALL_STAGE_MOODS = {
  starting: "connecting",
  listening: "idle",
  muted: "asleep",
  thinking: "connecting",
  speaking: "responded",
  offline: "failed",
} as const satisfies Record<CarCallStage, AvatarMood>;

const CALL_STATES: readonly CarCallState[] = ["connecting", "listening", "muted", "thinking", "speaking"];

type CarWorkflowStage = Extract<CarFlow, { kind: "workflow" }>["stage"];

const WORKFLOW_STAGES: readonly CarWorkflowStage[] = ["confirm", "running", "done", "failed", "approval"];

const WORKFLOW_STAGE_KEYS = {
  confirm: "mobile.car.action.start",
  running: "mobile.car.workflow.running",
  done: "mobile.car.workflow.done",
  failed: "mobile.car.workflow.failed",
  approval: "mobile.car.workflow.approval",
} as const satisfies Record<CarWorkflowStage, string>;

function button(t: MobileText["t"], id: CarButtonId, enabled = true): CarButton {
  return { id, title: t(BUTTON_KEYS[id]), symbol: BUTTON_SYMBOLS[id], enabled };
}

function titles(t: MobileText["t"], name: string, state: string): string[] {
  return [t("mobile.car.voice.title", { name, state }), state];
}

function state(
  id: string,
  stateTitles: string[],
  picture: string | null,
  symbol: string | null,
  buttons: CarButton[],
  repeats = false,
): CarVoiceState {
  return { id, titles: stateTitles, picture, symbol: picture ? null : symbol, repeats, buttons };
}

export function callStage(call: CarCallView | null): CarCallStage {
  if (!call?.open) return "starting";
  if (call.phase === "offline") return "offline";
  if (call.phase === "speaking") return "speaking";
  if (call.phase === "sending" || call.phase === "thinking") return "thinking";
  if (call.phase === "starting") return "starting";
  return call.muted ? "muted" : "listening";
}

function callState(stage: CarCallStage): CarCallState {
  return stage === "starting" || stage === "offline" ? "connecting" : stage;
}

function callButtons(t: MobileText["t"], id: CarCallState): CarButton[] {
  if (id === "speaking") return [button(t, "stop"), button(t, "end")];
  if (id === "muted") return [button(t, "unmute"), button(t, "end")];
  if (id === "listening" || id === "thinking") return [button(t, "mute"), button(t, "end")];
  return [button(t, "end")];
}

function callStates(
  t: MobileText["t"],
  name: string,
  stage: CarCallStage,
  picture: CarPictureOf,
  symbol: string | null,
): CarVoiceState[] {
  const connecting = stage === "offline" ? "offline" : "starting";
  return CALL_STATES.map((id) => {
    const shown = id === "connecting" ? connecting : id;
    return state(
      id,
      titles(t, name, t(CALL_STAGE_KEYS[shown])),
      picture(CALL_STAGE_MOODS[shown]),
      symbol,
      callButtons(t, id),
      id === "listening" || id === "speaking",
    );
  });
}

function waitState(text: MobileText, flow: Extract<CarFlow, { kind: "wait" }>, picture: CarPictureOf): CarScreen {
  const { t } = text;
  const wait = flow.wait;
  const label =
    wait.kind === "approval"
      ? wait.title
      : wait.kind === "question"
        ? t("mobile.car.agent.question")
        : t("mobile.car.agent.waiting");
  const request = (id: string, buttons: CarButton[]) =>
    state(id, titles(t, flow.name, label), picture("waiting"), "exclamationmark.bubble.fill", buttons, true);
  const sending = state(
    "sending",
    titles(t, flow.name, t("mobile.car.voice.sending")),
    picture("connecting"),
    "ellipsis",
    [],
  );
  let states: CarVoiceState[];
  let active: string = flow.stage === "sending" ? "sending" : "request";
  let sheet: CarSheet | null = null;
  if (wait.kind === "approval" && wait.whole) {
    states = [
      request("reading", [button(t, "deny"), button(t, "allow", false)]),
      request("ready", [button(t, "deny"), button(t, "allow")]),
      sending,
    ];
    active = flow.stage;
  } else if (wait.kind === "question") {
    states = [request("request", [button(t, "repeat"), button(t, "answer")]), sending];
    const question = wait.questions[flow.question];
    if (flow.sheet && question && flow.stage !== "sending") {
      sheet = {
        id: questionSheetId(flow),
        title: question.header || null,
        message: question.question,
        options: [
          ...question.options.map((option, index) => ({ id: String(index), title: option, cancel: false })),
          { id: "", title: t("mobile.car.action.notNow"), cancel: true },
        ],
      };
    }
  } else {
    states = [request("request", [button(t, "done")]), sending];
  }
  return {
    session: flow.session,
    states,
    active,
    sheet,
    title: flow.name,
    message: label,
    loading: flow.stage === "sending",
  };
}

function workflowButtons(t: MobileText["t"], stage: CarWorkflowStage): CarButton[] {
  if (stage === "confirm") return [button(t, "cancel"), button(t, "start")];
  return stage === "running" ? [] : [button(t, "done")];
}

function workflowScreen(t: MobileText["t"], flow: Extract<CarFlow, { kind: "workflow" }>): CarScreen {
  const states = WORKFLOW_STAGES.map((stage) =>
    state(
      stage,
      stage === "confirm"
        ? [t("mobile.car.speech.workflowConfirm", { name: flow.name }), t(WORKFLOW_STAGE_KEYS.confirm)]
        : titles(t, flow.name, t(WORKFLOW_STAGE_KEYS[stage])),
      null,
      stage === "failed" ? "exclamationmark.triangle.fill" : "bolt.fill",
      workflowButtons(t, stage),
      stage === "running",
    ),
  );
  return {
    session: flow.session,
    states,
    active: flow.stage,
    sheet: null,
    title: flow.name,
    message:
      flow.stage === "confirm"
        ? t("mobile.car.speech.workflowConfirm", { name: flow.name })
        : t(WORKFLOW_STAGE_KEYS[flow.stage]),
    loading: flow.stage === "running",
  };
}

export function carScreen(
  flow: CarFlow | null,
  call: CarCallView | null,
  text: MobileText,
  picture: CarPictureOf,
): CarScreen | null {
  if (!flow) return null;
  const { t } = text;
  if (flow.kind === "call") {
    const stage = callStage(call);
    return {
      session: flow.session,
      states: callStates(t, flow.name, stage, picture, "person.crop.circle.fill"),
      active: callState(stage),
      sheet: null,
      title: flow.name,
      message: t("mobile.car.voice.conversation"),
      loading: false,
    };
  }
  if (flow.kind === "channel") {
    if (flow.stage === "reading") {
      const reading = state(
        "reading",
        titles(t, flow.name, t("mobile.car.voice.reading")),
        null,
        "person.2.fill",
        [button(t, "done")],
        true,
      );
      return {
        session: flow.session,
        states: [reading],
        active: "reading",
        sheet: null,
        title: flow.name,
        message: t("mobile.car.voice.reading"),
        loading: false,
      };
    }
    const stage = callStage(call);
    return {
      session: flow.session,
      states: callStates(t, flow.name, stage, () => null, "person.2.fill"),
      active: callState(stage),
      sheet: null,
      title: flow.name,
      message: t("mobile.car.voice.conversation"),
      loading: false,
    };
  }
  if (flow.kind === "wait") return waitState(text, flow, picture);
  return workflowScreen(t, flow);
}
