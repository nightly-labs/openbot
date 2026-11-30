import { OPENBOT_LINKS } from "../../lib/landing-links";
import { type Comparison, OPENBOT_TEXT } from "./comparison";

const CLAUDE_HELP = "https://support.claude.com/en/articles";

export const CLAUDE_COWORK_COMPARISON: Comparison = {
  rival: { name: "Claude Cowork", mark: "claude-cowork" },
  answer:
    "Choose OpenBot if you want your agents on your own computer, with Claude and the other AI plans you already pay for, such as ChatGPT, Gemini or Grok. The app is free for noncommercial use. Choose Claude Cowork if you use only Claude, and you want an agent in Anthropic's cloud that keeps working with no computer of yours on.",
  chooseOpenBot: [
    "You want Claude, ChatGPT, Gemini, Grok, Cursor, Cline, Muse Code and Pi agents in one team, or your own model.",
    "Your files and chats must stay on your own computer, not in Anthropic's cloud.",
    "You want a team of agents that give work to each other, each with its own job.",
    "You want to use the app for free for noncommercial work and read its source code.",
  ],
  rivalPlans: "Claude Cowork uses Claude models and is available with Pro, Max, Ultra, Team and Enterprise plans.",
  chooseRival: [
    "You use only Claude, and you already pay for a Claude plan.",
    "You want an agent that works in the cloud, with no computer of yours to keep on.",
    "You want to start and follow tasks from the Claude app on your phone or the web.",
  ],
  rows: [
    {
      icon: "cpu",
      topic: "Models and plans",
      openbot: OPENBOT_TEXT.models,
      rival:
        "Claude models only, with your paid Claude plan. Companies can also use Claude through Amazon Bedrock, Google Cloud or Microsoft Foundry.",
      better: "openbot",
    },
    {
      icon: "laptop",
      topic: "Where agents work",
      openbot: "On the computer that runs OpenBot.",
      rival:
        "New tasks in the unified Claude experience run in Anthropic's cloud. Some Team or Enterprise organizations with a separate Cowork experience can run desktop sessions in a local virtual machine.",
      better: "openbot",
    },
    {
      icon: "cloud",
      topic: "When your computer is off",
      openbot: OPENBOT_TEXT.offline,
      rival: "Cloud sessions keep working when you close your laptop, and scheduled tasks run with no device online.",
    },
    {
      icon: "phone",
      topic: "Remote access",
      openbot: OPENBOT_TEXT.remote,
      rival:
        "Use the unified Claude experience on web, desktop or mobile where your plan and workspace allow it. Cloud sessions let you start work on one device and follow it on another.",
    },
    {
      icon: "refresh",
      topic: "Backup models",
      openbot: OPENBOT_TEXT.backupModels,
      rival:
        "Claude models only. Available models and limits depend on your plan. Some plans let you buy usage credits.",
      better: "openbot",
    },
    {
      icon: "key",
      topic: "Logins and payments",
      openbot: OPENBOT_TEXT.logins,
      rival:
        "The built-in browser can import your saved logins, site by site. Claude in Chrome cannot make purchases or handle card data.",
      better: "openbot",
    },
    {
      icon: "mic",
      topic: "Voice",
      openbot: OPENBOT_TEXT.voice,
      rival:
        "Cowork tasks take dictation, but not voice mode. In the new Claude app, voice mode works in any conversation, and Claude speaks back. Anthropic does not say where it processes speech.",
    },
    {
      icon: "contact",
      topic: "Chat apps",
      openbot: OPENBOT_TEXT.chatApps,
      rival:
        "Claude Tag lets eligible Team and Enterprise users talk to Claude in Slack. Cowork can also use the Microsoft 365 connector when the workspace allows it.",
      better: "openbot",
    },
    {
      icon: "users",
      topic: "Teams",
      openbot: OPENBOT_TEXT.teams,
      rival:
        "Claude can split a task across sub-agents that work in parallel. You cannot share a session, but you can share what it makes, and Team and Enterprise plans can share projects.",
    },
    {
      icon: "lock",
      topic: "Your data",
      openbot: OPENBOT_TEXT.privacy,
      rival:
        "Cloud sessions and their files are saved to your Claude account; local files that a cloud session opens are processed on Anthropic's servers. On Pro and Max, you can opt out of model training.",
      better: "openbot",
    },
    {
      icon: "tag",
      topic: "Price and account",
      openbot:
        "Free for noncommercial use; commercial use needs a license. Your agents use the plans you already pay for.",
      rival:
        "Needs a paid Claude plan. Pro starts at $17 a month with annual billing, Max is $100 a month and Ultra is $200 a month. Team and Enterprise also include Cowork.",
      better: "openbot",
    },
    {
      icon: "globe",
      topic: "Where you can use it",
      openbot: OPENBOT_TEXT.regions,
      rival:
        "In the countries where Anthropic offers Claude, which include the US, the EU, the UK and Switzerland, but not China or Russia. The app is in 11 languages.",
    },
    {
      icon: "devices",
      topic: "Apps",
      openbot: OPENBOT_TEXT.apps,
      rival:
        "The Claude desktop app for macOS and Windows, and Linux in beta, plus the web and Claude apps for iPhone and Android where available.",
    },
    {
      icon: "code",
      topic: "Source code",
      openbot: "On GitHub, under the PolyForm Noncommercial License 1.0.0.",
      rival:
        "Closed source; the terms prohibit reverse engineering. Its plugins are on GitHub under the Apache License 2.0.",
      better: "openbot",
    },
  ],
  intro:
    "Claude Cowork is Anthropic's agent for knowledge work. The unified Claude experience combines chat and Cowork and is available to eligible Team and Enterprise workspaces. It is also rolling out to paid personal plans. OpenBot runs teams of agents on a computer or server you choose and lets you connect Claude Code and other providers.",
  sections: [
    {
      title: "Models and the plans you pay for",
      openbot: OPENBOT_TEXT.plansSection,
      rival:
        "Cowork uses Claude models and is available on Pro, Max, Ultra, Team and Enterprise. Model access, usage and purchase options depend on the plan.",
      better: "openbot",
    },
    {
      title: "Where the work happens",
      openbot: OPENBOT_TEXT.workSection,
      rival:
        "Cloud tasks run on Anthropic's servers and can continue when you close the app. Some Team and Enterprise organizations that keep chat and Cowork separate can run Cowork tasks in a local virtual machine with Claude Desktop. That mode needs your computer on.",
      better: "openbot",
    },
    {
      title: "Phones and remote access",
      openbot: OPENBOT_TEXT.phonesSection,
      rival:
        "With the unified Claude experience, you can start and follow cloud tasks on web, desktop, iPhone or Android. Availability depends on your plan and workspace settings.",
    },
    {
      title: "How agents work as a team",
      openbot: OPENBOT_TEXT.teamSection,
      rival:
        "Claude Cowork is one agent that can break a complex task into smaller parts and give them to sub-agents that work at the same time. You cannot share a session with other people, but you can share the artifacts it makes. On Team and Enterprise plans, members can share projects, and owners can turn Cowork off for the organisation.",
    },
    {
      title: "Data and privacy",
      openbot: OPENBOT_TEXT.privacySection,
      rival:
        "Cloud sessions and their files are saved to your Claude account. Local files that a cloud session opens through the desktop app are processed on Anthropic's servers, not only on your computer. On Pro and Max, you can opt out of model training; if you allow it, Anthropic can keep your data for up to 5 years. A deleted conversation leaves Anthropic's storage within 30 days.",
      better: "openbot",
    },
  ],
  faq: [
    {
      question: "Is OpenBot an alternative to Claude Cowork?",
      answer:
        "Yes, if you want your agents on your own computer. Both give you agents that do the work, and both work with your Claude plan. OpenBot runs a team of agents on your computer, with Claude Code and the other providers you choose. Claude Cowork is Anthropic's agent in its cloud, with Claude only.",
    },
    {
      question: "Why choose OpenBot over Claude Cowork?",
      answer:
        "Your agents can use Claude, ChatGPT, Gemini or Grok, or your own model, and they work together as a team. OpenBot keeps your workspaces, chats and files on your own computer. The app is free for noncommercial use, and its source code is on GitHub. Claude Cowork is the better fit when you use only Claude and want an agent with no computer of yours to keep on.",
    },
    {
      question: "Can I use my Claude plan with OpenBot?",
      answer:
        "Yes. OpenBot runs Claude Code with your own Claude plan, so the Claude plan that you pay for works in OpenBot too. Next to it, Codex uses your ChatGPT plan, Gemini a Google AI Pro or Ultra plan, Grok CLI your Grok account or an xAI API key, Cursor CLI your Cursor plan, Cline your Cline account, and Muse Code your Meta account. When a plan reaches its limit, an agent can move to a backup model on another provider. Provider usage, optional OpenBot services and commercial licensing have separate costs.",
    },
    {
      question: "Is Claude Cowork still a separate product?",
      answer:
        "The unified Claude experience combines chat and Cowork and is generally available to eligible Team and Enterprise workspaces. The rollout also covers paid personal plans. Some organizations still keep chat and Cowork separate.",
    },
    {
      question: "Does Claude Cowork run on my computer?",
      answer:
        "Cloud tasks run on Anthropic's servers. Team or Enterprise organizations that keep chat and Cowork separate can still use the local virtual machine mode where available in Claude Desktop.",
    },
    {
      question: "Is Claude Cowork free?",
      answer:
        "Cowork needs a paid Claude plan. Pro costs $20 a month, or about $17 a month with annual billing. Max costs $100 a month and Ultra costs $200 a month. Cowork is also available on Team and Enterprise. OpenBot is free for noncommercial use.",
    },
    {
      question: "Do agents keep working when my laptop is closed?",
      answer:
        "Yes, with both. Claude Cowork works in Anthropic's cloud, so no computer of yours must stay on. OpenBot agents work on the computer or server that runs OpenBot: keep that computer on, or use a hosted OpenBot server, and connect from your laptop or phone.",
    },
    {
      question: "Is Claude Cowork open source?",
      answer:
        "No. Claude Cowork is closed source, and Anthropic's terms prohibit reverse engineering. Its plugins are on GitHub under the Apache License 2.0. OpenBot's source code is on GitHub under the PolyForm Noncommercial License 1.0.0.",
    },
  ],
  sources: [
    { label: "OpenBot hosted servers", url: "https://openbot.run/guides/openbot-hosted-servers" },
    { label: "Claude Cowork", url: "https://claude.com/product/cowork" },
    { label: "Claude Cowork and chat are now one Claude", url: "https://claude.com/blog/cowork-is-now-claude" },
    { label: "Claude Cowork for enterprise", url: "https://claude.com/blog/cowork-for-enterprise" },
    { label: "Get started with Claude Cowork", url: `${CLAUDE_HELP}/13345190-get-started-with-claude-cowork` },
    { label: "Claude Cowork architecture", url: `${CLAUDE_HELP}/14479288-claude-cowork-architecture-overview` },
    { label: "Use Claude Cowork safely", url: `${CLAUDE_HELP}/13364135-use-claude-cowork-safely` },
    {
      label: "Claude Cowork on web, desktop and mobile",
      url: `${CLAUDE_HELP}/15520349-use-claude-cowork-on-web-desktop-and-mobile`,
    },
    {
      label: "Claude Cowork on Team and Enterprise",
      url: `${CLAUDE_HELP}/13455879-use-claude-cowork-on-team-and-enterprise-plans`,
    },
    {
      label: "Claude Cowork and chat are one Claude",
      url: `${CLAUDE_HELP}/16761823-claude-cowork-and-chat-are-one-claude`,
    },
    {
      label: "Scheduled tasks in Claude Cowork",
      url: `${CLAUDE_HELP}/13854387-schedule-recurring-tasks-in-claude-cowork`,
    },
    {
      label: "Projects in Claude Cowork",
      url: `${CLAUDE_HELP}/14116274-organize-your-tasks-with-projects-in-claude-cowork`,
    },
    { label: "Install Claude Desktop", url: `${CLAUDE_HELP}/10065433-install-claude-desktop` },
    { label: "Claude release notes", url: `${CLAUDE_HELP}/12138966-release-notes` },
    { label: "Countries where Claude is offered", url: "https://www.anthropic.com/supported-countries" },
    { label: "Claude in your language", url: `${CLAUDE_HELP}/10769299-using-claude-in-your-preferred-language` },
    { label: "Claude pricing", url: "https://claude.com/pricing" },
    { label: "Claude download", url: "https://claude.com/download" },
    {
      label: "How long Anthropic stores your data",
      url: "https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data",
    },
    {
      label: "Is my data used for model training?",
      url: "https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training",
    },
    { label: "Anthropic consumer terms", url: "https://www.anthropic.com/legal/consumer-terms" },
    { label: "Claude knowledge work plugins", url: "https://github.com/anthropics/knowledge-work-plugins" },
    {
      label: "Why Claude switched models",
      url: "https://support.claude.com/en/articles/17161993-why-claude-switched-models-in-your-conversation-with-sonnet-5-5",
    },
    {
      label: "Claude usage credits",
      url: "https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans",
    },
    {
      label: "The built-in browser in Claude Cowork",
      url: "https://support.claude.com/en/articles/16607400-use-the-built-in-browser-in-claude-cowork",
    },
    {
      label: "Claude in Chrome permissions",
      url: "https://support.claude.com/en/articles/12902446-claude-in-chrome-permissions-guide",
    },
    { label: "Claude voice mode", url: "https://support.claude.com/en/articles/11101966-use-voice-mode" },
    { label: "Claude Tag overview", url: "https://claude.com/docs/claude-tag/overview" },
    {
      label: "Microsoft 365 connector for Claude",
      url: "https://support.claude.com/en/articles/12542951-set-up-the-microsoft-365-connector",
    },
    { label: "OpenBot privacy notes", url: OPENBOT_LINKS.privacy },
    { label: "OpenBot source code", url: OPENBOT_LINKS.repository },
  ],
  checkedAt: "2026-11-29",
};
