import {
  adminRoute,
  boolean,
  empty,
  fields,
  identifier,
  list,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const WHATSAPP_FAILURE_NOTICES_CAPABILITY = "whatsapp-failure-notices-v1";

export const WHATSAPP_FAILURE_NOTICES_ROUTES = {
  list: "/v1/admin/connectors/whatsapp/failure-notices",
  update: "/v1/admin/connectors/whatsapp/failure-notices/update",
} as const;

const noticeFields = {
  privateGroups: boolean,
  language: oneOf(
    "system",
    "en",
    "ar",
    "de",
    "es",
    "fr",
    "he",
    "it",
    "ja",
    "ko",
    "nl",
    "pl",
    "pt",
    "ru",
    "th",
    "tr",
    "zh",
    "zh-Hant",
  ),
  text: string(512),
};
const setting = fields({ workspaceId: identifier, failureNotices: fields(noticeFields) });
const update = fields({ workspaceId: identifier, failureNotices: fields({}, noticeFields) });

export const WHATSAPP_FAILURE_NOTICES_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [WHATSAPP_FAILURE_NOTICES_ROUTES.list, adminRoute(empty, fields({ numbers: list(setting, 32) }))],
  [WHATSAPP_FAILURE_NOTICES_ROUTES.update, adminRoute(update, empty)],
]);
