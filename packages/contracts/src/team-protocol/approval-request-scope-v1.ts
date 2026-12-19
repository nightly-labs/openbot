import { isDynamicRecord } from "../runtime-values";
import { TEAM_API_ROUTES } from "../team-api-routes";
import { teamRoutePathname } from "./route-pathname";

export const APPROVAL_REQUEST_SCOPE_CAPABILITY = "approval-request-scope-v1";

export type ApprovalAnswerScope = "request";

export function approvalAnswerScope(value: unknown): ApprovalAnswerScope | undefined {
  if (value === undefined) return undefined;
  if (value === "request") return value;
  throw new Error("Invalid approval scope.");
}

export function decodeApprovalAnswerScope(
  method: string,
  path: string,
  source: unknown,
): { scope?: ApprovalAnswerScope } {
  if (method !== "POST" || teamRoutePathname(path) !== TEAM_API_ROUTES.respond.approval) return {};
  if (!isDynamicRecord(source)) return {};
  const scope = approvalAnswerScope(source.scope);
  return scope ? { scope } : {};
}
