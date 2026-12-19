import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import type { WatchSnapshot } from "@openbot/contracts/watch-protocol";
import type { RemoteWorkspacePreferences } from "@openbot/team-client";
import * as Crypto from "expo-crypto";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useCSSVariable } from "uniwind";
import { useVoiceDictationAvailable } from "@/features/chat/components/use-voice-dictation";
import { replyVoiceReady } from "@/features/voice/model/reply-voice";
import { speechNative } from "@/features/voice/model/speech-native";
import { beginVoiceCall, closeVoiceCall, useVoiceCall, type VoiceCallRequest } from "@/features/voice/model/voice-call";
import {
  loadCarVoiceProfile,
  speakerModelSupported,
  useCarVoiceProfile,
  useSpeakerModel,
} from "@/features/voice/model/voice-profile";
import { useVoiceSettings } from "@/features/voice/model/voice-settings";
import { buildWatchSnapshot, questionsToLoad, WATCH_SNAPSHOT_LIVE_KEYS } from "@/features/watch/model/watch-snapshot";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/workspace-store";
import { phoneSidebarPins } from "@/features/workspace/model/agent-pins";
import { InactiveRequestError } from "@/features/workspace/model/pending-approvals";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileAgent, MobileServer } from "@/features/workspace/model/workspace-types";
import { useText } from "@/shared/lib/text";
import {
  CAR_NAME_KEY,
  carPlaySupported,
  sendCarSnapshot,
  setCarPlayCommandHandler,
  showCarAlert,
  showCarScreen,
  speakInCar,
  stopCarSpeech,
  useCarPlayConnected,
} from "./car-play-native";
import { carPicture, syncCarPictures } from "./model/car-pictures";
import type { CarCommand, CarRowTarget } from "./model/car-protocol";
import { type CarCallView, type CarFlow, carScreen, questionSheetId } from "./model/car-screens";
import { buildCarSnapshot, type CarTarget, type CarWorkflow, carShownAgents } from "./model/car-snapshot";

interface CarPlaySyncProps {
  servers: readonly MobileServer[];
  serversReady: boolean;
  agents: readonly MobileAgent[];
  preferences: Readonly<Record<string, RemoteWorkspacePreferences>>;
}

type ReadyWatchSnapshot = Extract<WatchSnapshot, { state: "ready" }>;
type WaitFlow = Extract<CarFlow, { kind: "wait" }>;
type WorkflowFlow = Extract<CarFlow, { kind: "workflow" }>;

const SEND_DELAY_MS = 400;
const FIRST_PICTURES_MS = 1_500;
const WORKFLOW_REFRESH_MS = 60_000;
const RUN_POLL_MS = 3_000;
const RUN_POLL_LIMIT_MS = 10 * 60_000;
const SPEECH_LANGUAGES: Readonly<Record<string, string>> = { pt: "pt-BR", zh: "zh-CN" };

let sessionSequence = 0;

function nextSession(kind: string): string {
  sessionSequence += 1;
  return `${kind}:${sessionSequence}`;
}

function flowTarget(flow: CarFlow | null): CarTarget | null {
  if (flow?.kind === "call") return { kind: "agent", serverId: flow.serverId, id: flow.agentId };
  if (flow?.kind === "channel") return { kind: "channel", serverId: flow.serverId, id: flow.channelId };
  return null;
}

function callsTarget(flow: CarFlow | null): CarTarget | null {
  if (flow?.kind === "channel" && flow.stage !== "call") return null;
  return flowTarget(flow);
}

function sameTarget(target: CarTarget | null, request: VoiceCallRequest | null): boolean {
  return (
    target !== null &&
    request !== null &&
    request.target.kind === target.kind &&
    request.target.serverId === target.serverId &&
    request.target.id === target.id
  );
}

function endRunningCall(request: VoiceCallRequest): void {
  const { live } = useVoiceCall.getState();
  if (live?.exit) return;
  if (live?.open) live.end();
  else closeVoiceCall(request.id);
}

function callRunsWith(target: CarTarget): boolean {
  const { request, live } = useVoiceCall.getState();
  return sameTarget(target, request) && live?.open === true && !live.exit;
}

type CarVoiceProblem = "voiceMatch" | "replyVoice" | "unavailable";

function voiceMatchOn(): boolean {
  return (
    speakerModelSupported &&
    useVoiceSettings.getState().carOnlyMyVoice &&
    useCarVoiceProfile.getState().embedding !== null &&
    useSpeakerModel.getState().phase === "ready"
  );
}

function agentKey(agent: { serverId: string; id: string }): string {
  return `${agent.serverId}\n${agent.id}`;
}

export function CarPlaySync(props: CarPlaySyncProps): ReactNode {
  const connected = useCarPlayConnected();
  return carPlaySupported && connected ? <CarPlaySession {...props} /> : null;
}

function CarPlaySession({ servers, serversReady, agents, preferences }: CarPlaySyncProps): null {
  const text = useText();
  const { t } = text;
  const accent = String(useCSSVariable("--openbot-accent"));
  const readWorkspace = useMobileWorkspaceReader();
  const actions = useMobileWorkspaceActions();
  const liveState = actions.liveState;
  const sidebarByServer = useMobileWorkspaceSelector((current) => current.sidebarByServer);
  const folderPinsByServer = useMobileWorkspaceSelector((current) => current.folderPinsByServer);
  const activeServerId = useMobileWorkspaceSelector((current) => current.activeServer.id);
  const activeServerRef = useRef(activeServerId);
  activeServerRef.current = activeServerId;
  const dictationAvailable = useVoiceDictationAvailable();
  const dictationRef = useRef(dictationAvailable);
  dictationRef.current = dictationAvailable;
  const voice = useVoiceCall();
  const [flow, setFlowState] = useState<CarFlow | null>(null);
  const flowRef = useRef<CarFlow | null>(null);
  const [workflows, setWorkflows] = useState<CarWorkflow[]>([]);
  const [workflowsShown, setWorkflowsShown] = useState(false);
  const [pictureKey, setPictureKey] = useState("");
  const [, setPictureRevision] = useState(0);
  const watchRef = useRef<ReadyWatchSnapshot | null>(null);
  const requested = useRef(new Set<string>());
  const syncPicturesRef = useRef<() => Promise<void>>(() => Promise.resolve());

  const setFlow = useCallback((next: CarFlow | null) => {
    flowRef.current = next;
    setFlowState(next);
  }, []);

  const agentOf = useCallback(
    (serverId: string, agentId: string) => agents.find((agent) => agent.serverId === serverId && agent.id === agentId),
    [agents],
  );
  const agentOfRef = useRef(agentOf);
  agentOfRef.current = agentOf;

  const say = useCallback(
    (words: string) => speakInCar(words, SPEECH_LANGUAGES[text.locale] ?? text.locale),
    [text.locale],
  );

  const speaking = flowTarget(flow);
  const speakingKind = speaking?.kind;
  const speakingServer = speaking?.serverId;
  const speakingId = speaking?.id;

  const build = useCallback(() => {
    const watch = buildWatchSnapshot({
      servers,
      agents,
      hidden: (serverId) => preferences[serverId]?.hidden ?? [],
      hiddenChannels: (serverId) => preferences[serverId]?.hiddenChannels ?? [],
      pins: (serverId) => {
        const current = preferences[serverId];
        return current ? phoneSidebarPins(current) : [];
      },
      folderPins: (serverId) => folderPinsByServer[serverId] ?? [],
      layout: (serverId) => sidebarByServer[serverId]?.layout ?? null,
      paused: false,
      live: liveState.get(),
      conversation: (agentId) => actions.conversationStore.get(agentId),
      avatar: () => undefined,
      faces: () => undefined,
      channels: (serverId) => {
        const state = actions.channelStore.get(serverId);
        return state.supported ? state.channels : [];
      },
      online: showsOnline,
      watchKey: () => undefined,
      serverPicture: () => undefined,
      account: undefined,
      text,
      accent,
    });
    if (watch.state !== "ready") return null;
    watchRef.current = watch;
    return buildCarSnapshot({
      watch,
      workflows,
      serverId: activeServerId,
      workflowsShown,
      speaking:
        speakingKind && speakingServer && speakingId
          ? { kind: speakingKind, serverId: speakingServer, id: speakingId }
          : null,
      agentOf,
      picture: carPicture,
      text,
    });
  }, [
    servers,
    agents,
    preferences,
    sidebarByServer,
    folderPinsByServer,
    liveState,
    actions,
    text,
    accent,
    workflows,
    workflowsShown,
    activeServerId,
    speakingKind,
    speakingServer,
    speakingId,
    agentOf,
  ]);
  const buildRef = useRef(build);
  buildRef.current = build;

  const send = useCallback(() => {
    const snapshot = build();
    if (!snapshot) return;
    sendCarSnapshot(snapshot);
    const listed = new Map<string, MobileAgent>();
    const voiced = new Map<string, MobileAgent>();
    const watch = watchRef.current;
    for (const shown of watch ? carShownAgents(watch, activeServerRef.current) : []) {
      const agent = agentOfRef.current(shown.serverId, shown.id);
      if (!agent) continue;
      listed.set(agentKey(agent), agent);
      if (shown.state === "waiting") voiced.set(agentKey(agent), agent);
    }
    const current = flowRef.current;
    const calling = current?.kind === "call" ? agentOfRef.current(current.serverId, current.agentId) : undefined;
    if (calling) voiced.set(agentKey(calling), calling);
    const looks = [...listed.values(), "|", ...voiced.values()]
      .map((agent) =>
        typeof agent === "string"
          ? agent
          : `${agentKey(agent)}|${agent.avatarSeed}|${agent.avatarHue}|${agent.avatarColor ?? ""}|${agent.avatarUrl ?? ""}`,
      )
      .join("\u001f");
    syncPicturesRef.current = () => syncCarPictures([...listed.values()], [...voiced.values()]);
    setPictureKey(looks);
  }, [build]);

  useEffect(() => {
    if (!pictureKey) return;
    let stopped = false;
    const refresh = () => {
      if (stopped) return;
      const snapshot = buildRef.current();
      if (snapshot) sendCarSnapshot(snapshot);
      setPictureRevision((revision) => revision + 1);
    };
    void syncPicturesRef.current().then(refresh);
    const timer = setTimeout(refresh, FIRST_PICTURES_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pictureKey]);

  useEffect(() => {
    if (!serversReady) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    const loadQuestions = () => {
      const conversation = (agentId: string) => actions.conversationStore.get(agentId);
      for (const { serverId, agentId } of questionsToLoad({ servers, live: liveState.get(), conversation })) {
        const key = `${serverId}/${agentId}`;
        if (requested.current.has(key)) continue;
        requested.current.add(key);
        void actions
          .loadConversation(agentId, serverId)
          .then(
            () => {
              const stillMissing = questionsToLoad({ servers, live: liveState.get(), conversation }).some(
                (item) => item.serverId === serverId && item.agentId === agentId,
              );
              if (!stillMissing) schedule();
            },
            () => undefined,
          )
          .finally(() => requested.current.delete(key));
      }
    };
    const schedule = () => {
      if (timer || stopped) return;
      timer = setTimeout(() => {
        timer = null;
        loadQuestions();
        send();
      }, SEND_DELAY_MS);
    };
    schedule();
    const unsubscribe = liveState.subscribeKeys(WATCH_SNAPSHOT_LIVE_KEYS, schedule);
    const channelUnsubscribes = servers.map((server) => actions.channelStore.subscribe(server.id, schedule));
    return () => {
      stopped = true;
      unsubscribe();
      for (const stop of channelUnsubscribes) stop();
      if (timer) clearTimeout(timer);
    };
  }, [serversReady, servers, liveState, actions, send]);

  useEffect(() => {
    if (!serversReady) return;
    let stopped = false;
    const load = async () => {
      const workspace = readWorkspace();
      const ready = servers.filter(
        (server) => server.id === activeServerId && showsOnline(server) && workspace.canUseWorkflows(server.id),
      );
      const lists = await Promise.all(
        ready.map((server) =>
          actions
            .listWorkflows(server.id)
            .then((list) => list.map((workflow): CarWorkflow => ({ ...workflow, serverId: server.id })))
            .catch((): CarWorkflow[] => []),
        ),
      );
      if (stopped) return;
      setWorkflowsShown(ready.length > 0);
      setWorkflows(lists.flat());
    };
    void load();
    const timer = setInterval(() => void load(), WORKFLOW_REFRESH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [serversReady, servers, activeServerId, readWorkspace, actions]);

  const pictureOf = useCallback(
    (mood: AvatarMood) => {
      const current = flowRef.current;
      if (current?.kind !== "call" && current?.kind !== "wait") return null;
      const agent = agentOf(current.serverId, current.agentId);
      return carPicture(agent, mood) ?? carPicture(agent, "idle");
    },
    [agentOf],
  );

  const matching = sameTarget(callsTarget(flow), voice.request);
  const live = matching ? voice.live : null;
  const liveOpen = live?.open ?? false;
  const livePhase = live?.phase ?? "starting";
  const liveMuted = live?.muted ?? false;
  const call: CarCallView | null = live ? { open: liveOpen, phase: livePhase, muted: liveMuted } : null;
  const screen = carScreen(flow, call, text, pictureOf);

  useEffect(() => {
    showCarScreen(screen);
  });

  const callId = voice.request?.id ?? null;
  const heardCall = useRef(callId);
  useEffect(() => {
    if (callId === heardCall.current) return;
    heardCall.current = callId;
    if (callId !== null && !matching) stopCarSpeech();
  }, [callId, matching]);

  useEffect(() => {
    if (!flow || (flow.kind !== "call" && flow.kind !== "channel") || !callsTarget(flow)) return;
    if (matching && !flow.started) setFlow({ ...flow, started: true });
    else if (!matching && flow.started) setFlow(null);
  }, [matching, flow, setFlow]);

  useEffect(() => {
    void loadCarVoiceProfile().catch(() => undefined);
  }, []);

  const voiceProblem = useCallback((): CarVoiceProblem | null => {
    if (!voiceMatchOn()) return "voiceMatch";
    if (!speechNative || !dictationRef.current) return "unavailable";
    return replyVoiceReady() ? null : "replyVoice";
  }, []);

  const endCall = useCallback((target: CarTarget | null) => {
    const { request } = useVoiceCall.getState();
    if (request && sameTarget(target, request)) endRunningCall(request);
  }, []);

  const endOtherCall = useCallback(() => {
    const { request } = useVoiceCall.getState();
    if (request) endRunningCall(request);
  }, []);

  const closeFlow = useCallback(() => {
    const current = flowRef.current;
    if (!current) return;
    stopCarSpeech();
    endCall(callsTarget(current));
    setFlow(null);
  }, [endCall, setFlow]);

  const stillShown = useCallback((session: string) => flowRef.current?.session === session, []);

  const finishWith = useCallback(
    (session: string, words: string) => {
      void say(words).then(() => {
        if (stillShown(session)) setFlow(null);
      });
    },
    [say, stillShown, setFlow],
  );

  const replyVoiceTitles = useCallback((): string[] => {
    const path = { section: t("mobile.settings.voice.title"), setting: t("mobile.settings.voice.engine.title") };
    return useVoiceSettings.getState().engine === "supertonic"
      ? [t("mobile.car.voice.needsVoiceModel", path), t("mobile.car.voice.needsVoiceModelShort")]
      : [t("mobile.car.voice.needsReplyVoice", path), t("mobile.car.voice.needsReplyVoiceShort")];
  }, [t]);

  const alertVoice = useCallback(
    (problem: CarVoiceProblem) => {
      const titles =
        problem === "voiceMatch"
          ? [
              t("mobile.car.voice.needsVoiceMatch", {
                setting: t("mobile.settings.voice.carPlay.toggle"),
                section: t("mobile.settings.voice.title"),
                page: t(CAR_NAME_KEY),
              }),
              t("mobile.car.voice.needsVoiceMatchShort", { setting: t("mobile.settings.voice.carPlay.toggle") }),
            ]
          : problem === "replyVoice"
            ? replyVoiceTitles()
            : [t("mobile.car.voice.unavailable")];
      showCarAlert({ titles, button: t("mobile.car.voice.ok") });
    },
    [t, replyVoiceTitles],
  );

  const startTalk = useCallback(
    (serverId: string, agentId: string) => {
      const agent = agentOfRef.current(serverId, agentId);
      if (!agent) return;
      const target: CarTarget = { kind: "agent", serverId, id: agentId };
      const running = callRunsWith(target);
      const problem = voiceProblem();
      if (problem === "voiceMatch" || (problem && !running)) {
        alertVoice(problem);
        return;
      }
      if (running && sameTarget(callsTarget(flowRef.current), useVoiceCall.getState().request)) return;
      closeFlow();
      setFlow({ kind: "call", session: nextSession("call"), serverId, agentId, name: agent.name, started: false });
      if (!running) beginVoiceCall(target, "phone");
    },
    [voiceProblem, alertVoice, closeFlow, setFlow],
  );

  const readWait = useCallback(
    (current: WaitFlow) => {
      const { wait, name } = current;
      let words: string;
      if (wait.kind === "approval") {
        words = wait.whole
          ? [
              t("mobile.car.speech.approval", { name, request: wait.body }),
              wait.where ? t("mobile.car.speech.folder", { folder: wait.where }) : null,
              wait.why ? t("mobile.car.speech.reason", { reason: wait.why }) : null,
              t("mobile.car.speech.allowOrDeny"),
            ]
              .filter((part): part is string => part !== null)
              .join(" ")
          : t("mobile.car.speech.tooLong", { name });
      } else if (wait.kind === "question") {
        const question = wait.questions[current.question];
        words = question
          ? `${t("mobile.car.speech.question", { name, question: question.question })} ${t("mobile.car.speech.choose")}`
          : t("mobile.car.speech.notInCar", { name });
      } else {
        words = t("mobile.car.speech.notInCar", { name });
      }
      void say(words).then((done) => {
        const shown = flowRef.current;
        if (!done || shown?.kind !== "wait" || shown.session !== current.session || shown.stage !== "reading") return;
        setFlow({ ...shown, stage: "ready" });
      });
    },
    [t, say, setFlow],
  );

  const openWait = useCallback(
    (serverId: string, agentId: string) => {
      const shown = watchRef.current?.agents.find((agent) => agent.serverId === serverId && agent.id === agentId);
      if (!shown?.wait) {
        startTalk(serverId, agentId);
        return;
      }
      closeFlow();
      endOtherCall();
      const answerable =
        shown.wait.kind !== "question" || shown.wait.questions.every((question) => question.options.length > 0);
      const next: WaitFlow = {
        kind: "wait",
        session: nextSession("wait"),
        serverId,
        agentId,
        name: shown.name,
        wait: answerable ? shown.wait : { kind: "phone", reason: "question", text: null },
        stage: "reading",
        question: 0,
        answers: {},
        sheet: false,
      };
      setFlow(next);
      readWait(next);
    },
    [startTalk, closeFlow, endOtherCall, setFlow, readWait],
  );

  const serverOnline = useCallback(
    (serverId: string) => showsOnline(readWorkspace().servers.find((server) => server.id === serverId)),
    [readWorkspace],
  );

  const respondApproval = useCallback(
    async (current: WaitFlow, decision: "accept" | "decline") => {
      const { wait, serverId, session, name } = current;
      if (wait.kind !== "approval" || current.stage === "sending") return;
      if (decision === "accept" && (!wait.whole || current.stage !== "ready")) return;
      setFlow({ ...current, stage: "sending" });
      const approval = liveState
        .get()
        .approvalRequests[serverId]?.find((item) => String(item.requestId) === wait.requestId);
      if (!approval) {
        finishWith(session, t("mobile.car.speech.closed"));
        return;
      }
      if (!serverOnline(serverId)) {
        finishWith(session, t("mobile.car.speech.offline"));
        return;
      }
      try {
        await actions.respondToApproval(serverId, { requestId: approval.requestId, decision });
        finishWith(
          session,
          decision === "accept" ? t("mobile.car.speech.allowed", { name }) : t("mobile.car.speech.denied"),
        );
      } catch (error) {
        finishWith(
          session,
          error instanceof InactiveRequestError ? t("mobile.car.speech.closed") : t("mobile.car.speech.failed"),
        );
      }
    },
    [actions, liveState, serverOnline, finishWith, setFlow, t],
  );

  const answerQuestion = useCallback(
    async (current: WaitFlow, option: string) => {
      const { wait, agentId, serverId, session, name } = current;
      if (wait.kind !== "question") return;
      if (option === "") {
        setFlow({ ...current, sheet: false });
        return;
      }
      const question = wait.questions[current.question];
      const label = question?.options[Number(option)];
      if (!question || label === undefined) return;
      const answers = { ...current.answers, [question.id]: [label] };
      if (current.question + 1 < wait.questions.length) {
        const next: WaitFlow = { ...current, question: current.question + 1, answers, sheet: false, stage: "reading" };
        setFlow(next);
        readWait(next);
        return;
      }
      setFlow({ ...current, answers, sheet: false, stage: "sending" });
      const prompt = actions.conversationStore
        .get(agentId)
        ?.messages.find((message) => String(message.questionPrompt?.requestId) === wait.requestId)?.questionPrompt;
      if (!prompt || prompt.resolution) {
        finishWith(session, t("mobile.car.speech.closed"));
        return;
      }
      if (!serverOnline(serverId)) {
        finishWith(session, t("mobile.car.speech.offline"));
        return;
      }
      try {
        await actions.respondToPrompt(agentId, { requestId: prompt.requestId, answers });
        finishWith(session, t("mobile.car.speech.answered", { name }));
      } catch (error) {
        finishWith(
          session,
          error instanceof InactiveRequestError ? t("mobile.car.speech.closed") : t("mobile.car.speech.failed"),
        );
      }
    },
    [actions, serverOnline, finishWith, readWait, setFlow, t],
  );

  const openChannel = useCallback(
    (serverId: string, channelId: string) => {
      const channel = watchRef.current?.channels?.find((item) => item.serverId === serverId && item.id === channelId);
      if (!channel) return;
      closeFlow();
      endOtherCall();
      const session = nextSession("channel");
      setFlow({ kind: "channel", session, serverId, channelId, name: channel.name, stage: "reading", started: false });
      const words =
        channel.unread > 0 && channel.reply
          ? t("mobile.car.speech.messages", {
              name: channel.name,
              messages: t("mobile.car.speech.message", { author: channel.author ?? channel.name, text: channel.reply }),
            })
          : t("mobile.car.speech.noMessages", { name: channel.name });
      void say(words).then((done) => {
        const shown = flowRef.current;
        if (!done || shown?.kind !== "channel" || shown.session !== session) return;
        void actions.channelStore.markRead(serverId, channelId, () => Crypto.randomUUID()).catch(() => undefined);
        const problem = voiceProblem();
        if (problem) {
          setFlow(null);
          alertVoice(problem);
          return;
        }
        setFlow({ ...shown, stage: "call" });
        beginVoiceCall({ kind: "channel", serverId, id: channelId }, "phone");
      });
    },
    [actions, voiceProblem, alertVoice, closeFlow, endOtherCall, say, setFlow, t],
  );

  const followRun = useCallback(
    (current: WorkflowFlow, runId: string) => {
      const until = Date.now() + RUN_POLL_LIMIT_MS;
      const poll = async () => {
        if (!stillShown(current.session) || Date.now() > until) return;
        try {
          const { run } = await actions.loadWorkflowRun(runId, current.serverId);
          const shown = flowRef.current;
          if (shown?.kind !== "workflow" || shown.session !== current.session) return;
          if (run.status === "done") {
            setFlow({ ...shown, stage: "done" });
            void say(t("mobile.car.speech.workflowDone", { name: current.name }));
            return;
          }
          if (run.status === "failed" || run.status === "stopped") {
            setFlow({ ...shown, stage: "failed" });
            void say(t("mobile.car.speech.workflowFailed", { name: current.name }));
            return;
          }
          if (run.status === "approval" && shown.stage !== "approval") {
            setFlow({ ...shown, stage: "approval" });
            void say(t("mobile.car.speech.workflowApproval", { name: current.name }));
          }
        } catch {
          if (!stillShown(current.session)) return;
        }
        setTimeout(() => void poll(), RUN_POLL_MS);
      };
      setTimeout(() => void poll(), RUN_POLL_MS);
    },
    [actions, say, setFlow, stillShown, t],
  );

  const startWorkflow = useCallback(
    async (current: WorkflowFlow) => {
      stopCarSpeech();
      setFlow({ ...current, stage: "running" });
      try {
        const detail = await actions.startWorkflowRun(current.workflowId, current.serverId);
        const shown = flowRef.current;
        if (shown?.kind !== "workflow" || shown.session !== current.session) return;
        const started: WorkflowFlow = { ...shown, runId: detail.run.id };
        setFlow(started);
        void say(t("mobile.car.speech.workflowStarted", { name: current.name }));
        followRun(started, detail.run.id);
      } catch {
        const shown = flowRef.current;
        if (shown?.kind !== "workflow" || shown.session !== current.session) return;
        setFlow({ ...shown, stage: "failed" });
        void say(t("mobile.car.speech.workflowFailed", { name: current.name }));
      }
    },
    [actions, followRun, say, setFlow, t],
  );

  const openWorkflow = useCallback(
    (serverId: string, workflowId: string) => {
      const workflow = workflows.find((item) => item.serverId === serverId && item.id === workflowId);
      if (!workflow) return;
      closeFlow();
      endOtherCall();
      setFlow({
        kind: "workflow",
        session: nextSession("workflow"),
        serverId,
        workflowId,
        name: workflow.title,
        stage: "confirm",
        runId: null,
      });
      void say(t("mobile.car.speech.workflowConfirm", { name: workflow.title }));
    },
    [workflows, closeFlow, endOtherCall, setFlow, say, t],
  );

  const openRow = useCallback(
    (target: CarRowTarget) => {
      if (target.kind === "server") {
        if (target.serverId !== activeServerRef.current) actions.selectServer(target.serverId);
      } else if (target.kind === "channel") openChannel(target.serverId, target.channelId);
      else if (target.kind === "workflow") openWorkflow(target.serverId, target.workflowId);
      else if (target.kind === "talk") startTalk(target.serverId, target.agentId);
      else openWait(target.serverId, target.agentId);
    },
    [actions, startTalk, openWait, openChannel, openWorkflow],
  );

  const press = useCallback(
    (current: CarFlow, pressed: string) => {
      if (pressed === "end" || pressed === "cancel" || pressed === "done" || pressed === "later") {
        closeFlow();
        return;
      }
      if (current.kind === "call" || current.kind === "channel") {
        const { live: running } = useVoiceCall.getState();
        if (pressed === "mute" || pressed === "unmute") running?.toggleMute();
        if (pressed === "stop") running?.interrupt();
        return;
      }
      if (current.kind === "wait") {
        if (pressed === "deny") void respondApproval(current, "decline");
        if (pressed === "allow") void respondApproval(current, "accept");
        if (pressed === "repeat") {
          const next: WaitFlow = { ...current, stage: "reading", sheet: false };
          setFlow(next);
          readWait(next);
        }
        if (pressed === "answer") setFlow({ ...current, sheet: true });
        return;
      }
      if (pressed === "start" && current.stage === "confirm") void startWorkflow(current);
    },
    [closeFlow, respondApproval, readWait, setFlow, startWorkflow],
  );

  const run = useCallback(
    (command: CarCommand) => {
      if (command.type === "row") {
        openRow(command.target);
        return;
      }
      const current = flowRef.current;
      if (!current || current.session !== command.session) return;
      if (command.type === "back") closeFlow();
      else if (command.type === "button") press(current, command.button);
      else if (current.kind === "wait" && current.sheet && command.sheet === questionSheetId(current))
        void answerQuestion(current, command.option);
    },
    [openRow, closeFlow, press, answerQuestion],
  );
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => setCarPlayCommandHandler((command) => runRef.current(command)), []);

  const closeRef = useRef(closeFlow);
  closeRef.current = closeFlow;
  useEffect(
    () => () => {
      closeRef.current();
      showCarScreen(null);
    },
    [],
  );

  return null;
}
