import { type AgentRuntimeSnapshot, agentProviderName, isAgentProvider } from "@openbot/contracts/ipc";
import { matchingSourceKeys } from "@openbot/i18n";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { currentText } from "@openbot/ui/text";
import { userErrorKeepsDetails } from "@openbot/user-errors";

const COMPACTION_RETRY_NOTICE_KEY = "error.backend.contextCompactionRetrying";

const RETRY_NOTICE_KEYS: ReadonlySet<string> = new Set([
  COMPACTION_RETRY_NOTICE_KEY,
  "error.backend.providerRetrying",
  "error.backend.providerRetryingLargeContext",
  "error.backend.providerModelAtCapacity",
  "error.backend.turnStartUnconfirmed",
]);

export function isRetryNotice(message: string): boolean {
  return matchingSourceKeys(message.trim()).some((sourceKey) => RETRY_NOTICE_KEYS.has(sourceKey));
}

function isCompactionRetryNotice(message: string): boolean {
  return matchingSourceKeys(message.trim()).includes(COMPACTION_RETRY_NOTICE_KEY);
}

export function createTurnErrorBanners() {
  const retryNotices = new Map<string, string>();
  const errors = new Map<string, string>();
  const errorsBeforeTurn = new Map<string, string>();
  const compactions = new Map<string, { running: boolean; mainCompactionId: string | undefined }>();
  const compactionNotices = new Map<
    string,
    { readable: string; seenRunning: boolean; mainCompactionBefore: string | undefined }
  >();
  return {
    noteError(key: string, message: string, readable: string): void {
      errors.set(key, readable);
      errorsBeforeTurn.delete(key);
      const compactionNotice = isCompactionRetryNotice(message);
      if (isRetryNotice(message) && !compactionNotice) retryNotices.set(key, readable);
      else retryNotices.delete(key);
      if (!compactionNotice) {
        compactionNotices.delete(key);
        return;
      }
      const compaction = compactions.get(key);
      compactionNotices.set(key, {
        readable,
        seenRunning: compaction?.running ?? false,
        mainCompactionBefore: compaction?.running ? undefined : compaction?.mainCompactionId,
      });
    },
    clearAfterCompaction<Run extends { message: string }>(
      snapshot: AgentRuntimeSnapshot,
      keyOf: (agentId: string) => string,
      setErrors: BannerUpdate<string>,
      setRuns: BannerUpdate<Run>,
    ): void {
      if (snapshot.contextStates === undefined) return;
      const running = new Set<string>();
      for (const state of [...snapshot.contextStates, ...(snapshot.threadContextStates ?? [])])
        if (state.compaction?.status === "running") running.add(keyOf(state.agentId));
      const mainCompactionIds = new Map(
        snapshot.contextStates.map((state) => [keyOf(state.agentId), state.compaction?.id] as const),
      );
      for (const agent of snapshot.agents) {
        const key = keyOf(agent.id);
        const compaction = { running: running.has(key), mainCompactionId: mainCompactionIds.get(key) };
        compactions.set(key, compaction);
        const notice = compactionNotices.get(key);
        if (!notice) continue;
        if (compaction.running) {
          notice.seenRunning = true;
          continue;
        }
        const newerCompactionEnded =
          compaction.mainCompactionId !== undefined && compaction.mainCompactionId !== notice.mainCompactionBefore;
        if (!notice.seenRunning && !newerCompactionEnded) continue;
        compactionNotices.delete(key);
        if (errors.get(key) === notice.readable) errors.delete(key);
        setErrors((current) => (current[key] === notice.readable ? withoutBanner(current, key) : current));
        setRuns((current) => (current[key]?.message === notice.readable ? withoutBanner(current, key) : current));
      }
    },
    noteTurnStarted(key: string): void {
      const error = errors.get(key);
      if (error !== undefined) errorsBeforeTurn.set(key, error);
    },
    clearAfterOutput<Run extends { message: string }>(
      key: string,
      setErrors: BannerUpdate<string>,
      setRuns: BannerUpdate<Run>,
    ): void {
      const notice = retryNotices.get(key);
      if (notice === undefined) return;
      retryNotices.delete(key);
      if (errors.get(key) === notice) errors.delete(key);
      setErrors((current) => (current[key] === notice ? withoutBanner(current, key) : current));
      setRuns((current) => (current[key]?.message === notice ? withoutBanner(current, key) : current));
    },
    clearAtTurnEnd<Run extends { message: string }>(
      key: string,
      newerTurnSucceeded: boolean,
      setErrors: BannerUpdate<string>,
      setRuns: BannerUpdate<Run>,
    ): void {
      const stale = new Set<string>();
      const notice = retryNotices.get(key);
      if (notice !== undefined) stale.add(notice);
      retryNotices.delete(key);
      const earlierError = newerTurnSucceeded ? errorsBeforeTurn.get(key) : undefined;
      if (earlierError !== undefined) {
        stale.add(earlierError);
        errorsBeforeTurn.delete(key);
        if (errors.get(key) === earlierError) errors.delete(key);
      }
      if (stale.size === 0) return;
      setErrors((current) => (stale.has(current[key] ?? "") ? withoutBanner(current, key) : current));
      setRuns((current) => (stale.has(current[key]?.message ?? "") ? withoutBanner(current, key) : current));
    },
  };
}

type BannerUpdate<T> = (update: (current: Record<string, T>) => Record<string, T>) => unknown;

function withoutBanner<T>(banners: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _removed, ...rest } = banners;
  return rest;
}

const ERROR_DESCRIPTION_LIMIT = 300;
const ERROR_DETAILS_LIMIT = 2_000;
const ERROR_TOAST_DEDUPE_MS = 30_000;
const lastErrorToastAt = new Map<string, number>();

export function remoteAgentError(message: string): string {
  return matchingSourceKeys(message.trim()).includes("error.provider.opencodeOutputLimitEndpoint")
    ? sourceText("error.provider.opencodeOutputLimit")
    : message;
}

export function readableAgentError(message: string): string {
  const { t, errorMessage } = currentText();
  const readable = errorMessage(message, t("agent.error.continueFailed"));
  if (readable.length <= ERROR_DESCRIPTION_LIMIT) return readable;
  return `${readable.slice(0, ERROR_DESCRIPTION_LIMIT - 1).trimEnd()}…`;
}

export function agentErrorDetails(message: string, readable: string): string | null {
  const { t } = currentText();
  const raw = message.trim();
  if (!raw || (readable !== t("agent.error.continueFailed") && !userErrorKeepsDetails(raw))) return null;
  return redactText(raw).slice(0, ERROR_DETAILS_LIMIT);
}

export function providerErrorTitle(code: string): string {
  const { t } = currentText();
  const provider = code.split("_", 1)[0];
  return isAgentProvider(provider)
    ? t("agent.error.providerNamed", { provider: agentProviderName(provider) })
    : t("agent.error.provider");
}

export function claimErrorToast(text: string): boolean {
  const now = Date.now();
  if ((lastErrorToastAt.get(text) ?? 0) + ERROR_TOAST_DEDUPE_MS >= now) return false;
  lastErrorToastAt.set(text, now);
  return true;
}
