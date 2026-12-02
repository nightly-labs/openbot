import { BENCHMARK_SOURCES, type MatchupComparison } from "./comparison";

const CURSOR_DOCS = "https://cursor.com/docs";
const CLAUDE_CODE_DOCS = "https://code.claude.com/docs/en";

export const CURSOR_VS_CLAUDE_CODE: MatchupComparison = {
  kind: "matchup",
  products: [
    { name: "Cursor", mark: "cursor", provider: "cursor" },
    { name: "Claude Code", mark: "claude-code", provider: "claude" },
  ],
  answer:
    "Pick Cursor if you want an editor with agents built in and a choice of model providers. Pick Claude Code if you want Claude's agent in the terminal and editor you already use. Cursor has a free plan. Claude Code starts at $20 a month with Claude Pro, or about $17 a month billed yearly.",
  chooseA: [
    "You want a full editor, built from VS Code, with agents, completions and review in one place.",
    "You want Grok or Composer, or access to third-party models with a Premium plan or higher.",
    "Bugbot should review your pull requests on GitHub, GitLab, Bitbucket or Azure DevOps.",
  ],
  chooseB: [
    "You already pay for Claude.",
    "You're happy with your terminal and editor, VS Code or JetBrains, and don't want to switch.",
    "Your company buys Claude through Amazon Bedrock, Google Cloud or Microsoft Foundry.",
  ],
  rows: [
    {
      icon: "cpu",
      topic: "Models",
      a: "Grok and Composer. Premium and higher plans also offer models from Anthropic, OpenAI, Google and Meta at API prices.",
      b: "Claude models: Opus 5.5 is the default, with Sonnet, Haiku and Fable models.",
      better: "a",
    },
    {
      icon: "laptop",
      topic: "Where agents work",
      a: "On your computer, in the editor or the command line, or in cloud virtual machines. Cloud agents can also run on machines that you host.",
      b: "On your computer, or in cloud sessions that run in virtual machines that Anthropic manages, or in your own environment.",
    },
    {
      icon: "tag",
      topic: "Plans and price",
      a: "Free, Plus $8 a month, Premium $30, Super $100 and Ultra $200. Teams starts at $30 a user a month.",
      b: "Pro $20 a month, or $17 billed yearly. Max $100, Ultra $200, and Team Standard seats $25, or $20 billed yearly. The free plan does not include Claude Code.",
    },
    {
      icon: "puzzle",
      topic: "Own API key",
      a: "Keys from OpenAI, Anthropic, Google, Azure OpenAI and Amazon Bedrock, for chat models only. The command line also takes a Cursor API key.",
      b: "An Anthropic API key works, and so do Amazon Bedrock, Google Cloud and Microsoft Foundry.",
    },
    {
      icon: "users",
      topic: "Parallel work",
      a: "Parallel agents in the Agents Window, Git worktrees, and as many cloud agents as you want. Projects, in beta, lets one agent coordinate others.",
      b: "Subagents, background sessions, Git worktrees and many cloud sessions. Agent teams are experimental and off by default.",
    },
    {
      icon: "phone",
      topic: "From your phone",
      a: "Cursor for iPhone and iPad, on iOS 26 or later, for cloud agents. Android is planned; until then, a web app.",
      b: "The Claude app for iPhone and Android follows cloud sessions and controls sessions on your computer.",
      better: "b",
    },
    {
      icon: "folder",
      topic: "Your data",
      a: "With Privacy Mode on, Cursor does not train on your data. With it off, Cursor can use your code and prompts to train. Cursor does not state the default for personal plans.",
      b: "On Pro, Max and Ultra, Anthropic trains on your chats only when you turn the setting on. Team, Enterprise and the API: no training by default.",
    },
    {
      icon: "devices",
      topic: "Apps",
      a: "The Cursor editor for macOS, Windows and Linux, a command line, the web and an iPhone app. Integrations with JetBrains IDEs and Xcode.",
      b: "A command line for macOS, Linux and Windows. A desktop app for macOS and Windows, with Linux in beta. Extensions for VS Code, its forks and JetBrains IDEs.",
    },
    {
      icon: "code",
      topic: "Source code",
      a: "Proprietary. The editor is a fork of VS Code.",
      b: "Proprietary.",
    },
  ],
  intro:
    "Cursor is an AI code editor from Anysphere, which SpaceX bought in August 2026. Claude Code is Anthropic's coding agent for the terminal, the IDE, the desktop and the web. Both run agents that edit files and run commands, locally or in the cloud, and both read AGENTS.md-style rules, MCP servers, hooks and skills. The difference is the shape of the tool. Cursor is the editor, with many models. Claude Code plugs into the tools you already have, with Claude's models.",
  bothInOpenBot:
    "OpenBot runs Cursor CLI and Claude Code on your computer, each signed in with your own plan: Cursor CLI with your Cursor plan or a Cursor API key, Claude Code with Claude. Give each one a job. They pass work to each other in a shared channel, and you can follow along from your phone. When one plan hits its limit, the agent can move to a backup model on the other. Move an agent from one to the other and it keeps its role, workspace and conversation.",
  sections: [
    {
      title: "Models and the plans you pay for",
      a: "Cursor offers a free plan. Its Plus plan costs $8 a month for Grok in Cursor. Premium costs $30 a month and adds Composer, cloud agents and third-party models. Super costs $100 and Ultra costs $200 a month. Teams starts at $30 per user a month. Third-party models are billed at API prices from first use. Cloud agents and other features can have separate charges, so check the plan before committing.",
      b: "Claude Code is built for Claude's models, with Opus 5.5 as the default on paid plans. Pro is $20 a month ($17 billed yearly), Max is $100 and Ultra is $200 a month. Team Standard seats are $25 a month, or $20 billed yearly. Claude Code requires a paid plan or API access. Limits depend on the plan. Verified Ultra accounts have no five-hour limit and still have a weekly limit. It also works with an Anthropic API key, Amazon Bedrock, Google Cloud and Microsoft Foundry.",
      better: "a",
    },
    {
      title: "Editor or agent",
      a: "Cursor is a code editor, a fork of VS Code, with extensions from Open VSX. The Agents Window runs agents next to the editor: locally, in worktrees, over SSH or in the cloud. The Cursor CLI, `agent`, runs the same agent in a terminal and can hand a task off to a cloud agent.",
      b: "Claude Code started in the terminal, and it doesn't replace your editor. Its extension works in VS Code and its forks, Cursor included, and its plugin works in JetBrains IDEs. The desktop app runs parallel sessions, locally, in the cloud or over SSH, and the web app lives at claude.ai/code.",
    },
    {
      title: "Parallel work and teams",
      a: "The Agents Window runs agents in parallel, each in its own Git worktree if you like. Cloud agents run in isolated VMs, as many as you want at once, and you can start them from Slack, Microsoft Teams, Linear, Jira or a GitHub comment. Projects, in beta since September 2026, lets one coordinator agent hand work to others.",
      b: "Claude Code has subagents with their own context, and background sessions through `claude agents`. Worktrees keep parallel work apart, and each cloud session runs on its own. Agent teams, where several sessions work together, are still experimental and off by default. You can start work from GitHub with @claude, or from Slack.",
    },
    {
      title: "Data and privacy",
      a: "With Privacy Mode on, Cursor does not use customer data for training. Its zero-retention agreements with model providers have exceptions, including abuse investigations and models marked as exempt. With Privacy Mode off, Cursor can store code and prompts and use them for training. Requests go through Cursor's servers, including requests that use your own API key.",
      b: "On personal Claude plans, Anthropic trains on your data only if you turn the setting on. With it on, data is kept for 5 years. With it off, 30 days. Team, Enterprise and API data is excluded from training by default.",
    },
  ],
  faq: [
    {
      question: "Which is better for coding, Cursor or Claude Code?",
      answer:
        "Depends how you work. Cursor is a full editor with agents in it and models from many labs. Claude Code is an agent that lives in your terminal and plugs into the editor you already use, with Claude's models. Both run agents locally and in the cloud.",
    },
    {
      question: "Is there a benchmark for Cursor and Claude Code?",
      answer:
        "The Artificial Analysis Coding Agent Index tests Claude Code in specific model and effort settings. Its scores do not give a matched comparison with Cursor in the editor.",
    },
    {
      question: "Can I use Claude Code in Cursor?",
      answer:
        "Yes. Claude Code's extension installs in Cursor like in any VS Code fork, and it bundles its own copy of the Claude Code command line. You can also pick Claude models inside Cursor itself, billed through your Cursor plan.",
    },
    {
      question: "Can I use Cursor and Claude Code together?",
      answer:
        "Yes. In OpenBot, Cursor CLI and Claude Code are agents on one team, each signed in with your own Cursor or Claude plan. They hand work to each other in a shared channel on your computer, and you follow them from the OpenBot app on your phone.",
    },
    {
      question: "How much do Cursor and Claude Code cost?",
      answer:
        "Cursor has a free plan and paid plans from $8 a month. Premium costs $30 a month and adds access to third-party models, which are billed separately at API prices. Claude Pro is $20 a month or about $17 a month billed yearly. Claude Max is $100 and Ultra is $200 a month.",
    },
    {
      question: "Who owns Cursor?",
      answer:
        "SpaceX. Cursor's blog says SpaceX acquired it on 14 August 2026. Cursor now calls Grok 4.7 its flagship model.",
    },
    {
      question: "Do Cursor and Claude Code train on my code?",
      answer:
        "With Cursor, it comes down to Privacy Mode: on means no training, off means Cursor can train on your code and prompts. On Claude's personal plans, Anthropic trains only if you turn the setting on. On business plans, Privacy Mode is on by default for Enterprise teams, and Anthropic doesn't train by default.",
    },
  ],
  sources: [
    { label: "Cursor pricing", url: "https://cursor.com/pricing" },
    { label: "X Subscription pricing", url: "https://docs.x.ai/x-subscription/pricing" },
    { label: "Cursor models and pricing", url: `${CURSOR_DOCS}/account/pricing` },
    { label: "Cursor available models", url: "https://cursor.com/help/models-and-usage/available-models" },
    { label: "Cursor API keys", url: "https://cursor.com/help/models-and-usage/api-keys" },
    { label: "Cursor Agents Window", url: `${CURSOR_DOCS}/agent/agents-window` },
    { label: "Cursor cloud agents", url: `${CURSOR_DOCS}/cloud-agents` },
    { label: "Cursor on mobile", url: `${CURSOR_DOCS}/cloud-agents/mobile` },
    { label: "Cursor CLI", url: `${CURSOR_DOCS}/cli/overview` },
    { label: "Cursor Bugbot", url: `${CURSOR_DOCS}/bugbot` },
    { label: "Cursor downloads", url: "https://cursor.com/downloads" },
    { label: "Cursor data use", url: "https://cursor.com/data-use" },
    { label: "Cursor privacy", url: "https://cursor.com/help/security-and-privacy/privacy" },
    {
      label: "Cursor privacy and data governance",
      url: `${CURSOR_DOCS}/enterprise/privacy-and-data-governance`,
    },
    { label: "Cursor 3", url: "https://cursor.com/blog/cursor-3" },
    { label: "Cursor joins SpaceX", url: "https://cursor.com/blog/joining-spacex" },
    { label: "Cursor changelog", url: "https://cursor.com/changelog" },
    { label: "Cursor terms of service", url: "https://cursor.com/terms-of-service" },
    { label: "Claude Code overview", url: `${CLAUDE_CODE_DOCS}/overview` },
    { label: "Claude Code setup", url: `${CLAUDE_CODE_DOCS}/setup` },
    { label: "Claude Code in VS Code", url: `${CLAUDE_CODE_DOCS}/vs-code` },
    { label: "Claude Code model configuration", url: `${CLAUDE_CODE_DOCS}/model-config` },
    { label: "Claude Code on the web", url: `${CLAUDE_CODE_DOCS}/claude-code-on-the-web` },
    { label: "Claude Code agent teams", url: `${CLAUDE_CODE_DOCS}/agent-teams` },
    { label: "Claude Code on mobile", url: `${CLAUDE_CODE_DOCS}/mobile` },
    { label: "Claude Code desktop", url: `${CLAUDE_CODE_DOCS}/desktop` },
    { label: "Claude Code data usage", url: `${CLAUDE_CODE_DOCS}/data-usage` },
    { label: "Claude pricing", url: "https://claude.com/pricing" },
    { label: "Claude Code license", url: "https://github.com/anthropics/claude-code/blob/main/LICENSE.md" },
    ...BENCHMARK_SOURCES,
  ],
  checkedAt: "2026-11-29",
};
