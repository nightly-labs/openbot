import { isMobileMcpSignInReturn, mcpSignInReturnQuery } from "@openbot/contracts/mcp-sign-in-return";
import * as SecureStore from "expo-secure-store";
import { Linking } from "react-native";
import { z } from "zod";
import { create } from "zustand";

const key = "openbot.mobile.mcp-sign-in-returns.v1";
const RETURN_LIFETIME_MS = 10 * 60_000;
const VALUE_LIMIT = 2048;

const pendingSchema = z.object({
  serverId: z.string().min(1),
  flowId: z.string().min(1),
  state: z.string().min(1).max(1_024),
  expiresAt: z.number(),
  followUp: z.boolean().optional(),
});

type PendingMcpSignInReturn = z.infer<typeof pendingSchema>;

export interface McpSignInArrival {
  pending: PendingMcpSignInReturn;
  query: string | null;
}

type ReturnReceiver = (query: string) => boolean;

function withinStoreLimit(pending: readonly PendingMcpSignInReturn[]): PendingMcpSignInReturn[] {
  const kept = [...pending];
  while (kept.length > 0 && JSON.stringify(kept).length > VALUE_LIMIT) kept.shift();
  return kept;
}

function read(): PendingMcpSignInReturn[] {
  try {
    const parsed = z.array(pendingSchema).safeParse(JSON.parse(SecureStore.getItem(key) ?? "[]"));
    return parsed.success ? withinStoreLimit(parsed.data) : [];
  } catch {
    return [];
  }
}

let pendingReturns: PendingMcpSignInReturn[] | null = null;
const receivers = new Map<string, ReturnReceiver>();
let initialLinkRead = false;

export const useMcpSignInArrivals = create<{ arrivals: readonly McpSignInArrival[] }>(() => ({ arrivals: [] }));

function current(): PendingMcpSignInReturn[] {
  pendingReturns ??= read();
  return pendingReturns;
}

function save(pending: readonly PendingMcpSignInReturn[]): void {
  const kept = withinStoreLimit(pending);
  if (JSON.stringify(kept) === JSON.stringify(current())) return;
  pendingReturns = kept;
  const write = kept.length ? SecureStore.setItemAsync(key, JSON.stringify(kept)) : SecureStore.deleteItemAsync(key);
  write.catch(() => undefined);
}

function keep(test: (pending: PendingMcpSignInReturn) => boolean): void {
  save(current().filter(test));
  const { arrivals } = useMcpSignInArrivals.getState();
  if (arrivals.every(({ pending }) => test(pending))) return;
  useMcpSignInArrivals.setState({ arrivals: arrivals.filter(({ pending }) => test(pending)) });
}

export function rememberMcpSignInReturn(serverId: string, flowId: string, state: string, followUp: boolean): void {
  const now = Date.now();
  const rest = current().filter((pending) => pending.state !== state && pending.expiresAt > now);
  save([...rest, { serverId, flowId, state, expiresAt: now + RETURN_LIFETIME_MS, ...(followUp ? { followUp } : {}) }]);
}

export function forgetMcpSignInReturn(flowId: string): void {
  keep((pending) => pending.flowId !== flowId);
}

export function forgetMcpSignInReturns(serverIds: ReadonlySet<string>): void {
  keep((pending) => !serverIds.has(pending.serverId));
}

export function retainMcpSignInReturns(serverIds: readonly string[]): void {
  keep((pending) => serverIds.includes(pending.serverId));
}

export function deleteMcpSignInReturns(): void {
  pendingReturns = [];
  receivers.clear();
  useMcpSignInArrivals.setState({ arrivals: [] });
  SecureStore.deleteItemAsync(key).catch(() => undefined);
}

export function awaitMcpSignInReturn(state: string, receive: ReturnReceiver): () => void {
  receivers.set(state, receive);
  return () => {
    if (receivers.get(state) === receive) receivers.delete(state);
  };
}

function takePending(state: string): PendingMcpSignInReturn | null {
  const pending = current().find((candidate) => candidate.state === state) ?? null;
  if (pending) save(current().filter((candidate) => candidate !== pending));
  return pending;
}

export function deliverMcpSignInReturn(address: string): void {
  const query = mcpSignInReturnQuery(address);
  const state = query === null ? null : new URLSearchParams(query).get("state");
  if (query === null || !state) return;
  const waiting = current().find((candidate) => candidate.state === state);
  if (!waiting) return;
  const live = waiting.expiresAt > Date.now();
  if (live && receivers.get(state)?.(query)) return;
  const pending = takePending(state);
  if (!pending) return;
  const arrival = { pending, query: live ? query : null };
  useMcpSignInArrivals.setState(({ arrivals }) => ({ arrivals: [...arrivals, arrival] }));
}

export function takeMcpSignInArrival(flowId: string): McpSignInArrival | null {
  const { arrivals } = useMcpSignInArrivals.getState();
  const arrival = arrivals.find(({ pending }) => pending.flowId === flowId) ?? null;
  if (arrival) useMcpSignInArrivals.setState({ arrivals: arrivals.filter((candidate) => candidate !== arrival) });
  return arrival;
}

export function watchMcpSignInReturns(): () => void {
  const receive = (url: string | null | undefined) => {
    if (url && isMobileMcpSignInReturn(url)) deliverMcpSignInReturn(url);
  };
  if (!initialLinkRead) {
    initialLinkRead = true;
    Linking.getInitialURL()
      .then(receive)
      .catch(() => undefined);
  }
  const link = Linking.addEventListener("url", ({ url }: { url: string }) => receive(url));
  return () => link.remove();
}
