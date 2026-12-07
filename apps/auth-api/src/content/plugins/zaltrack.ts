import type { PluginGuide } from "./plugin-guide";

export const ZALTRACK_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Search Zalando",
      text: "The search_zalando tool searches Zalando to find the article reference of a product; it is free and limited to 30 searches an hour.",
    },
    {
      title: "Keep a wishlist",
      text: "The track_product tool adds a Zalando article to your watchlist by its link. A reference alone works only for an article that ZalTrack already knows. The list_products tool shows the wishlist with the recent trend of each article.",
    },
    {
      title: "Check a sale",
      text: "Fashion prices move often, and a sale price can be last month's usual price. The get_price_history tool returns every price read for a tracked article, and get_article_history gives the lowest, highest and average price of an article reference, so the agent can tell whether a sale is really low.",
    },
    {
      title: "Alerts and checks",
      text: "The update_product tool sets a target price, drop and back-in-stock alerts, the check interval or a pause. The check_product tool asks for a check right away for 1 credit, and untrack_product removes an article and its history.",
    },
    {
      title: "Your plan",
      text: "The get_account tool shows the plan, the credits left and how many articles you track.",
    },
  ],
  faq: [
    {
      question: "Is the ZalTrack MCP server official?",
      answer:
        "Yes. ZalTrack runs the MCP server on its own site and documents it on its MCP page. Its source is the zaltrack-mcp repository in ZalTrack's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect ZalTrack?",
      answer:
        "Sign in to your ZalTrack account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does ZalTrack cost anything?",
      answer:
        "The free plan checks up to 50 articles every day, with email alerts on 5 of them, and needs no credit card. Paid plans start at $9 a month. A check that the agent asks for right away costs 1 credit, and each alert email uses credits too. The get_account tool shows the plan and the credits left.",
    },
    {
      question: "What data does ZalTrack get?",
      answer:
        "ZalTrack gets the requests that the agent sends: the articles to track, the searches, and your target prices and alert settings. ZalTrack keeps your watchlist and the price history. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "ZalTrack: MCP server", url: "https://www.zaltrack.dev/mcp" },
    { label: "ZalTrack MCP server repository", url: "https://github.com/zaltrackdev/zaltrack-mcp" },
    { label: "ZalTrack: Pricing", url: "https://www.zaltrack.dev/pricing" },
    { label: "ZalTrack: Privacy policy", url: "https://www.zaltrack.dev/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
