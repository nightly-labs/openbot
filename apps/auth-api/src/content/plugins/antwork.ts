import type { PluginGuide } from "./plugin-guide";

export const ANTWORK_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "See your workspaces and accounts",
      text: "The list_workspaces tool lists your Antwork workspaces, and list_social_accounts lists the social media accounts connected to one of them. When no account is connected yet, get_connection_urls gives the links to connect one.",
    },
    {
      title: "Draft in each account's voice",
      text: "The get_post_context tool reads an account's recent posts and its best performers, so a draft sounds like that account. The create_post tool saves a draft for one account, or one idea as drafts for several accounts, each with its own text. The update_post tool changes a draft.",
    },
    {
      title: "Schedule and publish",
      text: "The schedule_post tool schedules a draft for a date and time, and publish_post publishes it now or retries a post that failed. The list_posts tool lists drafts, scheduled, published and failed posts, and delete_post removes a post from Antwork.",
    },
    {
      title: "Add media",
      text: "The add_media tool puts an image, video or PDF into your media library from a link or an upload and can add it to posts, attach_media sets the exact media of a post, and list_media lists the files that are there.",
    },
    {
      title: "Read performance and reply",
      text: "The get_performance tool gives the numbers of the posts Antwork published, and fetch_platform_posts reads an account's recent posts straight from the network, including ones made there directly. The reply_to_comment tool answers a comment on one of your posts on X, Mastodon, Bluesky, Instagram and LinkedIn company pages.",
    },
    {
      title: "Routines",
      text: "The manage_routine tool creates and changes routines that run on a schedule, such as two LinkedIn posts a week kept as drafts for you to approve.",
    },
  ],
  faq: [
    {
      question: "Is the Antwork MCP server official?",
      answer:
        "Yes. Antwork runs the MCP server at api.antwork.io/mcp and documents it on antwork.io/docs/mcp. It is also in the official MCP registry as io.antwork/social.",
    },
    {
      question: "How do I connect Antwork?",
      answer:
        "Sign in to your Antwork account through the browser. A first sign-in creates a free account. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does Antwork cost anything?",
      answer:
        "Antwork has a free plan for 2 social accounts and 10 posts a month, and paid plans raise the limits on accounts and posts. The pricing page lists the plans.",
    },
    {
      question: "Can an agent publish without asking?",
      answer:
        "The publish_post tool publishes a post immediately, and reply_to_comment sends a reply at once. Whether the agent asks first depends on its permission mode in OpenBot, so review each post and reply before you approve it. A workspace can also require approval in Antwork for every post.",
    },
    {
      question: "What data does Antwork get?",
      answer:
        "Antwork gets the requests that the agent sends: the text and media of your posts, your replies, and the questions about your accounts. Antwork stores your drafts, posts and media. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Antwork: MCP server documentation", url: "https://antwork.io/docs/mcp" },
    { label: "Antwork: Pricing", url: "https://antwork.io/pricing" },
    { label: "Antwork: Privacy policy", url: "https://antwork.io/privacy" },
    { label: "Antwork: Terms", url: "https://antwork.io/terms" },
  ],
  checkedAt: "2026-12-09",
};
