import type { PluginGuide } from "./plugin-guide";

export const VEILLE_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Stop fake sign-ups",
      text: "The intelligence_email tool checks an email address and returns a risk score: disposable or temporary inbox, role account, public webmail or relay. The intelligence_emailq tool adds an inbox check and returns a verdict such as valid, invalid or risky. The intelligence_domain tool checks the domain of an address and its DNS.",
    },
    {
      title: "Check traffic and phone numbers",
      text: "The intelligence_ip tool tells whether an IP address belongs to a VPN, a proxy, a Tor exit node or a datacenter, with a threat score. The intelligence_phone tool checks a phone number in E.164 format and returns its line type, its country and a risk score.",
    },
    {
      title: "Check customers and payments",
      text: "The vat tool checks an EU VAT number against the VIES database and returns the registered company name and address. The vat_iban tool checks an IBAN and returns the bank, the BIC and whether it is in the SEPA zone. The vat_rates tool gives the daily ECB exchange rates.",
    },
    {
      title: "Watch your credits",
      text: "The usage tool shows the usage and the credits that remain on your Veille account.",
    },
  ],
  faq: [
    {
      question: "Is the Veille MCP server official?",
      answer:
        "Yes. Veille runs the MCP server at mcp.veille.io and documents it in the Veille docs. Its source is the veille-mcp repository in Veille's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect Veille?",
      answer:
        "Sign in to your Veille account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "What should I check with Veille?",
      answer:
        "Data that your business is responsible for and has a reason to check: the sign-ups, customers, orders and invoices of your own product. Veille returns validity and risk signals for each value. It is not a tool to look people up or to build profiles of them.",
    },
    {
      question: "Does Veille cost anything?",
      answer:
        "The free trial has 1,000 credits. Each API call costs 1 credit, and the usage tool tells the agent how many credits remain.",
    },
    {
      question: "What data does Veille get?",
      answer:
        "Veille gets the values that the agent checks, such as an email address, an IP address or a VAT number. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Veille: Model Context Protocol", url: "https://docs.veille.io/mcp" },
    { label: "Veille MCP server repository", url: "https://github.com/veilleio/veille-mcp" },
    { label: "Veille: Pricing", url: "https://www.veille.io/pricing" },
    { label: "Veille: Privacy policy", url: "https://www.veille.io/privacy" },
  ],
  checkedAt: "2026-12-07",
};
