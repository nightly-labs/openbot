import type { MarketplaceAgentDetail, MarketplaceAgentRoutine, MarketplaceSkillSummary } from "@openbot/contracts/ipc";
import { createServerFn } from "@tanstack/solid-start";

export type MarketplaceRoutineView = Omit<MarketplaceAgentRoutine, "instruction">;

export interface MarketplaceAgentView extends Omit<MarketplaceAgentDetail, "routines"> {
  routines: MarketplaceRoutineView[];
}

export interface MarketplaceAgentListing {
  agent: MarketplaceAgentView;
  skills: MarketplaceSkillSummary[];
}

export type MarketplaceSkillView = MarketplaceSkillSummary & { cardUrl: string | null };

export const readMarketplaceAgents = createServerFn({ method: "GET" }).handler(async () =>
  (await import("../server/site-data")).siteData.readAgentCatalog(),
);
export const readMarketplaceSkills = createServerFn({ method: "GET" }).handler(async () =>
  (await import("../server/site-data")).siteData.readSkillCatalog(),
);
export const readMarketplaceAgentListing = createServerFn({ method: "GET" })
  .validator((id: unknown) => (typeof id === "string" ? id : ""))
  .handler(async ({ data }) => (await import("../server/site-data")).siteData.agentListing(data));
export const readMarketplaceSkill = createServerFn({ method: "GET" })
  .validator((slug: unknown) => (typeof slug === "string" ? slug : ""))
  .handler(async ({ data }) => (await import("../server/site-data")).siteData.skill(data));
