import type {
  AgentEvent,
  RoutineCalendar,
  RoutineCalendarInput,
  RoutineCalendarWorkflow,
  TeamRealtimeEvent,
} from "@openbot/contracts/ipc";

export type ScheduleChange = "calendar" | "workflows";

export interface ScheduleSource {
  calendar(input: RoutineCalendarInput, serverId: string): Promise<RoutineCalendar>;
  workflows(input: RoutineCalendarInput, serverId: string): Promise<RoutineCalendarWorkflow[]>;
  onStale(serverId: string, stale: (change: ScheduleChange) => void): () => void;
}

export function scheduleChange(
  event: AgentEvent | TeamRealtimeEvent,
  showsWorkflows: () => boolean,
): ScheduleChange | null {
  if (
    event.type === "routines-changed" ||
    event.type === "channel-routines-changed" ||
    event.type === "agents-changed" ||
    (event.type === "turn-completed" && event.origin === "routine")
  )
    return "calendar";
  return event.type === "workflows-changed" && showsWorkflows() ? "workflows" : null;
}

export function desktopScheduleSource(showsWorkflows: (serverId: string) => boolean): ScheduleSource {
  return {
    calendar: (input, serverId) => window.openbot.agent.routineCalendar(input, serverId),
    workflows: (input, serverId) => window.openbot.agent.routineCalendarWorkflows(input, serverId),
    onStale(serverId, stale) {
      const unsubscribe = window.openbot.agent.onScopedEvent((scoped) => {
        if (scoped.serverId !== serverId) return;
        const change = scheduleChange(scoped.event, () => showsWorkflows(serverId));
        if (change) stale(change);
      });
      const reconnect = window.openbot.servers.onEvent((servers) => {
        if (servers.some((server) => server.id === serverId && server.state === "online")) stale("calendar");
      });
      return () => {
        unsubscribe();
        reconnect();
      };
    },
  };
}
