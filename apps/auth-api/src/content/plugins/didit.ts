import type { PluginGuide } from "./plugin-guide";

// Every statement about Didit here is taken from didit.me and docs.didit.me. Each page used is in
// `sources`. Check the sources again, and move `checkedAt`, whenever this file changes.

export const DIDIT_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Verify people",
      text: "Agents create identity verification sessions and read their decisions. A session can check an ID document, read its NFC chip, run passive liveness and match the face to the document. It can also verify age, phone numbers and email addresses.",
    },
    {
      title: "Verify businesses",
      text: "Agents start business verification (KYB) and read the result, and screen people and companies against AML lists by name and country.",
    },
    {
      title: "Review sessions",
      text: "Agents find sessions by status, such as the ones that wait for manual review, explain why a session got its decision, and, with the right role, approve or decline it.",
    },
    {
      title: "Monitor transactions",
      text: "Agents read transactions and alerts, and work with transaction monitoring rules and their back-tests.",
    },
    {
      title: "Manage the console",
      text: "Agents list and edit workflows, webhooks, lists and other settings of the Didit console, with the permissions of the role of the signed-in user.",
    },
  ],
  faq: [
    {
      question: "Is the Didit MCP server official?",
      answer:
        "Yes. Didit runs the MCP server at mcp.didit.me/mcp and documents it on docs.didit.me. Its authorization server is the Didit Business Console at business.didit.me.",
    },
    {
      question: "How do I connect Didit?",
      answer:
        "Sign in to your Didit account through the browser and approve the permissions. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret and you type no API key.",
    },
    {
      question: "Can I try it without real people?",
      answer:
        "Yes. Didit has a test mode, with its own sandbox and test data, that you can use before you verify real customers.",
    },
    {
      question: "Can an agent change my Didit settings?",
      answer:
        "Yes. The server can read and write: an agent can create sessions, edit workflows and change lists. It has the permissions of your console role. Review each tool call before you approve it. Didit also documents toolsets and a read-only mode that load fewer tools.",
    },
    {
      question: "What data does Didit get?",
      answer:
        "Didit gets the requests that the agent sends and holds the verification sessions and settings of your Didit organization. A session holds personal data of the person who is verified. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Didit: MCP server overview", url: "https://docs.didit.me/integration/mcp/overview" },
    { label: "Didit: MCP authentication", url: "https://docs.didit.me/integration/mcp/authentication" },
    { label: "Didit: MCP tools", url: "https://docs.didit.me/integration/mcp/tools" },
    { label: "Didit: Toolsets and read-only mode", url: "https://docs.didit.me/integration/mcp/toolsets" },
    { label: "Didit: Privacy policy", url: "https://didit.me/terms/privacy-policy/" },
  ],
  checkedAt: "2026-12-06",
};
