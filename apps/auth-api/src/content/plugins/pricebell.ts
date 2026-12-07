import type { PluginGuide } from "./plugin-guide";

export const PRICEBELL_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Find a product on Google Shopping",
      text: "The search_google_shopping tool searches Google Shopping in the country you choose, sponsored results included, to find the product ID of a product; it is free and limited to 30 searches an hour. The track_product tool adds a product ID or a Google Shopping link to your watchlist.",
    },
    {
      title: "Read the price history",
      text: "Google Shopping has no fixed page for a product, so PriceBell runs the search again at each check and reads the lowest price, the cheapest seller and how many sellers offer it. The get_price_history tool returns every price read for a tracked product, and get_google_product_history gives the lowest, highest and average price of a product ID in a country, so the agent can tell whether today's price is really low.",
    },
    {
      title: "See the merchants",
      text: "The get_google_shopping_sellers tool lists the sellers of a tracked product at its latest check, cheapest first. It keeps the offers for the product sold new and leaves out accessories, used, refurbished and rental offers. The list_products tool shows the watchlist with the recent trend of each product.",
    },
    {
      title: "Compare countries",
      text: "The track_in_regions tool tracks the same product in other countries, each one a product of your watchlist with its own checks and credits. The compare_google_shopping_regions tool puts them cheapest first, converted into one currency, with the gap to the cheapest. The update_comparison tool sets that currency and an email alert when another country gets cheaper, and leave_comparison takes a product out of the comparison.",
    },
    {
      title: "Alerts and checks",
      text: "The update_product tool sets a target price, drop alerts, the check interval or a pause. The check_product tool asks for a check right away for 1 credit, at most once every 5 minutes. The untrack_product tool removes a product and its history.",
    },
    {
      title: "Your plan",
      text: "The get_account tool shows the plan, the credits left, how many products you track and the days of history you can read.",
    },
  ],
  faq: [
    {
      question: "Is the PriceBell MCP server official?",
      answer:
        "Yes. PriceBell runs the MCP server on its own site and documents it on its MCP page. Its source is the pricebell-mcp repository in PriceBell's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect PriceBell?",
      answer:
        "Sign in to your PriceBell account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does PriceBell cost anything?",
      answer:
        "The free plan gives 50 credits a month for up to 5 products, with email alerts on 5 of them, the last 30 days of price history and 200 API and MCP requests a month, and needs no credit card. Paid plans start at $25 a month. One credit pays for one check of one product in one country, each alert email uses 1 more, and failed checks are refunded. The get_account tool shows the plan and the credits left.",
    },
    {
      question: "What data does PriceBell get?",
      answer:
        "PriceBell gets the requests that the agent sends: the searches, the products and countries to track, and your target prices and alert settings. PriceBell keeps your watchlist and the price history. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
    {
      question: "Is PriceBell part of Google?",
      answer:
        "No. PriceBell is an independent service that reads public Google Shopping results. It is not affiliated with or endorsed by Google.",
    },
  ],
  sources: [
    { label: "PriceBell: MCP server", url: "https://www.pricebell.dev/mcp" },
    { label: "PriceBell MCP server repository", url: "https://github.com/pricebelldev/pricebell-mcp" },
    { label: "PriceBell: Pricing", url: "https://www.pricebell.dev/pricing" },
    {
      label: "PriceBell: Compare prices across countries",
      url: "https://www.pricebell.dev/compare-prices-across-countries",
    },
    { label: "PriceBell: Privacy policy", url: "https://www.pricebell.dev/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
