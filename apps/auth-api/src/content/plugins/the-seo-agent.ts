import type { PluginGuide } from "./plugin-guide";

export const THE_SEO_AGENT_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Inspect Search Console and quick wins",
      text: "The get_workspace_status tool summarizes your active site and integrations. The get_search_performance and get_search_breakdown tools read 7-day and 28-day clicks, impressions, CTR, queries, and pages, while get_seo_opportunities highlights page-2 striking-distance keywords, low-CTR titles, and decaying pages.",
    },
    {
      title: "Run technical audits and AI visibility checks",
      text: "The get_site_audit tool reads your latest crawl score, technical findings, title rewrites, and competitor overlap. The start_site_audit tool starts a fresh crawl and get_job_status polls progress, while get_ai_visibility checks how your brand appears across AI search engines.",
    },
    {
      title: "Research keywords and manage your plan",
      text: "The research_keywords tool returns measured monthly search volume, keyword difficulty, CPC, and intent. The get_content_plan, add_to_plan, and update_plan_item tools read and update your queued topics.",
    },
    {
      title: "Draft and publish with confirmation",
      text: "The get_site_pages and get_article_brief tools pull your brand voice, writing rules, verified internal links, and duplicate checks. The list_articles, get_article, save_article, edit_article, and generate_article tools manage drafts, and publish_article pushes an approved article to WordPress, Shopify, Webflow, Ghost, Wix, or a custom webhook. No delete tools exist.",
    },
  ],
  faq: [
    {
      question: "Is The SEO Agent MCP server official?",
      answer:
        "Yes. The SEO Agent hosts the remote MCP server at www.theseoagent.ai/mcp and documents setup on www.theseoagent.ai/connect/mcp.",
    },
    {
      question: "How do I connect The SEO Agent?",
      answer:
        "Sign in to your SEO Agent account through the browser using OAuth 2.1 with PKCE and Dynamic Client Registration. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does The SEO Agent cost anything?",
      answer:
        "The MCP server is included with an active SEO Agent account, starting at US$1 for a 3-day trial and then US$99 a month. You can cancel anytime in one click in the app.",
    },
    {
      question: "Can an agent publish or delete content without asking?",
      answer:
        "No delete or billing-mutation tools exist. The publish_article tool is marked destructive so OpenBot can require explicit confirmation before pushing a draft live to your connected CMS.",
    },
    {
      question: "What data does The SEO Agent get?",
      answer:
        "The SEO Agent receives the tool requests sent by your agent and accesses only your authorized SEO Agent workspace (projects, audits, Search Console metrics, keywords, and drafts). Your local OpenBot files and unrelated chats stay on your computer.",
    },
  ],
  sources: [
    { label: "The SEO Agent: MCP setup", url: "https://www.theseoagent.ai/connect/mcp" },
    { label: "The SEO Agent: MCP repository", url: "https://github.com/jeremy665/theseoagent-mcp" },
    { label: "The SEO Agent: Privacy policy", url: "https://www.theseoagent.ai/privacy" },
    { label: "The SEO Agent: Terms of service", url: "https://www.theseoagent.ai/terms" },
  ],
  checkedAt: "2026-12-09",
};
