import {
  type DashboardPageAction,
  type DashboardPageList,
  type DashboardPageSummary,
  type DashboardPageView,
  decodeDashboardPageList,
  decodeDashboardPageView,
  parseDashboardPageAction,
  parseDashboardPageImport,
  parseDashboardPageRead,
} from "../ipc-dashboard-pages";
import { isDynamicRecord } from "../runtime-values";
import { type AdminDecoder, adminRoute, empty, type OptionalRouteCodec } from "./admin-wire";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const DASHBOARD_PAGES_CAPABILITY = "dashboard-pages-v1";
export const DASHBOARD_PAGE_IMPORT_CAPABILITY = "dashboard-page-import-v1";
export const DASHBOARD_PAGES_ROUTES = {
  list: "/v1/dashboard/pages",
  import: "/v1/dashboard/pages/import",
  read: "/v1/dashboard/pages/read",
  actions: "/v1/dashboard/pages/actions",
} as const;

export type DashboardPagesEvent = { type: "dashboard-pages-changed" };

export function dashboardPagesEvent(value: unknown): DashboardPagesEvent | null {
  if (!isDynamicRecord(value) || value.type !== "dashboard-pages-changed") return null;
  return { type: "dashboard-pages-changed" };
}

function summaryFields(page: Omit<DashboardPageSummary, "html">): { [key: string]: TeamProtocolV2Json } {
  const json: { [key: string]: TeamProtocolV2Json } = {
    id: page.id,
    agentId: page.agentId,
    title: page.title,
    updatedAt: page.updatedAt,
  };
  if (page.icon !== undefined) json.icon = page.icon;
  if (page.sources !== undefined) json.sources = [...page.sources];
  if (page.nextRefreshAt !== undefined) json.nextRefreshAt = page.nextRefreshAt;
  if (page.publicUrl !== undefined) json.publicUrl = page.publicUrl;
  if (page.publishedAt !== undefined) json.publishedAt = page.publishedAt;
  if (page.protected === true) json.protected = true;
  if (page.publicOutdated === true) json.publicOutdated = true;
  return json;
}

function summaryJson(page: DashboardPageSummary): TeamProtocolV2Json {
  const json: { [key: string]: TeamProtocolV2Json } = summaryFields(page);
  if (page.html === true) json.html = true;
  return json;
}

function listJson(list: DashboardPageList): TeamProtocolV2Json {
  const json: { [key: string]: TeamProtocolV2Json } = { revision: list.revision, pages: list.pages.map(summaryJson) };
  if (list.mainPageId !== undefined) json.mainPageId = list.mainPageId;
  if (list.canPublish === true) json.canPublish = true;
  return json;
}

function pageJson(page: DashboardPageView): TeamProtocolV2Json {
  const json: { [key: string]: TeamProtocolV2Json } = summaryFields(page);
  if (page.html !== undefined) json.html = page.html;
  if (page.markdown !== undefined) json.markdown = page.markdown;
  return json;
}

function actionJson(action: DashboardPageAction): TeamProtocolV2Json {
  if (action.type === "publish")
    return {
      type: action.type,
      pageId: action.pageId,
      ...(action.password === undefined ? {} : { password: action.password }),
      ...(action.expectedPublishedAt === undefined ? {} : { expectedPublishedAt: action.expectedPublishedAt }),
      ...(action.expectedUpdatedAt === undefined ? {} : { expectedUpdatedAt: action.expectedUpdatedAt }),
    };
  if (action.type === "set-icon") return { type: action.type, pageId: action.pageId, icon: action.icon };
  return { type: action.type, pageId: action.pageId };
}

const list: AdminDecoder = (input) => listJson(decodeDashboardPageList(input));
const readRequest: AdminDecoder = (input) => ({ pageId: parseDashboardPageRead(input).pageId });
const importRequest: AdminDecoder = (input) => ({ ...parseDashboardPageImport(input) });
const readResponse: AdminDecoder = (input) => {
  if (!isDynamicRecord(input) || Object.keys(input).some((key) => key !== "page"))
    throw new Error("Invalid dashboard page response.");
  return { page: input.page === null ? null : pageJson(decodeDashboardPageView(input.page)) };
};
const action: AdminDecoder = (input) => actionJson(parseDashboardPageAction(input));

export const DASHBOARD_PAGES_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [DASHBOARD_PAGES_ROUTES.list, adminRoute(empty, list)],
  [DASHBOARD_PAGES_ROUTES.import, adminRoute(importRequest, readRequest)],
  [DASHBOARD_PAGES_ROUTES.read, adminRoute(readRequest, readResponse)],
  [DASHBOARD_PAGES_ROUTES.actions, adminRoute(action, list)],
]);
