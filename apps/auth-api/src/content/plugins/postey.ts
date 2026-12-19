import type { PluginGuide } from "./plugin-guide";

// Every statement about Postey here is taken from postey.ai and the MCP server's own metadata. Each
// page used is in `sources`. Check the sources again, and move `checkedAt`, whenever this file changes.

export const POSTEY_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "See your accounts",
      text: "The get_accounts tool lists the social accounts that are connected to Postey, on Instagram, LinkedIn, X, TikTok, YouTube, Threads, Bluesky, Facebook and Pinterest. The connect_account tool gives a link that you open in your browser to connect or reconnect an account.",
    },
    {
      title: "Draft, schedule and publish posts",
      text: "The create_post tool makes a draft with its own caption for each network, and validate_post_content checks it against the limits of each network. The schedule_post tool schedules a draft and publish_draft publishes it now. The get_schedule and get_posts tools list scheduled and published posts, and unschedule_post cancels a scheduled post.",
    },
    {
      title: "Add media and repurpose videos",
      text: "The upload_media and create_upload_link tools add images and videos to a post. The convert_post_content tool rewrites a post for another network, so one video or post becomes posts for several networks.",
    },
    {
      title: "Comments and auto DMs",
      text: "The comment_automation tool sets up a rule that sends a DM and a public reply to people who comment on an Instagram or X post, and get_automations lists the rules. The get_platform_comments tool reads the comments on your posts, and reply_comment answers one.",
    },
    {
      title: "Sell from a Store page",
      text: "The create_store and create_store_item tools set up a Store page that sells digital products and bookings, and publish_store makes it live. The get_store_orders, get_store_bookings and get_store_earnings tools read orders, bookings and earnings. Payout setup opens in your browser.",
    },
    {
      title: "Analytics and teams",
      text: "The get_analytics tool gives the numbers of your posts, and get_store_analytics the views, sales and revenue of your Store. The get_teams and get_team_info tools list your teams and their members.",
    },
  ],
  faq: [
    {
      question: "Is the Postey MCP server official?",
      answer: "Yes. Postey runs the MCP server at mcp.postey.ai/mcp and documents the setup on postey.ai/mcp.",
    },
    {
      question: "How do I connect Postey?",
      answer:
        "Sign in to your Postey account through the browser. OpenBot keeps the token in encrypted storage. You can also type an MCP key from Settings › AI & Agents › Advanced in Postey in the connect dialog. OpenBot sends it in the X-API-Key header. The plugin catalog holds no secret.",
    },
    {
      question: "Does Postey cost anything?",
      answer:
        "Postey has a free plan, but it does not connect to AI apps. Connecting an agent needs a paid plan or the 7-day trial. The pricing page lists the plans.",
    },
    {
      question: "Can an agent publish without asking?",
      answer:
        "Postey keeps posts as drafts and tells agents to wait for your approval. The publish_draft and schedule_post tools can still publish or schedule a post, and reply_comment answers a comment at once. Whether the agent asks first depends on its permission mode in OpenBot, so review each post and reply before you approve it.",
    },
    {
      question: "What data does Postey get?",
      answer:
        "Postey gets the requests that the agent sends: the text and media of your posts, your replies, your Store items and the questions about your accounts. Postey stores your posts, media and Store. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Postey: MCP server", url: "https://postey.ai/mcp" },
    { label: "Postey: Connection metadata", url: "https://srvr.postey.ai/connect" },
    { label: "Postey: Agent skills", url: "https://github.com/posteyai/skills" },
    { label: "Postey: Plans", url: "https://postey.ai/pricing" },
    { label: "Postey: Privacy policy", url: "https://postey.ai/policies/privacy" },
  ],
  checkedAt: "2026-12-18",
};
