import type { PluginGuide } from "./plugin-guide";

export const BLITZREELS_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Clip long videos",
      text: "The clips_create tool makes a batch of captioned vertical clips from a video in your library or a video link you provide. The clips_status_get and clips_get tools show the progress and the finished clips, and clips_export renders one clip as an MP4.",
    },
    {
      title: "Edit projects and captions",
      text: "The projects_list and editor_snapshot_get tools read your projects and their timelines. The editor tools move, trim and remove timeline items and add titles, and captions_words_correct fixes caption words without changing their timing. Edits check the project revision and preview first by default.",
    },
    {
      title: "Generate media",
      text: "The generation_image_create, generation_video_create and generation_voiceover_create tools queue AI images, videos and voiceovers into your media library. The generation_options_list tool shows the models and credit costs first, and generation_jobs_get shows the result.",
    },
    {
      title: "Build carousels and export",
      text: "The carousels_board_generate tool writes and designs a carousel from a prompt, and carousels_board_edit changes its slides. The exports_start tool renders a video or carousel, and exports_wait returns its download link.",
    },
  ],
  faq: [
    {
      question: "Is the BlitzReels MCP server official?",
      answer:
        "Yes. BlitzReels runs the MCP server at www.blitzreels.com/api/mcp and documents it at blitzreels.com/mcp. It is listed in the Official MCP Registry as com.blitzreels/blitzreels.",
    },
    {
      question: "How do I connect BlitzReels?",
      answer:
        "Sign in to your BlitzReels account through the browser. The server supports OAuth 2.1 with dynamic client registration and PKCE, so OpenBot registers itself and keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does BlitzReels cost anything?",
      answer:
        "Clipping, exports and AI generation use credits from your BlitzReels plan. BlitzReels has a free plan, and paid plans start at $29 a month.",
    },
    {
      question: "Can an agent spend credits or publish without asking?",
      answer:
        "Tools that spend credits say so in their description, and edit tools preview by default. Whether the agent asks first depends on its permission mode in OpenBot, so review paid steps before you approve them.",
    },
    {
      question: "What data does BlitzReels get?",
      answer:
        "BlitzReels gets the requests that the agent sends: video links, prompts, caption text and edit instructions. It stores your media, projects and exports in your workspace. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "BlitzReels: MCP server", url: "https://www.blitzreels.com/mcp" },
    { label: "BlitzReels: API docs", url: "https://www.blitzreels.com/api-docs" },
    { label: "BlitzReels: Pricing", url: "https://www.blitzreels.com/pricing" },
    { label: "BlitzReels: Privacy policy", url: "https://www.blitzreels.com/privacy" },
    {
      label: "Official MCP Registry: com.blitzreels/blitzreels",
      url: "https://registry.modelcontextprotocol.io/v0/servers?search=com.blitzreels/blitzreels",
    },
  ],
  checkedAt: "2026-12-03",
};
