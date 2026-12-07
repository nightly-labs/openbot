import type { PluginGuide } from "./plugin-guide";

export const BRICKTRACK_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Find a set",
      text: "The search_sets tool finds LEGO sets by name, theme or the start of a set number in BrickTrack's catalog of official sets, up to 20 at a time, so the agent gets the set number to track.",
    },
    {
      title: "Track a set",
      text: "The track_product tool adds a set number or a lego.com link to your watchlist, for the lego.com store of your country. The list_products tool shows the watchlist with the recent trend of each set.",
    },
    {
      title: "Check a LEGO sale",
      text: "Sets go on sale for a few days or weeks, then back to their usual price. The get_price_history tool returns every price read for a tracked set, and get_set_history gives the lowest, highest and average price of any set number, so the agent can tell whether a sale is really low.",
    },
    {
      title: "Restock alerts",
      text: "The update_product tool sets a target price, drop alerts, an alert when a sold-out set is back in stock, the check interval or a pause. The check_product tool asks for a check right away for 1 credit, and untrack_product removes a set and its history.",
    },
    { title: "Your plan", text: "The get_account tool shows the plan, the credits left and how many sets you track." },
  ],
  faq: [
    {
      question: "Is the BrickTrack MCP server official?",
      answer:
        "Yes. BrickTrack runs the MCP server on its own site and documents it on its MCP page. Its source is the bricktrack-mcp repository in BrickTrack's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect BrickTrack?",
      answer:
        "Sign in to your BrickTrack account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does BrickTrack cost anything?",
      answer:
        "The free plan checks up to 50 sets every day, with email alerts on 5 of them, and needs no credit card. Paid plans start at $9 a month. A check that the agent asks for right away costs 1 credit, and each alert email uses credits too. The get_account tool shows the plan and the credits left.",
    },
    {
      question: "What data does BrickTrack get?",
      answer:
        "BrickTrack gets the requests that the agent sends: the sets to track, the searches, and your target prices and alert settings. BrickTrack keeps your watchlist and the price history. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "BrickTrack: MCP server", url: "https://www.bricktrack.dev/mcp" },
    { label: "BrickTrack MCP server repository", url: "https://github.com/bricktrackdev/bricktrack-mcp" },
    { label: "BrickTrack: Pricing", url: "https://www.bricktrack.dev/pricing" },
    { label: "BrickTrack: Privacy policy", url: "https://www.bricktrack.dev/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
