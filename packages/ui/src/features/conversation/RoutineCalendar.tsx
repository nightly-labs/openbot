import type { RoutineSchedule } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  addCalendarDays,
  addCalendarMonths,
  type CalendarDay,
  calendarDayDate,
  calendarDayOf,
  calendarDays,
  calendarHourExists,
  calendarHourOf,
  calendarMinutesOfDay,
  calendarMonthStart,
  calendarWeekStart,
  clockChangeDay,
} from "@openbot/team-client/routine-calendar-dates";
import {
  Alert,
  AlertActions,
  AlertContent,
  AlertDescription,
  Button,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePause,
  IconButton,
  Plus,
  Popover,
  Skeleton,
  SlidingTabs,
  X,
} from "@openbot/ui";
import { PageHeader, type PageHeaderFrame } from "@openbot/ui/features/window/PageHeader";
import {
  createEffect,
  createMemo,
  createSignal,
  createStore,
  createUniqueId,
  For,
  Match,
  onSettled,
  Show,
  Switch,
  untrack,
} from "solid-js";
import type { AgentProfile } from "../../data";
import { useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";
import {
  type RoutineCalendarCreate,
  RoutineCalendarCreateCard,
  type RoutineCalendarSlot,
} from "./RoutineCalendarCreateCard";
import { RoutineCalendarEmpty } from "./RoutineCalendarEmpty";
import {
  initialTimelineFocusMinutes,
  layoutDayTimeline,
  MINUTES_PER_DAY,
  type RoutineCalendarTone,
  routineCalendarTone,
  TIMELINE_HOURS,
  type TimelineInput,
} from "./routine-calendar-layout";
import { routineScheduleSummary } from "./routine-schedule-ui";

export type RoutineCalendarStatus = "active" | "paused" | "failed" | "completed";
export type RoutineCalendarView = "month" | "week" | "day";
export type RoutineCalendarAgent = Pick<AgentProfile, "id" | "name" | "avatarSeed" | "avatarHue" | "avatarUrl">;

export interface RoutineCalendarRoutine {
  id: string;
  name: string;
  agentIds: string[];
  schedule: RoutineSchedule;
}

export interface RoutineCalendarRun {
  id: string;
  routineId: string;
  at: string;
  status: RoutineCalendarStatus;
}

export interface RoutineCalendarProps {
  routines: RoutineCalendarRoutine[];
  runs: RoutineCalendarRun[];
  agents: RoutineCalendarAgent[];
  now: Date;
  timeZone: string;
  state?: "ready" | "loading" | "error";
  errorText?: string;
  initialView?: RoutineCalendarView;
  weekStartsOn?: number;
  onRangeChange?: (first: CalendarDay, last: CalendarDay) => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenAgent: (agentId: string) => void;
  onRetry?: () => void;
  onCreateRoutine?: (agentId: string) => void;
  create?: RoutineCalendarCreate | undefined;
  onBack?: () => void;
  hostName?: string;
  frame?: PageHeaderFrame | undefined;
}

interface CalendarEntry {
  run: RoutineCalendarRun;
  routine: RoutineCalendarRoutine;
  agents: RoutineCalendarAgent[];
  tone: RoutineCalendarTone;
  minutesOfDay: number;
}

interface OverflowPopoverState {
  day: CalendarDay;
  entries: CalendarEntry[];
  x: number;
  y: number;
}

const MONTH_CELL_LIMIT = 3;
const UPCOMING_LIMIT = 6;
const WEEK_MAX_COLUMNS = 2;
const DAY_MAX_COLUMNS = 4;

const STATUS_LABEL = {
  active: "routine.settings.active",
  paused: "routine.settings.paused",
  failed: "routine.runStatus.failed",
  completed: "routine.calendar.completed",
} as const satisfies Record<RoutineCalendarStatus, AppTextKey>;

const PREVIOUS_LABEL = {
  month: "routine.calendar.previousMonth",
  week: "routine.calendar.previousWeek",
  day: "routine.calendar.previousDay",
} as const satisfies Record<RoutineCalendarView, AppTextKey>;

const NEXT_LABEL = {
  month: "routine.calendar.nextMonth",
  week: "routine.calendar.nextWeek",
  day: "routine.calendar.nextDay",
} as const satisfies Record<RoutineCalendarView, AppTextKey>;

function slotHourOf(time: string): number | null {
  const hour = Number.parseInt(time.slice(0, 2), 10);
  return Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : null;
}

function localizedZoneOffset(day: CalendarDay, timeZone: string, locale: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(calendarDayDate(day));
    return parts.find((part) => part.type === "timeZoneName")?.value ?? "";
  } catch {
    return "";
  }
}

export function RoutineCalendar(props: RoutineCalendarProps) {
  const text = useText();
  const { t, format } = text;
  const today = () => calendarDayOf(props.now, props.timeZone);
  const nowMinutes = () => calendarMinutesOfDay(props.now, props.timeZone);
  const nowHour = () => calendarHourOf(props.now, props.timeZone);

  const [state, setState] = createStore(
    untrack(() => ({
      view: props.initialView ?? "week",
      anchor: calendarDayOf(props.now, props.timeZone),
    })),
  );
  const [overflow, setOverflow] = createSignal<OverflowPopoverState | null>(null);

  const daysFor = (anchor: CalendarDay, view: RoutineCalendarView) => {
    if (view === "day") return [anchor];
    const weekStartsOn = props.weekStartsOn ?? 1;
    if (view === "week") return calendarDays(calendarWeekStart(anchor, weekStartsOn), 7);
    const next = addCalendarMonths(anchor, 1);
    const days: CalendarDay[] = [];
    for (let week = calendarWeekStart(calendarMonthStart(anchor), weekStartsOn); week < next; ) {
      days.push(...calendarDays(week, 7));
      week = addCalendarDays(week, 7);
    }
    return days;
  };
  const visibleDays = createMemo(() => daysFor(state.anchor, state.view));

  const visibleZoneOffset = createMemo(() => {
    const days = visibleDays();
    const first = days[0];
    const last = days.at(-1);
    if (!first || !last) return "";
    const startOffset = localizedZoneOffset(first, props.timeZone, format.locale);
    const endOffset = localizedZoneOffset(last, props.timeZone, format.locale);
    return startOffset === endOffset ? startOffset : "";
  });

  const entries = createMemo(() => {
    const routines = new Map(props.routines.map((routine) => [routine.id, routine]));
    const agents = new Map(props.agents.map((agent) => [agent.id, agent]));
    const result: CalendarEntry[] = [];
    for (const run of props.runs) {
      const routine = routines.get(run.routineId);
      if (!routine) continue;
      const runAgents = routine.agentIds.flatMap((id) => agents.get(id) ?? []);
      const instant = new Date(run.at);
      result.push({
        run,
        routine,
        agents: runAgents,
        tone: routineCalendarTone(runAgents[0], routine.id),
        minutesOfDay: calendarMinutesOfDay(instant, props.timeZone),
      });
    }
    return result.sort((left, right) => Date.parse(left.run.at) - Date.parse(right.run.at));
  });

  const entriesByDay = createMemo(() => {
    const byDay = new Map<CalendarDay, CalendarEntry[]>();
    const pausedDays = new Set<string>();
    for (const entry of entries()) {
      const day = calendarDayOf(new Date(entry.run.at), props.timeZone);
      if (entry.run.status === "paused") {
        const pausedDay = `${entry.routine.id}@${day}`;
        if (pausedDays.has(pausedDay)) continue;
        pausedDays.add(pausedDay);
      }
      const list = byDay.get(day);
      if (list) list.push(entry);
      else byDay.set(day, [entry]);
    }
    return byDay;
  });

  const upcoming = createMemo(() =>
    entries()
      .filter((entry) => entry.run.status === "active" && Date.parse(entry.run.at) >= props.now.getTime())
      .slice(0, UPCOMING_LIMIT),
  );

  const outsideMonth = (day: CalendarDay) =>
    state.view === "month" && calendarMonthStart(day) !== calendarMonthStart(state.anchor);
  const clockChange = createMemo(() =>
    clockChangeDay(
      visibleDays().filter((day) => !outsideMonth(day)),
      props.timeZone,
    ),
  );

  const dayText = (day: CalendarDay, options: Intl.DateTimeFormatOptions) =>
    format.date(calendarDayDate(day), { ...options, timeZone: "UTC" });
  const longDay = (day: CalendarDay) => dayText(day, { weekday: "long", month: "long", day: "numeric" });
  const timeText = (at: string) =>
    format.date(new Date(at), { hour: "numeric", minute: "2-digit", timeZone: props.timeZone });
  const hourText = (hour: number) =>
    format.date(new Date(Date.UTC(2026, 0, 1, hour)), { hour: "numeric", timeZone: "UTC" });
  const statusText = (status: RoutineCalendarStatus) => t(STATUS_LABEL[status]);

  const rangeLabel = () => {
    const days = visibleDays();
    const first = days[0] ?? state.anchor;
    const last = days.at(-1) ?? state.anchor;
    if (state.view === "day") return longDay(first);
    if (state.view === "month") return dayText(state.anchor, { month: "long", year: "numeric" });
    return t("routine.calendar.range", {
      start: dayText(first, { month: "short", day: "numeric" }),
      end: dayText(last, { month: "short", day: "numeric", year: "numeric" }),
    });
  };

  let heading: HTMLHeadingElement | undefined;
  const moveTo = (anchor: CalendarDay, view: RoutineCalendarView = state.view) => {
    setOverflow(null);
    setState((draft) => {
      draft.anchor = anchor;
      draft.view = view;
    });
    const days = daysFor(anchor, view);
    const first = days[0];
    const last = days.at(-1);
    if (first && last) props.onRangeChange?.(first, last);
  };
  const moveFrom = (anchor: CalendarDay, view?: RoutineCalendarView) => {
    moveTo(anchor, view);
    heading?.focus();
  };
  const step = (direction: -1 | 1) =>
    moveTo(
      state.view === "month"
        ? addCalendarMonths(state.anchor, direction)
        : addCalendarDays(state.anchor, direction * (state.view === "week" ? 7 : 1)),
    );
  const showsToday = () =>
    state.view === "month"
      ? calendarMonthStart(state.anchor) === calendarMonthStart(today())
      : visibleDays().includes(today());

  const upcomingWhen = (at: string) => {
    const day = calendarDayOf(new Date(at), props.timeZone);
    const time = timeText(at);
    if (day === today()) return t("routine.history.today", { time });
    if (day === addCalendarDays(today(), 1)) return t("routine.calendar.tomorrowAt", { time });
    return t("routine.card.nextRunAt", {
      day: dayText(day, { weekday: "short", month: "short", day: "numeric" }),
      time,
    });
  };

  const weekdayHeads = () => (
    <Show when={state.view === "month"}>
      <div class="routine-planner-weekdays" aria-hidden="true">
        <For each={visibleDays().slice(0, 7)}>{(day) => <span>{dayText(day, { weekday: "short" })}</span>}</For>
      </div>
    </Show>
  );

  const [slot, setSlot] = createSignal<RoutineCalendarSlot | null>(null);
  const creates = () => props.create !== undefined && props.agents.length > 0;
  const opensDay = (day: CalendarDay) =>
    creates() && (day > today() || (day === today() && nowHour() < 23)) && !outsideMonth(day);
  const opensHour = (day: CalendarDay, hour: number) =>
    opensDay(day) &&
    (day > today() || (day === today() && hour > nowHour())) &&
    calendarHourExists(day, hour, props.timeZone);
  const slotTime = (day: CalendarDay, hour?: number) => {
    const next = day === today() ? nowHour() + 1 : 9;
    const chosen = hour !== undefined && opensHour(day, hour) ? hour : next;
    return `${String(chosen).padStart(2, "0")}:00`;
  };
  const openSlot = (day: CalendarDay, x: number, y: number, hour?: number) => {
    if (!opensDay(day)) return false;
    if (hour !== undefined && !opensHour(day, hour)) return false;
    setOverflow(null);
    setSlot({ day, time: slotTime(day, hour), x, y });
    return true;
  };

  const slotTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    const hourSlot = target.closest<HTMLElement>("[data-slot-hour]");
    const column = target.closest<HTMLElement>("li.routine-planner-day-col[data-day]");
    if (column?.dataset.day) {
      const hour = hourSlot?.dataset.slotHour;
      return { day: column.dataset.day, hour: hour === undefined ? undefined : Number(hour) };
    }
    const cell = target.closest<HTMLElement>("li.routine-planner-day[data-day]");
    if (cell?.dataset.day) return { day: cell.dataset.day, hour: undefined };
    return null;
  };

  let root: HTMLElement | undefined;
  onSettled(() => {
    const element = root;
    if (!element) return;
    const menu = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || event.target.closest("button, a, [role='button']")) return;
      const found = slotTarget(event.target);
      if (found && openSlot(found.day, event.clientX, event.clientY, found.hour)) event.preventDefault();
    };
    let closing = false;
    const press = (event: PointerEvent) => {
      if (event.button === 0)
        closing =
          (slot() !== null || overflow() !== null) && event.target instanceof Node && element.contains(event.target);
    };
    const click = (event: MouseEvent) => {
      if (closing) {
        closing = false;
        return;
      }
      if (!(event.target instanceof Element) || event.target.closest("button, a, [role='button']")) return;
      const found = slotTarget(event.target);
      if (found) openSlot(found.day, event.clientX, event.clientY, found.hour);
    };
    window.addEventListener("pointerdown", press, true);
    element.addEventListener("contextmenu", menu);
    element.addEventListener("click", click);
    return () => {
      window.removeEventListener("pointerdown", press, true);
      element.removeEventListener("contextmenu", menu);
      element.removeEventListener("click", click);
    };
  });

  const empty = () => (props.state ?? "ready") === "ready" && props.routines.length === 0;
  const emptyMonth = createMemo(() => daysFor(today(), "month"));

  return (
    <section
      ref={root}
      class="routine-planner"
      aria-labelledby="routine-planner-heading"
      data-view={state.view}
      data-create={creates() ? "" : undefined}
    >
      <div class="routine-planner-header">
        <PageHeader
          class="routine-planner-title"
          title={t("routine.calendar.title")}
          hostName={props.hostName}
          headingId="routine-planner-heading"
          onBack={props.onBack}
          frame={props.frame}
          headingRef={(element) => {
            heading = element;
          }}
        >
          <p>{t("routine.calendar.timeZone", { zone: props.timeZone.replaceAll("_", " ") })}</p>
        </PageHeader>
        <Show when={!empty()}>
          <div class="routine-planner-toolbar">
            <div class="routine-planner-nav">
              <IconButton
                variant="ghost"
                label={t(PREVIOUS_LABEL[state.view])}
                data-cuelume-tap="navigate"
                onClick={() => step(-1)}
              >
                <ChevronLeft aria-hidden="true" />
              </IconButton>
              <Button
                variant="outline"
                size="sm"
                disabled={showsToday()}
                data-cuelume-tap="navigate"
                onClick={() => moveFrom(today())}
              >
                {t("routine.calendar.today")}
              </Button>
              <IconButton
                variant="ghost"
                label={t(NEXT_LABEL[state.view])}
                data-cuelume-tap="navigate"
                onClick={() => step(1)}
              >
                <ChevronRight aria-hidden="true" />
              </IconButton>
              <p class="routine-planner-range" aria-live="polite">
                {rangeLabel()}
              </p>
            </div>
            <SlidingTabs.Root
              value={state.view}
              onChange={(value) => moveTo(state.anchor, value === "day" || value === "month" ? value : "week")}
            >
              <SlidingTabs.List aria-label={t("routine.calendar.view")}>
                <SlidingTabs.Trigger value="day">{t("routine.calendar.viewDay")}</SlidingTabs.Trigger>
                <SlidingTabs.Trigger value="week">{t("routine.calendar.viewWeek")}</SlidingTabs.Trigger>
                <SlidingTabs.Trigger value="month">{t("routine.calendar.viewMonth")}</SlidingTabs.Trigger>
              </SlidingTabs.List>
            </SlidingTabs.Root>
          </div>
        </Show>
        <Show when={!empty() && clockChange()}>
          {(day) => (
            <p class="routine-planner-clock-change">{t("routine.calendar.clockChange", { day: longDay(day()) })}</p>
          )}
        </Show>
      </div>

      <Switch>
        <Match when={(props.state ?? "ready") === "loading"}>
          <div class="routine-planner-body" aria-busy="true">
            <p class="sr-only" role="status">
              {t("routine.calendar.loading")}
            </p>
            <div class="routine-planner-grid">
              {weekdayHeads()}
              <div class="routine-planner-week routine-planner-loading">
                <For each={visibleDays()}>
                  {(day) => (
                    <div class="routine-planner-day" data-outside={outsideMonth(day) ? "" : undefined}>
                      <Skeleton class="routine-planner-skeleton-heading" />
                      <Skeleton class="routine-planner-skeleton-run" />
                      <Skeleton class="routine-planner-skeleton-run" />
                    </div>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Match>
        <Match when={props.state === "error"}>
          <Alert tone="danger" class="routine-planner-error">
            <AlertContent>
              <AlertDescription>{props.errorText ?? t("routine.calendar.loadFailed")}</AlertDescription>
            </AlertContent>
            <Show when={props.onRetry}>
              <AlertActions>
                <Button variant="outline" size="sm" onClick={() => props.onRetry?.()}>
                  {t("common.retry")}
                </Button>
              </AlertActions>
            </Show>
          </Alert>
        </Match>
        <Match when={empty()}>
          <RoutineCalendarEmpty
            days={emptyMonth()}
            today={today()}
            agents={props.agents}
            onCreateRoutine={props.onCreateRoutine}
          />
        </Match>
        <Match when={true}>
          <div class="routine-planner-body">
            <Show
              when={state.view === "month"}
              fallback={
                <RoutineCalendarTimeline
                  mode={state.view === "day" ? "day" : "week"}
                  days={visibleDays()}
                  today={today()}
                  nowMinutes={nowMinutes()}
                  showsToday={showsToday()}
                  timeZoneOffset={visibleZoneOffset()}
                  entriesByDay={entriesByDay()}
                  slot={slot()}
                  opensDay={opensDay}
                  opensHour={opensHour}
                  dayText={dayText}
                  longDay={longDay}
                  hourText={hourText}
                  timeText={timeText}
                  statusText={statusText}
                  onSelectDay={(day) => moveFrom(day, "day")}
                  onOpenRoutine={props.onOpenRoutine}
                  onOpenAgent={props.onOpenAgent}
                  onOpenOverflow={(day, items, anchor) => {
                    const rect = anchor.getBoundingClientRect();
                    setSlot(null);
                    setOverflow({ day, entries: items, x: rect.right, y: rect.top });
                  }}
                  onAddSlot={(day, x, y, hour) => {
                    openSlot(day, x, y, hour);
                  }}
                />
              }
            >
              <div class="routine-planner-grid routine-planner-month-sheet">
                {weekdayHeads()}
                <ol class="routine-planner-week">
                  <For each={visibleDays()}>
                    {(day) => {
                      const dayEntries = () => entriesByDay().get(day) ?? [];
                      const hidden = () => Math.max(0, dayEntries().length - MONTH_CELL_LIMIT);
                      return (
                        <li
                          class="routine-planner-day"
                          aria-current={day === today() ? "date" : undefined}
                          data-day={day}
                          data-past={day < today() ? "" : undefined}
                          data-outside={outsideMonth(day) ? "" : undefined}
                          data-opens={opensDay(day) ? "" : undefined}
                          data-slot={slot()?.day === day ? "" : undefined}
                        >
                          <h3 class="routine-planner-day-heading">
                            <Button
                              variant="ghost"
                              size="xs"
                              class="routine-planner-day-button"
                              aria-label={t("routine.calendar.openDay", { day: longDay(day) })}
                              data-cuelume-tap="navigate"
                              onClick={() => moveFrom(day, "day")}
                            >
                              <span>{dayText(day, { weekday: "short" })}</span>
                              <strong>{dayText(day, { day: "numeric" })}</strong>
                            </Button>
                          </h3>
                          <Show when={dayEntries().length > 0}>
                            <ul class="routine-planner-runs">
                              <For each={dayEntries().slice(0, MONTH_CELL_LIMIT)}>
                                {(entry) => (
                                  <li>
                                    <Button
                                      variant="ghost"
                                      class="routine-planner-run"
                                      data-status={entry.run.status}
                                      data-tone={entry.tone}
                                      aria-label={t("routine.calendar.runLabel", {
                                        name: entry.routine.name,
                                        time: timeText(entry.run.at),
                                        status: statusText(entry.run.status),
                                      })}
                                      onClick={() => props.onOpenRoutine(entry.routine.id)}
                                    >
                                      <RoutineCalendarStatusMark status={entry.run.status} />
                                      <span class="routine-planner-run-time">{timeText(entry.run.at)}</span>
                                      <span class="routine-planner-run-name">{entry.routine.name}</span>
                                      <RoutineCalendarAvatars agents={entry.agents} />
                                    </Button>
                                  </li>
                                )}
                              </For>
                            </ul>
                          </Show>
                          <Show when={hidden() > 0}>
                            <Button
                              variant="ghost"
                              size="xs"
                              class="routine-planner-more"
                              aria-label={t("routine.calendar.showAll", {
                                count: dayEntries().length,
                                day: longDay(day),
                              })}
                              data-cuelume-tap="navigate"
                              onClick={() => moveFrom(day, "day")}
                            >
                              {t("routine.calendar.more", { count: hidden() })}
                            </Button>
                          </Show>
                          <Show when={opensDay(day)}>
                            <IconButton
                              variant="ghost"
                              size="icon-xs"
                              class="routine-planner-add"
                              label={t("routine.calendar.newOn", { day: longDay(day) })}
                              onClick={(event) => {
                                const rect = event.currentTarget.getBoundingClientRect();
                                openSlot(day, rect.right, rect.top);
                              }}
                            >
                              <Plus aria-hidden="true" />
                            </IconButton>
                          </Show>
                        </li>
                      );
                    }}
                  </For>
                </ol>
              </div>
            </Show>

            <aside class="routine-planner-upcoming" aria-labelledby="routine-planner-upcoming-heading">
              <h3 id="routine-planner-upcoming-heading">{t("routine.calendar.upcoming")}</h3>
              <Show
                when={upcoming().length > 0}
                fallback={<p class="routine-planner-note">{t("routine.calendar.upcomingEmpty")}</p>}
              >
                <ul class="routine-planner-entries">
                  <For each={upcoming()}>
                    {(entry) => (
                      <RoutineCalendarEntry
                        entry={entry}
                        when={upcomingWhen(entry.run.at)}
                        statusText={statusText}
                        onOpenRoutine={props.onOpenRoutine}
                        onOpenAgent={props.onOpenAgent}
                      />
                    )}
                  </For>
                </ul>
              </Show>
            </aside>
          </div>
        </Match>
      </Switch>

      <RoutineCalendarOverflowPopover
        state={overflow()}
        longDay={longDay}
        timeText={timeText}
        statusText={statusText}
        onClose={() => setOverflow(null)}
        onOpenRoutine={(routineId) => {
          setOverflow(null);
          props.onOpenRoutine(routineId);
        }}
        onOpenAgent={(agentId) => {
          setOverflow(null);
          props.onOpenAgent(agentId);
        }}
      />

      <Show when={props.create}>
        {(create) => (
          <RoutineCalendarCreateCard
            slot={slot()}
            agents={props.agents}
            create={create()}
            now={props.now}
            onClose={() => setSlot(null)}
          />
        )}
      </Show>
    </section>
  );
}

interface RoutineCalendarTimelineProps {
  mode: "week" | "day";
  days: readonly CalendarDay[];
  today: CalendarDay;
  nowMinutes: number;
  showsToday: boolean;
  timeZoneOffset: string;
  entriesByDay: ReadonlyMap<CalendarDay, CalendarEntry[]>;
  slot: RoutineCalendarSlot | null;
  opensDay: (day: CalendarDay) => boolean;
  opensHour: (day: CalendarDay, hour: number) => boolean;
  dayText: (day: CalendarDay, options: Intl.DateTimeFormatOptions) => string;
  longDay: (day: CalendarDay) => string;
  hourText: (hour: number) => string;
  timeText: (at: string) => string;
  statusText: (status: RoutineCalendarStatus) => string;
  onSelectDay: (day: CalendarDay) => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenAgent: (agentId: string) => void;
  onOpenOverflow: (day: CalendarDay, entries: CalendarEntry[], anchor: HTMLElement) => void;
  onAddSlot: (day: CalendarDay, x: number, y: number, hour?: number) => void;
}

function RoutineCalendarTimeline(props: RoutineCalendarTimelineProps) {
  const text = useText();
  const { t } = text;
  const headingPrefix = createUniqueId();
  let scrollBox: HTMLDivElement | undefined;
  let timelineHead: HTMLDivElement | undefined;
  let hourLines: HTMLDivElement | undefined;

  const activeSlotHour = () => (props.slot ? slotHourOf(props.slot.time) : null);
  const dayHeadingId = (day: CalendarDay) => `${headingPrefix}-day-${day}`;

  createEffect(
    () => {
      const mode = props.mode;
      const firstDay = props.days[0] ?? "";
      const count = props.days.length;
      return untrack(() => {
        const minutes: number[] = [];
        for (const day of props.days) {
          for (const entry of props.entriesByDay.get(day) ?? []) {
            minutes.push(entry.minutesOfDay);
          }
        }
        return {
          key: `${mode}:${firstDay}:${count}`,
          focusMinutes: initialTimelineFocusMinutes(minutes, props.nowMinutes, props.showsToday),
          showsToday: props.showsToday,
        };
      });
    },
    (plan) => {
      const frame = requestAnimationFrame(() => {
        if (!scrollBox || !hourLines) return;
        const hourHeight = hourLines.offsetHeight / TIMELINE_HOURS.length;
        if (hourHeight <= 0) return;
        const headerHeight = timelineHead?.offsetHeight ?? 0;
        const visibleHeight = Math.max(hourHeight, scrollBox.clientHeight - headerHeight);
        const leadOffset = plan.showsToday ? visibleHeight * 0.35 : 0;
        const desired = Math.round((plan.focusMinutes / 60) * hourHeight - leadOffset);
        const maxScroll = Math.max(0, scrollBox.scrollHeight - scrollBox.clientHeight);
        scrollBox.scrollTop = Math.max(0, Math.min(maxScroll, desired));
      });
      return () => cancelAnimationFrame(frame);
    },
  );

  const maxColumns = () => (props.mode === "day" ? DAY_MAX_COLUMNS : WEEK_MAX_COLUMNS);

  return (
    <div
      class="routine-planner-timeline"
      data-mode={props.mode}
      style={{ "--routine-cols": String(props.days.length) }}
    >
      <div ref={scrollBox} class="routine-planner-timeline-scroll">
        <div class="routine-planner-timeline-canvas">
          <div ref={timelineHead} class="routine-planner-timeline-head">
            <div class="routine-planner-timezone-corner" aria-hidden="true">
              <span>{props.timeZoneOffset}</span>
            </div>
            <div class="routine-planner-timeline-days">
              <For each={props.days}>
                {(day) => (
                  <div
                    class="routine-planner-col-head"
                    aria-current={day === props.today ? "date" : undefined}
                    data-past={day < props.today ? "" : undefined}
                    data-opens={props.opensDay(day) ? "" : undefined}
                    data-slot={props.slot?.day === day ? "" : undefined}
                  >
                    <h3 id={dayHeadingId(day)} class="routine-planner-col-heading">
                      <Show
                        when={props.mode === "week"}
                        fallback={
                          <span class="routine-planner-col-static">
                            <span class="routine-planner-col-weekday">{props.dayText(day, { weekday: "short" })}</span>
                            <strong class="routine-planner-col-date">{props.dayText(day, { day: "numeric" })}</strong>
                          </span>
                        }
                      >
                        <Button
                          variant="ghost"
                          class="routine-planner-col-button"
                          aria-label={t("routine.calendar.openDay", { day: props.longDay(day) })}
                          data-cuelume-tap="navigate"
                          onClick={() => props.onSelectDay(day)}
                        >
                          <span class="routine-planner-col-weekday">{props.dayText(day, { weekday: "short" })}</span>
                          <strong class="routine-planner-col-date">{props.dayText(day, { day: "numeric" })}</strong>
                        </Button>
                      </Show>
                    </h3>
                    <Show when={props.mode === "day" && (props.entriesByDay.get(day)?.length ?? 0) === 0}>
                      <p class="routine-planner-col-empty">{t("routine.calendar.dayEmpty")}</p>
                    </Show>
                    <Show when={props.opensDay(day)}>
                      <IconButton
                        variant="ghost"
                        size="icon-xs"
                        class="routine-planner-col-add"
                        label={t("routine.calendar.newOn", { day: props.longDay(day) })}
                        onClick={(event) => {
                          const rect = event.currentTarget.getBoundingClientRect();
                          props.onAddSlot(day, rect.right, rect.top);
                        }}
                      >
                        <Plus aria-hidden="true" />
                      </IconButton>
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </div>

          <div class="routine-planner-timeline-body">
            <div class="routine-planner-axis" aria-hidden="true">
              <For each={TIMELINE_HOURS}>
                {(hour) => (
                  <div class="routine-planner-axis-cell">
                    <Show when={hour > 0}>
                      <span class="routine-planner-axis-label">{props.hourText(hour)}</span>
                    </Show>
                  </div>
                )}
              </For>
            </div>

            <div class="routine-planner-columns">
              <div ref={hourLines} class="routine-planner-hour-lines" aria-hidden="true">
                <For each={TIMELINE_HOURS}>{(hour) => <div class="routine-planner-hour-line" data-hour={hour} />}</For>
              </div>

              <ol class="routine-planner-day-columns">
                <For each={props.days}>
                  {(day) => {
                    const placements = createMemo(() => {
                      const dayEntries = props.entriesByDay.get(day) ?? [];
                      const inputs: TimelineInput<CalendarEntry>[] = dayEntries.map((entry) => ({
                        id: entry.run.id,
                        startMinutes: entry.minutesOfDay,
                        value: entry,
                      }));
                      return layoutDayTimeline(inputs, { maxColumns: maxColumns() });
                    });

                    return (
                      <li
                        class="routine-planner-day-col"
                        aria-labelledby={dayHeadingId(day)}
                        aria-current={day === props.today ? "date" : undefined}
                        data-day={day}
                        data-past={day < props.today ? "" : undefined}
                        data-opens={props.opensDay(day) ? "" : undefined}
                        data-slot={props.slot?.day === day ? "" : undefined}
                      >
                        <div class="routine-planner-hour-slots" aria-hidden="true">
                          <For each={TIMELINE_HOURS}>
                            {(hour) => (
                              <div
                                class="routine-planner-hour-slot"
                                data-slot-hour={hour}
                                data-opens-hour={props.opensHour(day, hour) ? "" : undefined}
                                data-slot-active={props.slot?.day === day && activeSlotHour() === hour ? "" : undefined}
                              />
                            )}
                          </For>
                        </div>

                        <Show when={day === props.today}>
                          <div
                            class="routine-planner-now-line"
                            aria-hidden="true"
                            style={{ top: `${(props.nowMinutes / MINUTES_PER_DAY) * 100}%` }}
                          />
                        </Show>

                        <div class="routine-planner-events">
                          <For each={placements()}>
                            {(placement) => {
                              const positionStyle = () => ({
                                top: `${(placement.topMinutes / MINUTES_PER_DAY) * 100}%`,
                                height: `calc(${(placement.spanMinutes / MINUTES_PER_DAY) * 100}% - 2px)`,
                                "inset-inline-start": `calc(${(placement.column / placement.columns) * 100}% + 2px)`,
                                width: `calc(${(1 / placement.columns) * 100}% - 4px)`,
                              });
                              if (placement.kind === "overflow") {
                                const overflowEntries = placement.clusterItems.map((item) => item.value);
                                return (
                                  <Button
                                    variant="ghost"
                                    class="routine-planner-event routine-planner-event-overflow"
                                    style={positionStyle()}
                                    aria-label={t("routine.calendar.showAll", {
                                      count: overflowEntries.length,
                                      day: props.longDay(day),
                                    })}
                                    onClick={(event) => props.onOpenOverflow(day, overflowEntries, event.currentTarget)}
                                  >
                                    <span class="routine-planner-event-overflow-label">
                                      {t("routine.calendar.more", { count: placement.items.length })}
                                    </span>
                                  </Button>
                                );
                              }
                              const entry = placement.item.value;
                              const runLabel = t("routine.calendar.runLabel", {
                                name: entry.routine.name,
                                time: props.timeText(entry.run.at),
                                status: props.statusText(entry.run.status),
                              });
                              if (props.mode === "day") {
                                return (
                                  <div
                                    class="routine-planner-event-card"
                                    data-status={entry.run.status}
                                    data-tone={entry.tone}
                                    style={positionStyle()}
                                  >
                                    <Button
                                      variant="ghost"
                                      class="routine-planner-event-card-main"
                                      title={runLabel}
                                      aria-label={runLabel}
                                      onClick={() => props.onOpenRoutine(entry.routine.id)}
                                    >
                                      <RoutineCalendarStatusMark status={entry.run.status} />
                                      <span class="routine-planner-event-day-text">
                                        <span class="routine-planner-event-name">{entry.routine.name}</span>
                                        <span class="routine-planner-event-meta">
                                          {t("routine.calendar.entryMeta", {
                                            when: props.timeText(entry.run.at),
                                            schedule: routineScheduleSummary(entry.routine.schedule, false, text),
                                            status: props.statusText(entry.run.status),
                                          })}
                                        </span>
                                      </span>
                                    </Button>
                                    <Show when={entry.agents.length > 0}>
                                      <span class="routine-planner-event-card-agents">
                                        <For each={entry.agents}>
                                          {(agent) => (
                                            <IconButton
                                              variant="ghost"
                                              size="icon-xs"
                                              class="routine-planner-agent"
                                              label={t("routine.calendar.openAgent", { name: agent.name })}
                                              data-cuelume-tap="navigate"
                                              onClick={() => props.onOpenAgent(agent.id)}
                                            >
                                              <AgentAvatar agent={agent} class="routine-planner-avatar" />
                                            </IconButton>
                                          )}
                                        </For>
                                      </span>
                                    </Show>
                                  </div>
                                );
                              }
                              const isSplitWeek = placement.columns > 1;
                              return (
                                <Button
                                  variant="ghost"
                                  class="routine-planner-event"
                                  data-status={entry.run.status}
                                  data-tone={entry.tone}
                                  data-split={isSplitWeek ? "" : undefined}
                                  data-tall={placement.spanMinutes > 32 ? "" : undefined}
                                  style={positionStyle()}
                                  title={runLabel}
                                  aria-label={runLabel}
                                  onClick={() => props.onOpenRoutine(entry.routine.id)}
                                >
                                  <span class="routine-planner-event-head">
                                    <RoutineCalendarStatusMark status={entry.run.status} />
                                    <span class="routine-planner-event-time">{props.timeText(entry.run.at)}</span>
                                    <Show when={!isSplitWeek && entry.agents.length > 0}>
                                      <RoutineCalendarAvatars agents={entry.agents} />
                                    </Show>
                                  </span>
                                  <span class="routine-planner-event-name">{entry.routine.name}</span>
                                </Button>
                              );
                            }}
                          </For>
                        </div>
                      </li>
                    );
                  }}
                </For>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RoutineCalendarOverflowPopoverProps {
  state: OverflowPopoverState | null;
  longDay: (day: CalendarDay) => string;
  timeText: (at: string) => string;
  statusText: (status: RoutineCalendarStatus) => string;
  onClose: () => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenAgent: (agentId: string) => void;
}

function RoutineCalendarOverflowPopover(props: RoutineCalendarOverflowPopoverProps) {
  const { t } = useText();
  let card: HTMLElement | undefined;
  let opener: HTMLElement | null = null;

  createEffect(
    () => props.state,
    (opened) => {
      if (!opened) {
        const focused = document.activeElement;
        const lost = !focused || focused === document.body || Boolean(card?.contains(focused));
        if (opener?.isConnected && lost) opener.focus();
        opener = null;
        return;
      }
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused !== document.body && !card?.contains(focused)) opener = focused;
      const frame = requestAnimationFrame(() => {
        const firstButton = card?.querySelector<HTMLElement>("button");
        firstButton?.focus();
      });
      return () => cancelAnimationFrame(frame);
    },
  );

  onSettled(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented || !props.state || !card) return;
      event.preventDefault();
      event.stopPropagation();
      props.onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });

  return (
    <Popover.Root
      open={props.state !== null}
      onOpenChange={(next) => {
        if (!next) props.onClose();
      }}
      getAnchorRect={() => ({ x: props.state?.x ?? 0, y: props.state?.y ?? 0, width: 0, height: 0 })}
      placement="right-start"
      gutter={8}
      modal={false}
    >
      <Popover.Portal>
        <Popover.Content
          ref={card}
          class="ui-popover-menu-surface routine-planner-overflow-popover"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            card?.querySelector<HTMLElement>("button")?.focus();
          }}
        >
          <Show when={props.state}>
            {(popover) => (
              <>
                <header class="routine-planner-overflow-head">
                  <Popover.Title class="routine-planner-overflow-title">{props.longDay(popover().day)}</Popover.Title>
                  <IconButton variant="ghost" size="icon-sm" label={t("common.close")} onClick={() => props.onClose()}>
                    <X aria-hidden="true" />
                  </IconButton>
                </header>
                <ul class="routine-planner-entries">
                  <For each={popover().entries}>
                    {(entry) => (
                      <RoutineCalendarEntry
                        entry={entry}
                        when={props.timeText(entry.run.at)}
                        statusText={props.statusText}
                        onOpenRoutine={props.onOpenRoutine}
                        onOpenAgent={props.onOpenAgent}
                      />
                    )}
                  </For>
                </ul>
              </>
            )}
          </Show>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface RoutineCalendarEntryProps {
  entry: CalendarEntry;
  when: string;
  statusText: (status: RoutineCalendarStatus) => string;
  onOpenRoutine: (routineId: string) => void;
  onOpenAgent: (agentId: string) => void;
}

function RoutineCalendarEntry(props: RoutineCalendarEntryProps) {
  const text = useText();
  const { t } = text;
  return (
    <li class="routine-planner-entry" data-status={props.entry.run.status}>
      <Button
        variant="ghost"
        class="routine-planner-entry-main"
        aria-label={t("routine.card.open", { name: props.entry.routine.name })}
        onClick={() => props.onOpenRoutine(props.entry.routine.id)}
      >
        <RoutineCalendarStatusMark status={props.entry.run.status} />
        <span class="routine-planner-entry-text">
          <span class="routine-planner-entry-name">{props.entry.routine.name}</span>
          <span class="routine-planner-entry-meta">
            {t("routine.calendar.entryMeta", {
              when: props.when,
              schedule: routineScheduleSummary(props.entry.routine.schedule, false, text),
              status: props.statusText(props.entry.run.status),
            })}
          </span>
        </span>
      </Button>
      <span class="routine-planner-entry-agents">
        <For each={props.entry.agents}>
          {(agent) => (
            <IconButton
              variant="ghost"
              class="routine-planner-agent"
              label={t("routine.calendar.openAgent", { name: agent.name })}
              data-cuelume-tap="navigate"
              onClick={() => props.onOpenAgent(agent.id)}
            >
              <AgentAvatar agent={agent} class="routine-planner-avatar" />
            </IconButton>
          )}
        </For>
      </span>
    </li>
  );
}

function RoutineCalendarAvatars(props: { agents: RoutineCalendarAgent[] }) {
  return (
    <span class="routine-planner-avatars" aria-hidden="true">
      <For each={props.agents.slice(0, 2)}>
        {(agent) => <AgentAvatar agent={agent} motion="idle" class="routine-planner-avatar" />}
      </For>
    </span>
  );
}

function RoutineCalendarStatusMark(props: { status: RoutineCalendarStatus }) {
  return (
    <span class="routine-planner-status" data-status={props.status} aria-hidden="true">
      <Switch fallback={<span class="routine-planner-status-dot" />}>
        <Match when={props.status === "paused"}>
          <CirclePause />
        </Match>
        <Match when={props.status === "failed"}>
          <X />
        </Match>
        <Match when={props.status === "completed"}>
          <Check />
        </Match>
      </Switch>
    </span>
  );
}
