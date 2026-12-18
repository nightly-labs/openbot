import type { PluginGuide } from "./plugin-guide";

// Every statement about Quantplay here is taken from quantplay.tech. Each page used is in
// `sources`. Check the sources again, and move `checkedAt`, whenever this file changes.

export const QUANTPLAY_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Review your broker accounts",
      text: "The agent reads the positions, holdings, orders, margins and P&L of every broker account that you connected to Quantplay, at 10+ Indian brokers such as Zerodha, Upstox, Angel One and Kotak. It can sum them up across accounts or explain a change in value.",
    },
    {
      title: "Follow the market",
      text: "The agent reads live prices, market data and option chains. It can show the NIFTY option chain for an expiry, or the latest price of a stock.",
    },
    {
      title: "Place and manage orders",
      text: "When you allow it on the approval page, the agent can place, modify and cancel orders, and square off positions.",
    },
    {
      title: "Risk limits on Quantplay's side",
      text: "Stoploss, target and trailing stoploss limits for each account run on Quantplay's servers. Quantplay checks them every few seconds and auto-exits positions after a limit is hit, also positions that an agent opened. No agent can change the kill switch.",
    },
  ],
  faq: [
    {
      question: "Is the Quantplay MCP server official?",
      answer: "Yes. Quantplay runs the MCP server at mcp.quantplay.tech and documents it on quantplay.tech/ai-agents.",
    },
    {
      question: "How do I connect Quantplay?",
      answer:
        "Add your broker's API details in Quantplay once. Then sign in to your Quantplay account through the browser. OpenBot keeps the tokens in encrypted storage, and the plugin catalog holds no secret. The agent never sees your broker's API details.",
    },
    {
      question: "Can I connect without trading?",
      answer:
        "Yes. Reading your accounts is always allowed. On Quantplay's approval page, placing, modifying and cancelling orders, and changing stoploss, target and trail, are separate permissions that stay off until you tick them.",
    },
    {
      question: "Does Quantplay cost anything?",
      answer:
        "Reading your accounts is free. Placing orders and risk limits come with Quantplay PRO, at ₹700 for each broker account a month.",
    },
    {
      question: "Can an agent place an order without asking?",
      answer:
        "When you allow trading, the agent can place orders. Whether it asks first depends on its permission mode in OpenBot, so review each order before you approve it.",
    },
    {
      question: "What data does Quantplay get?",
      answer:
        "Quantplay gets the requests that the agent sends, and returns the account data of the tools that you allowed. It does not receive your conversations with the agent. To stop the access, disconnect Quantplay in OpenBot or in Settings › AI Integration in Quantplay; the access ends within a minute.",
    },
  ],
  sources: [
    { label: "Quantplay: AI agents", url: "https://www.quantplay.tech/ai-agents" },
    { label: "Quantplay: Privacy policy", url: "https://www.quantplay.tech/policies/privacy" },
    { label: "Quantplay: Terms", url: "https://www.quantplay.tech/policies/terms" },
  ],
  checkedAt: "2026-12-18",
};
