import { type ContentCollection, publishedFirst } from "./content-collection";

export const NEWS_AUTHOR = "Norbert Bodziony";

export const NEWS_COLLECTION: ContentCollection<"news"> = {
  id: "news",
  indexRoute: "/news",
  articleRoute: "/news/$slug",
  name: "News",
  indexTitle: "OpenBot News: Updates on the Local AI Agent App",
  indexDescription:
    "Notes on building OpenBot: local-first storage, agents that outlive their provider, and how the pieces fit together.",
  indexSocialImage: {
    path: "/social/news.jpg",
    alt: "Good things in the making. OpenBot agents on a paper moon under the stars",
  },
  feedTitle: "OpenBot news",
  backLabel: "All news",
  moreTitle: "More from OpenBot",
  imageEyebrow: "OPENBOT · NEWS",
  articles: publishedFirst([
    {
      slug: "near-intents-payments",
      title: "NEAR Intents × OpenBot - How your agents can pay with crypto",
      description:
        "Set up a NEAR Intents wallet in OpenBot so your AI agents can pay with crypto. Approve payments in chat, choose which agents can pay, and set daily limits.",
      publishedAt: "2026-12-01",
      author: NEWS_AUTHOR,
    },
    {
      slug: "introducing-openbot",
      title: "Introducing OpenBot: A Shared Workspace for AI Agents",
      description:
        "Meet OpenBot, a local-first workspace where the AI models you already use can work as a team of agents, alongside you and your coworkers.",
      publishedAt: "2026-09-14",
      author: NEWS_AUTHOR,
    },
    {
      slug: "your-work-stays-on-your-computer",
      title: "Your work stays on your computer",
      description:
        "Workspaces, conversations and attachments live in a SQLite database you own. Here is what that rules out, and the one thing it does not.",
      publishedAt: "2026-09-08",
      author: NEWS_AUTHOR,
    },
    {
      slug: "one-agent-many-providers",
      title: "One agent, many providers",
      description:
        "An agent keeps its workspace, its thread and its identity when you move it between Codex, Claude and Grok. Switching model should not cost you the context.",
      publishedAt: "2026-08-27",
      author: NEWS_AUTHOR,
    },
    {
      slug: "channels-put-agents-in-one-room",
      title: "Channels put agents in one room",
      description:
        "A channel is a shared thread several agents read and write. It turns a pile of parallel chats into something closer to a team conversation.",
      publishedAt: "2026-08-14",
      author: NEWS_AUTHOR,
    },
    {
      slug: "routines-give-an-agent-a-schedule",
      title: "Routines give an agent a schedule",
      description:
        "A routine is one instruction and the times to run it. The agent does the work in its own thread, so the result lands where the context already is.",
      publishedAt: "2026-08-05",
      author: NEWS_AUTHOR,
    },
    {
      slug: "every-agent-gets-a-workspace",
      title: "Every agent gets a workspace",
      description:
        "One directory per agent, kept between runs, and one shared directory for handoffs. A workspace organizes an agent's work; it does not limit what the agent can touch.",
      publishedAt: "2026-07-24",
      author: NEWS_AUTHOR,
    },
    {
      slug: "run-the-team-server-yourself",
      title: "Run the team server yourself",
      description:
        "Learn how self-hosting an OpenBot team server works, where conversations and files live, what the account service handles, and who is responsible for uptime.",
      publishedAt: "2026-07-11",
      updatedAt: "2026-10-07",
      author: NEWS_AUTHOR,
    },
    {
      slug: "what-gets-redacted-before-it-leaves",
      title: "What gets redacted before it leaves",
      description:
        "Secrets are stripped at every path out of the app: logs, diagnostics, crash reports and analytics. Here is why we redact at the exit, not at the call site.",
      publishedAt: "2026-06-30",
      author: NEWS_AUTHOR,
    },
    {
      slug: "openbot-referral-program",
      title: "OpenBot Referral Program: Invite Friends and Earn Credit",
      description:
        "Learn how to share your OpenBot referral link, give a friend 10% off their first eligible payment, and earn credit toward your own invoices.",
      publishedAt: "2026-12-02",
      author: NEWS_AUTHOR,
    },
  ]),
};
