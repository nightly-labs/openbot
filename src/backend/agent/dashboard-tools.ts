import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  DASHBOARD_CHANGE_DIRECTIONS,
  DASHBOARD_CHANGE_TONES,
  DASHBOARD_LIMITS,
  DASHBOARD_PROGRESS_SHAPES,
  DASHBOARD_SPARKLINE_VARIANTS,
  type DashboardCard,
  type DashboardCardBody,
  type DashboardChange,
  type DashboardRefreshChange,
  type DashboardSnapshot,
  type DashboardStatBody,
  dashboardChartSource,
  dashboardChartType,
  dashboardNearestSize,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { z } from "zod";
import type { DashboardRefreshOutcome } from "../dashboard-refresher";
import { DashboardChangeRefused, type DashboardStore } from "../dashboard-store";
import { StoredStateFailure } from "../stored-state-effects";
import { type OpenBotToolResponse, openBotToolFailure, openBotToolResult } from "./routine-tools";

export type AgentDashboard = Pick<DashboardStore, "getSnapshot" | "mutate" | "removeAgent"> & {
  runRefresh: (cardId: string) => Effect.Effect<DashboardRefreshOutcome>;
};

const DASHBOARD_TOOL_ACTIONS = ["list", "add", "update", "move", "resize", "remove"] as const;

const cardIdArgument = z.string().min(1).max(INPUT_LIMITS.identifier);
const gridArgument = (limit: number) => z.number().int().min(1).max(limit);

export const dashboardToolSchema = z.strictObject({
  action: z.enum(DASHBOARD_TOOL_ACTIONS),
  cardId: cardIdArgument.optional(),
  title: z.string().max(DASHBOARD_LIMITS.title).optional(),
  chart: z.string().max(DASHBOARD_LIMITS.chartSource).optional(),
  number: z.string().max(DASHBOARD_LIMITS.statValue).optional(),
  caption: z.string().max(DASHBOARD_LIMITS.statCaption).optional(),
  change: z
    .strictObject({
      text: z.string().max(DASHBOARD_LIMITS.statChange),
      direction: z.enum(DASHBOARD_CHANGE_DIRECTIONS),
      tone: z.enum(DASHBOARD_CHANGE_TONES),
    })
    .optional(),
  trend: z.array(z.number()).min(2).max(DASHBOARD_LIMITS.trendPoints).optional(),
  sparkline: z
    .strictObject({
      labels: z
        .array(z.string().trim().min(1).max(DASHBOARD_LIMITS.numberLabel))
        .min(2)
        .max(DASHBOARD_LIMITS.trendPoints)
        .optional(),
      variant: z.enum(DASHBOARD_SPARKLINE_VARIANTS).optional(),
      unit: z.string().trim().min(1).max(DASHBOARD_LIMITS.trendUnit).optional(),
      decimals: z.number().int().min(0).max(DASHBOARD_LIMITS.trendDecimals).optional(),
    })
    .optional(),
  progress: z
    .strictObject({
      value: z.number().min(0),
      max: z.number().positive(),
      shape: z.enum(DASHBOARD_PROGRESS_SHAPES).optional(),
    })
    .optional(),
  numbers: z
    .array(
      z.strictObject({
        value: z.string().max(DASHBOARD_LIMITS.statValue),
        label: z.string().max(DASHBOARD_LIMITS.numberLabel),
      }),
    )
    .min(2)
    .max(DASHBOARD_LIMITS.numberItems)
    .optional(),
  text: z.string().max(DASHBOARD_LIMITS.text).optional(),
  cols: gridArgument(DASHBOARD_LIMITS.columns).optional(),
  rows: gridArgument(DASHBOARD_LIMITS.rows).optional(),
  before: cardIdArgument.nullable().optional(),
  request: z.string().max(DASHBOARD_LIMITS.request).optional(),
  refresh: z
    .strictObject({
      command: z.string().min(1).max(DASHBOARD_LIMITS.refreshCommand),
      everySeconds: z.number().int().min(DASHBOARD_LIMITS.refreshMinSeconds).max(DASHBOARD_LIMITS.refreshMaxSeconds),
    })
    .nullable()
    .optional(),
});

type DashboardToolArguments = z.infer<typeof dashboardToolSchema>;

const SAVE_FAILED = "OpenBot could not save the Dashboard.";
const REFRESH_NEEDED =
  "Give refresh {command,everySeconds}. The command reads the source once and prints only the full card content, with no model call. With no live source, or when an update needs a model, save the values in a file in your workspace and print that file. A routine can update the file.";

function listedStat(body: DashboardStatBody) {
  return {
    number: body.value,
    ...(body.caption === undefined ? {} : { caption: body.caption }),
    ...(body.change === undefined ? {} : { change: body.change }),
    ...(body.trend === undefined ? {} : { trend: body.trend }),
    ...(body.sparkline === undefined ? {} : { sparkline: body.sparkline }),
    ...(body.progress === undefined ? {} : { progress: body.progress }),
  };
}

function listedContent(body: DashboardCardBody, withSource: boolean) {
  switch (body.kind) {
    case "chart":
      return { chartType: dashboardChartType(body), ...(withSource ? { chart: body.source } : {}) };
    case "stat":
      return listedStat(body);
    case "numbers":
      return { numbers: body.items };
    case "text":
      return { text: body.text };
  }
}

function listedCard(card: DashboardCard, agentId: string, withSource: boolean) {
  const content = listedContent(card.body, withSource);
  return {
    cardId: card.id,
    title: card.title,
    kind: card.body.kind,
    ...content,
    cols: card.cols,
    rows: card.rows,
    madeByYou: card.agentId === agentId,
    ...(card.request === undefined ? {} : { request: card.request }),
    ...(card.refresh === undefined ? {} : { refresh: listedRefresh(card, agentId) }),
    updatedAt: card.updatedAt,
  };
}

function listedRefresh(card: DashboardCard, agentId: string) {
  const refresh = card.refresh;
  if (!refresh) return undefined;
  return {
    everySeconds: refresh.everySeconds,
    ...(card.agentId === agentId && refresh.command !== undefined ? { command: refresh.command } : {}),
    ...(refresh.failure === undefined ? {} : { lastRunFailed: refreshFailureText(refresh.failure) }),
  };
}

function refreshFailureText(outcome: Exclude<DashboardRefreshOutcome, "ok">) {
  switch (outcome) {
    case "gone":
      return "The card or its update changed before the run ended.";
    case "exit":
      return "The command exited with an error. Run it in a shell to see why.";
    case "timeout":
      return "The command did not end in 20 seconds.";
    case "output":
      return "The command output did not fit the card: a chart needs chart block lines, a number its value on the first line and an optional caption on the second line, or one JSON object with the fields of number or numbers.";
    case "start":
      return "The command could not start.";
  }
}

function listDashboard(snapshot: DashboardSnapshot, agentId: string, cardId: string | undefined): OpenBotToolResponse {
  if (cardId !== undefined) {
    const card = snapshot.cards.find((candidate) => candidate.id === cardId);
    return card
      ? openBotToolResult({ card: listedCard(card, agentId, true) })
      : openBotToolFailure("No Dashboard card has this cardId. List the cards first.");
  }
  return openBotToolResult({
    cards: snapshot.cards.map((card) => listedCard(card, agentId, false)),
    cardLimit: DASHBOARD_LIMITS.cards,
  });
}

type BodyResult = { body: DashboardCardBody } | { error: string } | null;

function statFrom(number: string, args: DashboardToolArguments): DashboardStatBody {
  return {
    kind: "stat",
    value: number,
    ...(args.caption === undefined ? {} : { caption: args.caption }),
    ...(args.change === undefined ? {} : { change: args.change }),
    ...(args.trend === undefined ? {} : { trend: args.trend }),
    ...(args.sparkline === undefined ? {} : { sparkline: sparklineFrom(args.sparkline) }),
    ...(args.progress === undefined
      ? {}
      : { progress: { value: args.progress.value, max: args.progress.max, shape: args.progress.shape ?? "bar" } }),
  };
}

function sparklineFrom({ labels, variant, unit, decimals }: NonNullable<DashboardToolArguments["sparkline"]>) {
  return {
    ...(labels === undefined ? {} : { labels }),
    ...(variant === undefined ? {} : { variant }),
    ...(unit === undefined ? {} : { unit }),
    ...(decimals === undefined ? {} : { decimals }),
  };
}

function bodyFrom(args: DashboardToolArguments): BodyResult {
  if (args.sparkline) {
    if (!args.trend || args.number === undefined) return { error: "Give sparkline with number and trend." };
    if (args.sparkline.labels && args.sparkline.labels.length !== args.trend.length)
      return { error: "Give one sparkline label for each trend value, in the same order." };
    if (!Object.keys(args.sparkline).length) return { error: "Give sparkline labels, variant, unit or decimals." };
  }
  const given = [args.chart, args.number, args.numbers, args.text].filter((value) => value !== undefined).length;
  const numberParts = [args.caption, args.change, args.trend, args.progress].some((value) => value !== undefined);
  if (numberParts && args.number === undefined)
    return { error: "Give caption, change, trend and progress only with number." };
  if (args.trend !== undefined && args.progress !== undefined) return { error: "Give trend or progress, not both." };
  if (given === 0) return null;
  if (given > 1) return { error: "Give exactly one of chart, number, numbers or text." };
  if (args.chart !== undefined) return { body: { kind: "chart", source: dashboardChartSource(args.chart) } };
  if (args.number !== undefined) return { body: statFrom(args.number, args) };
  if (args.numbers !== undefined) return { body: { kind: "numbers", items: args.numbers } };
  return { body: { kind: "text", text: args.text ?? "" } };
}

function cardSize(snapshot: DashboardSnapshot, cardId: string) {
  const card = snapshot.cards.find((candidate) => candidate.id === cardId);
  return card ? { cardId, cols: card.cols, rows: card.rows } : { cardId };
}

function refusalResponse(
  refusal: DashboardChangeRefused,
  body: DashboardCardBody | undefined,
  args: DashboardToolArguments,
): OpenBotToolResponse {
  if (refusal.reason === "size" && body) {
    const nearest = dashboardNearestSize(body, args.cols ?? 1, args.rows ?? 1);
    return nearest
      ? openBotToolFailure(
          `${refusal.message} The nearest size that fits is cols ${nearest.cols}, rows ${nearest.rows}.`,
          {
            cols: nearest.cols,
            rows: nearest.rows,
          },
        )
      : openBotToolFailure(refusal.message);
  }
  if (refusal.reason === "refresh")
    return openBotToolFailure(
      `${refusal.message} Give refresh.command and refresh.everySeconds from ${DASHBOARD_LIMITS.refreshMinSeconds} to ${DASHBOARD_LIMITS.refreshMaxSeconds}.`,
    );
  if (refusal.reason === "chart")
    return openBotToolFailure(
      `${refusal.message} Use openbot-charts. Give a base type, options, a CSV header and rows with the same column count. Omit the fences.`,
    );
  return openBotToolFailure(refusal.message);
}

function changeFor(
  args: DashboardToolArguments,
  agentId: string,
  newCardId: () => string,
): { change: Exclude<DashboardChange, DashboardRefreshChange>; body?: DashboardCardBody } | { error: string } {
  const body = args.action === "add" || args.action === "update" ? bodyFrom(args) : null;
  if (body && "error" in body) return body;
  const needsCardId = { error: `${args.action} needs cardId.` };
  switch (args.action) {
    case "add": {
      if (!body) return { error: "add needs one of chart, number, numbers or text." };
      if (args.title === undefined) return { error: "add needs title." };
      if (!args.refresh) return { error: `add needs refresh. ${REFRESH_NEEDED}` };
      return {
        body: body.body,
        change: {
          type: "add",
          card: {
            id: newCardId(),
            agentId,
            title: args.title,
            body: body.body,
            ...(args.cols === undefined ? {} : { cols: args.cols }),
            ...(args.rows === undefined ? {} : { rows: args.rows }),
            ...(args.request === undefined ? {} : { request: args.request }),
            refresh: args.refresh,
            ...(args.before === undefined ? {} : { beforeCardId: args.before }),
          },
        },
      };
    }
    case "update": {
      if (args.cardId === undefined) return needsCardId;
      if (!body && args.title === undefined && args.request === undefined && args.refresh === undefined)
        return { error: "update needs title, request, refresh, or one of chart, number, numbers or text." };
      return {
        ...(body ? { body: body.body } : {}),
        change: {
          type: "update",
          cardId: args.cardId,
          patch: {
            ...(args.title === undefined ? {} : { title: args.title }),
            ...(body ? { body: body.body } : {}),
            ...(args.request === undefined ? {} : { request: args.request }),
            ...(args.refresh === undefined ? {} : { refresh: args.refresh }),
          },
        },
      };
    }
    case "move":
      if (args.cardId === undefined) return needsCardId;
      return { change: { type: "move", cardId: args.cardId, beforeCardId: args.before ?? null } };
    case "resize":
      if (args.cardId === undefined) return needsCardId;
      if (args.cols === undefined || args.rows === undefined) return { error: "resize needs cols and rows." };
      return { change: { type: "resize", cardId: args.cardId, cols: args.cols, rows: args.rows } };
    case "remove":
      if (args.cardId === undefined) return needsCardId;
      return { change: { type: "remove", cardId: args.cardId } };
    case "list":
      return { error: "list changes nothing." };
  }
}

export function runDashboardTool(
  dashboard: AgentDashboard,
  agentId: string,
  args: DashboardToolArguments,
  newCardId: () => string,
): Effect.Effect<OpenBotToolResponse, StoredStateFailure> {
  if (args.action === "list") return Effect.succeed(listDashboard(dashboard.getSnapshot(), agentId, args.cardId));
  const planned = changeFor(args, agentId, newCardId);
  if ("error" in planned) return Effect.succeed(openBotToolFailure(planned.error));
  const { change } = planned;
  if (change.type === "update" && change.patch.refresh !== undefined) {
    const maker = dashboard.getSnapshot().cards.find((card) => card.id === change.cardId)?.agentId;
    if (maker !== undefined && maker !== agentId)
      return Effect.succeed(openBotToolFailure("Only the agent that made this card can change its refresh."));
  }
  const sizedCard = (snapshot: DashboardSnapshot) => {
    switch (change.type) {
      case "add":
        return cardSize(snapshot, change.card.id);
      case "update":
      case "resize":
        return cardSize(snapshot, change.cardId);
      case "move":
        return {
          cardId: change.cardId,
          position: snapshot.cards.findIndex((card) => card.id === change.cardId) + 1,
        };
      case "remove":
        return { cardId: change.cardId, removed: true };
    }
  };
  const resizedBody =
    planned.body ??
    (change.type === "resize"
      ? dashboard.getSnapshot().cards.find((card) => card.id === change.cardId)?.body
      : undefined);
  const refreshedCardId = args.refresh ? (change.type === "add" ? change.card.id : args.cardId) : undefined;
  const withRefreshHint = (result: ReturnType<typeof sizedCard>) => {
    if (change.type !== "update") return result;
    const card = dashboard.getSnapshot().cards.find((candidate) => candidate.id === change.cardId);
    return card && card.agentId === agentId && card.refresh?.command === undefined
      ? { ...result, refreshMissing: REFRESH_NEEDED }
      : result;
  };
  const withFirstRun = (result: ReturnType<typeof sizedCard>) =>
    refreshedCardId === undefined
      ? Effect.succeed(openBotToolResult(withRefreshHint(result)))
      : dashboard
          .runRefresh(refreshedCardId)
          .pipe(
            Effect.map((outcome) =>
              openBotToolResult(
                outcome === "ok"
                  ? { ...result, firstUpdate: "done" }
                  : { ...result, firstUpdateFailed: refreshFailureText(outcome) },
              ),
            ),
          );
  return dashboard.mutate(change).pipe(
    Effect.map(sizedCard),
    Effect.flatMap(withFirstRun),
    Effect.catch((failure) =>
      failure.cause instanceof DashboardChangeRefused
        ? Effect.succeed(refusalResponse(failure.cause, resizedBody, args))
        : Effect.fail(new StoredStateFailure({ cause: new Error(SAVE_FAILED) })),
    ),
  );
}
