import { isString } from "@openbot/contracts/runtime-values";
import { createIsomorphicFn, createServerFn } from "@tanstack/solid-start";
import { setResponseStatus } from "@tanstack/solid-start/server";
import type { HostedSitePage } from "../server/hosted-site-records";

export type HostedArtifact = HostedSitePage;

export const ARTIFACT_STATUS = { active: 200, gone: 410, missing: 404 } as const satisfies Record<
  HostedArtifact["state"],
  number
>;

export const readHostedArtifact = createServerFn({ method: "GET" })
  .validator((label: unknown) => (isString(label) ? label : ""))
  .handler(async ({ data }): Promise<HostedArtifact> => {
    const [{ requestHostedSiteService }, { runApiEffect }] = await Promise.all([
      import("../server/request-auth"),
      import("../server/effect-runtime"),
    ]);
    return runApiEffect(requestHostedSiteService().page(data));
  });

export const setArtifactResponseStatus = createIsomorphicFn()
  .server((artifact: HostedArtifact) => setResponseStatus(ARTIFACT_STATUS[artifact.state]))
  .client(() => undefined);

export function artifactFrameOrigin(artifact: HostedArtifact): string | null {
  return artifact.state === "active" ? new URL(artifact.url).origin : null;
}
