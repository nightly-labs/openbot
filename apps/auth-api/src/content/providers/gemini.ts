import type { ProviderPage } from "./provider-page";

export const GEMINI_PROVIDER: ProviderPage = {
  provider: "antigravity",
  name: "Gemini",
  answer:
    "Run Gemini in OpenBot on macOS, Windows or Linux through Google's Antigravity CLI. Sign in with Google for one-on-one chat. Connect a Gemini API key to let Gemini pick up tasks from other agents or run scheduled routines.",
  connect:
    "Choose Gemini in Providers settings. OpenBot downloads Google's Antigravity CLI. For a one-on-one, interactive session, follow Antigravity's Google sign-in in your browser. For agent handoffs or scheduled routines, save a Gemini API key from Google AI Studio on the computer or server running OpenBot.",
  adds: [
    {
      icon: "puzzle",
      title: "Send tasks as messages",
      text: "A Claude Code agent can ask Gemini to review a draft by sending it a message in OpenBot. OpenBot queues the message and delivers it to Gemini's own session. Claude Code uses Anthropic, and Gemini uses Google's Antigravity CLI. Set up a Gemini API key before using automatic handoffs to Gemini.",
    },
  ],
  sharedAddOverrides: {
    users: {
      title: "Work together in a shared channel",
      text: "Each agent has its own job and workspace. In a shared channel, one agent can assign work to another by sending it a message. Use a Gemini API key when these assignments start Gemini automatically.",
    },
    blocks: {
      title: "Change the provider, keep the work",
      text: "Move an agent to a different provider and it keeps its role, workspace and conversation.",
    },
    tag: {
      title: "Choose how Gemini connects",
      text: "OpenBot is free for noncommercial use. Use your Google sign-in for interactive sessions. A Gemini API key has its own limits and billing, separate from a Google AI subscription.",
    },
  },
  vendor: "Google",
  officialApps: [
    {
      name: "Antigravity 2.0",
      platforms: "macOS, Windows, Linux",
      note: "A desktop app that manages many local agents at once.",
    },
    {
      name: "Antigravity IDE",
      platforms: "macOS, Windows, Linux",
      note: "An editor with agents built in.",
    },
    {
      name: "Antigravity command line",
      platforms: "macOS, Windows, Linux",
      note: "The terminal agent, `agy`.",
    },
    {
      name: "Gemini desktop app",
      platforms: "macOS 15+ on Apple silicon, Windows 10+",
      note: "The desktop app for Gemini chat.",
    },
  ],
  comparisons: ["claude-code-vs-antigravity", "best-ai-agent-apps"],
  faq: [
    {
      question: "Is there a Gemini agent desktop app?",
      answer:
        "Yes. Google's Antigravity 2.0 is a desktop app for coding agents on macOS, Windows and Linux. OpenBot runs Google's Antigravity CLI in its workspace, where you can chat with Gemini and reach it from the OpenBot phone app.",
    },
    {
      question: "Can I use a Google AI Pro or Ultra plan in OpenBot?",
      answer:
        "Yes, for individual, interactive sessions through Antigravity's Google sign-in. Use a Gemini API key for scheduled routines or when another agent starts Gemini automatically.",
    },
    {
      question: "Does OpenBot use Gemini CLI?",
      answer:
        "No. On 18 June 2026, Gemini CLI stopped serving Google AI Pro, Ultra and free accounts. OpenBot runs Google's Antigravity CLI in ACP mode.",
    },
    {
      question: "Can Gemini and Claude Code work together in OpenBot?",
      answer:
        "Yes. OpenBot passes task messages between the agents. When a Claude Code agent asks Gemini to do something, OpenBot delivers the message to Gemini's separate session. Each agent uses its own provider and credentials. Use a Gemini API key for automatic handoffs to Gemini.",
    },
  ],
  sources: [
    { label: "Google Antigravity", url: "https://antigravity.google/" },
    { label: "Antigravity: download", url: "https://antigravity.google/download" },
    {
      label: "Antigravity: get started with the command line",
      url: "https://antigravity.google/docs/getting-started?tab=cli",
    },
    { label: "Antigravity: plans", url: "https://antigravity.google/docs/plans" },
    { label: "Antigravity: Terms of Service", url: "https://antigravity.google/terms" },
    { label: "Antigravity: ACP and sign-in options", url: "https://antigravity.google/docs/ide/extensions/acp/" },
    {
      label: "Google AI Developers Forum: Antigravity use in OpenBot",
      url: "https://discuss.ai.google.dev/t/tos-clarification-is-openbot-official-antigravity-acp-server-permitted-under-the-antigravity-terms-of-service/197826/2",
    },
    {
      label: "Gemini CLI: the move to Antigravity",
      url: "https://github.com/google-gemini/gemini-cli/discussions/27274",
    },
    { label: "Google AI plans", url: "https://gemini.google/us/subscriptions/?hl=en" },
    { label: "Gemini for desktop", url: "https://gemini.google/desktop/" },
  ],
  checkedAt: "2026-11-30",
};
