import { isDynamicRecord } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const SIDEBAR_PINS_CAPABILITY = "sidebar-pins-v1";
export const SIDEBAR_FOLDER_PINS_CAPABILITY = "sidebar-folder-pins-v1";

export const SIDEBAR_PINS_ROUTES = {
  read: "/v1/sidebar-pins",
  set: "/v1/sidebar-pins/set",
  seed: "/v1/sidebar-pins/seed",
} as const;

const pins = list(fields({ kind: oneOf("agent", "channel"), id: identifier }), 1000);
const updatedAt: AdminDecoder = (input) => {
  const value = nullable(string(64))(input);
  if (value === "" || (typeof value === "string" && Number.isNaN(Date.parse(value))))
    throw new Error("Invalid pinned chats time.");
  return value;
};
const snapshot = fields({ items: pins, updatedAt }, { folderItems: pins });
const save: AdminDecoder = (input) => {
  if (!isDynamicRecord(input) || Object.keys(input).some((key) => key !== "items" && key !== "folderItems"))
    throw new Error("Invalid pinned chats request.");
  return fields({ items: pins }, { folderItems: pins })(input);
};

export const SIDEBAR_PINS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [SIDEBAR_PINS_ROUTES.read, adminRoute(empty, snapshot)],
  [SIDEBAR_PINS_ROUTES.set, adminRoute(save, snapshot)],
  [SIDEBAR_PINS_ROUTES.seed, adminRoute(save, snapshot)],
]);

type SidebarPinWire = { kind: "agent" | "channel"; id: string };

export type SidebarPinsEvent = {
  type: "sidebar-pins-changed";
  items: SidebarPinWire[];
  folderItems?: SidebarPinWire[];
  updatedAt: string | null;
};

export function sidebarPinsEvent(input: unknown): SidebarPinsEvent | null {
  if (!isDynamicRecord(input) || input.type !== "sidebar-pins-changed") return null;
  const decoded = snapshot({ items: input.items, folderItems: input.folderItems, updatedAt: input.updatedAt });
  if (!isDynamicRecord(decoded) || !Array.isArray(decoded.items)) throw new Error("Invalid pinned chats event.");
  const folderItems = decoded.folderItems;
  return {
    type: "sidebar-pins-changed",
    items: eventPins(decoded.items),
    ...(Array.isArray(folderItems) ? { folderItems: eventPins(folderItems) } : {}),
    updatedAt: typeof decoded.updatedAt === "string" ? decoded.updatedAt : null,
  };
}

function eventPins(entries: readonly unknown[]): SidebarPinWire[] {
  return entries.map((entry) => {
    if (!isDynamicRecord(entry) || (entry.kind !== "agent" && entry.kind !== "channel") || typeof entry.id !== "string")
      throw new Error("Invalid pinned chats event.");
    return { kind: entry.kind, id: entry.id };
  });
}
