import {
  checkExpectedSelectorsHidden,
  checkExpectedSelectorsVisible,
  checkPageNavigationFreshness,
  checkSnapshotFreshness,
  dismissOverlayWithEscape,
  executeUltrafastClick,
  executeUltrafastScroll,
  executeUltrafastSelect,
  executeUltrafastTypeText,
  extractUltrafastDom,
  readUltrafastSnapshot,
  scrollOffscreenGoalControlIntoView,
  scrollTextIntoView,
  verifyTargetBeforeExecute,
  waitAfterUltrafastAction,
  waitForOverlayAnimationsToSettle,
} from "./ultrafast-dom";
import { extractDeterministicLiteralText } from "./ultrafast-policy";
import type {
  FastActBlockReason,
  FastActDetailLevel,
  FastActExecutedAction,
  FastActExtractedItem,
  FastActFinalSnapshot,
  FastActHandoff,
  FastActOcclusionDiagnostic,
  FastActOptions,
  FastActResult,
  FastActStepKind,
  FastActStepTiming,
  FastActTextSource,
  UltrafastCdpClient,
  UltrafastControlOperation,
  UltrafastDecision,
  UltrafastDecisionProvider,
  UltrafastDomSnapshot,
  UltrafastOperation,
  UltrafastRecentAction,
  UltrafastTargetCandidate,
  UltrafastTargetHeads,
  UltrafastTargetVerification,
  UltrafastTextHelper,
  UltrafastTextHelperResult,
} from "./ultrafast-types";
import {
  DEFAULT_FAST_ACT_CONFIDENCE_THRESHOLD,
  DEFAULT_FAST_ACT_MAX_STEPS,
  DEFAULT_FAST_ACT_TIMEOUT_MS,
  MAX_FAST_ACT_MAX_STEPS,
  MAX_FAST_ACT_TIMEOUT_MS,
  MIN_FAST_ACT_CONFIDENCE_THRESHOLD,
} from "./ultrafast-types";

const MIN_FAST_ACT_TIMEOUT_MS = 1_000;
const MAX_CONSECUTIVE_STALE_RETRIES = 5;
const MAX_CONSECUTIVE_OCCLUDED_RETRIES = 2;
const MAX_LOW_CONFIDENCE_RETRIES = 1;
const MAX_RETRY_TARGET_CANDIDATES = 3;
const LOW_CONFIDENCE_RETRY_DELAY_MS = 40;
const MAX_OVERLAY_ESCAPE_ATTEMPTS = 2;
const OVERLAY_SETTLE_CAP_MS = 600;
const NO_PROGRESS_ACTION_LIMIT = 3;
const WAIT_BACKOFF_CHUNKS_MS: readonly (readonly number[])[] = [
  [100, 200],
  [200, 400],
  [400, 400],
];
const MAX_CONSECUTIVE_WAIT_DECISIONS = 8;
const MAX_TOTAL_WAIT_DECISIONS = 20;
const POST_ACTION_SETTLE_MS = 700;
const POST_ACTION_POLL_MS = 70;
const MAX_REPORTED_TOP_CANDIDATES = 3;
const SUMMARY_VISIBLE_TEXT_LIMIT = 3_000;
const SUMMARY_CONTROLS_LIMIT = 15;
const FULL_CONTROLS_LIMIT = 30;

export interface UltrafastRunnerDependencies {
  readonly cdp: UltrafastCdpClient;
  readonly decisionProvider: UltrafastDecisionProvider;
  readonly textHelper?: UltrafastTextHelper & { clearPendingText?: () => void };
  readonly scrubText?: (value: string) => string;
  readonly checkTabInterrupted?: () => string | null;
  readonly checkOpenedNewTab?: () => boolean;
  readonly manageFocusEmulation?: boolean;
}

export interface RunFastActParams {
  readonly tabId: string;
  readonly goal: string;
  readonly options?: FastActOptions;
}

interface MutableTotals {
  domReadMs: number;
  decisionMs: number;
  textHelperMs: number;
  cdpExecuteMs: number;
  waitMs: number;
  decisionCalls: number;
  textHelperCalls: number;
}

interface MutableRecentAction {
  readonly step: number;
  readonly operation: UltrafastOperation;
  readonly targetIndex?: string;
  readonly label?: string;
  readonly textLength?: number;
  pageChanged: boolean | null;
}

interface StepAccumulator {
  readonly step: number;
  domReadMs: number;
  decisionMs: number;
  textHelperMs: number;
  cdpExecuteMs: number;
  waitMs: number;
  totalStepMs: number;
  staleRetry: boolean;
  textSource?: FastActTextSource;
  overlayEscapeAttempts: number;
  overlayDismissed: boolean;
  recoveredFromOcclusion: boolean;
}

function clampNumber(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function elapsedSince(startedAt: number): number {
  return Math.max(0, performance.now() - startedAt);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "Unknown error";
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = () => {
      if (timer !== undefined) clearTimeout(timer);
      resolve(false);
    };
    timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function waitForPostActionSnapshot(
  cdp: UltrafastCdpClient,
  before: UltrafastDomSnapshot,
  signal: AbortSignal,
): Promise<UltrafastDomSnapshot | null> {
  const deadline = Date.now() + POST_ACTION_SETTLE_MS;
  let latest: UltrafastDomSnapshot | null = null;
  while (Date.now() < deadline && !signal.aborted) {
    try {
      latest = await readUltrafastSnapshot(cdp);
      if (latest.fingerprint !== before.fingerprint || latest.url !== before.url || latest.marker !== before.marker) {
        return latest;
      }
    } catch {
      // A navigation can destroy the execution context briefly. The next loop
      // iteration will use the existing navigation polling path.
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    if (!(await sleepWithAbort(Math.min(POST_ACTION_POLL_MS, remaining), signal))) break;
  }
  return latest;
}

interface NarrowedDecisionSnapshot {
  readonly snapshot: UltrafastDomSnapshot;
  readonly operation: UltrafastControlOperation;
  readonly allowedTargetIndexes: readonly string[];
}

function pickIndexedEntries<T>(source: Readonly<Record<string, T>>, keep: ReadonlySet<string>): Record<string, T> {
  const result: Record<string, T> = {};
  for (const [index, value] of Object.entries(source)) {
    if (keep.has(index)) result[index] = value;
  }
  return result;
}

function narrowSnapshotForRetry(
  snapshot: UltrafastDomSnapshot,
  decision: UltrafastDecision,
): NarrowedDecisionSnapshot | null {
  const operation = decision.operation;
  if (operation !== "CLICK" && operation !== "TYPE_TEXT" && operation !== "SELECT") return null;
  const head =
    operation === "CLICK" ? "click_target" : operation === "TYPE_TEXT" ? "type_text_target" : "select_target";
  const sourceHead = snapshot.heads[head];
  const candidates = [...(decision.topCandidates ?? [])]
    .filter((candidate) => Number.isFinite(candidate.probability) && candidate.probability >= 0)
    .sort((left, right) => right.probability - left.probability);
  const allowed: string[] = [];
  const allowedSet = new Set<string>();
  for (const candidate of candidates) {
    if (allowed.length >= MAX_RETRY_TARGET_CANDIDATES) break;
    if (allowedSet.has(candidate.index) || !Object.hasOwn(sourceHead, candidate.index)) continue;
    allowedSet.add(candidate.index);
    allowed.push(candidate.index);
  }
  if (allowed.length === 0) return null;
  const heads: UltrafastTargetHeads = {
    click_target:
      head === "click_target"
        ? pickIndexedEntries(snapshot.heads.click_target, allowedSet)
        : snapshot.heads.click_target,
    type_text_target:
      head === "type_text_target"
        ? pickIndexedEntries(snapshot.heads.type_text_target, allowedSet)
        : snapshot.heads.type_text_target,
    select_target:
      head === "select_target"
        ? pickIndexedEntries(snapshot.heads.select_target, allowedSet)
        : snapshot.heads.select_target,
  };
  return {
    snapshot: { ...snapshot, heads },
    operation,
    allowedTargetIndexes: allowed,
  };
}

function isOccludedVerification(verification: UltrafastTargetVerification): boolean {
  return !verification.ok && verification.stale && verification.reason.startsWith("Target is occluded");
}

function stepKindForOperation(operation: UltrafastOperation): FastActStepKind {
  if (operation === "WAIT") return "wait";
  if (operation === "DONE" || operation === "BLOCKED") return "terminal";
  return "action";
}

function limitTopCandidates(
  candidates: readonly UltrafastTargetCandidate[] | undefined,
): readonly UltrafastTargetCandidate[] | undefined {
  if (candidates === undefined || candidates.length === 0) return undefined;
  return candidates.slice(0, MAX_REPORTED_TOP_CANDIDATES);
}

function toFinalSnapshot(
  snapshot: UltrafastDomSnapshot,
  scrub: (value: string) => string,
  detailLevel: FastActDetailLevel,
): FastActFinalSnapshot {
  const scrubbedText = scrub(snapshot.visibleText);
  const visibleText =
    detailLevel === "summary" && scrubbedText.length > SUMMARY_VISIBLE_TEXT_LIMIT
      ? `${scrubbedText.slice(0, SUMMARY_VISIBLE_TEXT_LIMIT)}…`
      : scrubbedText;
  const controlLimit = detailLevel === "summary" ? SUMMARY_CONTROLS_LIMIT : FULL_CONTROLS_LIMIT;
  const signals =
    snapshot.signals !== undefined
      ? {
          ...(snapshot.signals.activeTabs !== undefined ? { activeTabs: snapshot.signals.activeTabs.map(scrub) } : {}),
          ...(snapshot.signals.alerts !== undefined ? { alerts: snapshot.signals.alerts.map(scrub) } : {}),
        }
      : undefined;
  const maxY = Math.max(0, Math.round(snapshot.scroll.height - snapshot.viewport.height));
  const y = Math.max(0, Math.round(snapshot.scroll.y));
  const percent = maxY > 0 ? Math.min(100, Math.round((y / maxY) * 100)) : 100;
  return {
    url: scrub(snapshot.url),
    title: scrub(snapshot.title),
    visibleText,
    controlCount: snapshot.controls.length,
    controls: snapshot.controls.slice(0, controlLimit).map((control) => ({
      index: control.index,
      role: control.role,
      label: scrub(control.label),
      ...(control.context !== undefined ? { context: scrub(control.context) } : {}),
      ...(control.value !== undefined && control.value !== "" ? { value: scrub(control.value) } : {}),
      ...(control.checked !== undefined ? { checked: control.checked } : {}),
      ...(control.selected !== undefined ? { selected: control.selected } : {}),
      ...(control.expanded !== undefined ? { expanded: control.expanded } : {}),
      ...(control.href !== undefined ? { href: scrub(control.href) } : {}),
    })),
    ...(signals !== undefined ? { signals } : {}),
    scroll: { y, maxY, percent },
  };
}

function scrubExtractedItems(
  items: readonly FastActExtractedItem[],
  scrub: (value: string) => string,
): readonly FastActExtractedItem[] {
  return items.map((item) => ({
    source: scrub(item.source),
    tag: item.tag,
    ...(item.text !== undefined ? { text: scrub(item.text) } : {}),
    ...(item.html !== undefined ? { html: scrub(item.html) } : {}),
    ...(item.links !== undefined
      ? { links: item.links.map((link) => ({ text: scrub(link.text), href: scrub(link.href) })) }
      : {}),
    ...(item.rows !== undefined ? { rows: item.rows.map((row) => row.map(scrub)) } : {}),
    ...(item.truncated === true ? { truncated: true } : {}),
  }));
}

function toRecentAction(action: MutableRecentAction): UltrafastRecentAction {
  return {
    step: action.step,
    operation: action.operation,
    ...(action.targetIndex !== undefined ? { targetIndex: action.targetIndex } : {}),
    ...(action.label !== undefined ? { label: action.label } : {}),
    ...(action.textLength !== undefined ? { textLength: action.textLength } : {}),
    pageChanged: action.pageChanged ?? false,
  };
}

const REPEATED_TARGET_OSCILLATION_LIMIT = 3;

function hasNoProgress(actions: readonly MutableRecentAction[]): boolean {
  const completed = actions.filter((action) => action.operation !== "WAIT" && action.pageChanged !== null);
  if (completed.length >= NO_PROGRESS_ACTION_LIMIT) {
    if (completed.slice(-NO_PROGRESS_ACTION_LIMIT).every((action) => action.pageChanged === false)) {
      return true;
    }
  }
  if (completed.length >= REPEATED_TARGET_OSCILLATION_LIMIT) {
    const tail = completed.slice(-REPEATED_TARGET_OSCILLATION_LIMIT);
    const first = tail[0];
    if (
      first !== undefined &&
      (first.operation === "CLICK" || first.operation === "TYPE_TEXT" || first.operation === "SELECT")
    ) {
      const sameTarget = tail.every(
        (entry) =>
          entry.operation === first.operation &&
          ((first.label !== undefined && entry.label === first.label) ||
            (first.targetIndex !== undefined && entry.targetIndex === first.targetIndex)),
      );
      if (sameTarget) return true;
    }
  }
  if (completed.length >= 4) {
    const tail4 = completed.slice(-4);
    const [a, b, c, d] = tail4;
    if (
      a !== undefined &&
      b !== undefined &&
      c !== undefined &&
      d !== undefined &&
      (a.operation === "CLICK" || a.operation === "TYPE_TEXT" || a.operation === "SELECT") &&
      (b.operation === "CLICK" || b.operation === "TYPE_TEXT" || b.operation === "SELECT") &&
      a.operation === c.operation &&
      b.operation === d.operation &&
      a.label !== undefined &&
      b.label !== undefined &&
      a.label === c.label &&
      b.label === d.label
    ) {
      return true;
    }
  }
  return false;
}

export async function runUltrafastLoop(
  params: RunFastActParams,
  deps: UltrafastRunnerDependencies,
): Promise<FastActResult> {
  const scrub = deps.scrubText ?? ((value: string) => value);
  const options: FastActOptions = params.options ?? {};
  const maxSteps = Math.floor(clampNumber(options.maxSteps, DEFAULT_FAST_ACT_MAX_STEPS, 1, MAX_FAST_ACT_MAX_STEPS));
  const timeoutMs = Math.floor(
    clampNumber(options.timeoutMs, DEFAULT_FAST_ACT_TIMEOUT_MS, MIN_FAST_ACT_TIMEOUT_MS, MAX_FAST_ACT_TIMEOUT_MS),
  );
  const confidenceThreshold = clampNumber(
    options.confidenceThreshold,
    DEFAULT_FAST_ACT_CONFIDENCE_THRESHOLD,
    MIN_FAST_ACT_CONFIDENCE_THRESHOLD,
    1,
  );
  const detailLevel: FastActDetailLevel = options.detailLevel === "summary" ? "summary" : "full";
  const startedAt = performance.now();
  const abortController = new AbortController();
  const timeoutTimer = setTimeout(() => abortController.abort(), timeoutMs);
  const manageFocus = deps.manageFocusEmulation !== false;
  const totals: MutableTotals = {
    domReadMs: 0,
    decisionMs: 0,
    textHelperMs: 0,
    cdpExecuteMs: 0,
    waitMs: 0,
    decisionCalls: 0,
    textHelperCalls: 0,
  };
  const timings: FastActStepTiming[] = [];
  const actions: MutableRecentAction[] = [];
  const executedActions: Array<{
    readonly step: number;
    readonly operation: UltrafastOperation;
    readonly targetIndex?: string;
    readonly targetLabel?: string;
    readonly urlBefore: string;
    urlAfter: string;
    readonly scrollYBefore: number;
    scrollYAfter: number;
    pageChanged: boolean;
  }> = [];
  let pendingActionIndex: number | null = null;
  let pendingExecutedIndex: number | null = null;
  let observedFingerprint: string | null = null;
  let initialUrl: string | null = null;
  let initialTitle: string | null = null;
  let hadSideEffects = false;
  let scrolledToText = false;
  let autoScrolledForGoal = false;
  let totalAutoScrolls = 0;
  let consecutiveScrollDowns = 0;
  let latestTopCandidates: readonly UltrafastTargetCandidate[] | undefined;
  let latestOcclusionDiagnostic: FastActOcclusionDiagnostic | undefined;
  let lastDecisionReason: string | undefined;
  let latestSnapshot: UltrafastDomSnapshot | null = null;
  let accumulator: StepAccumulator | null = null;
  let stepsExecuted = 0;
  let consecutiveStaleRetries = 0;
  let consecutiveOccludedRetries = 0;
  let consecutiveWaitDecisions = 0;
  let totalWaitDecisions = 0;

  const resolveDecisionTargetLabel = (
    snapshot: UltrafastDomSnapshot | null,
    decision: UltrafastDecision,
  ): string | undefined => {
    if (snapshot === null || decision.targetIndex === undefined) return undefined;
    if (decision.operation === "CLICK") return snapshot.heads.click_target[decision.targetIndex]?.label;
    if (decision.operation === "TYPE_TEXT") return snapshot.heads.type_text_target[decision.targetIndex]?.label;
    if (decision.operation === "SELECT") {
      const target = snapshot.heads.select_target[decision.targetIndex];
      return target ? `${target.control.label} → ${target.option.label}` : undefined;
    }
    return undefined;
  };

  const pushTiming = (acc: StepAccumulator, decision: UltrafastDecision, skippedReason?: string): void => {
    const targetLabel = resolveDecisionTargetLabel(latestSnapshot, decision);
    const boundedCandidates = detailLevel === "full" ? limitTopCandidates(decision.topCandidates) : undefined;
    timings.push({
      step: acc.step,
      kind: stepKindForOperation(decision.operation),
      operation: decision.operation,
      ...(decision.targetIndex !== undefined ? { targetIndex: decision.targetIndex } : {}),
      ...(targetLabel !== undefined ? { targetLabel } : {}),
      confidence: decision.confidence,
      ...(decision.targetConfidence !== undefined ? { targetConfidence: decision.targetConfidence } : {}),
      ...(boundedCandidates !== undefined ? { topCandidates: boundedCandidates } : {}),
      ...(acc.textSource !== undefined ? { textSource: acc.textSource } : {}),
      domReadMs: acc.domReadMs,
      decisionMs: acc.decisionMs,
      textHelperMs: acc.textHelperMs,
      cdpExecuteMs: acc.cdpExecuteMs,
      waitMs: acc.waitMs,
      totalStepMs: acc.totalStepMs,
      ...(acc.staleRetry ? { staleRetry: true } : {}),
      ...(acc.overlayEscapeAttempts > 0
        ? {
            overlayDismissed: acc.overlayDismissed,
            overlayEscapeAttempts: acc.overlayEscapeAttempts,
            recoveredFromOcclusion: acc.recoveredFromOcclusion,
          }
        : {}),
      ...(skippedReason !== undefined ? { skippedReason } : {}),
    });
  };

  const recordAction = (
    stepNumber: number,
    decision: UltrafastDecision,
    label: string | undefined,
    textLength: number | undefined,
  ): void => {
    actions.push({
      step: stepNumber,
      operation: decision.operation,
      ...(decision.targetIndex !== undefined ? { targetIndex: decision.targetIndex } : {}),
      ...(label !== undefined ? { label } : {}),
      ...(textLength !== undefined ? { textLength } : {}),
      pageChanged: null,
    });
    pendingActionIndex = actions.length - 1;
    if (
      decision.operation === "CLICK" ||
      decision.operation === "TYPE_TEXT" ||
      decision.operation === "SELECT" ||
      decision.operation === "SCROLL_UP" ||
      decision.operation === "SCROLL_DOWN"
    ) {
      const currentUrl = latestSnapshot?.url ?? "";
      const currentScrollY = Math.round(latestSnapshot?.scroll.y ?? 0);
      executedActions.push({
        step: stepNumber,
        operation: decision.operation,
        ...(decision.targetIndex !== undefined ? { targetIndex: decision.targetIndex } : {}),
        ...(label !== undefined ? { targetLabel: label } : {}),
        urlBefore: currentUrl,
        urlAfter: currentUrl,
        scrollYBefore: currentScrollY,
        scrollYAfter: currentScrollY,
        pageChanged: false,
      });
      pendingExecutedIndex = executedActions.length - 1;
    }
  };

  const applySnapshotToPendingAction = (nextSnapshot: UltrafastDomSnapshot): void => {
    if (pendingActionIndex !== null) {
      const pending = actions[pendingActionIndex];
      const nextScrollY = Math.round(nextSnapshot.scroll.y);
      const executed = pendingExecutedIndex !== null ? executedActions[pendingExecutedIndex] : undefined;
      const scrollMoved = executed !== undefined && Math.abs(nextScrollY - executed.scrollYBefore) >= 10;
      const changed = (observedFingerprint !== null && nextSnapshot.fingerprint !== observedFingerprint) || scrollMoved;
      if (pending !== undefined) {
        pending.pageChanged = changed;
      }
      if (executed !== undefined) {
        executed.urlAfter = nextSnapshot.url;
        executed.scrollYAfter = nextScrollY;
        executed.pageChanged = changed || nextSnapshot.url !== executed.urlBefore || scrollMoved;
        pendingExecutedIndex = null;
      }
      pendingActionIndex = null;
    }
    observedFingerprint = nextSnapshot.fingerprint;
  };

  const refreshBeforeMaxStepsFinish = async (postActionSnapshot: UltrafastDomSnapshot | null): Promise<void> => {
    let refreshed = postActionSnapshot;
    if (refreshed === null && !abortController.signal.aborted) {
      try {
        refreshed = await readUltrafastSnapshot(deps.cdp);
      } catch {
        // 保留最後已知 snapshot，避免頁面正在跳轉時中斷收尾
      }
    }
    if (refreshed !== null) {
      latestSnapshot = refreshed;
      applySnapshotToPendingAction(refreshed);
    }
  };

  const finish = (
    status: "done" | "blocked",
    message: string,
    block?: { readonly blockReason: FastActBlockReason; readonly handoff: FastActHandoff },
    extracted?: readonly FastActExtractedItem[],
  ): FastActResult => {
    const urlChanged = initialUrl !== null && latestSnapshot !== null && latestSnapshot.url !== initialUrl;
    const titleChanged = initialTitle !== null && latestSnapshot !== null && latestSnapshot.title !== initialTitle;
    const visitedUrlSet = new Set<string>();
    if (initialUrl !== null && initialUrl !== "") visitedUrlSet.add(scrub(initialUrl));
    for (const entry of executedActions) {
      if (entry.urlBefore !== "") visitedUrlSet.add(scrub(entry.urlBefore));
      if (entry.urlAfter !== "") visitedUrlSet.add(scrub(entry.urlAfter));
    }
    if (latestSnapshot !== null && latestSnapshot.url !== "") visitedUrlSet.add(scrub(latestSnapshot.url));
    const visitedUrls = [...visitedUrlSet];
    const urlDetail = urlChanged
      ? `; URL changed (${visitedUrls.length} URL(s) visited: ${visitedUrls.join(" -> ")})`
      : visitedUrls.length > 1
        ? `; visited ${visitedUrls.length} URL(s) (${visitedUrls.join(" -> ")}) and returned to start`
        : "";
    const sideEffectSummary = hadSideEffects
      ? executedActions.length > 0
        ? `${executedActions.length} browser action(s) already executed${urlDetail}.`
        : scrolledToText
          ? "Scrolled page to target text; no further browser actions were executed."
          : `Browser state changed${urlDetail}.`
      : "No browser actions were executed; safe to retry.";
    const scrubbedExecuted: FastActExecutedAction[] = executedActions.map((entry) => ({
      step: entry.step,
      operation: entry.operation,
      ...(entry.targetIndex !== undefined ? { targetIndex: entry.targetIndex } : {}),
      ...(entry.targetLabel !== undefined ? { targetLabel: scrub(entry.targetLabel) } : {}),
      urlBefore: scrub(entry.urlBefore),
      urlAfter: scrub(entry.urlAfter),
      ...(entry.scrollYBefore !== entry.scrollYAfter
        ? { scrollYBefore: entry.scrollYBefore, scrollYAfter: entry.scrollYAfter }
        : {}),
      pageChanged: entry.pageChanged,
    }));
    return {
      status,
      tabId: params.tabId,
      goal: params.goal,
      stepsExecuted,
      totalMs: elapsedSince(startedAt),
      hadSideEffects,
      sideEffectSummary,
      urlChanged,
      titleChanged,
      executedActions: scrubbedExecuted,
      ...(latestTopCandidates !== undefined && (detailLevel === "full" || status === "blocked")
        ? { topCandidates: limitTopCandidates(latestTopCandidates) }
        : {}),
      ...(status === "blocked" && latestOcclusionDiagnostic !== undefined
        ? {
            occlusionDiagnostic: {
              occluder: scrub(latestOcclusionDiagnostic.occluder),
              ...(latestOcclusionDiagnostic.occluderText !== undefined
                ? { occluderText: scrub(latestOcclusionDiagnostic.occluderText) }
                : {}),
              ...(latestOcclusionDiagnostic.sameContainerSibling !== undefined
                ? { sameContainerSibling: latestOcclusionDiagnostic.sameContainerSibling }
                : {}),
              ...(latestOcclusionDiagnostic.targetLabel !== undefined
                ? { targetLabel: scrub(latestOcclusionDiagnostic.targetLabel) }
                : {}),
            },
          }
        : {}),
      ...(extracted !== undefined && extracted.length > 0 ? { extracted } : {}),
      ...(status === "blocked" ? { lastDecisionReason: scrub(lastDecisionReason ?? message) } : {}),
      ...(block !== undefined ? { blockReason: block.blockReason, handoff: block.handoff } : {}),
      message: scrub(message),
      ...(latestSnapshot !== null ? { finalSnapshot: toFinalSnapshot(latestSnapshot, scrub, detailLevel) } : {}),
      timings: [...timings],
      totals: { ...totals },
    };
  };

  const maybeExtractOnBlocked = async (
    blockReason: FastActBlockReason,
  ): Promise<readonly FastActExtractedItem[] | undefined> => {
    if (options.extractOnBlocked !== true || options.extract === undefined) {
      return undefined;
    }
    if (
      blockReason === "password_or_login_detected" ||
      blockReason === "private_or_secret_tab" ||
      blockReason === "disabled" ||
      blockReason === "user_control_or_dialog"
    ) {
      return undefined;
    }
    // 即使在 timeout 出口也嘗試一次快速唯讀擷取（最多等 500ms），確保已見資料能一併帶回
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const raw = await Promise.race([
        extractUltrafastDom(deps.cdp, options.extract),
        new Promise<readonly FastActExtractedItem[]>((resolve) => {
          timer = setTimeout(() => resolve([]), 500);
        }),
      ]);
      return raw.length > 0 ? scrubExtractedItems(raw, scrub) : undefined;
    } catch {
      return undefined;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  };

  const finishBlocked = async (
    message: string,
    block: { readonly blockReason: FastActBlockReason; readonly handoff: FastActHandoff },
  ): Promise<FastActResult> => {
    const extracted = await maybeExtractOnBlocked(block.blockReason);
    return finish("blocked", message, block, extracted);
  };

  const timeoutResult = (message: string): Promise<FastActResult> =>
    finishBlocked(message, { blockReason: "timeout", handoff: "main_agent" });

  const staleRetryResult = async (
    acc: StepAccumulator,
    decision: UltrafastDecision,
    iterationStartedAt: number,
    skippedReason?: string,
  ): Promise<FastActResult | null> => {
    acc.totalStepMs += elapsedSince(iterationStartedAt);
    consecutiveStaleRetries += 1;
    const isOccluded = skippedReason?.startsWith("Target is occluded") === true;
    consecutiveOccludedRetries = isOccluded ? consecutiveOccludedRetries + 1 : 0;
    const retryLimit = isOccluded ? MAX_CONSECUTIVE_OCCLUDED_RETRIES : MAX_CONSECUTIVE_STALE_RETRIES;
    const retryCount = isOccluded ? consecutiveOccludedRetries : consecutiveStaleRetries;
    if (retryCount <= retryLimit) {
      acc.staleRetry = true;
      return null;
    }
    acc.staleRetry = true;
    pushTiming(acc, decision, skippedReason);
    const abortMessage =
      skippedReason !== undefined
        ? `Could not execute action: ${skippedReason}.`
        : "The page kept changing before the action could be confirmed.";
    return finishBlocked(abortMessage, {
      blockReason: "no_progress",
      handoff: "main_agent",
    });
  };

  const isExpectHiddenSatisfied = async (snapshotToCheck: UltrafastDomSnapshot): Promise<boolean> => {
    if (options.expectHidden === undefined) return true;
    const forbiddenTexts = (options.expectHidden.text ?? []).map((t) => t.trim()).filter((t) => t.length > 0);
    const forbiddenSelectors = (options.expectHidden.selectors ?? []).map((s) => s.trim()).filter((s) => s.length > 0);
    const lowerVisible = snapshotToCheck.visibleText.toLowerCase();
    if (forbiddenTexts.some((item) => lowerVisible.includes(item.toLowerCase()))) return false;
    if (forbiddenSelectors.length > 0) {
      return checkExpectedSelectorsHidden(deps.cdp, forbiddenSelectors);
    }
    return true;
  };

  try {
    if (manageFocus) {
      try {
        await deps.cdp.sendCommand("Emulation.setFocusEmulationEnabled", { enabled: true });
      } catch {}
    }

    if (
      options.scrollToText !== undefined &&
      options.scrollToText.trim().length > 0 &&
      !abortController.signal.aborted
    ) {
      const scrolled = await scrollTextIntoView(deps.cdp, options.scrollToText);
      if (scrolled) {
        hadSideEffects = true;
        scrolledToText = true;
        try {
          await waitAfterUltrafastAction(deps.cdp, { isComboboxType: false });
        } catch {}
      }
    }

    while (true) {
      if (abortController.signal.aborted || elapsedSince(startedAt) >= timeoutMs) {
        return await finishBlocked("Ultrafast action timed out.", { blockReason: "timeout", handoff: "main_agent" });
      }
      const interrupted = deps.checkTabInterrupted?.() ?? null;
      if (interrupted !== null) {
        return finish("blocked", interrupted, {
          blockReason: "user_control_or_dialog",
          handoff: "human_takeover",
        });
      }
      if (stepsExecuted >= maxSteps) {
        return await finishBlocked(`Reached the maximum of ${maxSteps} steps.`, {
          blockReason: "max_steps_reached",
          handoff: "main_agent",
        });
      }

      const stepNumber = stepsExecuted + 1;
      if (accumulator === null || accumulator.step !== stepNumber) {
        accumulator = {
          step: stepNumber,
          domReadMs: 0,
          decisionMs: 0,
          textHelperMs: 0,
          cdpExecuteMs: 0,
          waitMs: 0,
          totalStepMs: 0,
          staleRetry: false,
          overlayEscapeAttempts: 0,
          overlayDismissed: false,
          recoveredFromOcclusion: false,
        };
      }
      const acc = accumulator;
      const iterationStartedAt = performance.now();

      const domReadStarted = performance.now();
      let snapshot: UltrafastDomSnapshot | null = null;
      let lastDomReadError: unknown = null;
      const maxNavigationPolls = stepsExecuted > 0 ? 10 : 0;
      for (let poll = 0; poll <= maxNavigationPolls; poll += 1) {
        try {
          const candidate = await readUltrafastSnapshot(deps.cdp);
          snapshot = candidate;
          lastDomReadError = null;
          if (
            poll < maxNavigationPolls &&
            candidate.controls.length === 0 &&
            candidate.visibleText.trim().length === 0 &&
            !candidate.securityFlags.hasOpaqueSurface &&
            !candidate.securityFlags.hasPasswordField &&
            !candidate.securityFlags.hasLoginForm
          ) {
            const slept = await sleepWithAbort(150, abortController.signal);
            if (!slept || abortController.signal.aborted) break;
            continue;
          }
          break;
        } catch (error) {
          lastDomReadError = error;
          if (abortController.signal.aborted) return timeoutResult("Ultrafast action timed out.");
          if (
            poll < maxNavigationPolls &&
            /context was destroyed|navigation|target closed/i.test(errorMessage(error))
          ) {
            const slept = await sleepWithAbort(150, abortController.signal);
            if (!slept || abortController.signal.aborted) break;
            continue;
          }
          return finish("blocked", `Browser page could not be read: ${errorMessage(error)}`, {
            blockReason: "provider_error",
            handoff: "main_agent",
          });
        }
      }
      if (snapshot === null) {
        if (abortController.signal.aborted) return timeoutResult("Ultrafast action timed out.");
        return finish("blocked", `Browser page could not be read: ${errorMessage(lastDomReadError)}`, {
          blockReason: "provider_error",
          handoff: "main_agent",
        });
      }
      const domReadMs = elapsedSince(domReadStarted);
      acc.domReadMs += domReadMs;
      totals.domReadMs += domReadMs;
      latestSnapshot = snapshot;
      if (initialUrl === null) {
        initialUrl = snapshot.url;
        initialTitle = snapshot.title;
      }

      applySnapshotToPendingAction(snapshot);

      if (abortController.signal.aborted) {
        return timeoutResult("Ultrafast action timed out.");
      }

      if (hasNoProgress(actions)) {
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        return await finishBlocked("The page did not change after three actions.", {
          blockReason: "no_progress",
          handoff: "main_agent",
        });
      }

      if (snapshot.securityFlags.hasPasswordField || snapshot.securityFlags.hasLoginForm) {
        return finish("blocked", "A password field or login form is visible. Use the secure secret flow.", {
          blockReason: "password_or_login_detected",
          handoff: "secret_card",
        });
      }
      if (snapshot.securityFlags.hasOpaqueSurface && snapshot.controls.length === 0) {
        return finish("blocked", "The page renders an opaque surface without accessible controls.", {
          blockReason: "opaque_dom_or_canvas",
          handoff: "main_agent",
        });
      }

      let decision: UltrafastDecision | undefined;
      let lastDecision: UltrafastDecision | undefined;
      let lowConfidenceMessage: string | undefined;
      let restrictedForRetry: NarrowedDecisionSnapshot | null = null;
      for (let attempt = 0; attempt <= MAX_LOW_CONFIDENCE_RETRIES; attempt += 1) {
        const decisionStarted = performance.now();
        totals.decisionCalls += 1;
        let attemptDecision: UltrafastDecision;
        try {
          attemptDecision = await deps.decisionProvider.decide(
            {
              goal: params.goal,
              snapshot: restrictedForRetry?.snapshot ?? snapshot,
              recentActions: actions.map(toRecentAction),
            },
            abortController.signal,
          );
        } catch (error) {
          const decisionMs = elapsedSince(decisionStarted);
          acc.decisionMs += decisionMs;
          totals.decisionMs += decisionMs;
          if (abortController.signal.aborted) {
            return timeoutResult("Ultrafast action timed out while waiting for the decision model.");
          }
          return finish("blocked", `Decision model failed: ${errorMessage(error)}`, {
            blockReason: "provider_error",
            handoff: "main_agent",
          });
        }
        const decisionMs = elapsedSince(decisionStarted);
        acc.decisionMs += decisionMs;
        totals.decisionMs += decisionMs;
        lastDecision = attemptDecision;
        if (attemptDecision.reason !== undefined && attemptDecision.reason.trim().length > 0) {
          lastDecisionReason = attemptDecision.reason;
        }
        latestTopCandidates = attemptDecision.topCandidates;
        const isBlankLoadingWait =
          attemptDecision.operation === "WAIT" &&
          snapshot.controls.length === 0 &&
          snapshot.visibleText.trim().length < 20;
        const effectiveConfidenceThreshold =
          attemptDecision.operation === "DONE"
            ? Math.min(confidenceThreshold, 0.15)
            : isBlankLoadingWait
              ? Math.min(confidenceThreshold, 0.1)
              : attemptDecision.operation === "SELECT" &&
                  attemptDecision.targetConfidence !== undefined &&
                  attemptDecision.targetConfidence >= 0.85
                ? Math.min(confidenceThreshold, 0.2)
                : confidenceThreshold;
        const targetConfidenceFloor = Math.max(confidenceThreshold, 0.3);
        const topFirst = attemptDecision.topCandidates?.[0];
        const topSecond = attemptDecision.topCandidates?.[1];
        const isSameLabelDuplicate =
          topFirst !== undefined &&
          topSecond !== undefined &&
          topFirst.label !== undefined &&
          topSecond.label !== undefined &&
          topFirst.label.trim() !== "" &&
          topFirst.label.trim() === topSecond.label.trim() &&
          topFirst.probability + topSecond.probability >= 0.45;
        const isAmbiguousTie =
          !isSameLabelDuplicate &&
          topFirst !== undefined &&
          topSecond !== undefined &&
          topFirst.probability < 0.45 &&
          topFirst.probability - topSecond.probability < 0.08;
        const opConfidenceFailed =
          !Number.isFinite(attemptDecision.confidence) || attemptDecision.confidence < effectiveConfidenceThreshold;
        const targetConfidenceFailed =
          attemptDecision.targetConfidence !== undefined &&
          (!Number.isFinite(attemptDecision.targetConfidence) ||
            attemptDecision.targetConfidence < targetConfidenceFloor);
        const tieFailed = attemptDecision.targetConfidence !== undefined && isAmbiguousTie;
        const narrowedTargetFailed =
          restrictedForRetry !== null &&
          attemptDecision.operation === restrictedForRetry.operation &&
          !opConfidenceFailed &&
          !targetConfidenceFailed &&
          !tieFailed &&
          (attemptDecision.targetIndex === undefined ||
            !restrictedForRetry.allowedTargetIndexes.includes(attemptDecision.targetIndex));
        const failed = opConfidenceFailed || targetConfidenceFailed || tieFailed || narrowedTargetFailed;
        if (!failed) {
          decision = attemptDecision;
          break;
        }
        const fmt = (value: number | undefined): string =>
          value !== undefined && Number.isFinite(value) ? value.toFixed(2) : String(value);
        const targetLabel = resolveDecisionTargetLabel(snapshot, attemptDecision);
        const targetSummary =
          attemptDecision.targetIndex !== undefined
            ? ` [${attemptDecision.targetIndex}${targetLabel ? ` ${targetLabel}` : ""}]`
            : "";
        if (opConfidenceFailed) {
          lowConfidenceMessage = `Operation ${attemptDecision.operation} confidence (${fmt(attemptDecision.confidence)}) is below threshold (${effectiveConfidenceThreshold}).`;
        } else if (targetConfidenceFailed) {
          lowConfidenceMessage = `Target confidence (${fmt(attemptDecision.targetConfidence)}) for ${attemptDecision.operation}${targetSummary} is below floor (${targetConfidenceFloor}).`;
        } else if (tieFailed && topFirst !== undefined && topSecond !== undefined) {
          lowConfidenceMessage = `Ambiguous tie between top candidates: "${topFirst.label ?? topFirst.index}" (${fmt(topFirst.probability)}) vs "${topSecond.label ?? topSecond.index}" (${fmt(topSecond.probability)}).`;
        } else if (narrowedTargetFailed) {
          lowConfidenceMessage = `The retried ${attemptDecision.operation} decision chose a target outside the narrowed candidates.`;
        } else {
          lowConfidenceMessage = `Decision confidence is below the threshold (${confidenceThreshold}).`;
        }
        if (attempt >= MAX_LOW_CONFIDENCE_RETRIES) break;
        if (abortController.signal.aborted) {
          return timeoutResult("Ultrafast action timed out while waiting for the decision model.");
        }
        const interruptedDuringRetry = deps.checkTabInterrupted?.() ?? null;
        if (interruptedDuringRetry !== null) {
          acc.totalStepMs += elapsedSince(iterationStartedAt);
          return finish("blocked", interruptedDuringRetry, {
            blockReason: "user_control_or_dialog",
            handoff: "human_takeover",
          });
        }
        restrictedForRetry = narrowSnapshotForRetry(snapshot, attemptDecision);
        const slept = await sleepWithAbort(LOW_CONFIDENCE_RETRY_DELAY_MS, abortController.signal);
        if (!slept || abortController.signal.aborted) {
          return timeoutResult("Ultrafast action timed out while waiting for the decision model.");
        }
      }
      if (decision === undefined) {
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        if (lastDecision !== undefined) pushTiming(acc, lastDecision);
        accumulator = null;
        return await finishBlocked(
          lowConfidenceMessage ?? `Decision confidence is below the threshold (${confidenceThreshold}).`,
          {
            blockReason: "low_confidence",
            handoff: "main_agent",
          },
        );
      }

      if (decision.operation === "DONE" || decision.operation === "BLOCKED") {
        const freshStarted = performance.now();
        const fresh = await checkPageNavigationFreshness(deps.cdp, snapshot);
        const freshMs = elapsedSince(freshStarted);
        acc.cdpExecuteMs += freshMs;
        totals.cdpExecuteMs += freshMs;
        if (!fresh) {
          const staleFailure = await staleRetryResult(acc, decision, iterationStartedAt);
          if (staleFailure !== null) {
            accumulator = null;
            return staleFailure;
          }
          continue;
        }
        if (decision.operation === "DONE") {
          // DONE 時固定刷新一次 finalSnapshot，避免回傳決策前的舊頁面狀態
          if (!abortController.signal.aborted) {
            const refreshStarted = performance.now();
            try {
              const refreshed = await readUltrafastSnapshot(deps.cdp);
              latestSnapshot = refreshed;
              const refreshMs = elapsedSince(refreshStarted);
              acc.domReadMs += refreshMs;
              totals.domReadMs += refreshMs;
            } catch {}
          }
          if (stepsExecuted > 0 && latestSnapshot !== null && latestSnapshot.visibleText.trim().length === 0) {
            for (let poll = 0; poll < 8; poll += 1) {
              const slept = await sleepWithAbort(150, abortController.signal);
              if (!slept || abortController.signal.aborted) break;
              try {
                const refreshed = await readUltrafastSnapshot(deps.cdp);
                latestSnapshot = refreshed;
                if (refreshed.visibleText.trim().length > 0) break;
              } catch {
                break;
              }
            }
          }
          // 若指定了 expectVisible 或 expectHidden，DONE 前做確定性檢查；尚未滿足時自動轉退避等待
          if (
            (options.expectVisible !== undefined || options.expectHidden !== undefined) &&
            latestSnapshot !== null &&
            !abortController.signal.aborted
          ) {
            const expectedTexts = (options.expectVisible?.text ?? []).map((t) => t.trim()).filter((t) => t.length > 0);
            const expectedSelectors = (options.expectVisible?.selectors ?? [])
              .map((s) => s.trim())
              .filter((s) => s.length > 0);
            const lowerVisible = latestSnapshot.visibleText.toLowerCase();
            const textOk = expectedTexts.every((item) => lowerVisible.includes(item.toLowerCase()));
            const selectorsOk =
              textOk && expectedSelectors.length > 0
                ? await checkExpectedSelectorsVisible(deps.cdp, expectedSelectors)
                : textOk;
            const hiddenOk = selectorsOk ? await isExpectHiddenSatisfied(latestSnapshot) : false;
            if (!selectorsOk || !hiddenOk) {
              const gateReason = !selectorsOk
                ? "Expected visible condition not yet satisfied"
                : "Expected hidden condition not yet satisfied";
              const waitStarted = performance.now();
              const scheduleIndex = Math.min(consecutiveWaitDecisions, WAIT_BACKOFF_CHUNKS_MS.length - 1);
              const chunks = WAIT_BACKOFF_CHUNKS_MS[scheduleIndex] ?? [100, 200];
              let abortedDuringExpectWait = false;
              for (const chunkMs of chunks) {
                const slept = await sleepWithAbort(chunkMs, abortController.signal);
                if (!slept || abortController.signal.aborted) {
                  abortedDuringExpectWait = true;
                  break;
                }
                try {
                  const probe = await readUltrafastSnapshot(deps.cdp);
                  if (
                    probe.fingerprint !== latestSnapshot.fingerprint ||
                    probe.url !== latestSnapshot.url ||
                    probe.visibleText !== latestSnapshot.visibleText
                  ) {
                    latestSnapshot = probe;
                    break;
                  }
                } catch {
                  break;
                }
              }
              const waitMs = elapsedSince(waitStarted);
              acc.waitMs += waitMs;
              totals.waitMs += waitMs;
              acc.totalStepMs += elapsedSince(iterationStartedAt);
              if (abortedDuringExpectWait || abortController.signal.aborted) {
                pushTiming(acc, { ...decision, operation: "WAIT" }, gateReason);
                accumulator = null;
                return await finishBlocked("Ultrafast action timed out while waiting for expected condition.", {
                  blockReason: "timeout",
                  handoff: "main_agent",
                });
              }
              pushTiming(acc, { ...decision, operation: "WAIT" }, gateReason);
              accumulator = null;
              totalWaitDecisions += 1;
              consecutiveWaitDecisions += 1;
              if (
                consecutiveWaitDecisions >= MAX_CONSECUTIVE_WAIT_DECISIONS ||
                totalWaitDecisions >= MAX_TOTAL_WAIT_DECISIONS
              ) {
                return await finishBlocked(
                  !selectorsOk
                    ? "The expected visible condition was not satisfied before completion."
                    : "The expected hidden element or text remained visible before completion.",
                  {
                    blockReason: "no_progress",
                    handoff: "main_agent",
                  },
                );
              }
              continue;
            }
          }
          let extracted: readonly FastActExtractedItem[] | undefined;
          if (options.extract !== undefined && !abortController.signal.aborted) {
            const rawExtracted = await extractUltrafastDom(deps.cdp, options.extract);
            if (rawExtracted.length > 0) {
              extracted = scrubExtractedItems(rawExtracted, scrub);
            }
          }
          acc.totalStepMs += elapsedSince(iterationStartedAt);
          pushTiming(acc, decision);
          accumulator = null;
          return finish("done", "The goal is complete.", undefined, extracted);
        }
        if (
          !autoScrolledForGoal &&
          totalAutoScrolls < 3 &&
          (snapshot.availableControls.includes("SCROLL_DOWN") || snapshot.availableControls.includes("SCROLL_UP"))
        ) {
          autoScrolledForGoal = true;
          totalAutoScrolls += 1;
          const scrolled = await scrollOffscreenGoalControlIntoView(deps.cdp, params.goal);
          if (scrolled) {
            try {
              await waitAfterUltrafastAction(deps.cdp, { isComboboxType: false });
            } catch {}
            continue;
          }
        }
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        pushTiming(acc, decision);
        accumulator = null;
        return await finishBlocked(decision.reason ?? "The model reported that the goal is blocked.", {
          blockReason: "model_blocked",
          handoff: "main_agent",
        });
      }

      if (decision.operation === "WAIT") {
        // WAIT 採用內部退避輪詢（偵測 DOM/URL/文字變化即提前結束），且不計入 maxSteps
        const waitStarted = performance.now();
        const scheduleIndex = Math.min(consecutiveWaitDecisions, WAIT_BACKOFF_CHUNKS_MS.length - 1);
        const chunks = WAIT_BACKOFF_CHUNKS_MS[scheduleIndex] ?? [100, 200];
        let waitChanged = false;
        let abortedDuringWait = false;
        for (const chunkMs of chunks) {
          const slept = await sleepWithAbort(chunkMs, abortController.signal);
          if (!slept || abortController.signal.aborted) {
            abortedDuringWait = true;
            break;
          }
          try {
            const probe = await readUltrafastSnapshot(deps.cdp);
            if (
              probe.fingerprint !== snapshot.fingerprint ||
              probe.url !== snapshot.url ||
              probe.visibleText !== snapshot.visibleText
            ) {
              latestSnapshot = probe;
              waitChanged = true;
              break;
            }
          } catch {
            // 導航中可能暫時無法讀取，讓下一輪主迴圈的 navigation poll 接手
            waitChanged = true;
            break;
          }
        }
        const waitMs = elapsedSince(waitStarted);
        acc.waitMs += waitMs;
        totals.waitMs += waitMs;
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        if (abortedDuringWait || abortController.signal.aborted) {
          pushTiming(acc, decision);
          accumulator = null;
          return timeoutResult("Ultrafast action timed out while waiting.");
        }
        pushTiming(acc, decision);
        accumulator = null;
        recordAction(stepNumber, decision, undefined, undefined);
        totalWaitDecisions += 1;
        consecutiveWaitDecisions = waitChanged ? 0 : consecutiveWaitDecisions + 1;
        consecutiveStaleRetries = 0;
        consecutiveOccludedRetries = 0;
        if (
          consecutiveWaitDecisions >= MAX_CONSECUTIVE_WAIT_DECISIONS ||
          totalWaitDecisions >= MAX_TOTAL_WAIT_DECISIONS
        ) {
          return await finishBlocked("The page did not change after waiting.", {
            blockReason: "no_progress",
            handoff: "main_agent",
          });
        }
        continue;
      }

      if (decision.operation === "SCROLL_UP" || decision.operation === "SCROLL_DOWN") {
        const cdpStarted = performance.now();
        const fresh = await checkSnapshotFreshness(deps.cdp, snapshot);
        const freshMs = elapsedSince(cdpStarted);
        acc.cdpExecuteMs += freshMs;
        totals.cdpExecuteMs += freshMs;
        if (!fresh) {
          const staleFailure = await staleRetryResult(acc, decision, iterationStartedAt);
          if (staleFailure !== null) {
            accumulator = null;
            return staleFailure;
          }
          continue;
        }
        const interruptedBeforeScroll = deps.checkTabInterrupted?.() ?? null;
        if (interruptedBeforeScroll !== null) {
          acc.totalStepMs += elapsedSince(iterationStartedAt);
          return finish("blocked", interruptedBeforeScroll, {
            blockReason: "user_control_or_dialog",
            handoff: "human_takeover",
          });
        }
        const executeStarted = performance.now();
        let executeError: string | null = null;
        try {
          hadSideEffects = true;
          await executeUltrafastScroll(
            deps.cdp,
            decision.operation === "SCROLL_DOWN" ? "DOWN" : "UP",
            snapshot.viewport,
          );
        } catch (error) {
          executeError = errorMessage(error);
        }
        const executeMs = elapsedSince(executeStarted);
        acc.cdpExecuteMs += executeMs;
        totals.cdpExecuteMs += executeMs;
        if (executeError !== null) {
          acc.totalStepMs += elapsedSince(iterationStartedAt);
          if (abortController.signal.aborted) return timeoutResult("Ultrafast action timed out.");
          return finish("blocked", `Scroll failed: ${executeError}`, {
            blockReason: "provider_error",
            handoff: "main_agent",
          });
        }
        const waitStarted = performance.now();
        try {
          await waitAfterUltrafastAction(deps.cdp, { isComboboxType: false });
        } catch {}
        const waitMs = elapsedSince(waitStarted);
        acc.waitMs += waitMs;
        totals.waitMs += waitMs;
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        pushTiming(acc, decision);
        accumulator = null;
        recordAction(stepNumber, decision, undefined, undefined);
        stepsExecuted += 1;
        consecutiveScrollDowns = decision.operation === "SCROLL_DOWN" ? consecutiveScrollDowns + 1 : 0;
        consecutiveWaitDecisions = 0;
        consecutiveStaleRetries = 0;
        consecutiveOccludedRetries = 0;
        // 在超長頁連續向下捲 2 次後，主動嘗試將符合 goal 的離屏文字／控件一次捲進視窗
        if (
          consecutiveScrollDowns >= 2 &&
          !autoScrolledForGoal &&
          totalAutoScrolls < 3 &&
          snapshot.scroll.height > snapshot.viewport.height * 2 &&
          stepsExecuted < maxSteps
        ) {
          autoScrolledForGoal = true;
          totalAutoScrolls += 1;
          const jumped = await scrollOffscreenGoalControlIntoView(deps.cdp, params.goal);
          if (jumped) {
            try {
              await waitAfterUltrafastAction(deps.cdp, { isComboboxType: false });
            } catch {}
          }
        }
        if (stepsExecuted >= maxSteps) {
          await refreshBeforeMaxStepsFinish(null);
          return await finishBlocked(`Reached the maximum of ${maxSteps} steps.`, {
            blockReason: "max_steps_reached",
            handoff: "main_agent",
          });
        }
        continue;
      }

      const operation = decision.operation;
      if (operation !== "CLICK" && operation !== "TYPE_TEXT" && operation !== "SELECT") {
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        pushTiming(acc, decision);
        accumulator = null;
        return finish("blocked", `Unsupported decision operation: ${String(operation)}.`, {
          blockReason: "provider_error",
          handoff: "main_agent",
        });
      }
      const targetIndex = decision.targetIndex;
      if (targetIndex === undefined) {
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        pushTiming(acc, decision);
        accumulator = null;
        return finish("blocked", `The ${operation} decision had no target index.`, {
          blockReason: "provider_error",
          handoff: "main_agent",
        });
      }

      // 若有 expectHidden（例如 loading spinner 或遮罩），在送出互動前先等待其消失
      if (options.expectHidden !== undefined && !(await isExpectHiddenSatisfied(snapshot))) {
        const waitStarted = performance.now();
        const scheduleIndex = Math.min(consecutiveWaitDecisions, WAIT_BACKOFF_CHUNKS_MS.length - 1);
        const chunks = WAIT_BACKOFF_CHUNKS_MS[scheduleIndex] ?? [100, 200];
        let abortedWait = false;
        for (const chunkMs of chunks) {
          const slept = await sleepWithAbort(chunkMs, abortController.signal);
          if (!slept || abortController.signal.aborted) {
            abortedWait = true;
            break;
          }
          try {
            const probe = await readUltrafastSnapshot(deps.cdp);
            if (await isExpectHiddenSatisfied(probe)) {
              latestSnapshot = probe;
              break;
            }
          } catch {
            break;
          }
        }
        const waitMs = elapsedSince(waitStarted);
        acc.waitMs += waitMs;
        totals.waitMs += waitMs;
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        if (abortedWait || abortController.signal.aborted) {
          pushTiming(acc, { ...decision, operation: "WAIT" }, "Waiting for expectHidden before action");
          accumulator = null;
          return await finishBlocked("Ultrafast action timed out while waiting for element to hide.", {
            blockReason: "timeout",
            handoff: "main_agent",
          });
        }
        pushTiming(acc, { ...decision, operation: "WAIT" }, "Waiting for expectHidden before action");
        accumulator = null;
        totalWaitDecisions += 1;
        consecutiveWaitDecisions += 1;
        if (
          consecutiveWaitDecisions >= MAX_CONSECUTIVE_WAIT_DECISIONS ||
          totalWaitDecisions >= MAX_TOTAL_WAIT_DECISIONS
        ) {
          return await finishBlocked("The expected hidden element or text remained visible before executing action.", {
            blockReason: "no_progress",
            handoff: "main_agent",
          });
        }
        continue;
      }

      let typedText: string | null = null;
      if (operation === "TYPE_TEXT") {
        const control = snapshot.heads.type_text_target[targetIndex];
        if (control === undefined) {
          acc.totalStepMs += elapsedSince(iterationStartedAt);
          pushTiming(acc, decision);
          accumulator = null;
          return finish("blocked", `The text target ${targetIndex} is not available on the page.`, {
            blockReason: "provider_error",
            handoff: "main_agent",
          });
        }
        const freshStarted = performance.now();
        const fresh = await checkSnapshotFreshness(deps.cdp, snapshot);
        const freshMs = elapsedSince(freshStarted);
        acc.cdpExecuteMs += freshMs;
        totals.cdpExecuteMs += freshMs;
        if (!fresh) {
          const staleFailure = await staleRetryResult(acc, decision, iterationStartedAt);
          if (staleFailure !== null) {
            accumulator = null;
            return staleFailure;
          }
          continue;
        }
        const textHelperInput = {
          goal: params.goal,
          field: { label: control.label, role: control.role, value: control.value ?? "" },
          page: { title: snapshot.title, visibleText: snapshot.visibleText },
          recentActions: actions.map(toRecentAction),
        };
        const deterministicLiteral = extractDeterministicLiteralText(textHelperInput);
        if (deterministicLiteral !== null) {
          typedText = deterministicLiteral;
          acc.textSource = "literal";
        } else {
          const textHelper = deps.textHelper;
          if (textHelper === undefined) {
            acc.totalStepMs += elapsedSince(iterationStartedAt);
            pushTiming(acc, decision);
            accumulator = null;
            return finish(
              "blocked",
              "No Text Helper is configured for Browser Ultrafast. Configure a Text Helper in Server Settings > Browser Ultrafast to fill this field.",
              {
                blockReason: "provider_error",
                handoff: "main_agent",
              },
            );
          }
          const helperStarted = performance.now();
          let helperResult: UltrafastTextHelperResult;
          try {
            helperResult = await textHelper.generateText(textHelperInput, abortController.signal);
          } catch (error) {
            const helperMs = elapsedSince(helperStarted);
            acc.textHelperMs += helperMs;
            totals.textHelperMs += helperMs;
            if (abortController.signal.aborted) return timeoutResult("Ultrafast action timed out.");
            return finish("blocked", `Text helper failed: ${errorMessage(error)}`, {
              blockReason: "provider_error",
              handoff: "main_agent",
            });
          }
          const helperMs = elapsedSince(helperStarted);
          acc.textHelperMs += helperMs;
          totals.textHelperMs += helperMs;
          if (!helperResult.reused) totals.textHelperCalls += 1;
          typedText = helperResult.text;
          acc.textSource = "helper";
        }
      }

      const verifyStarted = performance.now();
      let verification = await verifyTargetBeforeExecute(deps.cdp, snapshot, operation, targetIndex);
      if (operation === "CLICK" && isOccludedVerification(verification)) {
        for (let escapeAttempt = 0; escapeAttempt < MAX_OVERLAY_ESCAPE_ATTEMPTS; escapeAttempt += 1) {
          if (abortController.signal.aborted || elapsedSince(startedAt) >= timeoutMs) break;
          if ((deps.checkTabInterrupted?.() ?? null) !== null) break;
          try {
            await dismissOverlayWithEscape(deps.cdp);
            acc.overlayEscapeAttempts += 1;
            await waitAfterUltrafastAction(deps.cdp, { isComboboxType: false });
            await waitForOverlayAnimationsToSettle(deps.cdp, OVERLAY_SETTLE_CAP_MS);
            verification = await verifyTargetBeforeExecute(deps.cdp, snapshot, operation, targetIndex);
          } catch {
            break;
          }
          if (!isOccludedVerification(verification)) break;
        }
        if (acc.overlayEscapeAttempts > 0 && !isOccludedVerification(verification)) {
          acc.overlayDismissed = true;
          if (verification.ok) acc.recoveredFromOcclusion = true;
        }
      }
      const verifyMs = elapsedSince(verifyStarted);
      acc.cdpExecuteMs += verifyMs;
      totals.cdpExecuteMs += verifyMs;
      if (!verification.ok) {
        if (isOccludedVerification(verification)) {
          latestOcclusionDiagnostic = {
            occluder: verification.occluder ?? verification.reason.replace(/^Target is occluded by\s+/u, ""),
            ...(verification.occluderText !== undefined ? { occluderText: verification.occluderText } : {}),
            ...(verification.sameContainerSibling !== undefined
              ? { sameContainerSibling: verification.sameContainerSibling }
              : {}),
            ...(resolveDecisionTargetLabel(snapshot, decision) !== undefined
              ? { targetLabel: resolveDecisionTargetLabel(snapshot, decision) }
              : {}),
          };
        }
        if (verification.stale) {
          const staleFailure = await staleRetryResult(acc, decision, iterationStartedAt, verification.reason);
          if (staleFailure !== null) {
            accumulator = null;
            return staleFailure;
          }
          continue;
        }
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        pushTiming(acc, decision);
        accumulator = null;
        return finish("blocked", `Target verification failed: ${verification.reason}`, {
          blockReason: "provider_error",
          handoff: "main_agent",
        });
      }

      // Overlay dismissal and target verification can consume most of the
      // remaining run budget. Never dispatch an input event after cancellation,
      // user takeover, or the overall timeout has fired while waits were in progress.
      if (abortController.signal.aborted || elapsedSince(startedAt) >= timeoutMs) {
        return timeoutResult("Ultrafast action timed out before executing the browser action.");
      }
      const interruptedBeforeExecute = deps.checkTabInterrupted?.() ?? null;
      if (interruptedBeforeExecute !== null) {
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        return finish("blocked", interruptedBeforeExecute, {
          blockReason: "user_control_or_dialog",
          handoff: "human_takeover",
        });
      }

      const executeStarted = performance.now();
      let executeError: string | null = null;
      try {
        hadSideEffects = true;
        if (operation === "CLICK") {
          await executeUltrafastClick(deps.cdp, verification.x, verification.y);
        } else if (operation === "TYPE_TEXT") {
          if (typedText === null) throw new Error("The text helper returned no text.");
          await executeUltrafastTypeText(deps.cdp, verification.x, verification.y, typedText);
        } else {
          const optionValue = verification.optionValue ?? snapshot.heads.select_target[targetIndex]?.option.value;
          if (optionValue === undefined) throw new Error("The selected option is not available on the page.");
          await executeUltrafastSelect(deps.cdp, verification.nodeId, optionValue);
        }
      } catch (error) {
        executeError = errorMessage(error);
      }
      const executeMs = elapsedSince(executeStarted);
      acc.cdpExecuteMs += executeMs;
      totals.cdpExecuteMs += executeMs;
      if (executeError !== null) {
        acc.totalStepMs += elapsedSince(iterationStartedAt);
        if (abortController.signal.aborted) return timeoutResult("Ultrafast action timed out.");
        return finish("blocked", `Browser action failed: ${executeError}`, {
          blockReason: "provider_error",
          handoff: "main_agent",
        });
      }
      if (operation === "TYPE_TEXT") {
        deps.textHelper?.clearPendingText?.();
      }

      const waitStarted = performance.now();
      try {
        await waitAfterUltrafastAction(deps.cdp, {
          isComboboxType: operation === "TYPE_TEXT" && verification.isCombobox,
          isDropdownClick: operation === "CLICK" && verification.isCombobox,
          nodeId: verification.nodeId,
        });
      } catch {}
      const waitMs = elapsedSince(waitStarted);
      acc.waitMs += waitMs;
      totals.waitMs += waitMs;

      // Wait for dynamic controls to appear or disappear before the next
      // decision. This avoids reusing an index from the pre-action snapshot
      // when a search field, suggestion list, or submit button renders late.
      let postActionSnapshot: UltrafastDomSnapshot | null = null;
      if (operation === "CLICK" || operation === "TYPE_TEXT" || operation === "SELECT") {
        postActionSnapshot = await waitForPostActionSnapshot(deps.cdp, snapshot, abortController.signal);
      }

      acc.totalStepMs += elapsedSince(iterationStartedAt);
      pushTiming(acc, decision);
      accumulator = null;
      const targetLabel =
        operation === "CLICK"
          ? snapshot.heads.click_target[targetIndex]?.label
          : operation === "TYPE_TEXT"
            ? snapshot.heads.type_text_target[targetIndex]?.label
            : snapshot.heads.select_target[targetIndex]?.control.label;
      recordAction(stepNumber, decision, targetLabel, operation === "TYPE_TEXT" ? typedText?.length : undefined);
      stepsExecuted += 1;
      latestOcclusionDiagnostic = undefined;
      consecutiveScrollDowns = 0;
      consecutiveWaitDecisions = 0;
      consecutiveStaleRetries = 0;
      consecutiveOccludedRetries = 0;
      autoScrolledForGoal = false;
      if (deps.checkOpenedNewTab?.() === true) {
        await refreshBeforeMaxStepsFinish(postActionSnapshot);
        return finish("done", "Opened a new tab; handing off to followNewTab.");
      }
      if (stepsExecuted >= maxSteps) {
        await refreshBeforeMaxStepsFinish(postActionSnapshot);
        return await finishBlocked(`Reached the maximum of ${maxSteps} steps.`, {
          blockReason: "max_steps_reached",
          handoff: "main_agent",
        });
      }
    }
  } finally {
    clearTimeout(timeoutTimer);
    deps.textHelper?.clearPendingText?.();
    if (manageFocus) {
      try {
        await deps.cdp.sendCommand("Emulation.setFocusEmulationEnabled", { enabled: false });
      } catch {}
    }
  }
}
