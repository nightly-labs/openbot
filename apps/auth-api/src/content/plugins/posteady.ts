import type { PluginGuide } from "./plugin-guide";

export const POSTEADY_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "See your accounts",
      text: "The list_workspaces tool lists the Posteady workspaces that the connection can use. The list_accounts tool lists the connected social accounts and what each one can do. The list_account_groups tool lists the account groups, such as one group for each brand or client.",
    },
    {
      title: "Draft, schedule and publish posts",
      text: "The schedule_post and schedule_posts tools schedule posts on Threads, Instagram, X, LinkedIn, TikTok, YouTube and Facebook. The publish_post tool publishes a post now. The save_draft tool saves a draft in Posteady with no time, and list_scheduled_posts lists the posts that wait to go out.",
    },
    {
      title: "Make carousels",
      text: "The create_carousel tool makes a carousel from a topic, a text, a link, a video or a file. The get_carousel tool gives its status and the slide images, and list_carousel_options lists the templates and brands.",
    },
    {
      title: "Read analytics",
      text: "The list_posts tool reads your posts and their metrics. The get_account_analytics tool gives the follower changes and the post performance of an account, and get_best_posting_times shows how past posts did by the hour. These tools start on the Creator plan.",
    },
    {
      title: "Reply to comments and messages",
      text: "The list_comments, list_mentions and list_conversations tools read comments, mentions and direct messages. The reply_to_comment, reply_to_mention and reply_to_conversation tools reply as the account that received them. These tools start on the Creator plan.",
    },
  ],
  faq: [
    {
      question: "Is the Posteady MCP server official?",
      answer:
        "Yes. Posteady runs the MCP server at www.posteady.com/api/mcp and documents it on www.posteady.com/docs. The server is also in the official MCP Registry as com.posteady/posteady.",
    },
    {
      question: "How do I connect Posteady?",
      answer:
        "Sign in to your Posteady account through the browser and allow the access. The connection uses OAuth 2.1 with one scope, posteady:full. OpenBot keeps the tokens in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does the Posteady MCP server cost anything?",
      answer:
        "MCP needs the Scheduler plan or a higher plan, or the free trial. On the Scheduler plan, the analytics, comment, direct message, mention, saved reply and UGC tools are not available. They start on the Creator plan.",
    },
    {
      question: "Can an agent publish without asking?",
      answer:
        "The publish_post tool can publish a post immediately. Whether the agent asks first depends on its permission mode in OpenBot, so review each post before you approve it. Posteady also checks the workspace role and permissions of the user at each call.",
    },
    {
      question: "How do I disconnect Posteady?",
      answer:
        "Select Sign out on the Posteady server in OpenBot. In Posteady, you can also revoke the connection in Settings, under AI agent connections.",
    },
    {
      question: "What data does Posteady get?",
      answer:
        "Posteady gets the requests that the agent sends: the text and media of your posts and the questions about your accounts. Posteady stores your posts, your media and the data of your connected social accounts. Your OpenBot workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Posteady: Get started with MCP", url: "https://www.posteady.com/docs/en/mcp/overview" },
    { label: "Posteady: Available tools", url: "https://www.posteady.com/docs/en/mcp/capabilities" },
    { label: "Posteady: MCP authentication", url: "https://www.posteady.com/docs/en/mcp/authentication" },
    { label: "Posteady: Pricing", url: "https://www.posteady.com/pricing" },
    { label: "Posteady: Privacy policy", url: "https://www.posteady.com/privacy-policy" },
  ],
  checkedAt: "2026-12-10",
};
