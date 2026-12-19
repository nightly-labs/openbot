import type { PluginGuide } from "./plugin-guide";

export const PLUGENT_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Read analytics and ads",
      text: "Connect Google Analytics 4, Search Console, Google Ads and Merchant Center in Plugent. Agents can then run reports, such as traffic by channel with ga4.run_report or search queries with gsc.query_search_analytics.",
    },
    {
      title: "Check shops and orders",
      text: "Connect WooCommerce, WordPress, Allegro, BaseLinker or Apilo, and agents can read orders, products and offers, for example to find orders that are not shipped yet.",
    },
    {
      title: "Read invoices from KSeF",
      text: "Connect KSeF, the Polish national e-invoice system, and agents can search and read the invoices of your company.",
    },
    {
      title: "Work with team tools",
      text: "Connect GitHub, Notion or Microsoft 365, and agents can read repositories, pages, mail, calendars and files.",
    },
    {
      title: "Keep writes under control",
      text: "Reads are on by default. Each write tool stays off until you turn it on in the Plugent dashboard, and a risky change waits for the account owner's approval by email. The history shows which tool an agent called, when and with what result.",
    },
  ],
  faq: [
    {
      question: "Is the Plugent MCP server official?",
      answer:
        "Yes. Plugent runs the MCP server at app.plugent.eu/mcp and shows how to add it to each AI app on plugent.eu.",
    },
    {
      question: "How do I connect Plugent?",
      answer:
        "Sign in to your Plugent account through the browser. OpenBot keeps the token in encrypted storage. Then connect your business accounts in the Plugent dashboard or from the link that an agent shows when an account is missing. The plugin catalog holds no secret.",
    },
    {
      question: "Does Plugent cost anything?",
      answer:
        "Plugent has a Free plan with 1,000 operations a month and 2 connections, with no card needed. Paid plans raise the limits on projects, connections and operations. An operation is one tool call.",
    },
    {
      question: "Can an agent change data without asking?",
      answer:
        "Not by default. Every write tool is off until you turn it on in Plugent, and risky changes wait for the owner's approval by email. Whether the agent asks you first in OpenBot also depends on its permission mode.",
    },
    {
      question: "What data does Plugent get?",
      answer:
        "Plugent gets the requests that the agent sends and keeps the tokens of the accounts you connect, encrypted with a separate key for each connection. The agent never sees a password. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Plugent: Home", url: "https://plugent.eu/en" },
    { label: "Plugent: Privacy policy", url: "https://plugent.eu/en/privacy" },
    { label: "Plugent: Terms of service", url: "https://plugent.eu/en/terms" },
  ],
  checkedAt: "2026-12-15",
};
