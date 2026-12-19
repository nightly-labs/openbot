/**
 * Shared type contracts for the browser ultrafast loop.
 *
 * Every module in `src/backend/ultrafast` (DOM reader, decision providers,
 * text helper, CDP executor, FastAct runner) implements or consumes these
 * contracts. Keep this file dependency-free so it can be imported from any
 * backend module without pulling in runtime code.
 */

import { getUltrafastRuntimeConfig } from "./ultrafast-runtime-config";

// ---------------------------------------------------------------------------
// Feature flag
// ---------------------------------------------------------------------------

export const ULTRAFAST_ENV_VAR = "OPENBOT_BROWSER_ULTRAFAST";

export function isUltrafastEnabled(env?: NodeJS.ProcessEnv): boolean {
  if (env !== undefined) return env[ULTRAFAST_ENV_VAR] === "1";
  if (process.env[ULTRAFAST_ENV_VAR] === "1") return true;
  return getUltrafastRuntimeConfig()?.enabled === true;
}

// ---------------------------------------------------------------------------
// Fixed action space
// ---------------------------------------------------------------------------

export const ULTRAFAST_OPERATIONS = [
  "CLICK",
  "TYPE_TEXT",
  "SELECT",
  "SCROLL_UP",
  "SCROLL_DOWN",
  "WAIT",
  "DONE",
  "BLOCKED",
] as const;

export type UltrafastOperation = (typeof ULTRAFAST_OPERATIONS)[number];

export type UltrafastTargetHead = "click_target" | "type_text_target" | "select_target";

// ---------------------------------------------------------------------------
// Visible controls & mutually exclusive Target Heads
// ---------------------------------------------------------------------------

export interface UltrafastRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface UltrafastSelectOption {
  readonly index: string; // e.g. "3:1"
  readonly value: string;
  readonly label: string;
}

export type UltrafastControlOperation = "CLICK" | "TYPE_TEXT" | "SELECT";

export type UltrafastScrollOperation = "SCROLL_UP" | "SCROLL_DOWN" | "WAIT";

export interface UltrafastVisibleControl {
  readonly index: string; // "1", "2", ...
  readonly nodeId: number; // page-owned integer ID in window.__openbotUltrafast
  readonly role: string;
  readonly label: string;
  readonly context?: string;
  readonly value?: string;
  readonly currentValue?: string;
  readonly checked?: string;
  readonly selected?: string;
  readonly expanded?: string;
  readonly href?: string;
  readonly rect: UltrafastRect;
  readonly operations: readonly UltrafastControlOperation[];
  readonly options?: readonly UltrafastSelectOption[];
}

export interface UltrafastSelectTarget {
  readonly control: UltrafastVisibleControl;
  readonly option: UltrafastSelectOption;
}

export interface UltrafastTargetHeads {
  readonly click_target: Readonly<Record<string, UltrafastVisibleControl>>;
  readonly type_text_target: Readonly<Record<string, UltrafastVisibleControl>>;
  readonly select_target: Readonly<Record<string, UltrafastSelectTarget>>;
}

export interface UltrafastSecurityFlags {
  readonly hasPasswordField: boolean;
  readonly hasLoginForm: boolean;
  readonly hasOpaqueSurface: boolean; // dominant canvas / closed shadow-dom hint
}

export interface FastActPageSignals {
  readonly activeTabs?: readonly string[];
  readonly alerts?: readonly string[];
}

export interface UltrafastDomSnapshot {
  readonly url: string;
  readonly title: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly scroll: { readonly y: number; readonly height: number };
  readonly visibleText: string; // viewport-only, max 6000 chars
  readonly controls: readonly UltrafastVisibleControl[];
  readonly heads: UltrafastTargetHeads;
  readonly availableControls: readonly UltrafastScrollOperation[];
  readonly pageKey: string;
  readonly marker: string;
  readonly guards: Readonly<Record<string, string>>;
  readonly fingerprint: string;
  readonly omittedControls: number;
  readonly securityFlags: UltrafastSecurityFlags;
  readonly signals?: FastActPageSignals;
}

export type UltrafastTargetVerification =
  | {
      readonly ok: true;
      readonly nodeId: number;
      readonly x: number;
      readonly y: number;
      readonly isCombobox: boolean;
      readonly optionValue?: string;
    }
  | {
      readonly ok: false;
      readonly stale: boolean;
      readonly reason: string;
      readonly occluder?: string;
      readonly occluderText?: string;
      readonly sameContainerSibling?: boolean;
    };

// ---------------------------------------------------------------------------
// Decision & Text Helper contracts
// ---------------------------------------------------------------------------

export interface UltrafastRecentAction {
  readonly step: number;
  readonly operation: UltrafastOperation;
  readonly targetIndex?: string;
  readonly label?: string;
  readonly textLength?: number; // never log raw sensitive text
  readonly pageChanged: boolean;
}

export interface UltrafastDecisionInput {
  readonly goal: string;
  readonly snapshot: UltrafastDomSnapshot;
  readonly recentActions: readonly UltrafastRecentAction[];
}

export interface UltrafastTargetCandidate {
  readonly index: string;
  readonly label?: string;
  readonly role?: string;
  readonly context?: string;
  readonly probability: number;
}

export interface UltrafastDecision {
  readonly operation: UltrafastOperation;
  readonly targetIndex?: string; // required for CLICK / TYPE_TEXT / SELECT
  readonly confidence: number; // [0, 1]
  readonly targetConfidence?: number;
  readonly topCandidates?: readonly UltrafastTargetCandidate[];
  readonly reason?: string;
  readonly provider: "typesafe-jev" | "openai-compatible" | string;
  readonly model: string;
  readonly latencyMs: number;
}

export interface UltrafastDecisionProvider {
  readonly name: string;
  decide(input: UltrafastDecisionInput, signal?: AbortSignal): Promise<UltrafastDecision>;
}

export interface UltrafastTextHelperInput {
  readonly goal: string;
  readonly field: {
    readonly label: string;
    readonly role: string;
    readonly value: string;
  };
  readonly page: {
    readonly title: string;
    readonly visibleText: string;
  };
  readonly recentActions: readonly UltrafastRecentAction[];
}

export interface UltrafastTextHelperResult {
  readonly text: string;
  readonly reused: boolean;
  readonly latencyMs: number;
}

export interface UltrafastTextHelper {
  generateText(input: UltrafastTextHelperInput, signal?: AbortSignal): Promise<UltrafastTextHelperResult>;
}

export interface OpenBotAgentTextTarget {
  readonly kind: "agent";
  readonly agentId: string | null;
  readonly threadId: string;
}

export interface OpenBotProviderTextTarget {
  readonly kind: "provider";
  readonly provider: string;
  readonly model: string;
  readonly accountId?: string | null;
  readonly reasoningEffort?: string | null;
}

export type OpenBotTextTarget = OpenBotAgentTextTarget | OpenBotProviderTextTarget;

export type OpenBotTextGenerator = (target: OpenBotTextTarget, prompt: string, signal?: AbortSignal) => Promise<string>;

// ---------------------------------------------------------------------------
// CDP Bridge contract
// ---------------------------------------------------------------------------

/**
 * Raw JSON payload as accepted by CDP `sendCommand` (equivalent to
 * `Record<string, unknown>`). Named so the contract stays explicit at the
 * transport boundary.
 */
export type UltrafastCdpParams = { readonly [key: string]: unknown };

export interface UltrafastCdpClient {
  sendCommand<T = UltrafastCdpParams>(method: string, params?: UltrafastCdpParams): Promise<T>;
}

// ---------------------------------------------------------------------------
// FastAct Runner & Result contracts
// ---------------------------------------------------------------------------

export type FastActBlockReason =
  | "disabled"
  | "private_or_secret_tab"
  | "password_or_login_detected"
  | "low_confidence"
  | "model_blocked"
  | "opaque_dom_or_canvas"
  | "no_progress"
  | "max_steps_reached"
  | "timeout"
  | "user_control_or_dialog"
  | "provider_error";

export type FastActHandoff = "secret_card" | "human_takeover" | "main_agent";

export type FastActStepKind = "action" | "wait" | "terminal";
export type FastActTextSource = "literal" | "helper";
export type FastActDetailLevel = "summary" | "full";

export interface FastActStepTiming {
  readonly step: number;
  readonly kind: FastActStepKind;
  readonly operation: UltrafastOperation;
  readonly targetIndex?: string;
  readonly targetLabel?: string;
  readonly confidence: number;
  readonly targetConfidence?: number;
  readonly topCandidates?: readonly UltrafastTargetCandidate[];
  readonly textSource?: FastActTextSource;
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly textHelperMs: number;
  readonly cdpExecuteMs: number;
  readonly waitMs: number;
  readonly totalStepMs: number;
  readonly staleRetry?: boolean;
  readonly skippedReason?: string;
  readonly overlayDismissed?: boolean;
  readonly overlayEscapeAttempts?: number;
  readonly recoveredFromOcclusion?: boolean;
}

export interface FastActTotals {
  readonly domReadMs: number;
  readonly decisionMs: number;
  readonly textHelperMs: number;
  readonly cdpExecuteMs: number;
  readonly waitMs: number;
  readonly decisionCalls: number;
  readonly textHelperCalls: number;
}

export interface FastActSnapshotControlSummary {
  readonly index: string;
  readonly role: string;
  readonly label: string;
  readonly context?: string;
  readonly value?: string;
  readonly checked?: string;
  readonly selected?: string;
  readonly expanded?: string;
  readonly href?: string;
}

export interface FastActScrollProgress {
  readonly y: number;
  readonly maxY: number;
  readonly percent: number;
}

export interface FastActFinalSnapshot {
  readonly url: string;
  readonly title: string;
  readonly visibleText: string;
  readonly controlCount: number;
  readonly controls?: readonly FastActSnapshotControlSummary[];
  readonly signals?: FastActPageSignals;
  readonly scroll?: FastActScrollProgress;
}

export type FastActExtractMode = "clean_html" | "text" | "links" | "tables";

export interface FastActExtractSpec {
  readonly selectors?: readonly string[];
  readonly containsText?: readonly string[];
  readonly mode?: FastActExtractMode;
  readonly maxChars?: number;
}

export interface FastActExtractedLink {
  readonly text: string;
  readonly href: string;
}

export interface FastActExtractedItem {
  readonly source: string;
  readonly tag: string;
  readonly text?: string;
  readonly html?: string;
  readonly links?: readonly FastActExtractedLink[];
  readonly rows?: readonly (readonly string[])[];
  readonly truncated?: boolean;
}

export interface FastActExpectVisible {
  readonly text?: readonly string[];
  readonly selectors?: readonly string[];
}

export interface FastActOcclusionDiagnostic {
  readonly occluder: string;
  readonly occluderText?: string;
  readonly sameContainerSibling?: boolean;
  readonly targetLabel?: string;
}

export interface FastActExecutedAction {
  readonly step: number;
  readonly operation: UltrafastOperation;
  readonly targetIndex?: string;
  readonly targetLabel?: string;
  readonly urlBefore: string;
  readonly urlAfter: string;
  readonly scrollYBefore?: number;
  readonly scrollYAfter?: number;
  readonly pageChanged: boolean;
}

export interface FastActStageSpec {
  readonly goal: string;
  readonly scrollToText?: string;
  readonly expectVisible?: FastActExpectVisible;
  readonly expectHidden?: FastActExpectVisible;
  readonly extract?: FastActExtractSpec;
}

export interface FastActStageResult {
  readonly stage: number;
  readonly goal: string;
  readonly tabId: string;
  readonly status: "done" | "blocked";
  readonly stepsExecuted: number;
  readonly blockReason?: FastActBlockReason;
  readonly message: string;
  readonly extracted?: readonly FastActExtractedItem[];
}

export interface FastActOpenedTab {
  readonly tabId: string;
  readonly title: string;
  readonly url: string;
}

export interface FastActResult {
  readonly status: "done" | "blocked";
  readonly tabId: string;
  readonly goal: string;
  readonly stepsExecuted: number;
  readonly totalMs: number;
  readonly hadSideEffects?: boolean;
  readonly sideEffectSummary?: string;
  readonly urlChanged?: boolean;
  readonly titleChanged?: boolean;
  readonly openedTabs?: readonly FastActOpenedTab[];
  readonly executedActions?: readonly FastActExecutedAction[];
  readonly topCandidates?: readonly UltrafastTargetCandidate[];
  readonly occlusionDiagnostic?: FastActOcclusionDiagnostic;
  readonly extracted?: readonly FastActExtractedItem[];
  readonly lastDecisionReason?: string;
  readonly stageResults?: readonly FastActStageResult[];
  readonly blockReason?: FastActBlockReason;
  readonly handoff?: FastActHandoff;
  readonly message: string;
  readonly finalSnapshot?: FastActFinalSnapshot;
  readonly timings: readonly FastActStepTiming[];
  readonly totals: FastActTotals;
}

export interface FastActOptions {
  readonly maxSteps?: number; // default 30, max 60
  readonly timeoutMs?: number; // default 45_000, max 120_000
  readonly confidenceThreshold?: number; // default 0.25, min 0.2
  readonly detailLevel?: FastActDetailLevel; // default "full" in runner, "summary" in run_goal tool
  readonly scrollToText?: string;
  readonly extract?: FastActExtractSpec;
  readonly extractOnBlocked?: boolean;
  readonly expectVisible?: FastActExpectVisible;
  readonly expectHidden?: FastActExpectVisible;
}

export const DEFAULT_FAST_ACT_MAX_STEPS = 30;
export const MAX_FAST_ACT_MAX_STEPS = 60;
export const DEFAULT_FAST_ACT_TIMEOUT_MS = 45_000;
export const MAX_FAST_ACT_TIMEOUT_MS = 120_000;
export const DEFAULT_FAST_ACT_CONFIDENCE_THRESHOLD = 0.25;
export const MIN_FAST_ACT_CONFIDENCE_THRESHOLD = 0.2;

export const FastActDefaults = {
  maxSteps: DEFAULT_FAST_ACT_MAX_STEPS,
  timeoutMs: DEFAULT_FAST_ACT_TIMEOUT_MS,
  confidenceThreshold: DEFAULT_FAST_ACT_CONFIDENCE_THRESHOLD,
} as const;
