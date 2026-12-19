import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { type CauseCode, classifyFailure, httpStatusCause } from "@openbot/telemetry";
import { isPlanLimitDiagnostic } from "./agent/provider-diagnostics";

const REASONS = new Map<string, CauseCode>([
  ["auth", "authentication"],
  ["auth_permanent", "authentication"],
  ["billing", "billing"],
  ["billing_unverified", "billing"],
  ["rate_limit", "rate_limit"],
  ["upstream_rate_limit", "rate_limit"],
  ["overloaded", "provider_unavailable"],
  ["server_error", "provider_unavailable"],
  ["timeout", "timeout"],
  ["ssl_cert_verification", "network"],
  ["context_overflow", "context_too_long"],
  ["payload_too_large", "context_too_long"],
  ["image_too_large", "attachment_too_large"],
  ["image_corrupt", "attachment_type_unsupported"],
  ["model_not_found", "model_not_found"],
  ["model_entitlement", "permission"],
  ["upstream_blocked", "permission"],
  ["region_blocked", "permission"],
  ["provider_policy_blocked", "permission"],
  ["data_policy_denied", "permission"],
  ["content_policy_blocked", "content_blocked"],
  ["guardrail_blocked", "content_blocked"],
  ["incomplete_response", "empty_answer"],
  ["empty_response", "empty_answer"],
  ["invalid_response", "empty_answer"],
  ["truncated", "turn_limit"],
  ["format_error", "invalid_request"],
  ["role_alternation", "invalid_request"],
  ["invalid_encrypted_content", "invalid_request"],
  ["multimodal_tool_content_unsupported", "invalid_request"],
  ["reasoning_mandatory", "invalid_request"],
  ["reasoning_configuration", "invalid_request"],
  ["thinking_signature", "invalid_request"],
  ["llama_cpp_grammar_pattern", "invalid_request"],
]);

const PROVIDER_SAID = /(?:^|\n)Provider said: ([^\n]+)/gu;
const REPORT_CAUSES: readonly [RegExp, CauseCode][] = [
  [/'s (?:safety filter refused|prompt-injection guardrail rejected) this request/u, "content_blocked"],
  [/^This conversation holds a result from a connected app that may only go to a model/u, "permission"],
  [/ refused this request because of a policy on your account| doesn't serve requests from the region /u, "permission"],
  [/^A firewall\/CDN in front of .+ blocked the request before it reached the model/u, "permission"],
  [/ rejected your (?:sign-in|API key), so the model can't be reached/u, "authentication"],
  [/^Hermes couldn't verify .+'s security certificate/u, "network"],
  [/^Model '.+' isn't available on .+\. Pick a different model with \/model/u, "model_not_found"],
  [/ rate-limited every one of \d+ attempts| is rate-limiting requests right now/u, "rate_limit"],
  [/ didn't respond in time on any of \d+ attempts/u, "timeout"],
  [/ (?:returned a server error|reported it was overloaded) on all \d+ attempts/u, "provider_unavailable"],
  [/ rejected this request as malformed| rejected the configured reasoning level for /u, "invalid_request"],
];

function providerReport(text: string) {
  const match = [...text.matchAll(PROVIDER_SAID)].at(-1);
  const detail = match?.[1]?.trim();
  if (!match || !detail) return null;
  const before = text.slice(0, match.index).trimEnd();
  const heading = before.slice(before.lastIndexOf("\n") + 1);
  const cause = REPORT_CAUSES.find(([pattern]) => pattern.test(heading))?.[1];
  return { detail, cause };
}

const BILLING_REPLY =
  /^Billing or credits exhausted: (HTTP 402: [^\n]+)\n\n[^\n]+ reported that billing, credits, or account entitlement is exhausted for [^\n]+\.\n[^\n]+\n[^\n]+$/u;

export function hermesReplyFailure(answer: string): { cause: CauseCode; detail: string } | null {
  const text = answer.trim();
  const billing = BILLING_REPLY.exec(text)?.[1];
  if (billing) return { cause: "billing", detail: billing };
  if (!/^[^\n]+\n\nProvider said: HTTP [45]\d\d: [^\n]+$/u.test(text)) return null;
  const report = providerReport(text);
  if (!report?.cause) return null;
  const { cause, detail } = report;
  if (isPlanLimitDiagnostic(detail)) return { cause: "usage_limit", detail };
  if (cause === "authentication" && detail.startsWith("HTTP 403:")) return { cause: "permission", detail };
  return { cause, detail };
}

function reasonCause(text: string): CauseCode | null {
  const cause = classifyFailure(text);
  if (cause !== "unknown") return cause;
  const status = /^(?:Error code:\s*|Error:\s*)?([45]\d\d)\b/u.exec(text)?.[1];
  return status ? httpStatusCause(Number(status)) : null;
}

function terminalCause(answer: string): CauseCode | null {
  const end = answer.trimEnd().split("\n").at(-1) ?? "";
  if (
    end.startsWith("This conversation (including attachments) has grown too large to send to ") ||
    (end.startsWith("This conversation is too long for ") && end.includes("compression.enabled"))
  )
    return "context_too_long";
  if (end.startsWith("The model's reply was cut off before it finished (it hit its output length limit)"))
    return "turn_limit";
  if (end.startsWith("Hermes was shutting down and stopped this turn.")) return "provider_exited";
  return null;
}

export function hermesFailureReport(data: DynamicRecord, answer: string) {
  const named = typeof data.failure_reason === "string" ? REASONS.get(data.failure_reason) : undefined;
  const report = (typeof data.message === "string" ? providerReport(data.message) : null) ?? providerReport(answer);
  const line = report?.detail ?? answer.trimEnd().split("\n").at(-1)?.trim() ?? "";
  const planLimit = isPlanLimitDiagnostic(line) || /^ChatGPT plan sharing limit reached\b/iu.test(line);
  const cause =
    named ??
    (planLimit ? "usage_limit" : report?.cause) ??
    (report ? reasonCause(report.detail) : terminalCause(answer));
  return { cause, detail: report?.detail ?? (planLimit ? line : null) };
}

export function hermesFailureMessage(cause: CauseCode | null, detail: string | null): string {
  if (detail) return sourceText("error.provider.hermesProviderFailed", { detail });
  switch (cause) {
    case "authentication":
      return sourceText("error.provider.hermesSignIn");
    case "rate_limit":
      return sourceText("error.provider.opencodeRateLimited", { detail: "Hermes" });
    case "billing":
      return sourceText("error.provider.opencodeBilling", { detail: "Hermes" });
    case "provider_unavailable":
      return sourceText("error.provider.opencodeProviderFailed", { detail: "Hermes" });
    case "timeout":
      return sourceText("error.provider.acpSettingsTimedOut", { provider: "Hermes" });
    case "network":
      return sourceText("error.provider.serviceUnreachableTryAgain", { provider: "Hermes" });
    case "context_too_long":
      return sourceText("error.workflow.inputTooLong");
    case "model_not_found":
      return sourceText("error.provider.opencodeModelNotServed");
    case "permission":
      return sourceText("error.provider.modelServiceRefused");
    case "content_blocked":
      return sourceText("error.provider.opencodeSafetyBlocked");
    case "turn_limit":
    case "empty_answer":
      return sourceText("error.provider.copilotAnswerIncomplete");
    case "attachment_type_unsupported":
    case "attachment_too_large":
      return sourceText("error.provider.hermesImageRejected");
    case "invalid_request":
      return sourceText("error.provider.hermesRequestInvalid");
    case "provider_exited":
      return sourceText("error.provider.hermesConnectionLost");
    default:
      return sourceText("error.provider.hermesTurnFailed");
  }
}
