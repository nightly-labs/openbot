import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";

export interface CarLabels {
  agents: string;
  channels: string;
  workflows: string;
  emptyTitle: string[];
  emptyDetail: string[];
  channelsEmpty: string[];
  workflowsEmpty: string[];
  workflowsDetail: string[];
  servers: string;
}

export interface CarRow {
  command: string;
  title: string;
  detail: string | null;
  picture: string | null;
  symbol: string | null;
  unread: boolean;
  speaking: boolean;
}

export interface CarSection {
  header: string | null;
  rows: CarRow[];
}

export interface CarSnapshot {
  state: "ready" | "signedOut" | "empty";
  labels: CarLabels;
  server: CarRow | null;
  servers: CarRow[];
  agentSections: CarSection[];
  scope: string | null;
  channels: CarRow[];
  workflows: CarRow[];
  badges: { agents: boolean; channels: boolean };
}

export interface CarVoiceState {
  id: string;
  titles: string[];
  picture: string | null;
  symbol: string | null;
  repeats: boolean;
  buttons: CarButton[];
}

export type CarButtonId =
  | "mute"
  | "unmute"
  | "end"
  | "stop"
  | "allow"
  | "deny"
  | "repeat"
  | "answer"
  | "later"
  | "start"
  | "cancel"
  | "done";

export interface CarButton {
  id: CarButtonId;
  title: string;
  symbol: string;
  enabled: boolean;
}

export interface CarSheetOption {
  id: string;
  title: string;
  cancel: boolean;
}

export interface CarSheet {
  id: string;
  title: string | null;
  message: string | null;
  options: CarSheetOption[];
}

export interface CarScreen {
  session: string;
  states: CarVoiceState[];
  active: string;
  sheet: CarSheet | null;
  title: string;
  message: string;
  loading: boolean;
}

export interface CarAlert {
  titles: string[];
  button: string;
}

export type CarRowTarget =
  | { kind: "server"; serverId: string }
  | { kind: "talk" | "wait"; serverId: string; agentId: string }
  | { kind: "channel"; serverId: string; channelId: string }
  | { kind: "workflow"; serverId: string; workflowId: string };

export type CarCommand =
  | { type: "row"; target: CarRowTarget }
  | { type: "button"; session: string; button: string }
  | { type: "sheet"; session: string; sheet: string; option: string }
  | { type: "back"; session: string };

export function carRowCommand(target: CarRowTarget): string {
  if (target.kind === "server") return JSON.stringify([target.kind, target.serverId]);
  if (target.kind === "channel") return JSON.stringify([target.kind, target.serverId, target.channelId]);
  if (target.kind === "workflow") return JSON.stringify([target.kind, target.serverId, target.workflowId]);
  return JSON.stringify([target.kind, target.serverId, target.agentId]);
}

function decodeRowTarget(text: string): CarRowTarget | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(value) || !value.every(isString)) return null;
  const [kind, serverId, id] = value;
  if (kind === "server" && value.length === 2 && serverId !== undefined) return { kind, serverId };
  if (value.length !== 3 || serverId === undefined || id === undefined) return null;
  if (kind === "talk" || kind === "wait") return { kind, serverId, agentId: id };
  if (kind === "channel") return { kind, serverId, channelId: id };
  if (kind === "workflow") return { kind, serverId, workflowId: id };
  return null;
}

export function decodeCarCommand(text: string): CarCommand | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isDynamicRecord(value) || !isString(value.type)) return null;
  if (value.type === "row" && isString(value.command)) {
    const target = decodeRowTarget(value.command);
    return target ? { type: "row", target } : null;
  }
  if (!isString(value.session)) return null;
  if (value.type === "button" && isString(value.button)) {
    return { type: "button", session: value.session, button: value.button };
  }
  if (value.type === "sheet" && isString(value.sheet) && isString(value.option)) {
    return { type: "sheet", session: value.session, sheet: value.sheet, option: value.option };
  }
  if (value.type === "back") return { type: "back", session: value.session };
  return null;
}
