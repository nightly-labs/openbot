import type { RoutineCalendarRoutine, RoutineCalendarRunStatus } from "@openbot/contracts/ipc";
import { type CompactRoutineCalendar, scheduledRunId } from "@openbot/contracts/team-protocol/routine-calendar-v1";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import {
  addCalendarDays,
  type CalendarDay,
  calendarDayDate,
  calendarDayOf,
  calendarDays,
  calendarWeekStart,
} from "@openbot/team-client/routine-calendar-dates";
import { useQueries } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import CirclePause from "lucide-react-native/icons/circle-pause";
import X from "lucide-react-native/icons/x";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { BloubAvatar } from "@/features/agents/components/bloub-avatar";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useChannels } from "@/features/channels/components/use-channels";
import { routinePerfMarks } from "@/features/screen-metrics/perf-marks";
import { DAY_STRIP_LENGTH, DayStrip } from "@/features/servers/components/day-strip";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import { SCHEDULE_WEEK_STARTS_ON, scheduleWeekQuery } from "@/features/servers/model/schedule-weeks";
import { SettingsNote, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { LargeTitleScrollView } from "@/shared/components/large-title";
import { MenuView } from "@/shared/components/menu-view";
import { RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { isAndroid } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";

const DAY = 86_400_000;
const WEEK_DAY_LIMIT = 4;
const UPCOMING_LIMIT = 6;
const AVATAR_LIMIT = 3;
const AVATAR_SIZE = 26;
const PAGE_CONTENT = "gap-7 px-4 pt-3";

type CalendarView = "week" | "day";

type RunStatus = "active" | "paused" | "failed" | "completed";

const STATUS_LABEL = {
  active: "mobile.server.routines.status.active",
  paused: "mobile.server.routines.status.paused",
  failed: "mobile.server.routines.status.failed",
  completed: "mobile.server.routines.status.completed",
} as const satisfies Record<RunStatus, MobileTextKey>;

interface Entry {
  historyId: string | null;
  routine: RoutineCalendarRoutine;
  status: RunStatus;
  day: CalendarDay;
  at: number;
}

type WeekEntries = ReadonlyMap<CalendarDay, Entry[]>;

const DAY_BUCKET_MS = 15 * 60_000;
const weekEntriesCache = new WeakMap<CompactRoutineCalendar, Map<string, WeekEntries>>();

function dayFinder(timeZone: string): (at: number) => CalendarDay {
  const days = new Map<number, CalendarDay>();
  return (at) => {
    const bucket = Math.floor(at / DAY_BUCKET_MS);
    const known = days.get(bucket);
    if (known) return known;
    const day = calendarDayOf(new Date(bucket * DAY_BUCKET_MS), timeZone);
    days.set(bucket, day);
    return day;
  };
}

function weekEntries(calendar: CompactRoutineCalendar, weekStart: CalendarDay, timeZone: string): WeekEntries {
  const key = `${timeZone}\n${weekStart}`;
  const cached = weekEntriesCache.get(calendar)?.get(key);
  if (cached) return cached;
  const ownDays = new Set(calendarDays(weekStart, 7));
  const routines = new Map(calendar.routines.map((routine) => [routine.id, routine]));
  const dayOf = dayFinder(timeZone);
  const byDay = new Map<CalendarDay, Entry[]>();
  const add = (entry: Entry) => {
    const list = byDay.get(entry.day);
    if (list) list.push(entry);
    else byDay.set(entry.day, [entry]);
  };
  for (const run of calendar.runs) {
    const routine = routines.get(run.routineId);
    if (!routine) continue;
    const at = Date.parse(run.at);
    const day = dayOf(at);
    if (ownDays.has(day)) add({ historyId: run.id, routine, status: runStatus(run.status, routine.active), day, at });
  }
  for (const { routineId, times } of calendar.scheduled) {
    const routine = routines.get(routineId);
    if (!routine) continue;
    const status = runStatus("scheduled", routine.active);
    let pausedDay: CalendarDay | null = null;
    for (const at of times) {
      const day = dayOf(at);
      if (!ownDays.has(day)) continue;
      if (status === "paused") {
        if (day === pausedDay) continue;
        pausedDay = day;
      }
      add({ historyId: null, routine, status, day, at });
    }
  }
  for (const list of byDay.values()) list.sort((left, right) => left.at - right.at);
  const forCalendar = weekEntriesCache.get(calendar) ?? new Map<string, WeekEntries>();
  forCalendar.set(key, byDay);
  weekEntriesCache.set(calendar, forCalendar);
  return byDay;
}

function runStatus(status: RoutineCalendarRunStatus, routineActive: boolean): RunStatus {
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

function upcomingEntries(entriesByDay: ReadonlyMap<CalendarDay, Entry[]>, today: CalendarDay, now: number): Entry[] {
  const found: Entry[] = [];
  for (const day of [...entriesByDay.keys()].filter((key) => key >= today).sort()) {
    for (const entry of entriesByDay.get(day) ?? []) {
      if (entry.status !== "active" || entry.at < now) continue;
      found.push(entry);
      if (found.length === UPCOMING_LIMIT) return found;
    }
  }
  return found;
}

export function ServerRoutinesScreen() {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const foreground = String(useCSSVariable("--openbot-text-primary"));
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const queryScope = useQueryScope();
  const server = useMobileWorkspaceSelector((workspace) => workspace.servers.find((item) => item.id === serverId));
  const agents = useMobileWorkspaceSelector((workspace) => workspace.agents);
  const { loadCompactRoutineCalendar } = useMobileWorkspaceActions();
  const { channels } = useChannels(serverId);
  const online = server?.state === "online";
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [now, setNow] = useState(() => new Date());
  const today = calendarDayOf(now, timeZone);
  const [view, setView] = useState<CalendarView>("week");
  const [anchor, setAnchor] = useState(today);
  const [start, setStart] = useState(() => calendarWeekStart(today, SCHEDULE_WEEK_STARTS_ON));
  const shownDays = calendarDays(start, DAY_STRIP_LENGTH);
  const lastDay = shownDays.at(-1) ?? start;
  const days = view === "week" ? shownDays : [anchor];

  const firstWeek = calendarWeekStart(start, SCHEDULE_WEEK_STARTS_ON);
  const lastWeek = calendarWeekStart(lastDay, SCHEDULE_WEEK_STARTS_ON);
  const neededWeeks = firstWeek === lastWeek ? [firstWeek] : [firstWeek, lastWeek];
  const sideWeeks = [addCalendarDays(firstWeek, -7), addCalendarDays(lastWeek, 7)];
  const loadedWeeks = [sideWeeks[0] ?? firstWeek, ...neededWeeks, sideWeeks[1] ?? lastWeek];
  const needed = useQueries({
    queries: neededWeeks.map((weekStart) => ({
      ...scheduleWeekQuery(queryScope, serverId, weekStart, loadCompactRoutineCalendar),
      enabled: online,
    })),
  });
  const neededData = needed.flatMap((week) => (week.data ? [week.data] : []));
  const ready = neededData.length === needed.length;
  const sides = useQueries({
    queries: sideWeeks.map((weekStart) => ({
      ...scheduleWeekQuery(queryScope, serverId, weekStart, loadCompactRoutineCalendar),
      enabled: online && ready,
    })),
  });
  const weeks = [sides[0], ...needed, sides[1]];

  const allLoaded = weeks.every((week) => week?.data !== undefined);
  const failed = needed.some((week) => week.isError);
  useEffect(() => {
    if (ready) routinePerfMarks.routines("shown");
  }, [ready]);
  useEffect(() => {
    if (allLoaded) routinePerfMarks.routines("complete");
  }, [allLoaded]);
  useEffect(() => {
    if (failed) routinePerfMarks.routines("failed");
  }, [failed]);

  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(clock);
  }, []);

  const entriesByDay = new Map<CalendarDay, Entry[]>();
  loadedWeeks.forEach((weekStart, index) => {
    const data = weeks[index]?.data;
    if (!data) return;
    for (const [day, list] of weekEntries(data, weekStart, timeZone)) entriesByDay.set(day, list);
  });
  const countByDay = new Map([...entriesByDay].map(([day, list]) => [day, list.length]));
  const upcoming = upcomingEntries(entriesByDay, today, now.getTime());

  const serverAgents = new Map(agents.filter((agent) => agent.serverId === serverId).map((agent) => [agent.id, agent]));
  const channelById = new Map(channels.map((channel) => [channel.id, channel]));
  const ownerOf = (routine: RoutineCalendarRoutine) => {
    const channel = routine.owner.kind === "channel" ? channelById.get(routine.owner.channelId) : undefined;
    const agentIds =
      routine.owner.kind === "agent"
        ? [routine.owner.agentId]
        : (channel?.members.map((member) => member.agentId) ?? []);
    const runAgents = agentIds.flatMap((id) => serverAgents.get(id) ?? []);
    return { agents: runAgents, name: routine.owner.kind === "agent" ? runAgents[0]?.name : channel?.name };
  };

  const dayText = (day: CalendarDay, options: Intl.DateTimeFormatOptions) =>
    format.date(calendarDayDate(day), { ...options, timeZone: "UTC" });
  const longDay = (day: CalendarDay) => dayText(day, { weekday: "long", month: "long", day: "numeric" });
  const dayTitle = (day: CalendarDay) =>
    day === today ? t("mobile.server.routines.todayTitle", { day: longDay(day) }) : longDay(day);
  const timeText = (at: number) => format.date(new Date(at), { hour: "numeric", minute: "2-digit", timeZone });
  const upcomingWhen = (entry: Entry) => {
    const time = timeText(entry.at);
    if (entry.day === today) return t("mobile.server.routines.todayAt", { time });
    if (entry.day === addCalendarDays(today, 1)) return t("mobile.server.routines.tomorrowAt", { time });
    return t("mobile.server.routines.dayAt", {
      day: dayText(entry.day, { weekday: "short", month: "short", day: "numeric" }),
      time,
    });
  };
  const rangeLabel = t("mobile.server.routines.range", {
    start: dayText(start, { month: "short", day: "numeric" }),
    end: dayText(lastDay, { month: "short", day: "numeric", year: "numeric" }),
  });

  function openRoutine(routine: RoutineCalendarRoutine) {
    if (routine.owner.kind === "agent")
      router.push({
        pathname: "/server-routines/agent-routine",
        params: { agentId: routine.owner.agentId, serverId, recordId: routine.id },
      });
    else
      router.push({
        pathname: "/server-routines/channel-routine",
        params: { channelId: routine.owner.channelId, serverId, recordId: routine.id },
      });
  }

  function selectDay(day: CalendarDay, nextView: CalendarView = view) {
    void haptics.selection();
    setAnchor(day);
    setView(nextView);
  }

  function moveStart(next: CalendarDay) {
    const shift = Math.round((Date.parse(next) - Date.parse(start)) / DAY);
    setStart(next);
    setAnchor((day) => addCalendarDays(day, shift));
  }

  function showToday() {
    setAnchor(today);
    if (!shownDays.includes(today)) setStart(calendarWeekStart(today, SCHEDULE_WEEK_STARTS_ON));
  }

  const renderEntry = (entry: Entry, when: string) => {
    const status = t(STATUS_LABEL[entry.status]);
    const owner = ownerOf(entry.routine);
    return (
      <SettingsRow
        key={entry.historyId ?? scheduledRunId(entry.routine.id, entry.at)}
        leading={<StatusMark status={entry.status} />}
        trailing={owner.agents.length > 0 ? <AgentStack agents={owner.agents} serverId={serverId} /> : undefined}
        supportingText={
          owner.name
            ? t("mobile.server.routines.entryMeta", { when, owner: owner.name, status })
            : t("mobile.server.routines.entryMetaShort", { when, status })
        }
        onPress={() => openRoutine(entry.routine)}
      >
        <Typography.Paragraph numberOfLines={1}>{entry.routine.name}</Typography.Paragraph>
      </SettingsRow>
    );
  };

  const emptyRow = (key: MobileTextKey) => (
    <SettingsRow>
      <Typography.Paragraph className="text-grouped-secondary">{t(key)}</Typography.Paragraph>
    </SettingsRow>
  );

  const header = isAndroid ? (
    <Stack.Screen
      options={{
        headerRight: () => (
          <MenuView
            colorScheme={theme === "dark" ? "dark" : "light"}
            actions={[
              {
                id: "today",
                title: t("mobile.server.routines.today"),
                attributes: { disabled: days.includes(today) },
              },
              { id: "day", title: t("mobile.server.routines.viewDay"), state: view === "day" ? "on" : "off" },
              { id: "week", title: t("mobile.server.routines.viewWeek"), state: view === "week" ? "on" : "off" },
            ]}
            onPressAction={({ nativeEvent }) => {
              if (nativeEvent.event === "today") showToday();
              if (nativeEvent.event === "day") selectDay(anchor, "day");
              if (nativeEvent.event === "week") selectDay(anchor, "week");
            }}
          >
            <View
              accessible
              accessibilityRole="button"
              accessibilityLabel={t("mobile.server.routines.view")}
              className="min-h-11 flex-row items-center gap-1 px-2"
            >
              <Typography.Paragraph>
                {t(view === "week" ? "mobile.server.routines.viewWeek" : "mobile.server.routines.viewDay")}
              </Typography.Paragraph>
              <ChevronDown color={foreground} size={18} />
            </View>
          </MenuView>
        ),
      }}
    />
  ) : (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu
        accessibilityLabel={t("mobile.server.routines.view")}
        title={t("mobile.server.routines.view")}
      >
        <Stack.Toolbar.Label>
          {t(view === "week" ? "mobile.server.routines.viewWeek" : "mobile.server.routines.viewDay")}
        </Stack.Toolbar.Label>
        <Stack.Toolbar.MenuAction icon="calendar.badge.clock" disabled={days.includes(today)} onPress={showToday}>
          {t("mobile.server.routines.today")}
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.MenuAction
          icon="calendar.day.timeline.left"
          isOn={view === "day"}
          onPress={() => selectDay(anchor, "day")}
        >
          {t("mobile.server.routines.viewDay")}
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.MenuAction icon="calendar" isOn={view === "week"} onPress={() => selectDay(anchor, "week")}>
          {t("mobile.server.routines.viewWeek")}
        </Stack.Toolbar.MenuAction>
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );

  const title = t("mobile.app.route.schedule");
  if (!server)
    return (
      <LargeTitleScrollView title={title} contentContainerClassName={PAGE_CONTENT}>
        <SettingsNote>{t("mobile.server.unavailable")}</SettingsNote>
      </LargeTitleScrollView>
    );

  return (
    <>
      {header}
      <LargeTitleScrollView title={title} caption={server.name} contentContainerClassName={PAGE_CONTENT}>
        <View className="gap-2">
          <Typography.Paragraph
            weight="medium"
            align="center"
            accessibilityRole="adjustable"
            accessibilityLiveRegion="polite"
            accessibilityActions={[
              { name: "decrement", label: t("mobile.server.routines.previousWeek") },
              { name: "increment", label: t("mobile.server.routines.nextWeek") },
            ]}
            onAccessibilityAction={(event) =>
              moveStart(addCalendarDays(start, event.nativeEvent.actionName === "increment" ? 7 : -7))
            }
          >
            {rangeLabel}
          </Typography.Paragraph>
          <DayStrip
            start={start}
            today={today}
            selected={view === "day" ? anchor : null}
            counts={countByDay}
            weekdayText={(day) => dayText(day, { weekday: "narrow" })}
            dayNumberText={(day) => dayText(day, { day: "numeric" })}
            dayLabel={(day, count) => t("mobile.server.routines.dayLabel", { day: longDay(day), count })}
            onSelectDay={(day) => selectDay(day, "day")}
            onStartChange={moveStart}
          />
        </View>

        {!online && !ready ? (
          <ServerUnavailableView serverId={server.id} cause="offline" message={t("mobile.server.routines.offline")} />
        ) : needed.some((week) => week.isError) ? (
          <View className="px-4">
            <RetryLine
              message={t("mobile.server.routines.loadFailed")}
              retrying={needed.some((week) => week.isFetching)}
              onRetry={() => {
                for (const week of needed) if (week.isError) void week.refetch();
              }}
            />
          </View>
        ) : !ready ? (
          <SettingsNote>{t("mobile.server.routines.loading")}</SettingsNote>
        ) : neededData.every((data) => data.routines.length === 0) ? (
          <SettingsNote>{t("mobile.server.routines.empty")}</SettingsNote>
        ) : (
          <>
            {view === "week" ? (
              shownDays.map((day) => {
                const dayEntries = entriesByDay.get(day) ?? [];
                const hidden = dayEntries.length - WEEK_DAY_LIMIT;
                return (
                  <SettingsSection key={day} title={dayTitle(day)}>
                    {dayEntries.length > 0
                      ? dayEntries.slice(0, WEEK_DAY_LIMIT).map((entry) => renderEntry(entry, timeText(entry.at)))
                      : emptyRow("mobile.server.routines.dayEmpty")}
                    {hidden > 0 ? (
                      <SettingsRow
                        accessibilityLabel={t("mobile.server.routines.showAll", {
                          count: dayEntries.length,
                          day: longDay(day),
                        })}
                        onPress={() => selectDay(day, "day")}
                      >
                        <Typography.Paragraph className="text-accent-text">
                          {t("mobile.server.routines.more", { count: hidden })}
                        </Typography.Paragraph>
                      </SettingsRow>
                    ) : null}
                  </SettingsSection>
                );
              })
            ) : (
              <SettingsSection title={dayTitle(anchor)}>
                {(entriesByDay.get(anchor) ?? []).length > 0
                  ? (entriesByDay.get(anchor) ?? []).map((entry) => renderEntry(entry, timeText(entry.at)))
                  : emptyRow("mobile.server.routines.dayEmpty")}
              </SettingsSection>
            )}
            {view === "day" && anchor === today ? (
              <SettingsSection title={t("mobile.server.routines.upcoming")}>
                {upcoming.length > 0
                  ? upcoming.map((entry) => renderEntry(entry, upcomingWhen(entry)))
                  : emptyRow("mobile.server.routines.upcomingEmpty")}
              </SettingsSection>
            ) : null}
          </>
        )}
        <Typography.Paragraph type="body-xs" className="px-4 text-grouped-secondary">
          {t("mobile.server.routines.timeZone", { zone: timeZone.replaceAll("_", " ") })}
        </Typography.Paragraph>
      </LargeTitleScrollView>
    </>
  );
}

function AgentStack({ agents, serverId }: { agents: MobileAgent[]; serverId: string }) {
  const shown = agents.slice(0, AVATAR_LIMIT);
  const hidden = agents.length - shown.length;
  return (
    <View className="flex-row items-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shown.map((agent, index) => (
        <View key={agent.id} style={{ marginLeft: index === 0 ? 0 : -AVATAR_SIZE / 3 }}>
          <BloubAvatar
            agentId={agent.id}
            serverId={serverId}
            hue={agent.avatarHue}
            color={agent.avatarColor}
            seed={agent.avatarSeed}
            size={AVATAR_SIZE}
            animateIdle={false}
          />
        </View>
      ))}
      {hidden > 0 ? (
        <Typography type="body-xs" className="ml-1 text-grouped-secondary">
          +{hidden}
        </Typography>
      ) : null}
    </View>
  );
}

function StatusMark({ status }: { status: RunStatus }) {
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const accent = String(useCSSVariable("--openbot-accent-text"));
  const success = String(useCSSVariable("--openbot-success-text"));
  const danger = String(useCSSVariable("--openbot-danger-text"));
  return (
    <View className="size-4 items-center justify-center">
      {status === "paused" ? (
        <CirclePause color={muted} size={16} />
      ) : status === "failed" ? (
        <X color={danger} size={16} />
      ) : status === "completed" ? (
        <Check color={success} size={16} />
      ) : (
        <View className="size-2 rounded-full" style={{ backgroundColor: accent }} />
      )}
    </View>
  );
}
