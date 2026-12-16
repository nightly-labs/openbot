import {
  type CustomWidget,
  type CustomWidgetAction,
  type CustomWidgetBody,
  decodeCustomWidgetPicture,
  decodeCustomWidgetSnapshot,
  parseCustomWidgetAction,
  parseCustomWidgetPictureRequest,
} from "../custom-widgets";
import { isDynamicRecord } from "../runtime-values";
import { type AdminDecoder, adminRoute, empty, type OptionalRouteCodec } from "./admin-wire";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const CUSTOM_WIDGETS_CAPABILITY = "custom-widgets-v1";
export const CUSTOM_WIDGETS_ROUTES = {
  read: "/v1/custom-widgets",
  actions: "/v1/custom-widgets/actions",
  picture: "/v1/custom-widgets/picture",
} as const;

export type CustomWidgetsEvent = { type: "custom-widgets-changed" };

export function customWidgetsEvent(value: unknown): CustomWidgetsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "custom-widgets-changed") return null;
  return { type: "custom-widgets-changed" };
}

function plainJson(value: unknown): TeamProtocolV2Json {
  if (value === null || typeof value === "boolean" || typeof value === "number" || typeof value === "string")
    return value;
  if (Array.isArray(value)) return value.map(plainJson);
  if (isDynamicRecord(value)) {
    const json: { [key: string]: TeamProtocolV2Json } = {};
    for (const [key, entry] of Object.entries(value)) if (entry !== undefined) json[key] = plainJson(entry);
    return json;
  }
  return null;
}

function bodyJson(body: CustomWidgetBody): TeamProtocolV2Json {
  switch (body.layout) {
    case "design":
      return { layout: body.layout, design: plainJson(body.design) };
    case "number": {
      const json: { [key: string]: TeamProtocolV2Json } = { layout: body.layout, value: body.value };
      if (body.caption !== undefined) json.caption = body.caption;
      if (body.trend !== undefined)
        json.trend =
          body.trend.labels === undefined
            ? { points: [...body.trend.points] }
            : { points: [...body.trend.points], labels: [...body.trend.labels] };
      return json;
    }
    case "progress": {
      const json: { [key: string]: TeamProtocolV2Json } = { layout: body.layout, value: body.value, max: body.max };
      if (body.caption !== undefined) json.caption = body.caption;
      return json;
    }
    case "list":
      return { layout: body.layout, items: body.items.map((item) => ({ label: item.label, value: item.value })) };
    case "text":
      return { layout: body.layout, text: body.text };
  }
}

function widgetJson(widget: CustomWidget): TeamProtocolV2Json {
  const json: { [key: string]: TeamProtocolV2Json } = {
    id: widget.id,
    agentId: widget.agentId,
    name: widget.name,
    accent: widget.accent,
    body: bodyJson(widget.body),
    createdAt: widget.createdAt,
    updatedAt: widget.updatedAt,
  };
  if (widget.threadId !== undefined) json.threadId = widget.threadId;
  return json;
}

function actionJson(action: CustomWidgetAction): TeamProtocolV2Json {
  return action.type === "rename"
    ? { type: action.type, widgetId: action.widgetId, name: action.name }
    : { type: action.type, widgetId: action.widgetId };
}

const snapshot: AdminDecoder = (input) => {
  const decoded = decodeCustomWidgetSnapshot(input);
  return { revision: decoded.revision, widgets: decoded.widgets.map(widgetJson) };
};
const action: AdminDecoder = (input) => actionJson(parseCustomWidgetAction(input));

const pictureRequest: AdminDecoder = (input) => {
  const request = parseCustomWidgetPictureRequest(input);
  return { widgetId: request.widgetId, key: request.key };
};
const picture: AdminDecoder = (input) => {
  const decoded = decodeCustomWidgetPicture(input);
  return { key: decoded.key, type: decoded.type, hash: decoded.hash, data: decoded.data };
};

export const CUSTOM_WIDGETS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CUSTOM_WIDGETS_ROUTES.read, adminRoute(empty, snapshot)],
  [CUSTOM_WIDGETS_ROUTES.actions, adminRoute(action, snapshot)],
  [CUSTOM_WIDGETS_ROUTES.picture, adminRoute(pictureRequest, picture)],
]);
