import { INPUT_LIMITS } from "../input-limits";
import { isDynamicRecord, isNumber, isString } from "../runtime-values";
import {
  adminRoute,
  count,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";

export const ATTENTION_QUEUE_CAPABILITY = "attention-queue-v1";

export const ATTENTION_QUEUE_ROUTES = {
  list: "/v1/attention-queue/list",
} as const;

export const ATTENTION_QUEUE_ITEM_LIMIT = 100;
export const ATTENTION_QUEUE_PICTURE_LIMIT = 4;
export const ATTENTION_QUEUE_ITEM_ID_LIMIT = 300;
export const ATTENTION_QUEUE_KIND_LIMIT = 40;
export const ATTENTION_QUEUE_TITLE_LIMIT = 200;
export const ATTENTION_QUEUE_SUMMARY_LIMIT = 500;
const TIME_LIMIT = 160;

export const ATTENTION_QUEUE_KINDS = ["failed", "question", "approval", "takeover", "reply"] as const;
export type AttentionQueueKind = (typeof ATTENTION_QUEUE_KINDS)[number];

export interface AttentionQueuePicture {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  width: number | null;
  height: number | null;
}

export interface AttentionQueueItem {
  id: string;
  kind: string;
  agentId: string;
  taskId: string | null;
  messageId: string | null;
  title: string;
  summary: string;
  pictures: AttentionQueuePicture[];
  updatedAt: string | null;
}

export interface AttentionQueueSnapshot {
  items: AttentionQueueItem[];
}

const picture = fields({
  id: identifier,
  name: string(INPUT_LIMITS.attachmentName),
  size: count,
  mimeType: string(INPUT_LIMITS.mimeType),
  width: nullable(count),
  height: nullable(count),
});

const item = fields({
  id: string(ATTENTION_QUEUE_ITEM_ID_LIMIT),
  kind: string(ATTENTION_QUEUE_KIND_LIMIT),
  agentId: identifier,
  taskId: nullable(identifier),
  messageId: nullable(identifier),
  title: string(ATTENTION_QUEUE_TITLE_LIMIT),
  summary: string(ATTENTION_QUEUE_SUMMARY_LIMIT),
  pictures: list(picture, ATTENTION_QUEUE_PICTURE_LIMIT),
  updatedAt: nullable(string(TIME_LIMIT)),
});

export const ATTENTION_QUEUE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [ATTENTION_QUEUE_ROUTES.list, adminRoute(empty, fields({ items: list(item, ATTENTION_QUEUE_ITEM_LIMIT) }))],
]);

export function isAttentionQueueKind(value: string): value is AttentionQueueKind {
  return ATTENTION_QUEUE_KINDS.some((kind) => kind === value);
}

const boundedText = (value: unknown, limit: number): value is string => isString(value) && value.length <= limit;
const id = (value: unknown): value is string => isString(value) && value.length > 0 && value.length <= 128;
const size = (value: unknown): value is number => isNumber(value) && Number.isSafeInteger(value) && value >= 0;

function isAttentionQueuePicture(value: unknown): value is AttentionQueuePicture {
  return (
    isDynamicRecord(value) &&
    id(value.id) &&
    boundedText(value.name, INPUT_LIMITS.attachmentName) &&
    size(value.size) &&
    boundedText(value.mimeType, INPUT_LIMITS.mimeType) &&
    (value.width === null || size(value.width)) &&
    (value.height === null || size(value.height))
  );
}

function isAttentionQueueItem(value: unknown): value is AttentionQueueItem {
  return (
    isDynamicRecord(value) &&
    boundedText(value.id, ATTENTION_QUEUE_ITEM_ID_LIMIT) &&
    boundedText(value.kind, ATTENTION_QUEUE_KIND_LIMIT) &&
    id(value.agentId) &&
    (value.taskId === null || id(value.taskId)) &&
    (value.messageId === null || id(value.messageId)) &&
    boundedText(value.title, ATTENTION_QUEUE_TITLE_LIMIT) &&
    boundedText(value.summary, ATTENTION_QUEUE_SUMMARY_LIMIT) &&
    Array.isArray(value.pictures) &&
    value.pictures.length <= ATTENTION_QUEUE_PICTURE_LIMIT &&
    value.pictures.every(isAttentionQueuePicture) &&
    (value.updatedAt === null || boundedText(value.updatedAt, TIME_LIMIT))
  );
}

export function decodeAttentionQueueResponse(value: unknown): AttentionQueueSnapshot {
  if (
    !isDynamicRecord(value) ||
    !Array.isArray(value.items) ||
    value.items.length > ATTENTION_QUEUE_ITEM_LIMIT ||
    !value.items.every(isAttentionQueueItem)
  )
    throw new Error("Invalid attention queue.");
  return { items: value.items };
}
