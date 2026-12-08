import type { PluginGuide } from "./plugin-guide";

export const KOLBO_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Generate images and video",
      text: "The generate_image and generate_video tools make images and video from text. The generate_video_from_image tool animates a still, and generate_image_edit changes an image that you have. The list_models tool shows the models you can choose.",
    },
    {
      title: "Make music, speech and sound",
      text: "The generate_music, generate_speech and generate_sound tools make songs, voiceovers and sound effects. The transcribe_audio tool turns a recording into text and subtitles.",
    },
    {
      title: "Keep a character or product consistent",
      text: "A Visual DNA holds the reference images of a person, product or place. The list_visual_dnas and create_visual_dna tools read and make them, and a generation can use one or more.",
    },
    {
      title: "Check credits and find your media",
      text: "The check_credits tool reads your balance before a large job. The list_projects and list_media tools find your projects and earlier results.",
    },
  ],
  faq: [
    {
      question: "Is the Kolbo MCP server official?",
      answer: "Yes. Kolbo.AI runs the MCP server at api.kolbo.ai/mcp and describes it on kolbo.ai/kolbo-mcp.",
    },
    {
      question: "How do I connect Kolbo?",
      answer:
        "Sign in to your Kolbo account through the browser and allow access. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does it cost anything?",
      answer:
        "The connection needs a Kolbo account with a paid plan or purchased credits. Every generation uses credits of that account, and the price depends on the model and the settings. Check your balance before a large job.",
    },
    {
      question: "What does Kolbo receive?",
      answer:
        "Kolbo gets the prompts and the images, video and audio that the agent sends to it, and stores the results in your Kolbo media library. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Kolbo: Kolbo MCP", url: "https://kolbo.ai/kolbo-mcp" },
    { label: "Kolbo: Developer documentation", url: "https://docs.kolbo.ai/developer-api" },
    { label: "Kolbo: Plans", url: "https://app.kolbo.ai/pricing" },
    { label: "Kolbo: Privacy policy", url: "https://kolbo.ai/privacy-policy" },
  ],
  checkedAt: "2026-12-08",
};
