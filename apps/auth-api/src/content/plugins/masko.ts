import type { PluginGuide } from "./plugin-guide";

export const MASKO_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Create a mascot",
      text: "The agent creates a mascot from a description or a picture, then makes poses with a transparent background and backgrounds to put it on.",
    },
    {
      title: "Animate it, with sound and a voice",
      text: "The agent animates the mascot (waving, jumping, thinking), adds sound, picks a voice and makes talking clips. Files export as video, GIF or Lottie.",
    },
    {
      title: "Make it react in your app",
      text: "The agent builds a canvas: the mascot's states and the moves between them, released with a link and the code that plays it in a website or an iPhone, Android, Mac, React Native or Flutter app.",
    },
  ],
  faq: [
    {
      question: "Is the Masko MCP server official?",
      answer:
        "Yes. Masko hosts it at masko.ai/api/mcp. It is the same server listed in the official MCP Registry as io.github.masko-ai/masko.",
    },
    {
      question: "Does the Masko plugin need an API key?",
      answer:
        "No. You sign in to your own Masko account in the browser and choose the workspace whose credits the agent uses. OpenBot keeps the tokens in encrypted storage and adds the Authorization header.",
    },
    {
      question: "Does it cost anything?",
      answer:
        "Installing the plugin is free. Reading your mascots, files and balance is free. Pictures, animations, voices and talking clips spend Masko credits of your account, and every paid tool states its price before it runs.",
    },
    {
      question: "What does Masko receive?",
      answer:
        "Masko gets the prompts and pictures that the agent sends to it, and stores the mascots and files it makes in your Masko workspace. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Masko: Connect AI apps with MCP", url: "https://masko.ai/docs/mcp" },
    { label: "Masko: Credits and prices", url: "https://masko.ai/docs/credits" },
  ],
  checkedAt: "2026-12-03",
};
