import type {
  RoutineCalendar as HostCalendar,
  RoutineCalendarInput,
  RoutineCalendarRunStatus,
  RoutineCalendarWorkflow,
} from "@openbot/contracts/ipc";
import {
  RoutineCalendar,
  type RoutineCalendarAgent,
  type RoutineCalendarRoutine,
  type RoutineCalendarStatus,
} from "@openbot/ui/features/conversation/RoutineCalendar";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, onSettled } from "solid-js";
import { actionToast } from "../../action-toast";
import { useNavigation } from "../../navigation";
import { useAgents } from "../agents/agents-context";
import { useChannels } from "../channels/channels-context";
import type { RoutinesPort } from "../conversation/routines-port";
import { serverSupportsCapability } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { createPageHeaderFrame } from "../window/page-header-frame";
import { useWindowPage } from "../window/window-page-context";
import { desktopScheduleSource, type ScheduleSource } from "./schedule-port";
import { scheduleRoutineCreate, scheduleRoutinePorts } from "./schedule-routine-create";

const DAY = 86_400_000;

interface SchedulePanelProps {
  serverId: string;
  hostName: string;
  onBack: () => void;
}

export type ScheduleRoutine = HostCalendar["routines"][number];

interface ScheduleViewProps extends SchedulePanelProps {
  source: ScheduleSource;
  agents: RoutineCalendarAgent[];
  channels: readonly { id: string; members: readonly { agentId: string }[] }[];
  channelsSupported: boolean;
  onOpenAgent: (agentId: string) => void;
  onOpenRoutine: (routine: ScheduleRoutine) => void;
  onOpenWorkflow: (workflowId: string) => void;
  onCreateRoutine: (agentId: string) => void;
  routinePorts?: ((agentId: string) => RoutinesPort) | undefined;
}

const SMALLEST_LOADED_SPAN = 28 * DAY;
const KEPT_RANGES = 6;

interface LoadedSchedule {
  range: RoutineCalendarInput;
  calendar: HostCalendar;
  workflows: RoutineCalendarWorkflow[];
}

const loadedSchedules = new Map<string, LoadedSchedule[]>();

function rangeAround(first: number, last: number, smallestSpan = 0): RoutineCalendarInput {
  const pad = Math.max(0, (smallestSpan - (last - first)) / 2);
  return { from: new Date(first - DAY - pad).toISOString(), to: new Date(last + 2 * DAY + pad).toISOString() };
}

function covers(outer: RoutineCalendarInput, inner: RoutineCalendarInput): boolean {
  return Date.parse(outer.from) <= Date.parse(inner.from) && Date.parse(outer.to) >= Date.parse(inner.to);
}

function loadedSchedule(serverId: string, needed: RoutineCalendarInput): LoadedSchedule | undefined {
  return loadedSchedules.get(serverId)?.find((loaded) => covers(loaded.range, needed));
}

function rememberSchedule(serverId: string, loaded: LoadedSchedule): void {
  const others = (loadedSchedules.get(serverId) ?? []).filter(
    (kept) => kept.range.from !== loaded.range.from || kept.range.to !== loaded.range.to,
  );
  loadedSchedules.set(serverId, [loaded, ...others].slice(0, KEPT_RANGES));
}

function coalesced(run: () => Promise<void>): () => void {
  let running = false;
  let again = false;
  return () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    void (async () => {
      try {
        do {
          again = false;
          await run();
        } while (again);
      } finally {
        running = false;
      }
    })();
  };
}

function sameWorkflows(current: readonly RoutineCalendarWorkflow[], next: readonly RoutineCalendarWorkflow[]): boolean {
  return JSON.stringify(current) === JSON.stringify(next);
}

function calendarStatus(status: RoutineCalendarRunStatus, routineActive: boolean): RoutineCalendarStatus {
  switch (status) {
    case "scheduled":
      return routineActive ? "active" : "paused";
    case "queued":
    case "running":
      return "active";
    case "succeeded":
    case "cancelled":
      return "completed";
    case "failed":
    case "interrupted":
    case "needs-attention":
      return "failed";
  }
}

export function SchedulePanel(props: SchedulePanelProps) {
  const { agentList, agentSetupOpen, creatingAgent, setSettingsRequest } = useAgents();
  const { selectAgent } = useNavigation();
  const channels = useChannels();
  const windowPage = useWindowPage();
  const { servers } = useServers();
  const routinePorts = createMemo(() =>
    scheduleRoutinePorts(
      servers().find((server) => server.id === props.serverId),
      undefined,
    ),
  );

  function openRoutine(routine: ScheduleRoutine): void {
    if (routine.owner.kind === "channel") {
      windowPage.showAgents();
      void channels.editChannel(routine.owner.channelId);
      return;
    }
    const agentId = routine.owner.agentId;
    if (agentSetupOpen() && creatingAgent()) return;
    selectAgent(agentId);
    setSettingsRequest({ agentId, nonce: Date.now(), routine: { routineId: routine.id, name: routine.name } });
  }

  function createRoutine(agentId: string): void {
    if (agentSetupOpen() && creatingAgent()) return;
    selectAgent(agentId);
    setSettingsRequest({ agentId, nonce: Date.now(), routine: "new" });
  }

  return (
    <ScheduleView
      {...props}
      source={desktopScheduleSource((serverId) =>
        serverSupportsCapability(
          servers().find((server) => server.id === serverId),
          "routine-calendar-workflows-v1",
        ),
      )}
      agents={agentList()}
      channels={channels.state.channels}
      channelsSupported={channels.supported()}
      onOpenAgent={selectAgent}
      onOpenRoutine={openRoutine}
      onOpenWorkflow={(workflowId) => windowPage.openWorkflows(null, { serverId: props.serverId, workflowId })}
      onCreateRoutine={createRoutine}
      routinePorts={routinePorts()}
    />
  );
}

export function ScheduleView(props: ScheduleViewProps) {
  const { t } = useText();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [now, setNow] = createSignal(new Date());
  const [state, setState] = createStore<{
    phase: "loading" | "ready" | "error";
    calendar: HostCalendar | null;
    workflows: RoutineCalendarWorkflow[];
  }>({
    phase: "loading",
    calendar: null,
    workflows: [],
  });
  let range = rangeAround(Date.now(), Date.now(), SMALLEST_LOADED_SPAN);
  let generation = 0;
  let workflowGeneration = 0;
  const refresh = coalesced(() => load(true));
  const refreshWorkflows = coalesced(() => loadWorkflows());

  async function load(background = false): Promise<void> {
    const request = ++generation;
    workflowGeneration++;
    const serverId = props.serverId;
    const requested = range;
    if (!background)
      setState((draft) => {
        draft.phase = "loading";
      });
    try {
      const [calendar, workflows] = await Promise.all([
        props.source.calendar({ ...requested }, serverId),
        props.source.workflows({ ...requested }, serverId).catch(() => null),
      ]);
      if (request !== generation || props.serverId !== serverId) return;
      const kept = background ? (loadedSchedule(serverId, requested)?.workflows ?? []) : [];
      show(serverId, { range: requested, calendar, workflows: workflows ?? kept });
    } catch {
      if (request !== generation || (background && state.calendar && state.phase !== "loading")) return;
      setState((draft) => {
        draft.phase = "error";
      });
    }
  }

  function show(serverId: string, loaded: LoadedSchedule): void {
    rememberSchedule(serverId, loaded);
    range = loaded.range;
    setNow(new Date());
    showWorkflows(loaded.workflows);
    setState((draft) => {
      draft.calendar = loaded.calendar;
      draft.phase = "ready";
    });
  }

  function showRange(first: number, last: number): void {
    const loaded = loadedSchedule(props.serverId, rangeAround(first, last));
    if (!loaded) {
      range = rangeAround(first, last, SMALLEST_LOADED_SPAN);
      void load();
      return;
    }
    if (state.phase === "ready" && range === loaded.range) return;
    generation++;
    workflowGeneration++;
    show(props.serverId, loaded);
    void load(true);
  }

  async function loadWorkflows(): Promise<void> {
    const request = ++workflowGeneration;
    const serverId = props.serverId;
    const requested = range;
    const workflows = await props.source.workflows({ ...requested }, serverId).catch(() => null);
    if (!workflows || request !== workflowGeneration || props.serverId !== serverId) return;
    const loaded = loadedSchedules.get(serverId)?.find((kept) => kept.range === requested);
    if (loaded) rememberSchedule(serverId, { ...loaded, workflows });
    showWorkflows(workflows);
  }

  function showWorkflows(workflows: RoutineCalendarWorkflow[]): void {
    if (sameWorkflows(state.workflows, workflows)) return;
    setState((draft) => {
      draft.workflows = workflows;
    });
  }

  const visibleRoutines = createMemo(() =>
    (state.calendar?.routines ?? []).filter((routine) => props.channelsSupported || routine.owner.kind !== "channel"),
  );

  const workflows = createMemo(
    () => new Map(state.workflows.map((workflow) => [`workflow:${workflow.workflowId}:${workflow.nodeId}`, workflow])),
  );

  const routines = createMemo<RoutineCalendarRoutine[]>(() => {
    const members = new Map(
      props.channels.map((channel) => [channel.id, channel.members.map((member) => member.agentId)]),
    );
    return [
      ...visibleRoutines().map((routine) => ({
        id: routine.id,
        name: routine.name,
        agentIds:
          routine.owner.kind === "agent" ? [routine.owner.agentId] : (members.get(routine.owner.channelId) ?? []),
        schedule: routine.schedule,
      })),
      ...[...workflows()].map(([id, workflow]) => ({
        id,
        name: workflow.name,
        agentIds: [],
        schedule: workflow.schedule,
        kind: "workflow" as const,
      })),
    ];
  });

  const runs = createMemo(() => {
    const active = new Map(visibleRoutines().map((routine) => [routine.id, routine.active]));
    const routineRuns = (state.calendar?.runs ?? [])
      .filter((run) => active.has(run.routineId))
      .map((run) => ({
        id: run.id,
        routineId: run.routineId,
        at: run.at,
        status: calendarStatus(run.status, active.get(run.routineId) ?? false),
      }));
    const workflowRuns = [...workflows()].flatMap(([routineId, workflow]) =>
      workflow.runs.map((at) => ({ id: `${routineId}@${at}`, routineId, at, status: "active" as const })),
    );
    return [...routineRuns, ...workflowRuns];
  });

  function openRoutine(routineId: string): void {
    const workflow = workflows().get(routineId);
    if (workflow) {
      props.onOpenWorkflow(workflow.workflowId);
      return;
    }
    const routine = state.calendar?.routines.find((candidate) => candidate.id === routineId);
    if (routine) props.onOpenRoutine(routine);
  }

  createEffect(
    () => props.serverId,
    (serverId) => {
      const loaded = loadedSchedule(serverId, range);
      if (loaded) {
        show(serverId, loaded);
        void load(true);
      } else {
        setState((draft) => {
          draft.calendar = null;
          draft.workflows = [];
        });
        void load();
      }
      const unsubscribe = props.source.onStale(serverId, (change) =>
        change === "workflows" ? refreshWorkflows() : refresh(),
      );
      return () => {
        generation++;
        unsubscribe();
      };
    },
  );
  onSettled(() => {
    const clock = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(clock);
  });

  const create = createMemo(() => {
    const ports = props.routinePorts;
    return ports
      ? scheduleRoutineCreate(ports, refresh, () => actionToast.warning(t("routine.settings.runInSaveFailed")))
      : undefined;
  });

  const headerFrame = createPageHeaderFrame();
  return (
    <div class="schedule-pane">
      <RoutineCalendar
        routines={routines()}
        runs={runs()}
        agents={props.agents}
        now={now()}
        timeZone={timeZone}
        hostName={props.hostName}
        state={state.phase}
        onRangeChange={(first, last) => showRange(Date.parse(first), Date.parse(last))}
        onOpenRoutine={openRoutine}
        onOpenAgent={props.onOpenAgent}
        onRetry={() => void load()}
        onCreateRoutine={props.onCreateRoutine}
        create={create()}
        onBack={props.onBack}
        frame={headerFrame()}
      />
    </div>
  );
}
