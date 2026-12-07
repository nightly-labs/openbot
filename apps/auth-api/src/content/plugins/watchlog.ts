import type { PluginGuide } from "./plugin-guide";

export const WATCHLOG_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Search the watch market",
      text: "The search_watches tool finds the watch models that match your keywords, with the lowest asking price last seen for each reference number, and then the current listings.",
    },
    {
      title: "Track a reference or a listing",
      text: "The track_product tool adds a model by its reference number, priced at the lowest asking price among the matching listings and with the number of listings, or one listing by its link. The list_products tool shows the watchlist with the recent trend of each watch.",
    },
    {
      title: "Follow the market value",
      text: "The get_price_history tool returns every asking price read for a tracked watch. The get_watch_history tool gives the lowest, highest and average asking price of a reference in dollars, euros or pounds, so the agent can tell whether today's price is low for that model or back to normal.",
    },
    {
      title: "Alerts and checks",
      text: "The update_product tool sets a target price, drop alerts, an alert when a watch is back on the market, the check interval or a pause. The check_product tool asks for a check right away for 1 credit, and untrack_product removes a watch and its history.",
    },
    {
      title: "Your plan",
      text: "The get_account tool shows the plan, the credits left and how many watches you track.",
    },
  ],
  faq: [
    {
      question: "Is the Watchlog MCP server official?",
      answer:
        "Yes. Watchlog runs the MCP server on its own site and documents it on its MCP page. Its source is the watchlog-mcp repository in Watchlog's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect Watchlog?",
      answer:
        "Sign in to your Watchlog account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does Watchlog cost anything?",
      answer:
        "The free plan checks up to 50 watches every day, with email alerts on 5 of them, and needs no credit card. Paid plans start at $9 a month. A check that the agent asks for right away costs 1 credit, and each alert email uses credits too. The get_account tool shows the plan and the credits left.",
    },
    {
      question: "What data does Watchlog get?",
      answer:
        "Watchlog gets the requests that the agent sends: the watches to track, the searches, and your target prices and alert settings. Watchlog keeps your watchlist and the price history. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Watchlog: MCP server", url: "https://www.watchlog.dev/mcp" },
    { label: "Watchlog MCP server repository", url: "https://github.com/watchlogdev/watchlog-mcp" },
    { label: "Watchlog: Pricing", url: "https://www.watchlog.dev/pricing" },
    { label: "Watchlog: Privacy policy", url: "https://www.watchlog.dev/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
