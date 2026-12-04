import type { ProviderPage } from "./provider-page";

export const COPILOT_PROVIDER: ProviderPage = {
  provider: "copilot",
  name: "GitHub Copilot",
  answer:
    "OpenBot runs the GitHub Copilot CLI as an agent on macOS, Windows or Linux, with the models of your Copilot plan. You get shared channels with agents on other providers, a backup model when your Copilot quota is used up, and an app on your phone.",
  connect:
    "Open More providers and choose GitHub Copilot. OpenBot downloads and pins its own copy of the GitHub Copilot CLI. Then sign in with GitHub in the browser or with a device code, or set `COPILOT_GITHUB_TOKEN`.",
  adds: [
    {
      icon: "laptop",
      title: "Copilot in a team of agents",
      text: "A Copilot agent gets its own job, workspace and model, and works in the same channel as Claude Code, Codex or Gemini agents. It reads `AGENTS.md` and `CLAUDE.md`, and the skills in `.github/skills`, `.agents/skills` and `.claude/skills`.",
    },
  ],
  sharedAddOverrides: {
    blocks: {
      title: "Keep working when the quota is used up",
      text: "When your monthly Copilot quota is used up, or GitHub asks for a payment method, the agent's backup model on another provider takes the message. The agent keeps its role, workspace and conversation.",
    },
  },
  vendor: "GitHub",
  officialApps: [
    {
      name: "GitHub Copilot app",
      platforms: "macOS, Windows, Linux",
      note: "GitHub's desktop app for agent sessions, on every Copilot plan.",
    },
    {
      name: "GitHub Copilot CLI",
      platforms: "macOS, Linux, Windows",
      note: "The agent in the terminal, as `copilot`. This is the one that OpenBot runs.",
    },
    {
      name: "Copilot in editors",
      platforms: "VS Code, Visual Studio, JetBrains IDEs and more",
      note: "Code completion, chat and agent mode in your editor.",
    },
  ],
  comparisons: ["best-ai-agent-apps"],
  faq: [
    {
      question: "Is there a GUI for the GitHub Copilot CLI?",
      answer:
        "Yes. GitHub's own GitHub Copilot app runs agent sessions on macOS, Windows and Linux. OpenBot is a different app: it runs the Copilot CLI as one agent of a team, next to agents on other providers, with an app for your phone.",
    },
    {
      question: "Which Copilot plan does OpenBot need?",
      answer:
        "GitHub includes Copilot CLI on every plan: Copilot Free with limited use, Pro at $10 a month, Pro+ at $39 and Max at $100. Paid plans include GitHub AI Credits, and the model you choose sets how many credits a message uses. On Copilot Business or Enterprise, your admin must turn on Copilot CLI.",
    },
    {
      question: "Which models can a Copilot agent use?",
      answer:
        "The model picker shows the models of your Copilot plan. A model that you add in Copilot's own settings, for example with your own key, also shows in the picker within about 10 minutes.",
    },
    {
      question: "Does GitHub Copilot work on a joined server?",
      answer:
        "Yes. On a server, Connect signs in with a code, in the desktop app and in the web app. The agents run on the server, and you chat with them from any device.",
    },
    {
      question: "Can GitHub Copilot and Claude Code work together in OpenBot?",
      answer:
        "Yes. Each agent has its own provider. A Copilot agent and a Claude Code agent can work in the same channel and give tasks to each other.",
    },
  ],
  sources: [
    { label: "About GitHub Copilot CLI", url: "https://docs.github.com/en/copilot/concepts/agents/about-copilot-cli" },
    {
      label: "Installing GitHub Copilot CLI",
      url: "https://docs.github.com/en/copilot/how-tos/set-up/install-copilot-cli",
    },
    { label: "GitHub Copilot plans", url: "https://github.com/features/copilot/plans" },
    {
      label: "GitHub Copilot app available to all",
      url: "https://github.blog/changelog/2026-07-07-github-copilot-app-available-to-all/",
    },
  ],
  checkedAt: "2026-12-04",
};
