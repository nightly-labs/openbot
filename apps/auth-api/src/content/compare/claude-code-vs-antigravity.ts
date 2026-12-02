import { BENCHMARK_SOURCES, type MatchupComparison } from "./comparison";

const CLAUDE_CODE_DOCS = "https://code.claude.com/docs/en";
const ANTIGRAVITY_DOCS = "https://antigravity.google/docs";

export const CLAUDE_CODE_VS_ANTIGRAVITY: MatchupComparison = {
  kind: "matchup",
  products: [
    { name: "Claude Code", mark: "claude-code", provider: "claude" },
    { name: "Antigravity", mark: "antigravity", provider: "antigravity" },
  ],
  answer:
    "Pick Claude Code if you already use Claude and want its coding agent in your terminal or editor. Pick Antigravity if you want Gemini, a free plan to start, or a choice of Gemini and Claude models on eligible plans.",
  chooseA: [
    "You already pay for Claude.",
    "You want access to Anthropic's Claude models through Claude Code.",
    "Some work should run in Anthropic's cloud while your computer is off.",
    "You'd like a real phone app, on iPhone and Android, to follow sessions.",
  ],
  chooseB: [
    "You pay for Google AI Pro or Ultra, or want to start free.",
    "Gemini is your default, but you'd still like Claude Sonnet 5.5 and Opus 5.5 on Pro and Ultra.",
    "You'd like a desktop app built for agents, with a browser agent that drives Chrome.",
  ],
  rows: [
    {
      icon: "cpu",
      topic: "Models",
      a: "Claude models: Opus 5.5 is the default, with Sonnet, Haiku and Fable models.",
      b: "Gemini models, including Gemini 4 Neon and Argon on eligible plans. Claude Sonnet 5.5 and Opus 5.5 are available on eligible paid plans.",
      better: "b",
    },
    {
      icon: "laptop",
      topic: "Where agents work",
      a: "On your computer, or in cloud sessions that run in virtual machines that Anthropic manages.",
      b: "On your computer or in Google-managed Remote Agents on eligible personal plans. Remote Control connects to your own running computer.",
    },
    {
      icon: "lock",
      topic: "Sandbox",
      a: "The operating-system sandbox is off by default. Turn it on with /sandbox. Not on native Windows.",
      b: "The terminal sandbox is on by default on macOS and Linux. Windows does not have it yet.",
      better: "b",
    },
    {
      icon: "tag",
      topic: "Plans and price",
      a: "Pro $20 a month, or $17 billed yearly. Max $100, Ultra $200, and Team Standard seats $25, or $20 billed yearly. The free plan does not include Claude Code.",
      b: "Free and paid Google AI plans with different usage limits. Enterprise and Google Cloud billing are also available.",
      better: "b",
    },
    {
      icon: "puzzle",
      topic: "Own API key",
      a: "An Anthropic API key works, and so do Amazon Bedrock, Google Cloud and Microsoft Foundry.",
      b: "The CLI supports Gemini API keys with separate API billing. The desktop app also supports Google Cloud pay-as-you-go.",
      better: "a",
    },
    {
      icon: "users",
      topic: "Parallel work",
      a: "Subagents, background sessions, Git worktrees and many cloud sessions. Agent teams are experimental and off by default.",
      b: "Parallel local subagents, several workspaces and Git worktrees, and scheduled tasks.",
    },
    {
      icon: "phone",
      topic: "From your phone",
      a: "The Claude app for iPhone and Android follows cloud sessions and controls sessions on your computer.",
      b: "Remote Control in any web browser. You can add it to your phone's home screen. No native app is stated.",
      better: "a",
    },
    {
      icon: "folder",
      topic: "Your data",
      a: "On Pro, Max and Ultra, Anthropic trains on your chats only when you turn the setting on. Team, Enterprise and the API: no training by default.",
      b: "On personal plans, Google can use your interactions to improve its products, and people can review them. You can opt out. Enterprise: no training.",
      better: "a",
    },
    {
      icon: "devices",
      topic: "Apps",
      a: "A command line for macOS, Linux and Windows. A desktop app for macOS and Windows, with Linux in beta. Extensions for VS Code and JetBrains IDEs, and the web.",
      b: "The Antigravity 2.0 desktop app and command line for macOS, Windows and Linux, and the Antigravity IDE. Extensions for VS Code, Visual Studio, JetBrains IDEs, Zed and Xcode.",
    },
    {
      icon: "code",
      topic: "Source code",
      a: "Proprietary.",
      b: "Proprietary. Gemini CLI, which it replaces for personal plans, stays open source.",
    },
  ],
  intro:
    "Claude Code is Anthropic's coding agent. Antigravity is Google's agent platform. Both read your code, edit files and run commands on your computer, work in parallel, and read rules, skills, hooks and MCP servers from your project. Why Antigravity and not Gemini CLI? On 18 June 2026, Gemini CLI stopped serving Google AI Pro, Ultra and free users, and Google moved them to Antigravity CLI. On a personal Google plan, Antigravity is the agent you'd actually use.",
  bothInOpenBot:
    "OpenBot runs Claude Code and Gemini on your computer, each signed in with your own plan: Claude Code with Claude, Gemini with Google AI Pro or Ultra through Google's Antigravity CLI. Give each one a job. They pass work to each other in a shared channel, and you can follow along from your phone. When one plan hits its limit, the agent can move to a backup model on the other. Move an agent from one to the other and it keeps its role, workspace and conversation.",
  benchmark: {
    takeaway:
      "In the 27 November snapshot of the Artificial Analysis Coding Agent Index v2.1, Antigravity CLI reached 59 with Gemini 4 Neon at extra high effort. Claude Code reached 58 with Fable 5.2 at extra high effort. These scores and average API costs apply to the tested configurations.",
    rows: [
      {
        agent: "antigravity",
        name: "Antigravity CLI",
        model: "Gemini 4 Neon (xhigh)",
        score: 59,
        costUsd: 6.86,
        minutes: 30.5,
      },
      {
        agent: "claude-code",
        name: "Claude Code",
        model: "Fable 5.2 (xhigh)",
        score: 58,
        costUsd: 15.47,
        minutes: 53.3,
      },
      { agent: "claude-code", name: "Claude Code", model: "Fable 5.2 (high)", score: 58, costUsd: 7.51, minutes: 31.3 },
      { agent: "claude-code", name: "Claude Code", model: "Opus 5.5 (max)", score: 58, costUsd: 12.61, minutes: 65.3 },
    ],
    checkedAt: "2026-11-27",
  },
  sections: [
    {
      title: "Models and the plans you pay for",
      a: "Claude Code uses Claude models. Pro is $20 a month ($17 billed yearly), Max is $100, and Ultra is $200. Team Standard seats are $25 a month or $20 billed yearly. Verified Ultra accounts have no five-hour limit and still have a weekly limit. Claude Code also works with an Anthropic API key, Amazon Bedrock, Google Cloud and Microsoft Foundry.",
      b: "Antigravity offers a free plan and paid Google AI plans. Model access and limits depend on your plan. Gemini 4 Neon is the default Orchestrator planner where available. Gemini 4 Argon and Claude Sonnet 5.5 and Opus 5.5 are available on eligible plans. You can also use a Gemini API key in the CLI or Google Cloud pay-as-you-go in the desktop app.",
      better: "b",
    },
    {
      title: "Where the work happens",
      a: "Claude Code runs on your computer by default. Its sandbox stays off until you turn it on, and native Windows doesn't have one. Cloud sessions run in an isolated VM that Anthropic manages. From the Claude phone app, you follow cloud sessions and control the ones on your computer.",
      b: "Antigravity can run on your computer, with its terminal sandbox on by default on macOS and Linux. Remote Control lets you reach your running computer from a browser. Remote Agents run on Google-managed infrastructure and keep working while your computer is off. Google is introducing Remote Agents gradually for personal Google AI Pro and Ultra accounts. Gemini API Managed Agents is a separate product.",
    },
    {
      title: "Parallel work and teams",
      a: "Claude Code has subagents with their own context, and background sessions through `claude agents`. Worktrees keep parallel work apart, and each cloud session runs on its own. Agent teams are still experimental and off by default. You can start work from GitHub with @claude, or from Slack.",
      b: "Antigravity 2.0 works across several workspaces and Git worktrees, and splits a task between parallel local subagents. It can run tasks on a schedule. In the command line, /agents shows the subagents working in the background.",
    },
    {
      title: "Data and privacy",
      a: "On personal Claude plans, Anthropic trains on your data only if you turn the setting on. With it on, data is kept for 5 years. With it off, 30 days. Team, Enterprise and the API aren't used for training unless you opt in.",
      b: "On personal plans, Google records your interactions, uses them to improve its products and machine learning, and lets human reviewers read them. You can opt out in settings. On Enterprise, Google never trains its foundation models on your code, prompts or transcripts, and you can keep data in the US or the EU. Google gives no retention period. Opt-in beats opt-out, so Claude Code takes this one.",
      better: "a",
    },
  ],
  faq: [
    {
      question: "Is Antigravity the same as Gemini CLI?",
      answer:
        "No. Gemini CLI is Google's open-source command line. Antigravity is Google's agent platform: a desktop app, the Antigravity CLI, an IDE and IDE extensions. On 18 June 2026, Gemini CLI stopped serving Google AI Pro, Ultra and free users, and Google pointed them to Antigravity CLI. Paid API keys and Gemini Code Assist licences still work with Gemini CLI.",
    },
    {
      question: "Which is better for coding, Claude Code or Antigravity?",
      answer:
        "In the November 2026 Artificial Analysis snapshot, the listed Antigravity and Claude Code runs scored within one point of each other. Compare the specific model, effort, cost and time. Antigravity offers a free plan and access to Gemini and Claude models on eligible plans.",
    },
    {
      question: "Can I use Claude Code and Antigravity together?",
      answer:
        "Yes. In OpenBot, Claude Code and Gemini are agents on one team, each signed in with your own Claude or Google AI plan. OpenBot runs Gemini through Google's Antigravity CLI. They hand work to each other in a shared channel on your computer.",
    },
    {
      question: "Can I use Claude models in Antigravity?",
      answer:
        "Yes. Google lists Claude Sonnet 5.5 and Opus 5.5 on eligible Google AI Pro, Ultra and Enterprise plans. Some lower plans offer earlier Claude models. Check the current model list for your plan and client.",
    },
    {
      question: "How much do Claude Code and Antigravity cost?",
      answer:
        "Claude Code is available with paid Claude plans or through the API. Claude Pro costs $20 a month or about $17 billed yearly. Max costs $100 and Ultra $200 a month. Antigravity has a free plan and paid plans with higher limits. Check Google's subscription page for local prices.",
    },
    {
      question: "Do Claude Code and Antigravity train on my code?",
      answer:
        "On personal plans, Anthropic trains on your data only if you turn it on. Google can use your Antigravity interactions to improve its products unless you opt out. On business plans, neither trains on your data by default.",
    },
  ],
  sources: [
    { label: "Claude Code overview", url: `${CLAUDE_CODE_DOCS}/overview` },
    { label: "Claude Code setup", url: `${CLAUDE_CODE_DOCS}/setup` },
    { label: "Claude Code model configuration", url: `${CLAUDE_CODE_DOCS}/model-config` },
    { label: "Claude Code sandboxing", url: `${CLAUDE_CODE_DOCS}/sandboxing` },
    { label: "Claude Code on the web", url: `${CLAUDE_CODE_DOCS}/claude-code-on-the-web` },
    { label: "Claude Code agent teams", url: `${CLAUDE_CODE_DOCS}/agent-teams` },
    { label: "Claude Code on mobile", url: `${CLAUDE_CODE_DOCS}/mobile` },
    { label: "Claude Code desktop", url: `${CLAUDE_CODE_DOCS}/desktop` },
    { label: "Claude Code data usage", url: `${CLAUDE_CODE_DOCS}/data-usage` },
    { label: "Claude pricing", url: "https://claude.com/pricing" },
    { label: "Claude Code license", url: "https://github.com/anthropics/claude-code/blob/main/LICENSE.md" },
    { label: "Antigravity", url: "https://antigravity.google/" },
    { label: "Antigravity documentation", url: `${ANTIGRAVITY_DOCS}/home/` },
    { label: "Antigravity overview", url: `${ANTIGRAVITY_DOCS}/overview/` },
    { label: "Antigravity models", url: `${ANTIGRAVITY_DOCS}/models/` },
    { label: "Antigravity plans", url: `${ANTIGRAVITY_DOCS}/plans/` },
    { label: "Antigravity pricing", url: "https://antigravity.google/pricing" },
    { label: "Antigravity sandbox", url: `${ANTIGRAVITY_DOCS}/sandbox/` },
    { label: "Antigravity Remote Control", url: `${ANTIGRAVITY_DOCS}/remote-control/` },
    { label: "Antigravity Remote Agents", url: `${ANTIGRAVITY_DOCS}/remote-agents` },
    { label: "Antigravity CLI and Gemini API keys", url: `${ANTIGRAVITY_DOCS}/install` },
    { label: "Antigravity pay-as-you-go", url: `${ANTIGRAVITY_DOCS}/pay-as-you-go` },
    { label: "Antigravity CLI reference", url: `${ANTIGRAVITY_DOCS}/cli/reference/` },
    { label: "Antigravity enterprise", url: `${ANTIGRAVITY_DOCS}/enterprise/` },
    { label: "Antigravity FAQ", url: `${ANTIGRAVITY_DOCS}/faq/` },
    { label: "Antigravity terms", url: "https://antigravity.google/terms" },
    { label: "Antigravity download", url: "https://antigravity.google/download" },
    { label: "Google AI subscriptions", url: "https://gemini.google/subscriptions/?hl=en" },
    {
      label: "Transitioning Gemini CLI to Antigravity CLI",
      url: "https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/",
    },
    {
      label: "Antigravity in the ACP registry",
      url: "https://github.com/agentclientprotocol/registry/tree/main/antigravity-acp",
    },
    { label: "Gemini API managed agents", url: "https://ai.google.dev/gemini-api/docs/antigravity-agent" },
    ...BENCHMARK_SOURCES,
  ],
  checkedAt: "2026-11-29",
};
