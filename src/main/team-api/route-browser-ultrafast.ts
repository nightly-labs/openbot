import { parseUpdateBrowserUltrafastSettingsInput } from "@openbot/contracts/ipc";
import {
  BROWSER_ULTRAFAST_CAPABILITY,
  BROWSER_ULTRAFAST_ROUTES,
} from "@openbot/contracts/team-protocol/browser-ultrafast-v1";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { runCauseEffect } from "../../backend/effect-boundary";
import { testUltrafastPolicyConfig } from "../../backend/ultrafast/ultrafast-policy";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeBrowserUltrafast(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== BROWSER_ULTRAFAST_ROUTES.settings &&
      url.pathname !== BROWSER_ULTRAFAST_ROUTES.update &&
      url.pathname !== BROWSER_ULTRAFAST_ROUTES.test)
  )
    return "unmatched";
  const settings = admin?.browserUltrafast;
  if (!settings || !capabilities.has(BROWSER_ULTRAFAST_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.browserUltrafastUnsupported"));
  requireAdmin(member);
  if (url.pathname === BROWSER_ULTRAFAST_ROUTES.settings) return json(200, settings.getPublic());
  const body = await readJson(request);
  let input: ReturnType<typeof parseUpdateBrowserUltrafastSettingsInput>;
  try {
    input = parseUpdateBrowserUltrafastSettingsInput(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid browser ultrafast settings update.");
  }
  if (url.pathname === BROWSER_ULTRAFAST_ROUTES.test) {
    return json(
      200,
      await testUltrafastPolicyConfig(settings.previewRuntimeConfig(input), {
        openBotTextGenerator: admin?.testBrowserUltrafastText ?? null,
        scrubText: redactText,
      }),
    );
  }
  try {
    return json(200, await runCauseEffect(settings.update(input)));
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : String(error));
  }
}
