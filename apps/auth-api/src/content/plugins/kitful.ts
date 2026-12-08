import type { PluginGuide } from "./plugin-guide";

// Every statement about Kitful here is taken from kitful.ai and its documentation. Each page used is
// in `sources`. Check the sources again, and move `checkedAt`, whenever this file changes.

export const KITFUL_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Write articles",
      text: "The write_article tool researches the pages that rank for a keyword, then plans and writes an article in your site's voice and keeps it as a draft. The get_article_status tool shows the progress of the run, which takes a few minutes.",
    },
    {
      title: "Read and save articles",
      text: "The list_articles tool lists your articles, and get_article gives one in full as Markdown with its editor link. The save_article tool saves an article that the agent wrote as a draft, and upload_image hosts an image for it.",
    },
    {
      title: "Publish",
      text: "The publish_article tool sends a draft to the destination that is connected to the site: WordPress, Shopify, Ghost, Framer, a headless blog or a webhook.",
    },
    {
      title: "Ask about Search Console",
      text: "The site_summary, find_opportunities and page_detail tools give the Search Console totals of a site, the pages worth working on, and one page in detail. The search_console_query tool queries by search, page, date, country or device. The article_journeys and fix_impact tools follow published articles and applied fixes.",
    },
    {
      title: "Manage sites",
      text: "The list_sites tool lists your sites, whether Search Console is connected, and the credits left. The add_site tool adds a website, and Kitful reads it for about 2 minutes before it writes for it.",
    },
  ],
  faq: [
    {
      question: "Is the Kitful MCP server official?",
      answer: "Yes. Kitful runs the MCP server at kitful.ai/mcp and documents it at kitful.ai/docs/integrations/mcp.",
    },
    {
      question: "How do I connect Kitful?",
      answer:
        "Sign in to your Kitful account through the browser, or create one, and select Allow. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret. A connection that goes unused for 30 days asks you to sign in again.",
    },
    {
      question: "Does Kitful cost anything?",
      answer:
        "A new account gets 30 credits, enough for one article. An article costs 20 credits. Reading sites and articles, saving drafts and publishing cost no credits. The Search Console tools and publishing to a webhook need a paid plan, from Starter at $39 a month with 250 credits.",
    },
    {
      question: "Can an agent spend credits or publish without asking?",
      answer:
        "The first call of write_article only answers with the cost, and the first call of publish_article only says where the article would go. Kitful starts the article or publishes it when the agent calls again with the cost or the article id. The agent can make that call itself, so whether it asks you first depends on its permission mode in OpenBot.",
    },
    {
      question: "What data does Kitful get?",
      answer:
        "Kitful gets the requests that the agent sends: keywords, article text, images, and questions about your sites and Search Console data. Kitful keeps your sites and articles in your Kitful account. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Kitful: Connect an AI assistant with the MCP server", url: "https://kitful.ai/docs/integrations/mcp" },
    { label: "Kitful: MCP server", url: "https://kitful.ai/mcp-server" },
    { label: "Kitful: Credits and usage", url: "https://kitful.ai/docs/credits-and-usage" },
    { label: "Kitful: Pricing", url: "https://kitful.ai/pricing" },
    { label: "Kitful: Privacy policy", url: "https://kitful.ai/privacy" },
  ],
  checkedAt: "2026-12-03",
};
