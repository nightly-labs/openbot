import type { PluginGuide } from "./plugin-guide";

export const WALTRACK_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Find a Walmart item",
      text: "The search_walmart tool searches walmart.com to find the item ID of a product; it is free and limited to 30 searches an hour. The track_product tool adds an item ID, a Walmart link or a walmrt.us short link to your watchlist.",
    },
    {
      title: "Check a Rollback",
      text: "Walmart cuts prices often, and a Rollback can be close to the usual price. The get_price_history tool returns every price read for a tracked item, and get_item_history gives the lowest, highest and average price of any item ID, so the agent can tell whether today's price is really low.",
    },
    {
      title: "Watch competitors and your listings",
      text: "Each check keeps the price, the stock and the seller. A seller can follow competitors' items, and a brand can see its own listings fall below its minimum advertised price or go out of stock. The list_products tool shows the watchlist with the recent trend of each item.",
    },
    {
      title: "Alerts and checks",
      text: "The update_product tool sets a target price, drop and back-in-stock alerts, the check interval from daily to every 5 minutes, or a pause. The check_product tool asks for a check right away for 1 credit. The untrack_product tool removes an item and its history.",
    },
    { title: "Your plan", text: "The get_account tool shows the plan, the credits left and how many items you track." },
  ],
  faq: [
    {
      question: "Is the Waltrack MCP server official?",
      answer:
        "Yes. Waltrack runs the MCP server on its own site and documents it on its MCP page. Its source is the waltrack-mcp repository in Waltrack's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect Waltrack?",
      answer:
        "Sign in to your Waltrack account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does Waltrack cost anything?",
      answer:
        "The free plan checks up to 50 products every day, with email alerts on 5 of them, and needs no credit card. Paid plans start at $9 a month. A check that the agent asks for right away costs 1 credit, and each alert email uses credits too. The get_account tool shows the plan and the credits left.",
    },
    {
      question: "What data does Waltrack get?",
      answer:
        "Waltrack gets the requests that the agent sends: the products to track, the searches, and your target prices and alert settings. Waltrack keeps your watchlist and the price history. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Waltrack: MCP server", url: "https://www.waltrack.dev/mcp" },
    { label: "Waltrack MCP server repository", url: "https://github.com/waltrack/waltrack-mcp" },
    { label: "Waltrack: Pricing", url: "https://www.waltrack.dev/pricing" },
    { label: "Waltrack: Privacy policy", url: "https://www.waltrack.dev/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
