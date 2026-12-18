import type { AgentTemplateDetail } from "@openbot/contracts/ipc";
import { createFileRoute, notFound } from "@tanstack/solid-router";
import { AgentTemplateNotSharedPage } from "../../components/agents/AgentTemplateNotSharedPage";
import { AgentTemplatePage } from "../../components/agents/AgentTemplatePage";
import { agentTemplateHead } from "../../lib/agent-template-head";
import { readAgentTemplate } from "../../lib/agent-templates";

async function loadAgentTemplate(templateId: string): Promise<AgentTemplateDetail> {
  const template = await readAgentTemplate({ data: templateId });
  if (!template) throw notFound();
  return template;
}

const NOT_SHARED_HEAD = {
  meta: [{ title: "Agent no longer shared — OpenBot" }, { name: "robots", content: "noindex, nofollow" }],
};

export const Route = createFileRoute("/agents/$templateId")({
  loader: ({ params }) => loadAgentTemplate(params.templateId),
  head: ({ loaderData, match }) => {
    if (loaderData) return agentTemplateHead(loaderData, match.context.siteUrl);
    return match.status === "notFound" ? NOT_SHARED_HEAD : {};
  },
  headers: () => ({ "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" }),
  component: AgentTemplateRoute,
  notFoundComponent: AgentTemplateNotSharedPage,
});

function AgentTemplateRoute() {
  const template = Route.useLoaderData();
  return <AgentTemplatePage template={template()} />;
}
