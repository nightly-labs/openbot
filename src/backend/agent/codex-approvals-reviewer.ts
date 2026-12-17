import { Effect, Option } from "effect";
import type { AgentClient } from "../agent-client";
import { decodeRecordResponse, getRecord } from "../protocol";

export const USER_APPROVALS_REVIEWER = "user";
const REQUIREMENTS_READ_TIMEOUT_MS = 10_000;

function requiredReviewer(response: unknown): string | null {
  const allowed = getRecord(response, "requirements")?.allowedApprovalsReviewers;
  if (!Array.isArray(allowed)) return null;
  const reviewers = allowed.filter((value): value is string => typeof value === "string");
  if (reviewers.length === 0 || reviewers.includes(USER_APPROVALS_REVIEWER)) return null;
  return reviewers[0] ?? null;
}

export class CodexApprovalsReviewers {
  readonly #required = new WeakMap<AgentClient, string>();

  forClient(client: AgentClient): string {
    return this.#required.get(client) ?? USER_APPROVALS_REVIEWER;
  }

  readonly refresh = Effect.fn("CodexApprovalsReviewers.refresh")(function* (
    this: CodexApprovalsReviewers,
    client: AgentClient,
  ) {
    if (client.provider !== "codex") return USER_APPROVALS_REVIEWER;
    const response = yield* Effect.option(
      client.request("configRequirements/read", {}, decodeRecordResponse, REQUIREMENTS_READ_TIMEOUT_MS),
    );
    if (Option.isNone(response)) return this.forClient(client);
    const required = requiredReviewer(response.value);
    if (required) this.#required.set(client, required);
    else this.#required.delete(client);
    return this.forClient(client);
  });
}
