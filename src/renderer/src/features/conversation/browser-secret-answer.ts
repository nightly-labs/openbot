import type { BrowserTakeoverRequest, LocalBrowserSecretResponse } from "@openbot/contracts/ipc";
import { answerLateCard } from "../speech/speech-replies";

export function answerBrowserSecret(
  serverId: string,
  request: BrowserTakeoverRequest | undefined,
  input: LocalBrowserSecretResponse,
  respond: (input: LocalBrowserSecretResponse) => Promise<void>,
): Promise<void> {
  if (!request || input.decision !== "submit") return respond(input);
  return answerLateCard({ serverId, agentId: request.agentId }, request.turnId, () => respond(input));
}
