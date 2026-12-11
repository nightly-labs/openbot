import { isString } from "@openbot/contracts/runtime-values";
import { createIsomorphicFn, createServerFn } from "@tanstack/solid-start";
import { setResponseStatus } from "@tanstack/solid-start/server";
import type { HostedSitePage } from "../server/hosted-site-records";

export const readHostedArtifact = createServerFn({ method: "GET" })
  .validator((label: unknown) => (isString(label) ? label : ""))
  .handler(async ({ data }): Promise<HostedSitePage> => {
    const [{ requestHostedSiteService }, { runApiEffect }] = await Promise.all([
      import("../server/request-auth"),
      import("../server/effect-runtime"),
    ]);
    return runApiEffect(requestHostedSiteService().page(data));
  });

export const setArtifactResponseStatus = createIsomorphicFn()
  .server((state: "gone" | "missing") => setResponseStatus(state === "gone" ? 410 : 404))
  .client(() => undefined);
