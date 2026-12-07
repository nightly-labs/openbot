import type { PluginGuide } from "./plugin-guide";

export const PILOTERR_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Find the right endpoint",
      text: "Piloterr has hundreds of endpoints, more than an agent should load as separate tools. The search_endpoints tool searches them by site or by subject, such as Amazon, LinkedIn or real estate. The get_endpoint tool describes the parameters of one endpoint before the agent calls it.",
    },
    {
      title: "Get structured data from a site",
      text: "The call_endpoint tool calls one endpoint and returns the result as JSON: an Amazon product with its price and reviews, a company profile, a public LinkedIn profile, Google results or a Zillow listing. Piloterr runs the proxies, headless browsers and anti-bot handling for each request.",
    },
    {
      title: "Research companies and leads",
      text: "The agent can combine company, people and job endpoints to build a short profile of a company: what it does, its size, where it hires and who works there. Ask for the sources so that you can check each field.",
    },
    {
      title: "Watch your credits",
      text: "The usage tool shows the API usage and the credits that remain, so the agent can stop before a large job uses up the account.",
    },
  ],
  faq: [
    {
      question: "Is the Piloterr MCP server official?",
      answer:
        "Yes. Piloterr runs the MCP server at mcp.piloterr.com and documents it in the Piloterr docs. Its source is the piloterr-mcp repository in Piloterr's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect Piloterr?",
      answer:
        "Sign in to your Piloterr account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does Piloterr cost anything?",
      answer:
        "A new account gets 500 free credits, with no credit card. After that, Piloterr has monthly plans. Only successful requests use credits. The usage tool tells the agent how many credits remain.",
    },
    {
      question: "What data does Piloterr get?",
      answer:
        "Piloterr gets the requests that the agent sends, such as the URLs, domains, product IDs and search queries to look up. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Piloterr: Model Context Protocol", url: "https://docs.piloterr.com/mcp" },
    { label: "Piloterr MCP server repository", url: "https://github.com/piloterr/piloterr-mcp" },
    { label: "Piloterr: Pricing", url: "https://www.piloterr.com/pricing" },
    { label: "Piloterr: Privacy policy", url: "https://www.piloterr.com/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
