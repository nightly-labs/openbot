import type { PluginGuide } from "./plugin-guide";

export const ASIN_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Find and track a product",
      text: "The search_amazon tool searches Amazon to find the ASIN of a product; it is free and limited to 30 searches an hour. The track_product tool adds an ASIN, an Amazon link or a short link such as amzn.to to your watchlist, and list_products shows the watchlist with the recent trend of each product.",
    },
    {
      title: "Read the price history",
      text: "The get_price_history tool returns every price read for a tracked product over a period, including reads made before you added it. The get_asin_history tool gives the lowest, highest and average price of any ASIN on a marketplace, so the agent can tell whether today's deal is really low.",
    },
    {
      title: "See who sells it",
      text: "The get_offers tool lists who sells the product and at what price, cheapest first, with Amazon's own price; it is free. The fetch_offers tool reads the offers on Amazon again for 1 credit.",
    },
    {
      title: "Alerts and checks",
      text: "The update_product tool sets a target price, drop and back-in-stock alerts, the check interval, or a pause. The check_product tool asks for a check right away for 1 credit, at most once every 5 minutes. The untrack_product tool removes a product and its history.",
    },
    {
      title: "Your plan",
      text: "The get_account tool shows the plan, the credits left, how many products you track and the days of history you can read.",
    },
  ],
  faq: [
    {
      question: "Is the Asin MCP server official?",
      answer:
        "Yes. Asin runs the MCP server on its own site and documents it on its MCP page. Its source is the asin-mcp repository in Asin's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect Asin?",
      answer:
        "Sign in to your Asin account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does Asin cost anything?",
      answer:
        "The free plan checks up to 50 products every day, with email alerts on 5 of them, and needs no credit card. Paid plans start at $9 a month. A check that the agent asks for right away costs 1 credit, and each alert email uses credits too. Reading offers again with fetch_offers costs 1 credit. The get_account tool shows the plan and the credits left.",
    },
    {
      question: "What data does Asin get?",
      answer:
        "Asin gets the requests that the agent sends: the products to track, the searches, and your target prices and alert settings. Asin keeps your watchlist and the price history. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Asin: MCP server", url: "https://www.asin.dev/mcp" },
    { label: "Asin MCP server repository", url: "https://github.com/asindotdev/asin-mcp" },
    { label: "Asin: Pricing", url: "https://www.asin.dev/pricing" },
    { label: "Asin: Privacy policy", url: "https://www.asin.dev/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
