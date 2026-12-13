import { createServerFn } from "@tanstack/solid-start";

export const readAgentTemplate = createServerFn({ method: "GET" })
  .validator((id: unknown) => (typeof id === "string" ? id : ""))
  .handler(async ({ data }) => (await import("../server/site-data")).siteData.agentTemplate(data));
