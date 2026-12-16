import type { ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";

const OLDER_PAGE_SIZE = 50;

interface OlderPage {
  before: string;
  messages: ConversationMessage[];
}

interface OlderPaging {
  key: string;
  cursor: string | null;
  hasOlder: boolean;
  loading: boolean;
  error: boolean;
  page: OlderPage | null;
  removed: ReadonlySet<string>;
}

const NO_IDS: ReadonlySet<string> = new Set();

const idlePaging = (key: string): OlderPaging => ({
  key,
  cursor: null,
  hasOlder: false,
  loading: false,
  error: false,
  page: null,
  removed: NO_IDS,
});

function joinedWithHeld(held: ConversationMessage[], latest: ConversationMessage[]): ConversationMessage[] | null {
  const first = latest[0];
  if (!first) return latest;
  const index = held.findIndex((message) => message.id === first.id);
  if (index < 0) return null;
  if (index === 0) return latest;
  const ids = new Set(latest.map((message) => message.id));
  return [...held.slice(0, index).filter((message) => !ids.has(message.id)), ...latest];
}

function withPage(held: ConversationMessage[], page: OlderPage | null): ConversationMessage[] {
  if (!page || held[0]?.id !== page.before) return held;
  const ids = new Set(held.map((message) => message.id));
  return [...page.messages.filter((message) => !ids.has(message.id)), ...held];
}

export function useThreadOlderMessages({
  serverId,
  agentId,
  taskId,
  snapshot,
  enabled,
}: {
  serverId: string;
  agentId: string;
  taskId: string;
  snapshot: ConversationSnapshot | undefined;
  enabled: boolean;
}) {
  const { loadOlderAgentTaskMessages } = useMobileWorkspaceActions();
  const pageable = useMobileWorkspaceSelector((workspace) => workspace.canPageThreads(serverId));
  const allowed = enabled && pageable;
  const key = `${serverId}\n${agentId}\n${taskId}`;
  const [stored, setPaging] = useState<OlderPaging>(() => idlePaging(key));
  const paging = stored.key === key ? stored : idlePaging(key);
  const held = useRef<{ key: string; messages: ConversationMessage[] } | null>(null);
  const { page, removed } = paging;
  const messages = useMemo(() => {
    if (!snapshot) return undefined;
    const kept = (list: ConversationMessage[]) =>
      removed.size > 0 ? list.filter((message) => !removed.has(message.id)) : list;
    const latest = kept(snapshot.messages);
    const previous = held.current?.key === key ? kept(withPage(held.current.messages, page)) : null;
    const joined = (previous && joinedWithHeld(previous, latest)) ?? latest;
    held.current = { key, messages: joined };
    return joined;
  }, [snapshot, key, page, removed]);
  const oldestId = messages?.[0]?.id ?? null;
  const known = paging.cursor !== null && paging.cursor === oldestId;
  const hasOlder = allowed && known && paging.hasOlder;

  const probing = allowed && oldestId !== null && !known && !paging.loading;
  useEffect(() => {
    if (!probing || oldestId === null) return;
    let current = true;
    loadOlderAgentTaskMessages({ agentId, taskId, beforeMessageId: oldestId, limit: 0 }, serverId)
      .then(
        (answer) => ({ hasOlder: answer.hasOlder, error: false }),
        () => ({ hasOlder: true, error: true }),
      )
      .then((result) => {
        if (!current) return;
        setPaging((state) => (state.key === key && !state.loading ? { ...state, cursor: oldestId, ...result } : state));
      });
    return () => {
      current = false;
    };
  }, [probing, oldestId, key, agentId, taskId, serverId, loadOlderAgentTaskMessages]);

  const loading = paging.loading;
  const loadOlder = useCallback((): Promise<void> => {
    const oldest = held.current?.key === key ? held.current.messages[0] : undefined;
    if (!hasOlder || loading || !oldest) return Promise.resolve();
    setPaging((state) => ({ ...(state.key === key ? state : idlePaging(key)), loading: true, error: false }));
    return loadOlderAgentTaskMessages(
      { agentId, taskId, beforeMessageId: oldest.id, limit: OLDER_PAGE_SIZE },
      serverId,
    ).then(
      (answer) => {
        const shown = new Set(held.current?.messages.map((message) => message.id));
        const older = answer.conversation.messages.filter((message) => !shown.has(message.id));
        setPaging((state) =>
          state.key === key
            ? {
                ...state,
                cursor: older[0]?.id ?? oldest.id,
                hasOlder: answer.hasOlder && older.length > 0,
                loading: false,
                page: { before: oldest.id, messages: older },
              }
            : state,
        );
      },
      () => setPaging((state) => (state.key === key ? { ...state, loading: false, error: true } : state)),
    );
  }, [hasOlder, loading, key, agentId, taskId, serverId, loadOlderAgentTaskMessages]);

  const forget = useCallback(
    (messageId: string) =>
      setPaging((state) => {
        const base = state.key === key ? state : idlePaging(key);
        return { ...base, removed: new Set(base.removed).add(messageId) };
      }),
    [key],
  );

  return {
    messages,
    hasOlder,
    olderCursor: hasOlder ? oldestId : null,
    olderLoading: loading,
    olderChecking: allowed && oldestId !== null && !known,
    olderError: paging.error,
    loadOlder,
    forget,
  };
}
