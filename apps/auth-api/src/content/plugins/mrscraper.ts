import type { PluginGuide } from "./plugin-guide";

export const MRSCRAPER_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Read a page",
      text: "The scrapeMarkdown tool returns a page as clean Markdown, and scrapeHtml returns its raw HTML. Browser rendering is optional: with no setting, MrScraper tries the page without a browser first and uses one if the request is blocked. The agent can also wait for a CSS selector, load the page from a country, or set a token cap.",
    },
    {
      title: "Extract structured data",
      text: "The scrapeJson tool extracts structured JSON from a page with a natural-language prompt, such as the names, prices and ratings of products. The scrapeBrand tool extracts the colors, typography, logos and social links of a website as JSON.",
    },
    {
      title: "Take a screenshot",
      text: "The getScreenshot tool captures a PNG screenshot of the full page, the first viewport, or a custom viewport such as 1280x800. Browser rendering is always on for this tool.",
    },
    {
      title: "Search the web",
      text: "The webSearch tool returns ranked results with titles, URLs, descriptions and sources, for a country and up to 100 results at a time. The agent can then read the relevant pages with scrapeMarkdown or scrapeHtml.",
    },
    {
      title: "Check your account",
      text: "The status tool returns the raw account record from the MrScraper API: the plan, the token limit, the token usage, the remaining tokens and the rate limit. The record also has the account profile (the name, the email, the linked Google account, and the phone number, address and birth date when they are set), the Stripe billing identifiers and the domains that the account has scraped. The agent and its model provider see this record. The record does not include your API key.",
    },
  ],
  faq: [
    {
      question: "Is the MrScraper MCP server official?",
      answer:
        "Yes. MrScraper runs the MCP server at mcp.mrscraper.com/mcp and documents it on docs.mrscraper.com. The server is the open-source @mrscraper/mcp package, which you can also run on your own computer.",
    },
    {
      question: "How do I connect MrScraper?",
      answer:
        "Select Connect and sign in to your MrScraper account in the browser. OpenBot keeps the sign-in token in encrypted storage, and agents do not get it. To use a key, select Use an API key instead, and type an API key from app.mrscraper.com/api-tokens. OpenBot sends the key in the Authorization header. The plugin catalog holds no secret.",
    },
    {
      question: "Does MrScraper cost anything?",
      answer:
        "MrScraper has a free plan that needs no credit card, and paid plans with more tokens. The six scraping and search tools use tokens from the plan of your account. Tokens reset each month on the renewal date and do not roll over. The status tool shows the remaining tokens.",
    },
    {
      question: "Can an agent change data with MrScraper?",
      answer:
        "No tool deletes or changes data on the sites that MrScraper reads. The HTML, Markdown, screenshot and JSON tools save each result in the Result tab of your MrScraper dashboard. The server does not create AI scrapers, run saved scrapers again, or list stored results.",
    },
    {
      question: "What data does MrScraper get?",
      answer:
        "MrScraper gets the requests that the agent sends: page URLs, search queries, extraction prompts and cookies when the agent sets them. MrScraper saves page results in your dashboard. Your workspaces, conversations and files stay on the computer that runs OpenBot. In the other direction, the status tool gives the agent your MrScraper account record, with your profile, linked Google account, Stripe billing identifiers and scraped domains, so the model provider of the agent also sees it.",
    },
  ],
  sources: [
    { label: "MrScraper: MCP server", url: "https://docs.mrscraper.com/docs/getting-started/mcp-server" },
    { label: "MrScraper: Token plan", url: "https://docs.mrscraper.com/docs/getting-started/api-token" },
    { label: "MrScraper: Billing", url: "https://docs.mrscraper.com/docs/getting-started/billing" },
    { label: "MrScraper: MCP server source", url: "https://github.com/mrscraper-com/mrscraper-mcp" },
    { label: "MrScraper: Privacy policy", url: "https://mrscraper.com/privacy-policy" },
  ],
  checkedAt: "2026-12-01",
};
