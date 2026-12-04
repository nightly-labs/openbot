import type { PluginGuide } from "./plugin-guide";

export const JUICER_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Schedule and publish posts",
      text: "The list_publishing_channels tool lists the social media channels that are connected to your Juicer account. The create_publishing_post tool schedules a post for a date or publishes it now. The list_publishing_posts tool shows what is scheduled, published or failed, and reschedule_publishing_post and retry_publishing_post move or send a post again.",
    },
    {
      title: "Build a social feed for your website",
      text: "The create_feed and create_source tools make a feed from your social accounts or a hashtag. The get_feed_embed tool returns the embed code for your website, and list_feeds and list_sources show what you have.",
    },
    {
      title: "Moderate a feed",
      text: "The list_feed_posts tool lists the posts in a feed. The approve_post, reject_post and pin_post tools decide what shows on your website, and delete_post removes a post from the feed.",
    },
    {
      title: "Read results",
      text: "The get_feed_analytics tool reports how a feed performed, and get_publishing_post_analytics reports on a published post.",
    },
    {
      title: "See what people post about a topic",
      text: "The get_data_posts and get_data_profiles tools look up public posts and profiles for a keyword, hashtag or handle. Each call spends Juicer credits.",
    },
  ],
  faq: [
    {
      question: "Is the Juicer MCP server official?",
      answer:
        "Yes. Juicer runs the MCP server at api.juicer.io/mcp and documents it on developers.juicer.io. This listing was sent by Juicer.",
    },
    {
      question: "How do I connect Juicer?",
      answer:
        "Sign in to your Juicer account through the browser. OpenBot keeps the token in encrypted storage. Signing in creates a named API key on your Juicer account, which you can revoke in the Juicer API dashboard. You can also type an API key from that dashboard in the connect dialog. OpenBot sends it as a bearer token in the Authorization header. The plugin catalog holds no secret.",
    },
    {
      question: "Does the Juicer MCP server cost anything?",
      answer:
        "You need a Juicer account, and every action runs with the limits of your plan. The free Sandbox plan of the Juicer API has 30 one-time credits, and paid API plans start at $59 a month. Lookups of public posts and profiles spend credits, and each connected publishing channel is billed monthly on your plan.",
    },
    {
      question: "Can an agent publish without asking?",
      answer:
        "The create_publishing_post tool can publish a post immediately, and a published post is public. Whether the agent asks first depends on its permission mode in OpenBot, so review each post before you approve it.",
    },
    {
      question: "What can the agent change in my Juicer account?",
      answer:
        "The agent acts with the role of your Juicer user. It can create, change and delete feeds, sources and scheduled posts. With an owner or manager account, it can also create and delete users and webhooks. Juicer marks each tool as read-only or destructive.",
    },
    {
      question: "What data does Juicer get?",
      answer:
        "Juicer gets the requests that the agent sends: the text and media of your posts, and the questions about your feeds, channels and lookups. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Juicer: MCP server", url: "https://developers.juicer.io/mcp-server" },
    { label: "Juicer: Connect an MCP client", url: "https://developers.juicer.io/mcp-connect" },
    { label: "Juicer: MCP tools", url: "https://developers.juicer.io/mcp-tools" },
    { label: "Juicer: Authentication", url: "https://developers.juicer.io/authentication" },
    { label: "Juicer: API pricing", url: "https://www.juicer.io/api/pricing" },
    { label: "Juicer: Privacy policy", url: "https://www.juicer.io/privacy" },
  ],
  checkedAt: "2026-12-04",
};
