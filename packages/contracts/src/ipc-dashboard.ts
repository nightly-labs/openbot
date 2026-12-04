import { type ChatChartType, parseChatChart } from "./chat-chart";
import { isIdentifier } from "./ipc-bounded-values";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "./runtime-values";

export const DASHBOARD_LIMITS = {
  cards: 60,
  title: 80,
  request: 240,
  chartSource: 20_000,
  text: 2_000,
  statValue: 40,
  statCaption: 120,
  columns: 4,
  rows: 4,
  refreshCommand: 4_000,
  refreshMinSeconds: 10,
  refreshMaxSeconds: 86_400,
} as const;

export const DASHBOARD_REFRESH_FAILURES = ["exit", "timeout", "output", "start"] as const;

export type DashboardRefreshFailure = (typeof DASHBOARD_REFRESH_FAILURES)[number];

export interface DashboardRefreshPlan {
  command: string;
  everySeconds: number;
}

export interface DashboardCardRefresh {
  everySeconds: number;
  command?: string;
  failure?: DashboardRefreshFailure;
}

export type DashboardCardBody =
  | { kind: "chart"; source: string }
  | { kind: "stat"; value: string; caption?: string }
  | { kind: "text"; text: string };

export type DashboardCardKind = DashboardCardBody["kind"];

export interface DashboardCard {
  id: string;
  agentId: string;
  title: string;
  body: DashboardCardBody;
  cols: number;
  rows: number;
  request?: string;
  refresh?: DashboardCardRefresh;
  updatedAt: string;
}

export interface DashboardSnapshot {
  revision: number;
  cards: DashboardCard[];
}

export interface DashboardWindowTarget {
  serverId: string;
}

export type DashboardAction =
  | { type: "move"; cardId: string; beforeCardId: string | null }
  | { type: "resize"; cardId: string; cols: number; rows: number }
  | { type: "remove"; cardId: string };

export interface DashboardCardDraft {
  id: string;
  agentId: string;
  title: string;
  body: DashboardCardBody;
  cols?: number;
  rows?: number;
  request?: string;
  refresh?: DashboardRefreshPlan;
  beforeCardId?: string | null;
}

export interface DashboardCardPatch {
  title?: string;
  body?: DashboardCardBody;
  request?: string;
  refresh?: DashboardRefreshPlan | null;
}

export type DashboardRefreshChange =
  | { type: "refreshed"; cardId: string; command: string; body: DashboardCardBody }
  | { type: "refresh-failed"; cardId: string; command: string; failure: DashboardRefreshFailure };

export type DashboardChange =
  | DashboardAction
  | DashboardRefreshChange
  | { type: "add"; card: DashboardCardDraft }
  | { type: "update"; cardId: string; patch: DashboardCardPatch };

export type DashboardRefusalReason =
  | "card-limit"
  | "unknown-card"
  | "size"
  | "chart"
  | "content"
  | "taken-id"
  | "refresh";

export class DashboardRefusal extends Error {
  readonly reason: DashboardRefusalReason;

  constructor(reason: DashboardRefusalReason) {
    super(`Dashboard change refused: ${reason}.`);
    this.name = "DashboardRefusal";
    this.reason = reason;
  }
}

export const EMPTY_DASHBOARD: DashboardSnapshot = { revision: 0, cards: [] };

export const DASHBOARD_SIZES = [
  { name: "small", cols: 1, rows: 1 },
  { name: "wide", cols: 2, rows: 1 },
  { name: "tall", cols: 1, rows: 2 },
  { name: "large", cols: 2, rows: 2 },
  { name: "largeTall", cols: 2, rows: 3 },
  { name: "full", cols: 4, rows: 2 },
  { name: "largeExtraTall", cols: 2, rows: 4 },
  { name: "fullTall", cols: 4, rows: 3 },
  { name: "fullExtraTall", cols: 4, rows: 4 },
] as const;

export type DashboardSizeName = (typeof DASHBOARD_SIZES)[number]["name"];

function refuse(reason: DashboardRefusalReason): never {
  throw new DashboardRefusal(reason);
}

export function dashboardChartSource(text: string): string {
  const fenced = /^\s*```chart[^\n]*\n([\s\S]*?)\n?```\s*$/u.exec(text);
  return fenced?.[1] ?? text;
}

export function dashboardChartType(body: DashboardCardBody): ChatChartType | null {
  if (body.kind !== "chart") return null;
  return parseChatChart(body.source)?.type ?? null;
}

function chartFits(type: ChatChartType, cols: number, rows: number): boolean {
  switch (type) {
    case "pie":
    case "funnel":
      return cols >= 2 && rows >= 2;
    case "radar":
      return cols >= 2 && rows >= 3;
    case "heatmap":
      return rows >= 3 || (cols === 1 && rows >= 2);
    case "gantt":
      return cols >= 2 && rows >= 4;
    default:
      return rows >= 2;
  }
}

function inGrid(cols: number, rows: number): boolean {
  return (
    Number.isSafeInteger(cols) &&
    Number.isSafeInteger(rows) &&
    cols >= 1 &&
    rows >= 1 &&
    cols <= DASHBOARD_LIMITS.columns &&
    rows <= DASHBOARD_LIMITS.rows
  );
}

export function dashboardSizeFits(body: DashboardCardBody, cols: number, rows: number): boolean {
  if (!inGrid(cols, rows)) return false;
  const type = dashboardChartType(body);
  return type === null ? true : chartFits(type, cols, rows);
}

export function dashboardNearestSize(body: DashboardCardBody, cols: number, rows: number): DashboardGridSize | null {
  for (let width = Math.max(1, cols); width <= DASHBOARD_LIMITS.columns; width += 1) {
    for (let height = Math.max(1, rows); height <= DASHBOARD_LIMITS.rows; height += 1) {
      if (dashboardSizeFits(body, width, height)) return { cols: width, rows: height };
    }
  }
  return null;
}

export interface DashboardGridSize {
  cols: number;
  rows: number;
}

const STAT_SIZE: DashboardGridSize = { cols: 1, rows: 1 };
const TEXT_SIZE: DashboardGridSize = { cols: 2, rows: 1 };
const CHART_SIZE: DashboardGridSize = { cols: 2, rows: 2 };

function defaultSize(body: DashboardCardBody): DashboardGridSize {
  switch (body.kind) {
    case "stat":
      return STAT_SIZE;
    case "text":
      return TEXT_SIZE;
    case "chart":
      return dashboardNearestSize(body, CHART_SIZE.cols, CHART_SIZE.rows) ?? CHART_SIZE;
  }
}

function cleanText(value: string, limit: number): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > limit) refuse("content");
  return trimmed;
}

function cleanBody(body: DashboardCardBody): DashboardCardBody {
  switch (body.kind) {
    case "chart": {
      const source = body.source.trim();
      if (source.length === 0 || source.length > DASHBOARD_LIMITS.chartSource) refuse("chart");
      if (!parseChatChart(source)) refuse("chart");
      return { kind: "chart", source };
    }
    case "stat": {
      const value = cleanText(body.value, DASHBOARD_LIMITS.statValue);
      const caption = body.caption?.trim();
      if (caption && caption.length > DASHBOARD_LIMITS.statCaption) refuse("content");
      return caption ? { kind: "stat", value, caption } : { kind: "stat", value };
    }
    case "text":
      return { kind: "text", text: cleanText(body.text, DASHBOARD_LIMITS.text) };
  }
}

function cleanRequest(request: string | undefined): string | undefined {
  const trimmed = request?.trim();
  if (!trimmed) return undefined;
  return trimmed.length > DASHBOARD_LIMITS.request ? trimmed.slice(0, DASHBOARD_LIMITS.request) : trimmed;
}

function cleanRefresh(plan: DashboardRefreshPlan): DashboardCardRefresh {
  const command = plan.command.trim();
  if (command.length === 0 || command.length > DASHBOARD_LIMITS.refreshCommand) refuse("refresh");
  if (
    !Number.isSafeInteger(plan.everySeconds) ||
    plan.everySeconds < DASHBOARD_LIMITS.refreshMinSeconds ||
    plan.everySeconds > DASHBOARD_LIMITS.refreshMaxSeconds
  )
    refuse("refresh");
  return { command, everySeconds: plan.everySeconds };
}

function patchedRefresh(card: DashboardCard, plan: DashboardRefreshPlan | null | undefined) {
  if (plan === undefined) return card.refresh;
  if (plan === null) return undefined;
  const next = cleanRefresh(plan);
  const current = card.refresh;
  return current && current.command === next.command && current.everySeconds === next.everySeconds ? current : next;
}

function sameBody(left: DashboardCardBody, right: DashboardCardBody): boolean {
  switch (left.kind) {
    case "chart":
      return right.kind === "chart" && left.source === right.source;
    case "stat":
      return right.kind === "stat" && left.value === right.value && left.caption === right.caption;
    case "text":
      return right.kind === "text" && left.text === right.text;
  }
}

function refreshTarget(snapshot: DashboardSnapshot, change: DashboardRefreshChange): DashboardCard | null {
  const card = snapshot.cards.find((candidate) => candidate.id === change.cardId);
  return card?.refresh?.command === change.command ? card : null;
}

function requireCard(snapshot: DashboardSnapshot, cardId: string): DashboardCard {
  return snapshot.cards.find((card) => card.id === cardId) ?? refuse("unknown-card");
}

function placed(cards: readonly DashboardCard[], card: DashboardCard, beforeCardId: string | null): DashboardCard[] {
  const rest = cards.filter((candidate) => candidate.id !== card.id);
  const at = beforeCardId === null ? -1 : rest.findIndex((candidate) => candidate.id === beforeCardId);
  return at < 0 ? [...rest, card] : [...rest.slice(0, at), card, ...rest.slice(at)];
}

function withCard(snapshot: DashboardSnapshot, card: DashboardCard): DashboardCard[] {
  return snapshot.cards.map((candidate) => (candidate.id === card.id ? card : candidate));
}

export function applyDashboardChange(
  current: DashboardSnapshot,
  change: DashboardChange,
  now: string,
): DashboardSnapshot {
  const revision = current.revision + 1;
  switch (change.type) {
    case "add": {
      if (current.cards.length >= DASHBOARD_LIMITS.cards) refuse("card-limit");
      if (current.cards.some((card) => card.id === change.card.id)) refuse("taken-id");
      if (change.card.beforeCardId) requireCard(current, change.card.beforeCardId);
      const body = cleanBody(change.card.body);
      const wanted = defaultSize(body);
      const cols = change.card.cols ?? wanted.cols;
      const rows = change.card.rows ?? wanted.rows;
      const size =
        change.card.cols === undefined && change.card.rows === undefined
          ? wanted
          : dashboardSizeFits(body, cols, rows)
            ? { cols, rows }
            : refuse("size");
      const request = cleanRequest(change.card.request);
      const refresh = change.card.refresh ? cleanRefresh(change.card.refresh) : undefined;
      const card: DashboardCard = {
        id: change.card.id,
        agentId: change.card.agentId,
        title: cleanText(change.card.title, DASHBOARD_LIMITS.title),
        body,
        ...size,
        ...(request ? { request } : {}),
        ...(refresh ? { refresh } : {}),
        updatedAt: now,
      };
      return { revision, cards: placed(current.cards, card, change.card.beforeCardId ?? null) };
    }
    case "update": {
      const card = requireCard(current, change.cardId);
      const body = change.patch.body ? cleanBody(change.patch.body) : card.body;
      const size = dashboardSizeFits(body, card.cols, card.rows)
        ? { cols: card.cols, rows: card.rows }
        : (dashboardNearestSize(body, card.cols, card.rows) ?? refuse("size"));
      const request = change.patch.request === undefined ? card.request : cleanRequest(change.patch.request);
      const refresh = patchedRefresh(card, change.patch.refresh);
      const next: DashboardCard = {
        id: card.id,
        agentId: card.agentId,
        title: change.patch.title === undefined ? card.title : cleanText(change.patch.title, DASHBOARD_LIMITS.title),
        body,
        ...size,
        ...(request ? { request } : {}),
        ...(refresh ? { refresh } : {}),
        updatedAt: now,
      };
      return { revision, cards: withCard(current, next) };
    }
    case "refreshed": {
      const card = refreshTarget(current, change);
      if (!card?.refresh) return current;
      const body = cleanBody(change.body);
      if (card.refresh.failure === undefined && sameBody(card.body, body)) return current;
      const size = dashboardSizeFits(body, card.cols, card.rows)
        ? { cols: card.cols, rows: card.rows }
        : (dashboardNearestSize(body, card.cols, card.rows) ?? refuse("size"));
      const refresh: DashboardCardRefresh = { ...card.refresh };
      delete refresh.failure;
      return { revision, cards: withCard(current, { ...card, body, ...size, refresh, updatedAt: now }) };
    }
    case "refresh-failed": {
      const card = refreshTarget(current, change);
      if (!card?.refresh || card.refresh.failure === change.failure) return current;
      return {
        revision,
        cards: withCard(current, { ...card, refresh: { ...card.refresh, failure: change.failure } }),
      };
    }
    case "move": {
      const card = requireCard(current, change.cardId);
      if (change.beforeCardId !== null && change.beforeCardId !== card.id) requireCard(current, change.beforeCardId);
      const cards = placed(current.cards, card, change.beforeCardId === card.id ? null : change.beforeCardId);
      const same = cards.every((candidate, index) => candidate.id === current.cards[index]?.id);
      return same ? current : { revision, cards };
    }
    case "resize": {
      const card = requireCard(current, change.cardId);
      if (card.cols === change.cols && card.rows === change.rows) return current;
      if (!dashboardSizeFits(card.body, change.cols, change.rows)) refuse("size");
      return { revision, cards: withCard(current, { ...card, cols: change.cols, rows: change.rows }) };
    }
    case "remove": {
      requireCard(current, change.cardId);
      return { revision, cards: current.cards.filter((card) => card.id !== change.cardId) };
    }
  }
}

export function withoutDashboardAgents(
  snapshot: DashboardSnapshot,
  keep: (agentId: string) => boolean,
): DashboardSnapshot {
  const cards = snapshot.cards.filter((card) => keep(card.agentId));
  return cards.length === snapshot.cards.length ? snapshot : { revision: snapshot.revision, cards };
}

function cardView(card: DashboardCard): DashboardCard {
  if (card.refresh?.command === undefined) return card;
  const refresh: DashboardCardRefresh = { everySeconds: card.refresh.everySeconds };
  if (card.refresh.failure !== undefined) refresh.failure = card.refresh.failure;
  return { ...card, refresh };
}

export function dashboardSnapshotView(snapshot: DashboardSnapshot): DashboardSnapshot {
  return { revision: snapshot.revision, cards: snapshot.cards.map(cardView) };
}

function invalid(label: string): never {
  throw new Error(`Invalid ${label}.`);
}

function identifier(value: unknown, label: string): string {
  if (!isIdentifier(value)) invalid(label);
  return value;
}

function boundedText(value: unknown, limit: number, label: string): string {
  if (!isString(value) || value.length === 0 || value.length > limit) invalid(label);
  return value;
}

function gridCount(value: unknown, limit: number, label: string): number {
  if (!isNumber(value) || !Number.isSafeInteger(value) || value < 1 || value > limit) invalid(label);
  return value;
}

function exact(value: unknown, names: readonly string[], label: string): DynamicRecord {
  if (!isDynamicRecord(value) || Object.keys(value).some((key) => !names.includes(key))) invalid(label);
  return value;
}

export function decodeDashboardCardBody(value: unknown): DashboardCardBody {
  if (!isDynamicRecord(value)) invalid("dashboard card content");
  switch (value.kind) {
    case "chart": {
      const input = exact(value, ["kind", "source"], "dashboard chart");
      return { kind: "chart", source: boundedText(input.source, DASHBOARD_LIMITS.chartSource, "dashboard chart") };
    }
    case "stat": {
      const input = exact(value, ["kind", "value", "caption"], "dashboard number");
      const body: DashboardCardBody = {
        kind: "stat",
        value: boundedText(input.value, DASHBOARD_LIMITS.statValue, "dashboard number"),
      };
      if (input.caption !== undefined)
        body.caption = boundedText(input.caption, DASHBOARD_LIMITS.statCaption, "dashboard number caption");
      return body;
    }
    case "text": {
      const input = exact(value, ["kind", "text"], "dashboard text");
      return { kind: "text", text: boundedText(input.text, DASHBOARD_LIMITS.text, "dashboard text") };
    }
    default:
      return invalid("dashboard card content");
  }
}

function decodeRefresh(value: unknown): DashboardCardRefresh {
  const input = exact(value, ["everySeconds", "command", "failure"], "dashboard card update");
  const everySeconds = input.everySeconds;
  if (
    !isNumber(everySeconds) ||
    !Number.isSafeInteger(everySeconds) ||
    everySeconds < DASHBOARD_LIMITS.refreshMinSeconds ||
    everySeconds > DASHBOARD_LIMITS.refreshMaxSeconds
  )
    invalid("dashboard card update interval");
  const refresh: DashboardCardRefresh = { everySeconds };
  if (input.command !== undefined)
    refresh.command = boundedText(input.command, DASHBOARD_LIMITS.refreshCommand, "dashboard card update command");
  if (input.failure !== undefined) {
    const failure = DASHBOARD_REFRESH_FAILURES.find((candidate) => candidate === input.failure);
    if (failure === undefined) invalid("dashboard card update failure");
    refresh.failure = failure;
  }
  return refresh;
}

function decodeCard(value: unknown): DashboardCard {
  const input = exact(
    value,
    ["id", "agentId", "title", "body", "cols", "rows", "request", "refresh", "updatedAt"],
    "dashboard card",
  );
  if (!isString(input.updatedAt) || input.updatedAt.length > 64 || Number.isNaN(Date.parse(input.updatedAt)))
    invalid("dashboard card time");
  const card: DashboardCard = {
    id: identifier(input.id, "dashboard card"),
    agentId: identifier(input.agentId, "dashboard card agent"),
    title: boundedText(input.title, DASHBOARD_LIMITS.title, "dashboard card title"),
    body: decodeDashboardCardBody(input.body),
    cols: gridCount(input.cols, DASHBOARD_LIMITS.columns, "dashboard card width"),
    rows: gridCount(input.rows, DASHBOARD_LIMITS.rows, "dashboard card height"),
    updatedAt: input.updatedAt,
  };
  if (input.request !== undefined)
    card.request = boundedText(input.request, DASHBOARD_LIMITS.request, "dashboard card request");
  if (input.refresh !== undefined) card.refresh = decodeRefresh(input.refresh);
  return card;
}

export function decodeDashboardSnapshot(value: unknown): DashboardSnapshot {
  if (!isDynamicRecord(value)) invalid("dashboard");
  if (!isNumber(value.revision) || !Number.isSafeInteger(value.revision) || value.revision < 0)
    invalid("dashboard revision");
  if (!Array.isArray(value.cards) || value.cards.length > DASHBOARD_LIMITS.cards) invalid("dashboard cards");
  const seen = new Set<string>();
  const cards = value.cards.map(decodeCard).filter((card) => {
    if (seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  });
  return { revision: value.revision, cards };
}

export function decodeOptionalDashboardSnapshot(value: unknown): DashboardSnapshot | null {
  return value === null ? null : decodeDashboardSnapshot(value);
}

export function parseDashboardAction(value: unknown): DashboardAction {
  if (!isDynamicRecord(value)) invalid("dashboard action");
  switch (value.type) {
    case "move": {
      const input = exact(value, ["type", "cardId", "beforeCardId"], "dashboard action");
      return {
        type: "move",
        cardId: identifier(input.cardId, "dashboard card"),
        beforeCardId: input.beforeCardId === null ? null : identifier(input.beforeCardId, "dashboard card"),
      };
    }
    case "resize": {
      const input = exact(value, ["type", "cardId", "cols", "rows"], "dashboard action");
      return {
        type: "resize",
        cardId: identifier(input.cardId, "dashboard card"),
        cols: gridCount(input.cols, DASHBOARD_LIMITS.columns, "dashboard card width"),
        rows: gridCount(input.rows, DASHBOARD_LIMITS.rows, "dashboard card height"),
      };
    }
    case "remove": {
      const input = exact(value, ["type", "cardId"], "dashboard action");
      return { type: "remove", cardId: identifier(input.cardId, "dashboard card") };
    }
    default:
      return invalid("dashboard action");
  }
}
