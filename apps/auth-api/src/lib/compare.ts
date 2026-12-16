import { type ContentCollection, publishedFirst } from "./content-collection";
import { NEWS_AUTHOR } from "./news";

export const COMPARE_COLLECTION: ContentCollection<"compare"> = {
  id: "compare",
  indexRoute: "/compare",
  articleRoute: "/compare/$slug",
  name: "Compare",
  indexTitle: "Compare OpenBot with other AI agent apps",
  indexDescription:
    "How AI agent apps compare: OpenBot against other apps, coding agents against each other, and where agents run, which models they use and what they cost.",
  indexSocialImage: {
    path: "/social/compare.jpg",
    alt: "Better together. OpenBot agents around a glass arch",
  },
  feedTitle: "OpenBot comparisons",
  backLabel: "All comparisons",
  moreTitle: "More comparisons",
  imageEyebrow: "OPENBOT · COMPARE",
  imageBackgrounds: true,
  imageLayout: "centered",
  articles: publishedFirst([
    {
      slug: "paperclip",
      title: "OpenBot vs Paperclip: An App, Not a Server to Set Up",
      description:
        "OpenBot vs Paperclip: a desktop app with iPhone and Android apps and no VPN, or a Node.js server with an org chart and budgets. Setup, phones, price, license.",
      publishedAt: "2026-10-23",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "viktor",
      title: "OpenBot vs Viktor: A Private, Local Alternative",
      description:
        "Compare OpenBot and Viktor. See where agents run, how provider costs and credits work, and how each tool handles files and chats.",
      publishedAt: "2026-10-23",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "instinct",
      title: "OpenBot vs Instinct: A Private, Local Alternative",
      description:
        "Compare OpenBot and Instinct on where agents run, how they handle data, and when they ask you to approve an action.",
      publishedAt: "2026-10-15",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "best-ai-agent-apps",
      title: "Best AI Agent Apps in 2026: 13 Apps Compared",
      description:
        "What an AI agent app is, and 13 AI agent apps compared: OpenBot, Claude Code, Codex, Cursor, Antigravity, Devin, Manus and more. Where they run, models, price and benchmark scores.",
      publishedAt: "2026-10-03",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "codex-vs-claude-code",
      title: "Codex vs Claude Code: Benchmarks, Cost and Plans",
      description:
        "Codex vs Claude Code: benchmark scores, cost per task, ChatGPT and Claude plans, the Codex desktop app for Mac, sandboxes and privacy, from official sources. Or run both as one team in OpenBot.",
      publishedAt: "2026-10-03",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "claude-code-vs-antigravity",
      title: "Claude Code vs Antigravity: Claude or Gemini Agent",
      description:
        "Claude Code vs Google Antigravity: benchmark scores, cost per task, plans, apps and privacy, from official sources. Or run both in OpenBot.",
      publishedAt: "2026-10-03",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "cursor-vs-claude-code",
      title: "Cursor vs Claude Code: Editor or Terminal Agent",
      description:
        "Cursor vs Claude Code: an editor with many models, or Claude's agent in your terminal. Plans, cloud agents and privacy, from official sources.",
      publishedAt: "2026-10-03",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "chatgpt-dots",
      title: "OpenBot vs ChatGPT dots: A Local Alternative",
      description:
        "Compare OpenBot and ChatGPT dots on where agents run, supported AI plans, regional access and collaboration.",
      publishedAt: "2026-10-02",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "devin",
      title: "OpenBot vs Devin: A Local Devin Alternative",
      description:
        "Compare OpenBot and Devin on where agents run, how model usage is billed, and how agents work together.",
      publishedAt: "2026-09-27",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "claude-cowork",
      title: "OpenBot vs Claude Cowork: A Local Alternative",
      description:
        "OpenBot vs Claude Cowork: run Claude Code, Codex, Gemini and Grok as a team on your own computer, with the AI plans you already pay for. Compare the two.",
      publishedAt: "2026-09-27",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "manus",
      title: "OpenBot vs Manus: A Local Manus Alternative",
      description:
        "Compare OpenBot and Manus on local and cloud work, model access, credits and how agents share tasks.",
      publishedAt: "2026-09-27",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "openclaw",
      title: "OpenBot vs OpenClaw: An OpenClaw Alternative",
      description:
        "OpenBot vs OpenClaw (formerly Clawdbot and Moltbot): run Codex, Claude Code, Gemini and Grok as a team on your computer, and reach them from your phone.",
      publishedAt: "2026-09-27",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "hermes-agent",
      title: "OpenBot vs Hermes Agent: A Hermes Agent Alternative",
      description:
        "OpenBot vs Hermes Agent: run Codex, Claude Code, Gemini and Grok as a team on your computer, with the AI plans you already pay for. Compare the two.",
      publishedAt: "2026-09-27",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "muse",
      title: "OpenBot vs Muse: A Local Alternative to Meta's Muse",
      description: "Compare OpenBot and Meta's Muse on where agents run, supported models, privacy and collaboration.",
      publishedAt: "2026-09-27",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
    {
      slug: "grok-bot",
      title: "OpenBot vs Grok Bot: A Local Grok Bot Alternative",
      description:
        "Compare OpenBot and Grok Bot on where agents run, eligible plans, provider choices and collaboration.",
      publishedAt: "2026-09-24",
      updatedAt: "2026-11-29",
      author: NEWS_AUTHOR,
    },
  ]),
};
