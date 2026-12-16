import {
  CLIENT_COMPUTER_CAPABILITY,
  CLIENT_COMPUTER_ROUTES,
  decodeClientComputerAnswer,
  decodeClientComputerPresence,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import { sourceText } from "@openbot/i18n/source";
import type { TeamApiClientComputer } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson } from "./request-helpers";

export async function routeClientComputer(
  context: TeamApiRequestContext,
  clientComputer: TeamApiClientComputer | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, member, sessionId } = context;
  if (
    method !== "POST" ||
    (url.pathname !== CLIENT_COMPUTER_ROUTES.presence && url.pathname !== CLIENT_COMPUTER_ROUTES.result)
  )
    return "unmatched";
  if (!clientComputer || !capabilities.has(CLIENT_COMPUTER_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.clientComputerUnsupported"));
  const body = await readJson(request);
  if (url.pathname === CLIENT_COMPUTER_ROUTES.presence) {
    let presence: ReturnType<typeof decodeClientComputerPresence>;
    try {
      presence = decodeClientComputerPresence(body);
    } catch {
      throw new HttpError(400, sourceText("error.team.requestFailed"));
    }
    clientComputer.setPresence(member.id, sessionId, presence);
    return json(200, {});
  }
  let answer: ReturnType<typeof decodeClientComputerAnswer>;
  try {
    answer = decodeClientComputerAnswer(body);
  } catch {
    throw new HttpError(400, sourceText("error.team.requestFailed"));
  }
  if (!clientComputer.resolve(member.id, sessionId, answer))
    throw new HttpError(404, sourceText("error.team.clientComputerCommandUnknown"));
  return json(200, {});
}
