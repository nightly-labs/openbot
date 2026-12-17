import type { AgentApproval } from "@openbot/contracts/ipc";
import { sourceTextValues } from "@openbot/i18n/source";

export function approvalToolKey(approval: Pick<AgentApproval, "kind" | "reason">): string | null {
  const reason = approval.reason;
  if (approval.kind !== "permissions" || !reason) return null;
  const appTool = sourceTextValues(reason, "status.agent.mcpToolApproval");
  if (appTool?.app?.trim() && appTool.tool?.trim()) return reason;
  const serverTool = sourceTextValues(reason, "status.agent.mcpToolCall");
  return serverTool?.tool?.trim() && serverTool.name?.trim() ? reason : null;
}
