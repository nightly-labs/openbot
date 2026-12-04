import {
  type DashboardAction,
  type DashboardCard,
  type DashboardCardBody,
  decodeDashboardSnapshot,
  parseDashboardAction,
} from "../ipc-dashboard";
import { isDynamicRecord } from "../runtime-values";
import { type AdminDecoder, adminRoute, empty, type OptionalRouteCodec } from "./admin-wire";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const DASHBOARD_CAPABILITY = "dashboard-v1";
export const DASHBOARD_ROUTES = {
  read: "/v1/dashboard",
  actions: "/v1/dashboard/actions",
} as const;

export type DashboardEvent = { type: "dashboard-changed"; cards: number };

export function dashboardEvent(value: unknown): DashboardEvent | null {
  if (!isDynamicRecord(value) || value.type !== "dashboard-changed") return null;
  const cards = value.cards;
  if (typeof cards !== "number" || !Number.isSafeInteger(cards) || cards < 0) return null;
  return { type: "dashboard-changed", cards };
}

function bodyJson(body: DashboardCardBody): TeamProtocolV2Json {
  switch (body.kind) {
    case "chart":
      return { kind: body.kind, source: body.source };
    case "stat":
      return body.caption === undefined
        ? { kind: body.kind, value: body.value }
        : { kind: body.kind, value: body.value, caption: body.caption };
    case "text":
      return { kind: body.kind, text: body.text };
  }
}

function cardJson(card: DashboardCard): TeamProtocolV2Json {
  const json: { [key: string]: TeamProtocolV2Json } = {
    id: card.id,
    agentId: card.agentId,
    title: card.title,
    body: bodyJson(card.body),
    cols: card.cols,
    rows: card.rows,
    updatedAt: card.updatedAt,
  };
  if (card.request !== undefined) json.request = card.request;
  if (card.refresh !== undefined)
    json.refresh =
      card.refresh.failure === undefined
        ? { everySeconds: card.refresh.everySeconds }
        : { everySeconds: card.refresh.everySeconds, failure: card.refresh.failure };
  return json;
}

function actionJson(action: DashboardAction): TeamProtocolV2Json {
  switch (action.type) {
    case "move":
      return { type: action.type, cardId: action.cardId, beforeCardId: action.beforeCardId };
    case "resize":
      return { type: action.type, cardId: action.cardId, cols: action.cols, rows: action.rows };
    case "remove":
      return { type: action.type, cardId: action.cardId };
  }
}

const snapshot: AdminDecoder = (input) => {
  const decoded = decodeDashboardSnapshot(input);
  return { revision: decoded.revision, cards: decoded.cards.map(cardJson) };
};
const action: AdminDecoder = (input) => actionJson(parseDashboardAction(input));

export const DASHBOARD_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [DASHBOARD_ROUTES.read, adminRoute(empty, snapshot)],
  [DASHBOARD_ROUTES.actions, adminRoute(action, snapshot)],
]);
