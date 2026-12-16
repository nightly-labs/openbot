import {
  type CustomWidgetDesign,
  decodeCustomWidgetDesign,
  WIDGET_DESIGN_LIMITS,
  widgetValueKeyIsValid,
} from "./custom-widget-design";
import { HEALTH_TOTAL_TYPES, type HealthTotalType } from "./health";
import { INPUT_LIMITS } from "./input-limits";
import { isIdentifier } from "./ipc-bounded-values";
import type { ConversationMessage } from "./ipc-conversation-messages";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "./runtime-values";

export const CUSTOM_WIDGET_LIMITS = {
  widgets: 40,
  visibleWidgets: 80,
  name: 32,
  value: 12,
  caption: 48,
  itemLabel: 24,
  itemValue: 12,
  minItems: 2,
  items: 4,
  minTrendPoints: 2,
  trendPoints: 7,
  trendLabel: 3,
  text: 140,
} as const;

export const CUSTOM_WIDGET_LAYOUTS = ["number", "progress", "list", "text", "design"] as const;
export const CUSTOM_WIDGET_ACCENTS = ["blue", "green", "orange", "purple", "pink", "teal", "red", "gray"] as const;

export type CustomWidgetLayout = (typeof CUSTOM_WIDGET_LAYOUTS)[number];
export type CustomWidgetAccent = (typeof CUSTOM_WIDGET_ACCENTS)[number];

export interface CustomWidgetTrend {
  points: number[];
  labels?: string[];
}

export interface CustomWidgetNumberBody {
  layout: "number";
  value: string;
  caption?: string;
  trend?: CustomWidgetTrend;
}

export interface CustomWidgetProgressBody {
  layout: "progress";
  value: number;
  max: number;
  caption?: string;
}

export interface CustomWidgetListItem {
  label: string;
  value: string;
}

export interface CustomWidgetListBody {
  layout: "list";
  items: CustomWidgetListItem[];
}

export interface CustomWidgetTextBody {
  layout: "text";
  text: string;
}

export interface CustomWidgetDesignBody {
  layout: "design";
  design: CustomWidgetDesign;
}

export type CustomWidgetBody =
  | CustomWidgetNumberBody
  | CustomWidgetProgressBody
  | CustomWidgetListBody
  | CustomWidgetTextBody
  | CustomWidgetDesignBody;

export const CUSTOM_WIDGET_REFRESH_MINUTES = [15, 30, 60, 180, 360, 720, 1440] as const;
export const CUSTOM_WIDGET_REFRESH_FAILURES = ["start", "exit", "timeout", "output"] as const;
export const CUSTOM_WIDGET_HEALTH_DAYS = 7;
export const CUSTOM_WIDGET_HEALTH_TYPES = HEALTH_TOTAL_TYPES;
export const CUSTOM_WIDGET_HEALTH_KEYS = ["total", "amount", "daily", "labels"] as const;

export type CustomWidgetRefreshMinutes = (typeof CUSTOM_WIDGET_REFRESH_MINUTES)[number];
export type CustomWidgetRefreshFailure = (typeof CUSTOM_WIDGET_REFRESH_FAILURES)[number];
export type CustomWidgetHealthKey = (typeof CUSTOM_WIDGET_HEALTH_KEYS)[number];

export interface CustomWidgetHealthSource {
  type: HealthTotalType;
  days: number;
  keys: Partial<Record<CustomWidgetHealthKey, string>>;
}

export interface CustomWidgetCommandRefresh {
  source: "command";
  on: boolean;
  everyMinutes: CustomWidgetRefreshMinutes;
  refreshedAt?: string;
  failure?: CustomWidgetRefreshFailure;
  failedAt?: string;
}

export interface CustomWidgetHealthRefresh {
  source: "health";
  on: boolean;
  health: CustomWidgetHealthSource;
}

export type CustomWidgetRefresh = CustomWidgetCommandRefresh | CustomWidgetHealthRefresh;

export interface CustomWidget {
  id: string;
  agentId: string;
  threadId?: string;
  name: string;
  accent: CustomWidgetAccent;
  body: CustomWidgetBody;
  refresh?: CustomWidgetRefresh;
  createdAt: string;
  updatedAt: string;
}

export interface CustomWidgetSnapshot {
  revision: number;
  widgets: CustomWidget[];
}

export type CustomWidgetAction =
  | { type: "rename"; widgetId: string; name: string }
  | { type: "remove"; widgetId: string }
  | { type: "refresh"; widgetId: string }
  | { type: "autoRefresh"; widgetId: string; on: boolean; everyMinutes?: CustomWidgetRefreshMinutes };

export const EMPTY_CUSTOM_WIDGETS: CustomWidgetSnapshot = { revision: 0, widgets: [] };

function invalid(label: string): never {
  throw new Error(`Invalid ${label}.`);
}

function identifier(value: unknown, label: string): string {
  if (!isIdentifier(value)) invalid(label);
  return value;
}

export function customWidgetText(value: string): string {
  return value.replace(/\s+/gu, " ").trim();
}

function boundedText(value: unknown, limit: number, label: string): string {
  if (!isString(value)) invalid(label);
  const text = customWidgetText(value);
  if (text.length === 0 || text.length > limit) invalid(label);
  return text;
}

function exact(value: unknown, names: readonly string[], label: string): DynamicRecord {
  if (!isDynamicRecord(value) || Object.keys(value).some((key) => !names.includes(key))) invalid(label);
  return value;
}

function oneOf<const Value extends string>(value: unknown, values: readonly Value[], label: string): Value {
  return values.find((candidate) => candidate === value) ?? invalid(label);
}

function finite(value: unknown, label: string): number {
  if (!isNumber(value) || !Number.isFinite(value)) invalid(label);
  return value;
}

function time(value: unknown, label: string): string {
  if (!isString(value) || value.length > 64 || Number.isNaN(Date.parse(value))) invalid(label);
  return value;
}

function decodeTrend(value: unknown): CustomWidgetTrend {
  const input = exact(value, ["points", "labels"], "widget trend");
  const { points, labels } = input;
  if (
    !Array.isArray(points) ||
    points.length < CUSTOM_WIDGET_LIMITS.minTrendPoints ||
    points.length > CUSTOM_WIDGET_LIMITS.trendPoints
  )
    invalid("widget trend points");
  const trend: CustomWidgetTrend = {
    points: points.map((point) => {
      const number = finite(point, "widget trend point");
      if (number < 0) invalid("widget trend point");
      return number;
    }),
  };
  if (labels !== undefined) {
    if (!Array.isArray(labels) || labels.length !== points.length) invalid("widget trend labels");
    trend.labels = labels.map((label) => boundedText(label, CUSTOM_WIDGET_LIMITS.trendLabel, "widget trend label"));
  }
  return trend;
}

function decodeNumberBody(value: DynamicRecord): CustomWidgetNumberBody {
  const input = exact(value, ["layout", "value", "caption", "trend"], "widget number");
  const body: CustomWidgetNumberBody = {
    layout: "number",
    value: boundedText(input.value, CUSTOM_WIDGET_LIMITS.value, "widget value"),
  };
  if (input.caption !== undefined)
    body.caption = boundedText(input.caption, CUSTOM_WIDGET_LIMITS.caption, "widget caption");
  if (input.trend !== undefined) body.trend = decodeTrend(input.trend);
  return body;
}

function decodeProgressBody(value: DynamicRecord): CustomWidgetProgressBody {
  const input = exact(value, ["layout", "value", "max", "caption"], "widget progress");
  const current = finite(input.value, "widget progress value");
  const max = finite(input.max, "widget progress goal");
  if (current < 0 || max <= 0) invalid("widget progress");
  const body: CustomWidgetProgressBody = { layout: "progress", value: current, max };
  if (input.caption !== undefined)
    body.caption = boundedText(input.caption, CUSTOM_WIDGET_LIMITS.caption, "widget caption");
  return body;
}

function decodeListBody(value: DynamicRecord): CustomWidgetListBody {
  const input = exact(value, ["layout", "items"], "widget list");
  const { items } = input;
  if (
    !Array.isArray(items) ||
    items.length < CUSTOM_WIDGET_LIMITS.minItems ||
    items.length > CUSTOM_WIDGET_LIMITS.items
  )
    invalid("widget list items");
  return {
    layout: "list",
    items: items.map((item) => {
      const row = exact(item, ["label", "value"], "widget list item");
      return {
        label: boundedText(row.label, CUSTOM_WIDGET_LIMITS.itemLabel, "widget list label"),
        value: boundedText(row.value, CUSTOM_WIDGET_LIMITS.itemValue, "widget list value"),
      };
    }),
  };
}

function decodeTextBody(value: DynamicRecord): CustomWidgetTextBody {
  const input = exact(value, ["layout", "text"], "widget text");
  return { layout: "text", text: boundedText(input.text, CUSTOM_WIDGET_LIMITS.text, "widget text") };
}

export function decodeCustomWidgetBody(value: unknown): CustomWidgetBody {
  if (!isDynamicRecord(value)) invalid("widget content");
  switch (oneOf(value.layout, CUSTOM_WIDGET_LAYOUTS, "widget layout")) {
    case "number":
      return decodeNumberBody(value);
    case "progress":
      return decodeProgressBody(value);
    case "list":
      return decodeListBody(value);
    case "text":
      return decodeTextBody(value);
    case "design": {
      const input = exact(value, ["layout", "design"], "widget design");
      return { layout: "design", design: decodeCustomWidgetDesign(input.design) };
    }
  }
}

export function decodeCustomWidgetName(value: unknown): string {
  return boundedText(value, CUSTOM_WIDGET_LIMITS.name, "widget name");
}

export function decodeCustomWidgetAccent(value: unknown): CustomWidgetAccent {
  return oneOf(value, CUSTOM_WIDGET_ACCENTS, "widget color");
}

export function decodeCustomWidgetRefreshMinutes(value: unknown): CustomWidgetRefreshMinutes {
  return CUSTOM_WIDGET_REFRESH_MINUTES.find((minutes) => minutes === value) ?? invalid("widget refresh interval");
}

export function decodeCustomWidgetHealthSource(value: unknown): CustomWidgetHealthSource {
  const input = exact(value, ["type", "days", "keys"], "widget health source");
  const days = finite(input.days, "widget health days");
  if (!Number.isInteger(days) || days < 1 || days > CUSTOM_WIDGET_HEALTH_DAYS) invalid("widget health days");
  const keys = exact(input.keys, CUSTOM_WIDGET_HEALTH_KEYS, "widget health keys");
  const decodedKeys: Partial<Record<CustomWidgetHealthKey, string>> = {};
  for (const name of CUSTOM_WIDGET_HEALTH_KEYS) {
    const key = keys[name];
    if (key === undefined) continue;
    if (!isString(key) || !widgetValueKeyIsValid(key)) invalid("widget health key");
    decodedKeys[name] = key;
  }
  if (Object.keys(decodedKeys).length === 0) invalid("widget health keys");
  return { type: oneOf(input.type, CUSTOM_WIDGET_HEALTH_TYPES, "widget health type"), days, keys: decodedKeys };
}

export function decodeCustomWidgetRefresh(value: unknown): CustomWidgetRefresh {
  if (!isDynamicRecord(value)) invalid("widget refresh");
  if (value.source === "health") {
    const input = exact(value, ["source", "on", "health"], "widget refresh");
    if (typeof input.on !== "boolean") invalid("widget refresh");
    return { source: "health", on: input.on, health: decodeCustomWidgetHealthSource(input.health) };
  }
  const input = exact(value, ["source", "on", "everyMinutes", "refreshedAt", "failure", "failedAt"], "widget refresh");
  if (input.source !== "command" || typeof input.on !== "boolean") invalid("widget refresh");
  const refresh: CustomWidgetCommandRefresh = {
    source: "command",
    on: input.on,
    everyMinutes: decodeCustomWidgetRefreshMinutes(input.everyMinutes),
  };
  if (input.refreshedAt !== undefined) refresh.refreshedAt = time(input.refreshedAt, "widget refresh time");
  if (input.failure !== undefined)
    refresh.failure = oneOf(input.failure, CUSTOM_WIDGET_REFRESH_FAILURES, "widget refresh failure");
  if (input.failedAt !== undefined) refresh.failedAt = time(input.failedAt, "widget refresh time");
  return refresh;
}

export function decodeCustomWidget(value: unknown): CustomWidget {
  const input = exact(
    value,
    ["id", "agentId", "threadId", "name", "accent", "body", "refresh", "createdAt", "updatedAt"],
    "widget",
  );
  const widget: CustomWidget = {
    id: identifier(input.id, "widget id"),
    agentId: identifier(input.agentId, "widget agent"),
    name: decodeCustomWidgetName(input.name),
    accent: decodeCustomWidgetAccent(input.accent),
    body: decodeCustomWidgetBody(input.body),
    createdAt: time(input.createdAt, "widget time"),
    updatedAt: time(input.updatedAt, "widget time"),
  };
  if (input.threadId !== undefined) widget.threadId = identifier(input.threadId, "widget chat");
  if (input.refresh !== undefined) widget.refresh = decodeCustomWidgetRefresh(input.refresh);
  return widget;
}

export function decodeCustomWidgetSnapshot(value: unknown): CustomWidgetSnapshot {
  if (!isDynamicRecord(value)) invalid("widgets");
  if (!isNumber(value.revision) || !Number.isSafeInteger(value.revision) || value.revision < 0)
    invalid("widgets revision");
  if (!Array.isArray(value.widgets) || value.widgets.length > CUSTOM_WIDGET_LIMITS.visibleWidgets) invalid("widgets");
  const seen = new Set<string>();
  const widgets = value.widgets.map(decodeCustomWidget).filter((widget) => {
    if (seen.has(widget.id)) return false;
    seen.add(widget.id);
    return true;
  });
  return { revision: value.revision, widgets };
}

export function parseCustomWidgetAction(value: unknown): CustomWidgetAction {
  if (!isDynamicRecord(value)) invalid("widget action");
  switch (value.type) {
    case "rename": {
      const input = exact(value, ["type", "widgetId", "name"], "widget action");
      return {
        type: "rename",
        widgetId: identifier(input.widgetId, "widget id"),
        name: decodeCustomWidgetName(input.name),
      };
    }
    case "remove":
    case "refresh": {
      const input = exact(value, ["type", "widgetId"], "widget action");
      return { type: value.type, widgetId: identifier(input.widgetId, "widget id") };
    }
    case "autoRefresh": {
      const input = exact(value, ["type", "widgetId", "on", "everyMinutes"], "widget action");
      if (typeof input.on !== "boolean") invalid("widget action");
      const action: CustomWidgetAction = {
        type: "autoRefresh",
        widgetId: identifier(input.widgetId, "widget id"),
        on: input.on,
      };
      if (input.everyMinutes !== undefined) action.everyMinutes = decodeCustomWidgetRefreshMinutes(input.everyMinutes);
      return action;
    }
    default:
      return invalid("widget action");
  }
}

export function customWidgetProgressShare(body: CustomWidgetProgressBody): number {
  return Math.min(1, Math.max(0, body.value / body.max));
}

export const CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX = "custom-widget:";

export type CustomWidgetEventAction = "created" | "updated";

export interface CustomWidgetEvent {
  action: CustomWidgetEventAction;
  widgetId: string;
}

export function customWidgetEventItemType(action: CustomWidgetEventAction, widgetId: string): string | null {
  const itemType = `${CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX}${action}:${widgetId}`;
  return isIdentifier(widgetId) && itemType.length <= INPUT_LIMITS.identifier ? itemType : null;
}

export function customWidgetEvent(message: ConversationMessage): CustomWidgetEvent | null {
  if (message.author !== "system" || message.source !== "system" || message.status !== "completed") return null;
  if (!message.itemType?.startsWith(CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX)) return null;
  const [action, widgetId, ...extra] = message.itemType.slice(CUSTOM_WIDGET_EVENT_ITEM_TYPE_PREFIX.length).split(":");
  if (extra.length > 0 || (action !== "created" && action !== "updated") || !isIdentifier(widgetId)) return null;
  return { action, widgetId };
}

export interface CustomWidgetPictureRequest {
  widgetId: string;
  key: string;
}

export interface CustomWidgetPicture {
  key: string;
  type: "image/png" | "image/jpeg" | "image/webp";
  hash: string;
  data: string;
}

const PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
const PICTURE_DATA_LIMIT = Math.ceil(WIDGET_DESIGN_LIMITS.pictureBytes / 3) * 4;

export function parseCustomWidgetPictureRequest(value: unknown): CustomWidgetPictureRequest {
  const input = exact(value, ["widgetId", "key"], "widget picture request");
  if (!isString(input.key) || !/^[a-z][a-z0-9-]{0,23}$/u.test(input.key)) invalid("widget picture key");
  return { widgetId: identifier(input.widgetId, "widget id"), key: input.key };
}

export function decodeCustomWidgetPicture(value: unknown): CustomWidgetPicture {
  const input = exact(value, ["key", "type", "hash", "data"], "widget picture");
  if (!isString(input.key) || !/^[a-z][a-z0-9-]{0,23}$/u.test(input.key)) invalid("widget picture key");
  if (!isString(input.hash) || !/^[0-9a-f]{16,128}$/u.test(input.hash)) invalid("widget picture hash");
  if (
    !isString(input.data) ||
    input.data.length === 0 ||
    input.data.length > PICTURE_DATA_LIMIT ||
    !/^[A-Za-z0-9+/]+={0,2}$/u.test(input.data)
  )
    invalid("widget picture data");
  return {
    key: input.key,
    type: oneOf(input.type, PICTURE_TYPES, "widget picture type"),
    hash: input.hash,
    data: input.data,
  };
}
