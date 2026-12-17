import { type ContentCollection, publishedFirst } from "./content-collection";
import { NEWS_AUTHOR } from "./news";

export const GUIDES_COLLECTION: ContentCollection<"guides"> = {
  id: "guides",
  indexRoute: "/guides",
  articleRoute: "/guides/$slug",
  name: "Guides",
  indexTitle: "OpenBot Guides: How to Run a Team of AI Agents",
  indexDescription:
    "How OpenBot works and how to run a team of AI agents. Start with how to set up your first agent, then explore practical guides to models, agents, and the Marketplace.",
  indexSocialImage: {
    path: "/social/guides.jpg",
    alt: "From idea to done. OpenBot agents on a folded paper path",
  },
  feedTitle: "OpenBot guides",
  backLabel: "All guides",
  moreTitle: "More guides",
  imageEyebrow: "OPENBOT · GUIDES",
  imageBackgrounds: true,
  imageLayout: "headline",
  articles: publishedFirst([
    {
      slug: "ai-agents-for-content-creation",
      title: "Build a Content Research Team With Codex, Claude, and Grok",
      description:
        "Set up Codex, Claude and Grok in one OpenBot channel. Give each agent a role and pass shared files from research to writing to fact-checking.",
      publishedAt: "2026-12-10",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "CODEX / CLAUDE / GROK", lines: ["Build a content", "research team."] },
    },
    {
      slug: "ai-agent-tutorial",
      title: "AI Agent Tutorial: Build a Research Teammate Step by Step",
      description:
        "Build a research agent in OpenBot. Set its instructions and permissions, collect evidence from official sources, and save a report you can verify.",
      publishedAt: "2026-12-08",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AI AGENT TUTORIAL", lines: ["Build a research", "teammate."] },
    },
    {
      slug: "whatsapp-ai-agent",
      title: "WhatsApp AI Agent: Talk to Your OpenBot Agents From WhatsApp",
      description:
        "Link a WhatsApp number to OpenBot and send tasks to your agents from your phone. Allow contacts and groups, send routine results and run it on a server.",
      publishedAt: "2026-12-04",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "OPENBOT + WHATSAPP", lines: ["Your agents,", "in WhatsApp."] },
    },
    {
      slug: "upgrade-openbot-hosted-server",
      title: "How to Upgrade Your OpenBot Hosted Server",
      description:
        "Upgrade your OpenBot hosted server in Billing. Review the prorated charge, follow the server move, and learn how to switch to a smaller plan at renewal.",
      publishedAt: "2026-12-02",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "OPENBOT HOSTED SERVERS", lines: ["Upgrade your", "hosted server."] },
    },
    {
      slug: "is-openbot-open-source",
      title: "Is OpenBot Open Source? License, GitHub and Commercial Use",
      description:
        "The OpenBot source code is public on GitHub under the PolyForm Noncommercial License 1.0.0. See what you can do for free and when you need a commercial license.",
      publishedAt: "2026-11-27",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "OPENBOT LICENSE", lines: ["Open source?", "Know the rules."] },
    },
    {
      slug: "fix-agent-errors",
      title: "OpenCode and Codex Errors: What They Mean and How to Fix Them",
      description:
        "Fix common coding agent errors: response still truncated, CERT_NOT_YET_VALID, paginated_threads is not supported yet, and workspace routing discovery unauthorized (401) or failed.",
      publishedAt: "2026-11-27",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "OPENCODE / CODEX", lines: ["Stuck on", "an error?"] },
    },
    {
      slug: "ai-agent-productivity",
      title: "AI Agent Productivity: Why Persistence Beats a Blank Chat",
      description:
        "See how persistent OpenBot agents can help with recurring work. Follow a weekly client update and check whether saved context reduces setup and corrections.",
      publishedAt: "2026-11-19",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AI AGENT PRODUCTIVITY", lines: ["Keep your work", "moving."] },
    },
    {
      slug: "ai-agent-workflows",
      title: "AI Agent Workflows: 12 Repeatable Processes for Small Teams",
      description:
        "Build a small team of OpenBot agents and reuse it across 12 practical workflows. Set roles, share files and connect research, writing and review.",
      publishedAt: "2026-11-17",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AI WORKFLOWS", lines: ["Make agents", "work together."] },
    },
    {
      slug: "ai-teammates-vs-ai-chatbots",
      title: "AI Teammates vs AI Chatbots: When You Need More Than One Conversation",
      description:
        "See when a quick AI chat is enough and how to divide research, writing and review between OpenBot agents that can pass files to each other.",
      publishedAt: "2026-11-10",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AI TEAMMATES / CHATBOTS", lines: ["More than", "a chatbot."] },
    },
    {
      slug: "ai-workspace-vs-chat",
      title: "AI Agent Workspace vs Chat History: What Changes in Practice?",
      description:
        "Compare an AI agent workspace with chat history in OpenBot. See how saved files, shared work and model changes affect an ongoing research task.",
      publishedAt: "2026-11-03",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "WORKSPACE / CHAT HISTORY", lines: ["Give work", "a workspace."] },
    },
    {
      slug: "install-openbot-vps",
      title: "How to Install OpenBot on a VPS: Ubuntu and Docker Guide",
      description:
        "Install OpenBot on a VPS with Ubuntu or Docker. Connect the server to your account, set up an AI provider, and manage updates, logs and backups.",
      publishedAt: "2026-10-30",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "UBUNTU / DOCKER", lines: ["Run OpenBot", "on a VPS."] },
    },
    {
      slug: "import-hermes-agents",
      title: "How to Import Hermes Agents into OpenBot",
      description:
        "Import your Hermes Agent profiles into OpenBot. Choose what to bring over, review instructions, memories and skills, and check your agents after import.",
      publishedAt: "2026-10-27",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "HERMES → OPENBOT", lines: ["Move Hermes", "agents."] },
    },
    {
      slug: "import-grok-bot-agents",
      title: "How to Import Grok Bot Agents into OpenBot",
      description:
        "Move your Grok Bot agents into OpenBot with one ZIP export. Follow the steps for instructions, skills, memories, routines and optional files.",
      publishedAt: "2026-10-23",
      updatedAt: "2026-12-10",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "GROK BOT → OPENBOT", lines: ["Move Grok Bot", "agents."] },
    },
    {
      slug: "ai-agents-examples",
      title: "20 Real AI Agent Examples for Work and Business",
      description:
        "Explore 20 practical AI agent examples for research, content, coding and daily operations. Each OpenBot task ends with a result you can review.",
      publishedAt: "2026-10-20",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AI AGENT EXAMPLES", lines: ["20 ways agents", "can help."] },
    },
    {
      slug: "ai-agents-vs-agentic-ai",
      title: "Agentic AI vs AI Agents: What Is the Difference?",
      description:
        "AI agents vs agentic AI: an AI agent is the worker, agentic AI is how it works. See the key differences in one table, with a simple OpenBot example.",
      publishedAt: "2026-10-16",
      updatedAt: "2026-11-27",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AGENTS / AGENTIC AI", lines: ["AI agents vs", "agentic AI."] },
    },
    {
      slug: "agentic-ai-definition",
      title: "Agentic AI Definition: How It Differs From Chatbots",
      description:
        "What is agentic AI? Compare OpenBot agents with a typical chatbot: ongoing tasks, saved files, source checking and handoffs between agents.",
      publishedAt: "2026-10-13",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AGENTIC AI", lines: ["What makes AI", "agentic?"] },
    },
    {
      slug: "openbot-hosted-servers",
      title: "OpenBot Hosted Servers: Plans, Pricing, and How They Work",
      description:
        "Compare OpenBot hosted server plans, pricing, storage, and team limits. Learn how to set one up and when self-hosting may suit you better.",
      publishedAt: "2026-10-07",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "OPENBOT HOSTED SERVERS", lines: ["Your server,", "your team."] },
    },
    {
      slug: "openbot-marketplace",
      title: "How to Use the OpenBot Marketplace: Agents, Skills, and Plugins",
      description:
        "Browse the OpenBot Marketplace, install agents, plugins, and skills, and submit your own agent for review.",
      publishedAt: "2026-09-29",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "OPENBOT MARKETPLACE", lines: ["Find your next", "AI teammate."] },
    },
    {
      slug: "what-are-ai-agents",
      title: "What Are AI Agents? How They Work and When to Use Them",
      description:
        "What are AI agents, how do they work, and when are they useful? A practical guide to their tools, use cases, and limits.",
      publishedAt: "2026-09-24",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "AI AGENTS GUIDE", lines: ["What can AI", "agents do?"] },
    },
    {
      slug: "openbot-101",
      title: "How to Use OpenBot: Set Up Your First AI Agent",
      description:
        "What OpenBot is, what an agent keeps between runs, and how to get one doing real work on your computer. Start here if you have not opened the app yet.",
      publishedAt: "2026-09-12",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "GETTING STARTED", lines: ["Meet your", "first agent."] },
    },
    {
      slug: "wtf-is-openbot",
      title: "What Is OpenBot? Models, Providers and Agents Explained",
      description:
        "A practical explanation of models, providers, agents, and the local-first workspace that brings them together.",
      publishedAt: "2026-09-15",
      author: NEWS_AUTHOR,
      imageHeadline: { topic: "OPENBOT EXPLAINED", lines: ["What is", "OpenBot?"] },
    },
  ]),
};
