import type { CentralAuthUser, ServerRecap, ServerSummary } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { Button, IconButton } from "../../button";
import { Dialog } from "../../complex";
import { Confetti } from "../../confetti";
import type { AgentProfile } from "../../data";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Film,
  Flame,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Share2,
  Sun,
  X,
} from "../../icons";
import { PlushMascot } from "../../plush-loader";
import { Switch } from "../../switch";
import { type TextValue, useText } from "../../text";
import { UserAvatar } from "../../user-avatar";
import { AgentAvatar } from "../agents/AgentAvatar";
import { ServerMark } from "../servers/ServerRail";
import { buildWrappedStory, hasRecapActivity, type WrappedHighlight, type WrappedStory } from "./wrapped-story";
import {
  recordWrappedVideo,
  saveWrappedVideo,
  type WrappedVideoInput,
  type WrappedVideoText,
  wrappedVideoFormat,
} from "./wrapped-video";

export type WrappedAgentLook = Pick<AgentProfile, "id" | "avatarSeed" | "avatarHue" | "avatarColor" | "avatarUrl">;

export interface WrappedDialogProps {
  open: boolean;
  recap: ServerRecap | null;
  failed: boolean;
  server: Pick<ServerSummary, "id" | "name" | "logoUrl" | "appearance">;
  user: Pick<CentralAuthUser, "name" | "email" | "avatarUrl"> | null;
  agents: readonly WrappedAgentLook[];
  onClose: () => void;
  onRetry: () => void;
  onStartChat: () => void;
}

type SlideKind = "intro" | "kickoff" | "roster" | "stack" | WrappedHighlight | "reveal" | "share";

interface Layer {
  id: number;
  index: number;
  enter: "none" | "forward" | "back";
  x: number;
  y: number;
}

interface SlideContext {
  story: WrappedStory;
  server: WrappedDialogProps["server"];
  user: WrappedDialogProps["user"];
  look: (agentId: string) => WrappedAgentLook;
  onReplay: () => void;
}

const CARD_LABEL = {
  intro: "wrapped.title",
  kickoff: "wrapped.card.kickoff",
  roster: "wrapped.card.roster",
  stack: "wrapped.card.stack",
  agentShare: "wrapped.card.agentShare",
  agentWeeks: "wrapped.card.agentWeeks",
  rotation: "wrapped.card.rotation",
  modelWeeks: "wrapped.card.modelWeeks",
  modelMix: "wrapped.card.modelMix",
  scheduledRuns: "wrapped.card.scheduledRuns",
  onRepeat: "wrapped.card.onRepeat",
  activeWeeks: "wrapped.card.activeWeeks",
  peakWeeks: "wrapped.card.peakWeeks",
  comeback: "wrapped.card.comeback",
  aiHour: "wrapped.card.aiHour",
  weekend: "wrapped.card.weekend",
  reveal: "wrapped.card.reveal",
  share: "wrapped.card.share",
} as const satisfies Record<SlideKind, AppTextKey>;

const CARD_DURATION: Record<SlideKind, number | null> = {
  intro: 6_000,
  kickoff: 8_500,
  roster: 7_000,
  stack: 8_500,
  agentShare: 7_000,
  agentWeeks: 7_500,
  rotation: 7_500,
  modelWeeks: 7_500,
  modelMix: 7_500,
  scheduledRuns: 8_000,
  onRepeat: 7_000,
  activeWeeks: 7_500,
  peakWeeks: 7_500,
  comeback: 7_500,
  aiHour: 7_500,
  weekend: 7_500,
  reveal: 9_000,
  share: null,
};

const PROFILE_TITLE = {
  routineKeeper: "wrapped.profile.routineKeeper",
  automator: "wrapped.profile.automator",
  nightShift: "wrapped.profile.nightShift",
  dynamicDuo: "wrapped.profile.dynamicDuo",
  teamCaptain: "wrapped.profile.teamCaptain",
  modelLoyalist: "wrapped.profile.modelLoyalist",
  modelExplorer: "wrapped.profile.modelExplorer",
  comeback: "wrapped.profile.comeback",
  sprinter: "wrapped.profile.sprinter",
  regular: "wrapped.profile.regular",
  earlyBird: "wrapped.profile.earlyBird",
  nightOwl: "wrapped.profile.nightOwl",
  weekendBuilder: "wrapped.profile.weekendBuilder",
} as const satisfies Record<Exclude<WrappedStory["profile"], "highlight">, AppTextKey>;

const PROFILE_LINE = {
  routineKeeper: "wrapped.profile.routineKeeper.line",
  automator: "wrapped.profile.automator.line",
  nightShift: "wrapped.profile.nightShift.line",
  dynamicDuo: "wrapped.profile.dynamicDuo.line",
  teamCaptain: "wrapped.profile.teamCaptain.line",
  modelLoyalist: "wrapped.profile.modelLoyalist.line",
  modelExplorer: "wrapped.profile.modelExplorer.line",
  comeback: "wrapped.profile.comeback.line",
  sprinter: "wrapped.profile.sprinter.line",
  regular: "wrapped.profile.regular.line",
  earlyBird: "wrapped.profile.earlyBird.line",
  nightOwl: "wrapped.profile.nightOwl.line",
  weekendBuilder: "wrapped.profile.weekendBuilder.line",
} as const satisfies Record<Exclude<WrappedStory["profile"], "highlight">, AppTextKey>;

const DAYPART_LINE = {
  morning: "wrapped.aiHour.morning",
  afternoon: "wrapped.aiHour.afternoon",
  evening: "wrapped.aiHour.evening",
  night: "wrapped.aiHour.night",
} as const satisfies Record<WrappedStory["daypart"], AppTextKey>;

const NAMED_PROFILES: ReadonlySet<WrappedStory["profile"]> = new Set(["routineKeeper", "dynamicDuo"]);
const ROSTER_LIMIT = 6;
const UTC_DAY = { month: "short", day: "numeric", timeZone: "UTC" } as const;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeOutExpo(progress: number): number {
  return progress >= 1 ? 1 : 1 - 2 ** (-10 * progress);
}

function countOn(values: readonly boolean[]): number {
  return values.filter(Boolean).length;
}

function hourLabel(text: TextValue, hour: number): string {
  return text.format.date(new Date(Date.UTC(2026, 0, 1, hour)), {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function peakHour(hourly: readonly number[]): number {
  return hourly.reduce((best, value, hour) => (value > (hourly[best] ?? 0) ? hour : best), 0);
}

function slideAvailable(kind: SlideKind, story: WrappedStory): boolean {
  switch (kind) {
    case "roster":
      return story.agents.length > 0;
    case "stack":
      return story.models.length > 0 && story.modelTurns > 0;
    case "agentShare":
    case "agentWeeks":
    case "rotation":
      return story.leadAgent !== null;
    case "modelWeeks":
    case "modelMix":
      return story.topModel !== null;
    case "scheduledRuns":
      return story.scheduledRuns > 0;
    case "onRepeat":
      return story.topRoutine !== null;
    case "comeback":
      return story.gap !== null;
    default:
      return true;
  }
}

function slidesFor(story: WrappedStory): SlideKind[] {
  const kinds: SlideKind[] = ["intro", "kickoff", "roster", "stack", ...story.highlights, "reveal", "share"];
  return kinds.filter((kind) => slideAvailable(kind, story));
}

function profileTitle(text: TextValue, story: WrappedStory): string {
  return story.profile === "highlight"
    ? text.t("wrapped.profile.highlight", { year: story.recap.year })
    : text.t(PROFILE_TITLE[story.profile]);
}

function profileLine(text: TextValue, story: WrappedStory): string {
  if (story.profile !== "highlight") return text.t(PROFILE_LINE[story.profile]);
  return text.t("wrapped.profile.highlight.line", {
    count: story.busiest.messages,
    amount: text.format.number(story.busiest.messages),
    date: text.format.date(story.busiest.date, UTC_DAY),
  });
}

function shareFacts(text: TextValue, story: WrappedStory, named: boolean): string[] {
  const { t, format } = text;
  const amount = (count: number) => ({ count, amount: format.number(count) });
  const activeWeeks = countOn(story.activeWeeks);
  const messages = () => t("wrapped.fact.messages", amount(story.messages));
  const activeDays = () => t("wrapped.fact.activeDays", { count: story.activeDays });
  const weeks = () => t("wrapped.fact.activeWeeks", { count: activeWeeks });
  const scheduledRuns = () => t("wrapped.fact.scheduledRuns", amount(story.scheduledRuns));
  const routine = story.topRoutine;
  const agent = story.leadAgent;
  switch (story.profile) {
    case "routineKeeper":
      return [
        named && routine?.name
          ? t("wrapped.fact.routineRuns", { ...amount(routine.scheduledRuns), name: routine.name })
          : t("wrapped.fact.topRoutineRuns", amount(routine?.scheduledRuns ?? 0)),
        scheduledRuns(),
      ];
    case "automator":
      return [scheduledRuns(), t("wrapped.fact.recurringRoutines", { count: story.recurringRoutines })];
    case "nightShift":
      return [t("wrapped.fact.nightRuns", amount(story.nightRuns)), scheduledRuns()];
    case "dynamicDuo":
      return [
        named && agent?.name
          ? t("wrapped.fact.agentShare", { name: agent.name, percent: format.percent(story.leadShare) })
          : t("wrapped.fact.topAgentShare", { percent: format.percent(story.leadShare) }),
        activeDays(),
      ];
    case "teamCaptain":
      return [
        t("wrapped.fact.activeAgents", { count: story.recap.activeAgents }),
        t("wrapped.fact.regularAgents", { count: story.regularAgents.length }),
      ];
    case "modelLoyalist":
      return [
        t("wrapped.fact.modelShare", { name: story.topModel?.id ?? "", percent: format.percent(story.topModelShare) }),
        weeks(),
      ];
    case "modelExplorer":
      return [
        t("wrapped.fact.models", { count: story.models.length }),
        t("wrapped.fact.modelMixWeeks", { count: countOn(story.modelMixWeeks) }),
      ];
    case "comeback":
      return [t("wrapped.fact.comeback", { count: story.gap?.days ?? 0 }), weeks()];
    case "sprinter":
      return [t("wrapped.fact.peakWeeks", { count: countOn(story.peakWeeks) }), messages()];
    case "regular":
      return [weeks(), activeDays()];
    case "earlyBird":
    case "nightOwl":
      return [t("wrapped.fact.aiHour", { time: hourLabel(text, story.aiHour) }), activeDays()];
    case "weekendBuilder":
      return [t("wrapped.fact.weekends", { count: story.weekends }), messages()];
    case "highlight":
      return [messages(), activeDays()];
  }
}

function CountUp(props: {
  value: number;
  format?: (value: number) => string;
  delay?: number;
  duration?: number;
  class?: string;
}) {
  const text = useText();
  const format = (value: number) =>
    props.format ? props.format(value) : text.format.number(Math.round(value), { maximumFractionDigits: 0 });
  let output: HTMLSpanElement | undefined;
  onSettled(() => {
    const element = output;
    if (!element) return;
    if (prefersReducedMotion()) {
      element.textContent = format(props.value);
      return;
    }
    const start = performance.now() + (props.delay ?? 0);
    const duration = props.duration ?? 1_600;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(Math.max((now - start) / duration, 0), 1);
      element.textContent = format(props.value * easeOutExpo(progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });
  return (
    <span class={props.class}>
      <span class="sr-only">{format(props.value)}</span>
      <span ref={output} class="wrapped-count" aria-hidden="true">
        {format(0)}
      </span>
    </span>
  );
}

function SplitText(props: { text: string; delay?: number; step?: number; class?: string }) {
  const words = createMemo(() => {
    let order = 0;
    return props.text.split(" ").map((word) => [...word].map((character) => ({ character, order: order++ })));
  });
  return (
    <span
      class={`wrapped-split ${props.class ?? ""}`}
      style={{ "--split-delay": `${props.delay ?? 0}ms`, "--split-step": `${props.step ?? 28}ms` }}
    >
      <span class="sr-only">{props.text}</span>
      <span aria-hidden="true">
        <For each={words()}>
          {(word) => (
            <>
              <span class="wrapped-word">
                <For each={word}>
                  {(letter) => (
                    <span class="wrapped-char" style={{ "--i": String(letter.order) }}>
                      {letter.character}
                    </span>
                  )}
                </For>
              </span>{" "}
            </>
          )}
        </For>
      </span>
    </span>
  );
}

const REEL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function DigitSlot(props: { text: string; delay?: number }) {
  return (
    <span class="wrapped-slot" style={{ "--slot-delay": `${props.delay ?? 0}ms` }}>
      <span class="sr-only">{props.text}</span>
      <span class="wrapped-slot-digits" aria-hidden="true">
        <For each={[...props.text]}>
          {(digit, index) => (
            <span class="wrapped-slot-window">
              <span class="wrapped-slot-reel" style={{ "--slot-i": String(index()), "--slot-to": digit }}>
                <For each={REEL}>{(value) => <span>{value}</span>}</For>
              </span>
            </span>
          )}
        </For>
      </span>
    </span>
  );
}

function Eyebrow(props: { children: JSX.Element; icon?: JSX.Element }) {
  return (
    <p class="wrapped-eyebrow">
      {props.icon}
      <span>{props.children}</span>
    </p>
  );
}

function Marquee(props: { text: string }) {
  const row = () => Array.from({ length: 8 }, () => props.text).join("  ·  ");
  return (
    <div class="wrapped-marquee" aria-hidden="true">
      <span>{row()}</span>
      <span>{row()}</span>
      <span>{row()}</span>
    </div>
  );
}

function Rise(props: { delay: number; children: JSX.Element; class?: string }) {
  return (
    <span class={`wrapped-rise ${props.class ?? ""}`} style={{ "--rise-delay": `${props.delay}ms` }}>
      {props.children}
    </span>
  );
}

function Lede(props: { delay: number; children: JSX.Element }) {
  return (
    <p class="wrapped-lede wrapped-rise" style={{ "--rise-delay": `${props.delay}ms` }}>
      {props.children}
    </p>
  );
}

function Chip(props: { delay: number; label?: string; icon?: JSX.Element; children: JSX.Element }) {
  return (
    <p class="wrapped-chip wrapped-pop" style={{ "--pop-delay": `${props.delay}ms` }}>
      {props.icon}
      <Show when={props.label}>
        <span class="wrapped-chip-label">{props.label}</span>
      </Show>
      <strong>{props.children}</strong>
    </p>
  );
}

function WeeksTrack(props: {
  story: WrappedStory;
  lit: readonly boolean[];
  label: string;
  levels?: readonly number[];
  runner?: WrappedAgentLook | null;
}) {
  const text = useText();
  const peak = () => Math.max(...(props.levels ?? [1]), 1);
  const months = () =>
    props.story.days
      .filter((day) => day.date.getUTCDate() === 1)
      .map((day) => ({
        label: text.format.date(day.date, { month: "short", timeZone: "UTC" }),
        week: Math.floor((day.index + (((props.story.days[0]?.date.getUTCDay() ?? 1) + 6) % 7)) / 7),
      }));
  const level = (week: number) => (props.levels ? Math.max((props.levels[week] ?? 0) / peak(), 0.12) : 1);
  return (
    <div
      class="wrapped-weeks-track"
      style={{ "--weeks": String(props.story.weeks) }}
      role="img"
      aria-label={props.label}
    >
      <Show when={props.runner}>
        {(runner) => (
          <span class="wrapped-weeks-runner" aria-hidden="true">
            <AgentAvatar agent={runner()} motion="always" mood="working" />
          </span>
        )}
      </Show>
      <div class="wrapped-weeks-bars">
        <For each={props.lit}>
          {(on, week) => (
            <i data-on={on ? "" : undefined} style={{ "--w": String(week()), "--v": String(level(week())) }} />
          )}
        </For>
      </div>
      <div class="wrapped-weeks-months" aria-hidden="true">
        <For each={months()}>
          {(month) => <span style={{ "grid-column": String(month.week + 1) }}>{month.label}</span>}
        </For>
      </div>
    </div>
  );
}

function Clock(props: { hourly: readonly number[]; label: string; children: JSX.Element }) {
  const peak = () => Math.max(...props.hourly, 1);
  return (
    <div class="wrapped-clock" role="img" aria-label={props.label}>
      <span class="wrapped-clock-face" aria-hidden="true">
        <For each={props.hourly}>
          {(value, hour) => (
            <i
              data-night={hour() >= 22 || hour() < 6 ? "" : undefined}
              style={{ "--h": String(hour()), "--size": String(Math.max(value / peak(), 0.06)) }}
            />
          )}
        </For>
        <span class="wrapped-clock-hand" />
        <Moon class="wrapped-clock-moon" />
        <Sun class="wrapped-clock-sun" />
      </span>
      <span class="wrapped-clock-center">{props.children}</span>
    </div>
  );
}

function IntroSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const recap = () => props.context.story.recap;
  const day = (value: string) => format.date(new Date(`${value}T00:00:00Z`), { ...UTC_DAY, year: "numeric" });
  return (
    <div class="wrapped-body wrapped-intro">
      <Marquee text={String(recap().year)} />
      <div class="wrapped-intro-mascot">
        <PlushMascot face="happy" />
      </div>
      <div class="wrapped-intro-copy">
        <Eyebrow>{personName(props.context.user, props.context.server)}</Eyebrow>
        <h2 class="wrapped-title">
          <SplitText text={t("wrapped.title")} delay={420} />
        </h2>
        <p class="wrapped-hero-number">
          <DigitSlot text={String(recap().year)} delay={700} />
        </p>
        <Lede delay={1_500}>{t("wrapped.intro.lede", { year: recap().year })}</Lede>
        <p class="wrapped-range wrapped-rise" style={{ "--rise-delay": "1750ms" }}>
          <CalendarDays aria-hidden="true" />
          {t("wrapped.intro.range", { start: day(recap().start), end: day(recap().end) })}
        </p>
      </div>
    </div>
  );
}

function KickoffSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const offset = ((story.days[0]?.date.getUTCDay() ?? 1) + 6) % 7;
  const peak = Math.max(...story.recap.daily, 1);
  const cells = story.days.map((day) => {
    const position = day.index + offset;
    const streakOrder = day.index - story.streak.start;
    return {
      ...day,
      column: Math.floor(position / 7),
      row: position % 7,
      level: day.messages === 0 ? 0 : Math.min(4, 1 + Math.floor((day.messages / peak) * 4)),
      streakOrder: streakOrder >= 0 && streakOrder < story.streak.length ? streakOrder : -1,
    };
  });
  const first = story.days[0]?.date ?? story.busiest.date;
  const last = story.days[story.days.length - 1]?.date ?? story.busiest.date;
  return (
    <div class="wrapped-body wrapped-kickoff">
      <Eyebrow icon={<Flame aria-hidden="true" />}>{t("wrapped.card.kickoff")}</Eyebrow>
      <h2 class="wrapped-headline">
        <CountUp class="wrapped-hero-number" value={story.messages} delay={300} duration={1_900} />
        <Rise delay={500}>
          {t("wrapped.kickoff.messages", { count: story.messages })}{" "}
          <strong>{t("wrapped.kickoff.days", { count: story.activeDays })}</strong>
        </Rise>
      </h2>
      <div
        class="wrapped-heatmap"
        role="img"
        aria-label={t("wrapped.kickoff.chart", { start: format.date(first, UTC_DAY), end: format.date(last, UTC_DAY) })}
        style={{ "--weeks": String(story.weeks) }}
      >
        <For each={cells}>
          {(cell) => (
            <i
              data-level={cell.level}
              data-busiest={cell.index === story.busiest.index ? "" : undefined}
              data-streak={cell.streakOrder >= 0 ? "" : undefined}
              style={{
                "grid-column": String(cell.column + 1),
                "grid-row": String(cell.row + 1),
                "--col": String(cell.column),
                "--row": String(cell.row),
                "--streak": String(cell.streakOrder),
              }}
            />
          )}
        </For>
      </div>
      <div class="wrapped-chips">
        <Chip delay={2_200} label={t("wrapped.kickoff.busiest")}>
          {t("wrapped.kickoff.busiestValue", {
            count: story.busiest.messages,
            amount: format.number(story.busiest.messages),
            date: format.date(story.busiest.date, UTC_DAY),
          })}
        </Chip>
        <Chip delay={2_900} label={t("wrapped.kickoff.streak")}>
          {t("wrapped.kickoff.streakValue", { count: story.streak.length })}
        </Chip>
      </div>
    </div>
  );
}

function orbitPosition(index: number, count: number) {
  const angle = (index / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

function RosterSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const total = Math.max(story.recap.activeAgents, story.agents.length);
  const others = story.agents.slice(1, 1 + ROSTER_LIMIT);
  const hidden = Math.max(0, total - 1 - others.length);
  const ring = hidden > 0 ? others.length + 1 : others.length;
  const morePoint = orbitPosition(others.length, ring);
  return (
    <div class="wrapped-body wrapped-roster">
      <Eyebrow>{t("wrapped.card.roster")}</Eyebrow>
      <h2 class="wrapped-headline">
        <Rise delay={200}>{t("wrapped.roster.before")}</Rise>
        <CountUp class="wrapped-hero-number" value={total} delay={350} duration={1_200} />
        <Rise delay={650}>{t("wrapped.roster.after", { count: total })}</Rise>
      </h2>
      <div class="wrapped-orbit" aria-hidden="true">
        <span class="wrapped-orbit-ring" />
        <span class="wrapped-orbit-ring" data-outer="" />
        <For each={others}>
          {(agent, index) => {
            const point = orbitPosition(index(), ring);
            return (
              <span
                class="wrapped-orbit-agent"
                style={{ "--ox": String(point.x), "--oy": String(point.y), "--i": String(index()) }}
              >
                <AgentAvatar agent={props.context.look(agent.id)} motion="idle" />
              </span>
            );
          }}
        </For>
        <Show when={hidden > 0}>
          <span
            class="wrapped-orbit-agent wrapped-orbit-more"
            style={{ "--ox": String(morePoint.x), "--oy": String(morePoint.y), "--i": String(others.length) }}
          >
            +{format.number(hidden)}
          </span>
        </Show>
        <Show when={story.leadAgent}>
          {(agent) => (
            <span class="wrapped-orbit-lead">
              <AgentAvatar agent={props.context.look(agent().id)} motion="always" mood="working" />
            </span>
          )}
        </Show>
      </div>
      <Show when={story.leadAgent}>
        {(agent) => (
          <Chip delay={1_900} label="#1">
            {t("wrapped.roster.lead", {
              count: agent().turns,
              amount: format.number(agent().turns),
              name: agent().name,
            })}
          </Chip>
        )}
      </Show>
    </div>
  );
}

function StackSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  let start = 0;
  const segments = story.models.map((model, index) => {
    const share = story.modelTurns > 0 ? model.turns / story.modelTurns : 0;
    const segment = { model, share, start, index, tone: index < 3 ? String(index) : "other" };
    start += share;
    return segment;
  });
  const top = story.topModel;
  const leader = story.tokenLeader;
  const outputShare = story.recap.tokens > 0 ? story.recap.outputTokens / story.recap.tokens : 0;
  return (
    <div class="wrapped-body wrapped-stack">
      <Eyebrow>{t("wrapped.card.stack")}</Eyebrow>
      <div class="wrapped-donut">
        <svg viewBox="0 0 180 180" aria-hidden="true">
          <circle class="wrapped-donut-track" cx="90" cy="90" r={radius} />
          <For each={segments}>
            {(segment) => (
              <circle
                class="wrapped-donut-segment"
                data-tone={segment.tone}
                cx="90"
                cy="90"
                r={radius}
                style={{
                  "--len": `${Math.max(segment.share * circumference - 3, 0)}`,
                  "--c": `${circumference}`,
                  "--i": String(segment.index),
                  transform: `rotate(${segment.start * 360 - 90}deg)`,
                }}
              />
            )}
          </For>
        </svg>
        <span class="wrapped-donut-center">
          <CountUp
            class="wrapped-donut-value"
            value={story.topModelShare}
            format={(value) => format.percent(value)}
            delay={250}
            duration={1_300}
          />
          <span class="wrapped-donut-caption">{t("wrapped.stack.caption")}</span>
        </span>
      </div>
      <h2 class="wrapped-headline wrapped-headline-sm wrapped-rise" style={{ "--rise-delay": "900ms" }}>
        {t("wrapped.stack.headline", { name: top?.id ?? "", percent: format.percent(story.topModelShare) })}
      </h2>
      <ul class="wrapped-legend">
        <For each={segments.slice(1)}>
          {(segment) => (
            <li
              class="wrapped-pop"
              data-tone={segment.tone}
              style={{ "--pop-delay": `${1200 + segment.index * 120}ms` }}
            >
              <i aria-hidden="true" />
              {segment.model.id}
              <span>{format.percent(segment.share)}</span>
            </li>
          )}
        </For>
      </ul>
      <Show when={story.recap.tokens > 0}>
        <div class="wrapped-tokens wrapped-rise" style={{ "--rise-delay": "2000ms" }}>
          <p class="wrapped-tokens-total">
            <CountUp
              value={story.recap.tokens}
              format={(value) => format.compact(value)}
              delay={2_200}
              duration={1_500}
            />
            <span>{t("wrapped.stack.tokens")}</span>
          </p>
          <div class="wrapped-tokens-bar" style={{ "--share": String(outputShare) }} aria-hidden="true">
            <i />
          </div>
          <p class="wrapped-tokens-detail">
            {t("wrapped.stack.output", { amount: format.compact(story.recap.outputTokens) })}
            <Show when={leader && top && leader.id !== top.id && leader.tokens > 0}>
              {" · "}
              {t("wrapped.stack.tokenLeader", { name: leader?.id ?? "", amount: format.compact(leader?.tokens ?? 0) })}
            </Show>
          </p>
        </div>
      </Show>
    </div>
  );
}

function scatter(index: number) {
  const angle = index * 2.399963;
  const reach = 60 + ((index * 37) % 90);
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
}

const WAFFLE = Array.from({ length: 100 }, (_, index) => ({ index, from: scatter(index) }));

function AgentShareSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const filled = Math.round(story.leadShare * 100);
  return (
    <div class="wrapped-body wrapped-share-of-turns">
      <Eyebrow>{t("wrapped.card.agentShare")}</Eyebrow>
      <div class="wrapped-waffle-wrap">
        <div class="wrapped-waffle" role="img" aria-label={t("wrapped.agentShare.chart", { count: filled })}>
          <For each={WAFFLE}>
            {(cell) => (
              <i
                data-on={cell.index < filled ? "" : undefined}
                style={{ "--i": String(cell.index), "--fx": `${cell.from.x}px`, "--fy": `${cell.from.y}px` }}
              />
            )}
          </For>
        </div>
        <Show when={story.leadAgent}>
          {(agent) => (
            <span class="wrapped-waffle-avatar" aria-hidden="true">
              <AgentAvatar agent={props.context.look(agent().id)} motion="always" mood="working" />
            </span>
          )}
        </Show>
      </div>
      <h2 class="wrapped-headline">
        <Rise delay={1_400}>{t("wrapped.agentShare.before", { name: story.leadAgent?.name ?? "" })}</Rise>
        <CountUp
          class="wrapped-hero-number"
          value={story.leadShare}
          format={(value) => format.percent(value)}
          delay={1_500}
          duration={1_100}
        />
        <Rise delay={1_700}>{t("wrapped.agentShare.after")}</Rise>
      </h2>
      <Show when={story.runnerUp}>
        {(agent) => (
          <Lede delay={2_400}>
            {t("wrapped.agentShare.runnerUp", { name: agent().name, percent: format.percent(story.runnerUpShare) })}
          </Lede>
        )}
      </Show>
    </div>
  );
}

function AgentWeeksSlide(props: { context: SlideContext }) {
  const { t } = useText();
  const story = props.context.story;
  const lead = story.leadAgent;
  const lit = Array.from({ length: story.weeks }, (_, week) => (lead?.weekly[week] ?? 0) > 0);
  const weeks = countOn(lit);
  const name = lead?.name ?? "";
  return (
    <div class="wrapped-body wrapped-weeks">
      <Eyebrow icon={<CalendarDays aria-hidden="true" />}>{t("wrapped.card.agentWeeks")}</Eyebrow>
      <h2 class="wrapped-headline">
        <Rise delay={200}>{t("wrapped.agentWeeks.before", { name })}</Rise>
        <CountUp class="wrapped-hero-number" value={weeks} delay={400} duration={2_600} />
        <Rise delay={500}>{t("wrapped.agentWeeks.after", { count: weeks })}</Rise>
      </h2>
      <WeeksTrack
        story={story}
        lit={lit}
        runner={lead ? props.context.look(lead.id) : null}
        label={t("wrapped.weeks.chart", { count: weeks, weeks: story.weeks })}
      />
      <Lede delay={3_200}>{t("wrapped.agentWeeks.lede", { count: weeks, weeks: story.weeks, name })}</Lede>
    </div>
  );
}

function RotationSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const regular = story.regularAgents.length;
  const weeks = countOn(story.rotationWeeks);
  return (
    <div class="wrapped-body wrapped-weeks">
      <Eyebrow>{t("wrapped.card.rotation")}</Eyebrow>
      <h2 class="wrapped-headline">
        <CountUp class="wrapped-hero-number" value={regular} delay={300} duration={1_400} />
        <Rise delay={500}>{t("wrapped.rotation.after", { count: regular })}</Rise>
      </h2>
      <WeeksTrack
        story={story}
        lit={story.rotationWeeks}
        label={t("wrapped.weeks.chart", { count: weeks, weeks: story.weeks })}
      />
      <Lede delay={2_800}>
        {t("wrapped.rotation.lede", { name: story.leadAgent?.name ?? "", percent: format.percent(story.leadShare) })}
      </Lede>
    </div>
  );
}

function ModelWeeksSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const weeks = countOn(story.modelLedWeeks);
  return (
    <div class="wrapped-body wrapped-weeks">
      <Eyebrow>{t("wrapped.card.modelWeeks")}</Eyebrow>
      <h2 class="wrapped-headline">
        <Rise delay={200}>{t("wrapped.modelWeeks.before", { name: story.topModel?.id ?? "" })}</Rise>
        <CountUp class="wrapped-hero-number" value={weeks} delay={400} duration={2_000} />
        <Rise delay={500}>{t("wrapped.modelWeeks.after", { count: weeks })}</Rise>
      </h2>
      <WeeksTrack
        story={story}
        lit={story.modelLedWeeks}
        label={t("wrapped.weeks.chart", { count: weeks, weeks: story.weeks })}
      />
      <Lede delay={2_800}>{t("wrapped.modelWeeks.lede", { percent: format.percent(story.topModelShare) })}</Lede>
    </div>
  );
}

function ModelMixSlide(props: { context: SlideContext }) {
  const { t } = useText();
  const story = props.context.story;
  const weeks = countOn(story.modelMixWeeks);
  return (
    <div class="wrapped-body wrapped-weeks">
      <Eyebrow>{t("wrapped.card.modelMix")}</Eyebrow>
      <h2 class="wrapped-headline">
        <CountUp class="wrapped-hero-number" value={story.models.length} delay={300} duration={1_200} />
        <Rise delay={500}>{t("wrapped.modelMix.after", { count: story.models.length })}</Rise>
      </h2>
      <WeeksTrack
        story={story}
        lit={story.modelMixWeeks}
        label={t("wrapped.weeks.chart", { count: weeks, weeks: story.weeks })}
      />
      <Lede delay={2_800}>{t("wrapped.modelMix.lede", { count: weeks })}</Lede>
    </div>
  );
}

function ScheduledRunsSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  return (
    <div class="wrapped-body wrapped-clock-slide">
      <Eyebrow icon={<Clock3 aria-hidden="true" />}>{t("wrapped.card.scheduledRuns")}</Eyebrow>
      <Clock hourly={story.runHourly} label={t("wrapped.scheduledRuns.chart")}>
        <CountUp class="wrapped-clock-value" value={story.scheduledRuns} delay={300} duration={1_800} />
      </Clock>
      <h2 class="wrapped-headline wrapped-headline-sm wrapped-rise" style={{ "--rise-delay": "1300ms" }}>
        {t("wrapped.scheduledRuns.after", { count: story.scheduledRuns })}
      </h2>
      <Show when={story.nightRuns > 0}>
        <Chip delay={2_300} icon={<Moon aria-hidden="true" />}>
          {t("wrapped.scheduledRuns.night", { count: story.nightRuns, amount: format.number(story.nightRuns) })}
        </Chip>
      </Show>
    </div>
  );
}

const FAN = [0, 1, 2, 3, 4, 5, 6];

function OnRepeatSlide(props: { context: SlideContext }) {
  const text = useText();
  const { t } = text;
  const story = props.context.story;
  const routine = story.topRoutine;
  const name = routine?.name ?? "";
  const runs = routine?.scheduledRuns ?? 0;
  const time = hourLabel(text, peakHour(routine?.hourly ?? []));
  return (
    <div class="wrapped-body wrapped-repeat">
      <Eyebrow icon={<Repeat aria-hidden="true" />}>{t("wrapped.card.onRepeat")}</Eyebrow>
      <div class="wrapped-deck-fan" aria-hidden="true">
        <For each={FAN}>{(index) => <span class="wrapped-fan-card" style={{ "--i": String(index) }} />}</For>
        <span class="wrapped-fan-card wrapped-fan-top">
          <Repeat class="wrapped-fan-icon" />
          <strong>{name}</strong>
          <span>{t("wrapped.onRepeat.time", { time })}</span>
        </span>
      </div>
      <h2 class="wrapped-headline">
        <Rise delay={900}>{t("wrapped.onRepeat.before", { name })}</Rise>
        <CountUp class="wrapped-hero-number" value={runs} delay={1_000} duration={1_400} />
        <Rise delay={1_200}>{t("wrapped.onRepeat.after", { count: runs })}</Rise>
      </h2>
      <Lede delay={2_100}>
        {story.recurringRoutines > 1
          ? t("wrapped.onRepeat.lede", { count: story.recurringRoutines })
          : t("wrapped.onRepeat.single")}
      </Lede>
    </div>
  );
}

function ActiveWeeksSlide(props: { context: SlideContext }) {
  const { t } = useText();
  const story = props.context.story;
  const weeks = countOn(story.activeWeeks);
  return (
    <div class="wrapped-body wrapped-weeks">
      <Eyebrow icon={<CalendarDays aria-hidden="true" />}>{t("wrapped.card.activeWeeks")}</Eyebrow>
      <h2 class="wrapped-headline">
        <Rise delay={200}>{t("wrapped.activeWeeks.before")}</Rise>
        <CountUp class="wrapped-hero-number" value={weeks} delay={400} duration={2_000} />
        <Rise delay={500}>{t("wrapped.activeWeeks.after", { count: weeks })}</Rise>
      </h2>
      <WeeksTrack
        story={story}
        lit={story.activeWeeks}
        levels={story.weekly}
        label={t("wrapped.weeks.chart", { count: weeks, weeks: story.weeks })}
      />
      <Lede delay={2_800}>{t("wrapped.activeWeeks.lede", { count: story.streak.length, weeks: story.weeks })}</Lede>
    </div>
  );
}

function PeakWeeksSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const busiest = Math.max(...story.weekly, 0);
  const peaks = countOn(story.peakWeeks);
  const typical = Math.round(story.typicalWeek);
  return (
    <div class="wrapped-body wrapped-weeks">
      <Eyebrow icon={<Flame aria-hidden="true" />}>{t("wrapped.card.peakWeeks")}</Eyebrow>
      <h2 class="wrapped-headline">
        <Rise delay={200}>{t("wrapped.peakWeeks.before")}</Rise>
        <CountUp class="wrapped-hero-number" value={busiest} delay={400} duration={1_600} />
        <Rise delay={500}>{t("wrapped.peakWeeks.after", { count: busiest })}</Rise>
      </h2>
      <WeeksTrack story={story} lit={story.activeWeeks} levels={story.weekly} label={t("wrapped.peakWeeks.chart")} />
      <Lede delay={2_800}>
        {t("wrapped.peakWeeks.typical", { count: typical, amount: format.number(typical) })}
        <Show when={peaks >= 2}> {t("wrapped.peakWeeks.peaks", { count: peaks })}</Show>
      </Lede>
    </div>
  );
}

function ComebackSlide(props: { context: SlideContext }) {
  const { t } = useText();
  const story = props.context.story;
  const days = story.gap?.days ?? 0;
  const after = countOn(story.activeWeeks.slice(story.gap?.returnWeek ?? 0));
  return (
    <div class="wrapped-body wrapped-weeks">
      <Eyebrow icon={<RotateCcw aria-hidden="true" />}>{t("wrapped.card.comeback")}</Eyebrow>
      <h2 class="wrapped-headline">
        <Rise delay={200}>{t("wrapped.comeback.before")}</Rise>
        <CountUp class="wrapped-hero-number" value={days} delay={400} duration={1_600} />
        <Rise delay={500}>{t("wrapped.comeback.after", { count: days })}</Rise>
      </h2>
      <WeeksTrack
        story={story}
        lit={story.activeWeeks}
        levels={story.weekly}
        label={t("wrapped.weeks.chart", { count: countOn(story.activeWeeks), weeks: story.weeks })}
      />
      <Lede delay={2_800}>{t("wrapped.comeback.lede", { count: after })}</Lede>
    </div>
  );
}

function AiHourSlide(props: { context: SlideContext }) {
  const text = useText();
  const { t } = text;
  const story = props.context.story;
  return (
    <div class="wrapped-body wrapped-clock-slide">
      <Eyebrow icon={<Clock3 aria-hidden="true" />}>{t("wrapped.card.aiHour")}</Eyebrow>
      <Clock hourly={story.recap.hourly} label={t("wrapped.aiHour.chart")}>
        <span class="wrapped-clock-value wrapped-pop" style={{ "--pop-delay": "900ms" }}>
          {hourLabel(text, story.aiHour)}
        </span>
      </Clock>
      <h2 class="wrapped-headline wrapped-headline-sm wrapped-rise" style={{ "--rise-delay": "1300ms" }}>
        {t("wrapped.aiHour.after")}
      </h2>
      <Lede delay={2_200}>{t(DAYPART_LINE[story.daypart])}</Lede>
    </div>
  );
}

function WeekendSlide(props: { context: SlideContext }) {
  const { t, format } = useText();
  const story = props.context.story;
  const peak = Math.max(...story.weekdayAverages, 1);
  const average = (values: readonly number[]) =>
    format.number(values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1), {
      maximumFractionDigits: 1,
    });
  const bars = story.weekdayAverages.map((value, index) => ({
    value,
    index,
    weekend: index >= 5,
    label: format.date(new Date(Date.UTC(2026, 7, 3 + index)), { weekday: "short", timeZone: "UTC" }),
  }));
  return (
    <div class="wrapped-body wrapped-weekend">
      <Eyebrow icon={<Sun aria-hidden="true" />}>{t("wrapped.card.weekend")}</Eyebrow>
      <h2 class="wrapped-headline">
        <Rise delay={200}>{t("wrapped.weekend.before")}</Rise>
        <CountUp class="wrapped-hero-number" value={story.weekends} delay={400} duration={1_400} />
        <Rise delay={500}>{t("wrapped.weekend.after", { count: story.weekends })}</Rise>
      </h2>
      <div class="wrapped-weekdays" role="img" aria-label={t("wrapped.weekend.chart")}>
        <For each={bars}>
          {(bar) => (
            <span class="wrapped-weekday" data-weekend={bar.weekend ? "" : undefined}>
              <i style={{ "--v": String(Math.max(bar.value / peak, 0.06)), "--w": String(bar.index) }} />
              <span aria-hidden="true">{bar.label}</span>
            </span>
          )}
        </For>
      </div>
      <Lede delay={2_400}>
        {t("wrapped.weekend.lede", {
          weekend: average(story.weekdayAverages.slice(5)),
          weekday: average(story.weekdayAverages.slice(0, 5)),
        })}
      </Lede>
    </div>
  );
}

function RevealSlide(props: { context: SlideContext }) {
  const text = useText();
  const { t } = text;
  const story = props.context.story;
  const [burst, setBurst] = createSignal(false);
  let visual: HTMLDivElement | undefined;
  onSettled(() => {
    if (prefersReducedMotion()) return;
    const timer = setTimeout(() => setBurst(true), 2_350);
    return () => clearTimeout(timer);
  });
  const lead = story.leadAgent;
  return (
    <div class="wrapped-body wrapped-reveal">
      <span class="wrapped-reveal-glow" aria-hidden="true" />
      <p class="wrapped-reveal-tease" aria-hidden="true">
        {t("wrapped.reveal.tease", { year: story.recap.year })}
        <span>.</span>
        <span>.</span>
        <span>.</span>
      </p>
      <span class="wrapped-reveal-flash" aria-hidden="true" />
      <div class="wrapped-reveal-visual" ref={visual} aria-hidden="true">
        <Show
          when={story.profile === "dynamicDuo" && lead}
          fallback={
            <span class="wrapped-reveal-orbit">
              <PlushMascot face="wink" />
              <span class="wrapped-reveal-satellites">
                <Clock3 />
                <Repeat />
                <Moon />
                <Sun />
              </span>
            </span>
          }
        >
          <span class="wrapped-reveal-duo">
            <Show when={props.context.user}>
              {(user) => <UserAvatar class="wrapped-reveal-user" user={user()} decorative />}
            </Show>
            <Show when={lead}>
              {(agent) => (
                <span class="wrapped-reveal-agent">
                  <AgentAvatar agent={props.context.look(agent().id)} motion="always" mood="working" />
                </span>
              )}
            </Show>
          </span>
        </Show>
      </div>
      <Show when={burst()}>
        <Confetti origin={visual} />
      </Show>
      <h2 class="wrapped-reveal-title">
        <Show when={story.profile !== "highlight"}>
          <span class="wrapped-reveal-kicker">{t("wrapped.reveal.kicker")}</span>
        </Show>
        <SplitText text={profileTitle(text, story)} delay={1_750} step={45} class="wrapped-reveal-name" />
      </h2>
      <Lede delay={3_000}>{profileLine(text, story)}</Lede>
    </div>
  );
}

function tokenColor(element: Element, name: string): string {
  return getComputedStyle(element).getPropertyValue(name).trim();
}

function downloadShareCard(element: Element, lines: { kicker: string; title: string; facts: readonly string[] }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const context = canvas.getContext("2d");
  if (!context) return false;
  const gradient = context.createLinearGradient(0, 0, 1200, 675);
  gradient.addColorStop(0, tokenColor(element, "--openbot-credit-plus"));
  gradient.addColorStop(0.55, tokenColor(element, "--openbot-credit-max"));
  gradient.addColorStop(1, tokenColor(element, "--openbot-price-sheen-warm"));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 1200, 675);
  const family = tokenColor(element, "--openbot-font-sans") || "sans-serif";
  context.fillStyle = tokenColor(element, "--openbot-credit-tile-ink");
  context.direction = getComputedStyle(element).direction === "rtl" ? "rtl" : "ltr";
  context.textAlign = "start";
  const x = context.direction === "rtl" ? 1120 : 80;
  context.font = `600 34px ${family}`;
  context.fillText(lines.kicker, x, 120, 1040);
  context.font = `800 96px ${family}`;
  context.fillText(lines.title, x, 300, 1040);
  context.font = `600 40px ${family}`;
  for (const [index, fact] of lines.facts.entries()) context.fillText(fact, x, 430 + index * 64, 1040);
  context.font = `600 28px ${family}`;
  context.fillText("openbot.run", x, 600);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = "openbot-year.png";
  link.click();
  return true;
}

type VideoState = { kind: "idle" | "saved" | "failed" } | { kind: "recording"; progress: number };

function videoInput(
  element: Element,
  story: WrappedStory,
  text: WrappedVideoText,
  formatCount: (value: number) => string,
): WrappedVideoInput {
  return {
    text,
    messages: story.messages,
    formatCount,
    daily: story.days.map((day) => day.messages),
    weeks: story.activeWeeks,
    look: {
      start: tokenColor(element, "--openbot-credit-plus"),
      middle: tokenColor(element, "--openbot-credit-max"),
      end: tokenColor(element, "--openbot-price-sheen-warm"),
      ink: tokenColor(element, "--openbot-credit-tile-ink"),
      font: tokenColor(element, "--openbot-font-sans") || "sans-serif",
      direction: getComputedStyle(element).direction === "rtl" ? "rtl" : "ltr",
    },
  };
}

function videoLabel(text: TextValue, state: VideoState): string {
  switch (state.kind) {
    case "recording":
      return text.t("wrapped.share.videoRecording", { percent: text.format.percent(state.progress) });
    case "saved":
      return text.t("wrapped.share.videoSaved");
    case "failed":
      return text.t("wrapped.share.videoFailed");
    default:
      return text.t("wrapped.share.video");
  }
}

function ShareSlide(props: { context: SlideContext }) {
  const text = useText();
  const { t } = text;
  const story = props.context.story;
  const [named, setNamed] = createSignal(true);
  const [tilt, setTilt] = createSignal({ x: 0, y: 0, gx: 50, gy: 50 });
  const [saved, setSaved] = createSignal(false);
  const [video, setVideo] = createSignal<VideoState>({ kind: "idle" });
  const videoFormat = wrappedVideoFormat();
  const recording = new AbortController();
  onCleanup(() => recording.abort());
  const facts = createMemo(() => shareFacts(text, story, named()));
  const kicker = () => t("wrapped.shareTitle", { year: story.recap.year });
  const title = () => profileTitle(text, story);
  const postUrl = () =>
    `https://x.com/intent/post?text=${encodeURIComponent([kicker(), title(), ...facts()].join(" · "))}`;
  let card: HTMLDivElement | undefined;
  const makeVideo = async () => {
    if (!card || !videoFormat || video().kind === "recording") return;
    setVideo({ kind: "recording", progress: 0 });
    const input = videoInput(
      card,
      story,
      {
        kicker: kicker(),
        messagesLabel: t("wrapped.kickoff.messages", { count: story.messages }),
        weeks: t("wrapped.fact.activeWeeks", { count: countOn(story.activeWeeks) }),
        revealKicker: t("wrapped.reveal.kicker"),
        title: title(),
        line: profileLine(text, story),
        facts: facts(),
        site: "openbot.run",
      },
      (value) => text.format.number(value),
    );
    try {
      await document.fonts.ready;
      const blob = await recordWrappedVideo(input, videoFormat, {
        signal: recording.signal,
        onProgress: (progress) => setVideo({ kind: "recording", progress }),
      });
      saveWrappedVideo(blob, videoFormat);
      setVideo({ kind: "saved" });
    } catch {
      if (!recording.signal.aborted) setVideo({ kind: "failed" });
    }
  };
  return (
    <div class="wrapped-body wrapped-share">
      <Eyebrow icon={<Share2 aria-hidden="true" />}>{t("wrapped.card.share")}</Eyebrow>
      <div
        class="wrapped-share-stage"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const px = (event.clientX - box.left) / box.width;
          const py = (event.clientY - box.top) / box.height;
          setTilt({ x: (0.5 - py) * 16, y: (px - 0.5) * 22, gx: px * 100, gy: py * 100 });
        }}
        onPointerLeave={() => setTilt({ x: 0, y: 0, gx: 50, gy: 50 })}
      >
        <div
          ref={card}
          class="wrapped-share-card"
          role="img"
          aria-label={[kicker(), title(), ...facts()].join(". ")}
          style={{
            "--tilt-x": `${tilt().x}deg`,
            "--tilt-y": `${tilt().y}deg`,
            "--glare-x": `${tilt().gx}%`,
            "--glare-y": `${tilt().gy}%`,
          }}
        >
          <span class="wrapped-share-card-glare" />
          <span class="wrapped-share-card-kicker">{kicker()}</span>
          <strong class="wrapped-share-card-title">{title()}</strong>
          <span class="wrapped-share-card-facts">
            <For each={facts()}>{(fact) => <span class="wrapped-share-fact">{fact}</span>}</For>
          </span>
          <span class="wrapped-share-card-mascot">
            <PlushMascot face="happy" />
          </span>
        </div>
      </div>
      <Show when={NAMED_PROFILES.has(story.profile)}>
        <div class="wrapped-share-toggle wrapped-rise" style={{ "--rise-delay": "700ms" }}>
          <span aria-hidden="true">{t("wrapped.share.names")}</span>
          <Switch size="sm" checked={named()} onChange={setNamed} aria-label={t("wrapped.share.names")} />
        </div>
      </Show>
      <div class="wrapped-share-actions wrapped-rise" style={{ "--rise-delay": "850ms" }}>
        <Button
          variant="default"
          onClick={() => {
            if (card && downloadShareCard(card, { kicker: kicker(), title: title(), facts: facts() })) setSaved(true);
          }}
        >
          <Download />
          {saved() ? t("wrapped.share.saved") : t("wrapped.share.download")}
        </Button>
        <Show when={videoFormat}>
          <Button variant="secondary" disabled={video().kind === "recording"} onClick={() => void makeVideo()}>
            <Film />
            {videoLabel(text, video())}
          </Button>
        </Show>
        <Button as="a" variant="secondary" href={postUrl()} target="_blank" rel="noreferrer">
          {t("wrapped.share.post")}
        </Button>
        <IconButton label={t("wrapped.share.replay")} variant="ghost" onClick={props.context.onReplay}>
          <RotateCcw />
        </IconButton>
      </div>
    </div>
  );
}

function SlideView(props: { kind: SlideKind; context: SlideContext }) {
  switch (props.kind) {
    case "intro":
      return <IntroSlide context={props.context} />;
    case "kickoff":
      return <KickoffSlide context={props.context} />;
    case "roster":
      return <RosterSlide context={props.context} />;
    case "stack":
      return <StackSlide context={props.context} />;
    case "agentShare":
      return <AgentShareSlide context={props.context} />;
    case "agentWeeks":
      return <AgentWeeksSlide context={props.context} />;
    case "rotation":
      return <RotationSlide context={props.context} />;
    case "modelWeeks":
      return <ModelWeeksSlide context={props.context} />;
    case "modelMix":
      return <ModelMixSlide context={props.context} />;
    case "scheduledRuns":
      return <ScheduledRunsSlide context={props.context} />;
    case "onRepeat":
      return <OnRepeatSlide context={props.context} />;
    case "activeWeeks":
      return <ActiveWeeksSlide context={props.context} />;
    case "peakWeeks":
      return <PeakWeeksSlide context={props.context} />;
    case "comeback":
      return <ComebackSlide context={props.context} />;
    case "aiHour":
      return <AiHourSlide context={props.context} />;
    case "weekend":
      return <WeekendSlide context={props.context} />;
    case "reveal":
      return <RevealSlide context={props.context} />;
    case "share":
      return <ShareSlide context={props.context} />;
  }
}

function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("button, a, label, input, [data-slot='switch']") !== null;
}

function personName(user: WrappedDialogProps["user"], server: WrappedDialogProps["server"]): string {
  if (!user) return server.name;
  return user.name?.trim() || user.email;
}

function ChromePerson(props: { user: WrappedDialogProps["user"]; server: WrappedDialogProps["server"] }) {
  return (
    <span class="wrapped-chrome-server">
      <Show when={props.user} fallback={<ServerMark server={props.server} />}>
        {(user) => <UserAvatar class="wrapped-chrome-avatar" user={user()} decorative />}
      </Show>
      <span>{personName(props.user, props.server)}</span>
    </span>
  );
}

function CloseButton(props: { onClose: () => void }) {
  const { t } = useText();
  return (
    <IconButton class="wrapped-chrome-button" label={t("common.close")} variant="ghost" onClick={props.onClose}>
      <X />
    </IconButton>
  );
}

function WrappedStories(props: {
  story: WrappedStory;
  server: WrappedDialogProps["server"];
  user: WrappedDialogProps["user"];
  agents: readonly WrappedAgentLook[];
  onClose: () => void;
}) {
  const { t } = useText();
  const slides = slidesFor(props.story);
  let nextId = 1;
  const first: Layer = { id: 0, index: 0, enter: "none", x: 50, y: 50 };
  const [layers, setLayers] = createSignal<Layer[]>([first]);
  const [held, setHeld] = createSignal(false);
  const [userPaused, setUserPaused] = createSignal(false);
  const [pointer, setPointer] = createSignal({ x: 0, y: 0 });
  const top = () => layers()[layers().length - 1] ?? first;
  const current = () => top().index;
  const kind = () => slides[current()] ?? "intro";
  const paused = () => held() || userPaused();
  const label = (index: number) => t(CARD_LABEL[slides[index] ?? "intro"]);
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let deck: HTMLElement | undefined;
  let stage: HTMLDivElement | undefined;
  onCleanup(() => clearTimeout(holdTimer));

  const go = (index: number, origin?: { x: number; y: number }) => {
    if (index < 0 || index >= slides.length || index === current()) return;
    const enter = index > current() ? "forward" : "back";
    const point = origin ?? { x: enter === "forward" ? 100 : 0, y: 50 };
    setUserPaused(false);
    setLayers((list) => [...list.slice(-1), { id: nextId++, index, enter, x: point.x, y: point.y }]);
  };
  const next = (origin?: { x: number; y: number }) => go(current() + 1, origin);
  const previous = () => go(current() - 1);
  const settle = (id: number) => setLayers((list) => (list[list.length - 1]?.id === id ? list.slice(-1) : list));
  const context: SlideContext = {
    story: props.story,
    get server() {
      return props.server;
    },
    get user() {
      return props.user;
    },
    look: (agentId) =>
      props.agents.find((agent) => agent.id === agentId) ?? {
        id: agentId,
        avatarSeed: agentId,
        avatarHue: null,
        avatarUrl: null,
      },
    onReplay: () => go(0),
  };

  const tap = (event: PointerEvent) => {
    if (!deck) return;
    const box = deck.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    if (x < 30) previous();
    else next({ x, y });
  };
  const onPointerMove = (event: PointerEvent) => {
    setPointer({ x: event.clientX / window.innerWidth - 0.5, y: event.clientY / window.innerHeight - 0.5 });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") next();
    else if (event.key === "ArrowLeft") previous();
    else if (event.key === " " && !isControl(event.target)) setUserPaused((value) => !value);
    else return;
    event.preventDefault();
  };
  const onPointerDown = (event: PointerEvent) => {
    if (isControl(event.target) || event.button !== 0) return;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => setHeld(true), 220);
  };
  const onPointerUp = (event: PointerEvent) => {
    if (isControl(event.target) || event.button !== 0) return;
    clearTimeout(holdTimer);
    if (held()) setHeld(false);
    else if (kind() !== "share") tap(event);
  };
  const onPointerCancel = () => {
    clearTimeout(holdTimer);
    setHeld(false);
  };
  onSettled(() => {
    const stageElement = stage;
    const deckElement = deck;
    if (!stageElement || !deckElement) return;
    stageElement.addEventListener("pointermove", onPointerMove);
    document.addEventListener("keydown", onKeyDown);
    deckElement.addEventListener("pointerdown", onPointerDown);
    deckElement.addEventListener("pointerup", onPointerUp);
    deckElement.addEventListener("pointercancel", onPointerCancel);
    return () => {
      stageElement.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("keydown", onKeyDown);
      deckElement.removeEventListener("pointerdown", onPointerDown);
      deckElement.removeEventListener("pointerup", onPointerUp);
      deckElement.removeEventListener("pointercancel", onPointerCancel);
    };
  });

  return (
    <div
      ref={stage}
      class="wrapped-stage"
      data-kind={kind()}
      data-paused={paused() ? "" : undefined}
      style={{ "--px": String(pointer().x), "--py": String(pointer().y) }}
    >
      <span class="wrapped-stage-glow" aria-hidden="true" />
      <Show when={current() > 0}>
        <IconButton
          class="wrapped-nav"
          data-side="previous"
          label={t("wrapped.previous")}
          variant="ghost"
          onClick={previous}
        >
          <ChevronLeft />
        </IconButton>
      </Show>
      <section
        ref={deck}
        class="wrapped-deck"
        tabindex={-1}
        aria-roledescription="carousel"
        aria-label={t("wrapped.title")}
      >
        <For each={layers()}>
          {(layer) => (
            <section
              class="wrapped-slide"
              data-kind={slides[layer.index]}
              data-enter={layer.enter}
              data-behind={top().id !== layer.id ? "" : undefined}
              aria-hidden={top().id !== layer.id ? "true" : undefined}
              aria-roledescription="slide"
              aria-label={t("wrapped.cardPosition", {
                index: layer.index + 1,
                total: slides.length,
                label: label(layer.index),
              })}
              style={{ "--origin-x": `${layer.x}%`, "--origin-y": `${layer.y}%` }}
              onAnimationEnd={(event) => {
                if (event.target === event.currentTarget) settle(layer.id);
              }}
            >
              <SlideView kind={slides[layer.index] ?? "intro"} context={context} />
            </section>
          )}
        </For>
        <header class="wrapped-chrome">
          <ol class="wrapped-progress" aria-label={t("wrapped.cards")}>
            <For each={slides}>
              {(item, index) => (
                <li
                  data-state={index() < current() ? "done" : index() === current() ? "active" : "todo"}
                  data-static={CARD_DURATION[item] === null ? "" : undefined}
                  style={{ "--duration": `${CARD_DURATION[item] ?? 0}ms` }}
                  aria-current={index() === current() ? "step" : undefined}
                >
                  <span class="sr-only">{t(CARD_LABEL[item])}</span>
                  <i
                    onAnimationEnd={(event) => {
                      if (event.target === event.currentTarget && index() === current()) next();
                    }}
                  />
                </li>
              )}
            </For>
          </ol>
          <div class="wrapped-chrome-row">
            <ChromePerson user={props.user} server={props.server} />
            <IconButton
              class="wrapped-chrome-button"
              label={userPaused() ? t("wrapped.play") : t("wrapped.pause")}
              variant="ghost"
              onClick={() => setUserPaused((value) => !value)}
            >
              <Show when={userPaused()} fallback={<Pause />}>
                <Play />
              </Show>
            </IconButton>
            <CloseButton onClose={props.onClose} />
          </div>
        </header>
      </section>
      <Show when={current() < slides.length - 1}>
        <IconButton
          class="wrapped-nav"
          data-side="next"
          label={t("wrapped.next")}
          variant="ghost"
          onClick={() => next()}
        >
          <ChevronRight />
        </IconButton>
      </Show>
      <p class="wrapped-hint" aria-hidden="true">
        {t("wrapped.hint")}
      </p>
    </div>
  );
}

function WrappedNotice(props: {
  server: WrappedDialogProps["server"];
  user: WrappedDialogProps["user"];
  year: number;
  face: "wide" | "idle";
  title: string;
  lede?: string;
  action?: { label: string; onClick: () => void };
  busy?: boolean;
  onClose: () => void;
}) {
  const { t } = useText();
  return (
    <div class="wrapped-stage" data-kind="empty">
      <span class="wrapped-stage-glow" aria-hidden="true" />
      <section
        class="wrapped-deck"
        tabindex={-1}
        aria-label={t("wrapped.title")}
        aria-busy={props.busy ? "true" : undefined}
      >
        <section class="wrapped-slide" data-kind="empty" data-enter="none">
          <div class="wrapped-body wrapped-empty">
            <Marquee text={String(props.year)} />
            <div class="wrapped-intro-mascot" data-busy={props.busy ? "" : undefined}>
              <PlushMascot face={props.face} />
            </div>
            <Eyebrow>{personName(props.user, props.server)}</Eyebrow>
            <h2 class="wrapped-title">
              <SplitText text={props.title} delay={300} />
            </h2>
            <Show when={props.lede}>{(lede) => <Lede delay={900}>{lede()}</Lede>}</Show>
            <Show when={props.action}>
              {(action) => (
                <div class="wrapped-share-actions wrapped-rise" style={{ "--rise-delay": "1200ms" }}>
                  <Button variant="default" onClick={() => action().onClick()}>
                    {action().label}
                  </Button>
                </div>
              )}
            </Show>
          </div>
        </section>
        <header class="wrapped-chrome">
          <div class="wrapped-chrome-row">
            <ChromePerson user={props.user} server={props.server} />
            <CloseButton onClose={props.onClose} />
          </div>
        </header>
      </section>
    </div>
  );
}

export function WrappedDialog(props: WrappedDialogProps) {
  const { t } = useText();
  const story = createMemo(() =>
    props.recap && hasRecapActivity(props.recap) ? buildWrappedStory(props.recap) : null,
  );
  const year = () => props.recap?.year ?? new Date().getUTCFullYear();
  const state = () => {
    if (props.failed && !props.recap) return "failed";
    if (!props.recap) return "loading";
    return story() ? "story" : "empty";
  };
  return (
    <Dialog.Root
      open={props.open}
      onOpenChange={(next) => {
        if (!next) props.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay class="wrapped-overlay" />
        <Dialog.Content
          class="wrapped-dialog"
          data-dialog-surface="unstyled"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (event.currentTarget instanceof HTMLElement)
              event.currentTarget.querySelector<HTMLElement>(".wrapped-deck")?.focus({ preventScroll: true });
          }}
        >
          <Dialog.Title class="sr-only">{t("wrapped.title")}</Dialog.Title>
          <Show when={state() === "story" && story()} keyed>
            {(value) => (
              <WrappedStories
                story={value}
                server={props.server}
                user={props.user}
                agents={props.agents}
                onClose={props.onClose}
              />
            )}
          </Show>
          <Show when={state() === "empty"}>
            <WrappedNotice
              server={props.server}
              user={props.user}
              year={year()}
              face="wide"
              title={t("wrapped.empty.title")}
              lede={t("wrapped.empty.lede", { year: year() })}
              action={{ label: t("wrapped.empty.start"), onClick: props.onStartChat }}
              onClose={props.onClose}
            />
          </Show>
          <Show when={state() === "loading"}>
            <WrappedNotice
              server={props.server}
              user={props.user}
              year={year()}
              face="idle"
              title={t("wrapped.loading")}
              busy
              onClose={props.onClose}
            />
          </Show>
          <Show when={state() === "failed"}>
            <WrappedNotice
              server={props.server}
              user={props.user}
              year={year()}
              face="wide"
              title={t("wrapped.loadFailed")}
              action={{ label: t("wrapped.retry"), onClick: props.onRetry }}
              onClose={props.onClose}
            />
          </Show>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
