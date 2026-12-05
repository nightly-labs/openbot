import type { PluginGuide } from "./plugin-guide";

export const SMSPORTAL_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Send SMS from your own number",
      text: "The agent sends the exact text that you approve to one or more phone numbers. The message goes out from your own Android phone and SIM card, so the recipient sees your number.",
    },
    {
      title: "Check delivery",
      text: "The agent reads the status of each recipient: pending, sent, delivered or failed. A message that the service accepted is not delivered yet, so ask the agent to check the status later.",
    },
    {
      title: "Read and summarize replies",
      text: "The agent searches sent and received SMS by text, number, phone, status and time. It reads replies that the phone already uploaded; it does not watch the inbox.",
    },
    {
      title: "See your phones",
      text: "The agent lists your phones, their last contact and their SIM state. With a sign-in it sees the one phone that you picked. With an API key it sees all phones and the message totals.",
    },
  ],
  faq: [
    {
      question: "Is the SMS Portal|app MCP server official?",
      answer:
        "Yes. SMS Portal|app hosts the server at https://smsportal.app/mcp. It uses Streamable HTTP, and its source is public under the MIT license. SMS Portal|app is not affiliated with SMSPortal (Pty) Ltd of South Africa.",
    },
    {
      question: "Does the SMS Portal|app plugin need an API key?",
      answer:
        "No. Select Sign in, then sign in to SMS Portal|app, pick a phone and allow the access. You can also enter an API key from the SMS Portal|app dashboard. OpenBot keeps the sign-in or the key in encrypted storage, and the plugin catalog holds no secret. To stop the access, disconnect the app under Integrations in the dashboard, or revoke the key.",
    },
    {
      question: "What do I need before I connect?",
      answer:
        "You need an SMS Portal|app account and an Android phone with the SMS Portal|app app, connected to that account. The phone must be on and online to send.",
    },
    {
      question: "What does it cost?",
      answer:
        "SMS Portal|app has a free plan and charges no fee per message. Your mobile operator can charge for each SMS, and each recipient counts toward the limit of your plan.",
    },
    {
      question: "What data does SMS Portal|app get?",
      answer:
        "Your workspaces, conversations and files stay on the computer that runs OpenBot. SMS Portal|app gets the requests that the agent sends, such as a message and its recipients. With a sign-in the agent can read SMS that the picked phone received and SMS that it sent itself. With an API key it can read the SMS history of the account. Both can include private messages and sign-in codes.",
    },
  ],
  sources: [
    { label: "SMS Portal|app: MCP integration", url: "https://smsportal.app/en/integrations/mcp" },
    { label: "SMS Portal|app: MCP server source", url: "https://github.com/aleksanderem/smsportal-mcp" },
  ],
  checkedAt: "2026-12-03",
};
