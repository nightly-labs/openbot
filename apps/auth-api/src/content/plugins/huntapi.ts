import type { PluginGuide } from "./plugin-guide";

export const HUNTAPI_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Read the metadata first",
      text: "The media_metadata tool reads the metadata of a media URL without downloading the file. The agent can check what a link points to before it spends a credit on a download.",
    },
    {
      title: "Download audio or video",
      text: "The video_download and audio_download tools start a download and return a job ID. Use them for media that you own, that you are licensed to use, or that the platform's terms allow you to download, such as your own recordings, podcasts and webinars.",
    },
    {
      title: "Follow a download",
      text: "The jobs tool shows the status, the progress and the result of a job. The wait_for_job tool waits until the job is done, so the agent can give you the result in one step.",
    },
    {
      title: "Watch your credits",
      text: "The usage tool shows the usage and the credits that remain on your HuntAPI account.",
    },
  ],
  faq: [
    {
      question: "Is the HuntAPI MCP server official?",
      answer:
        "Yes. HuntAPI runs the MCP server at mcp.huntapi.com and documents it in the HuntAPI docs. Its source is the huntapi-mcp repository in HuntAPI's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect HuntAPI?",
      answer:
        "Sign in to your HuntAPI account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "What may I download?",
      answer:
        "Only media that you own, that you are licensed to use, or that the platform's terms allow you to download. Do not use HuntAPI to get around DRM, paywalls, logins or private content, and do not publish again what you download without the right to do so.",
    },
    {
      question: "Does HuntAPI cost anything?",
      answer:
        "The free plan has 10 credits and needs no credit card. Paid plans are monthly. One video costs one credit, whatever its length or size, and the usage tool tells the agent how many credits remain.",
    },
    {
      question: "What data does HuntAPI get?",
      answer:
        "HuntAPI gets the requests that the agent sends: the media URLs and the download options. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "HuntAPI: Model Context Protocol", url: "https://docs.huntapi.com/mcp" },
    { label: "HuntAPI MCP server repository", url: "https://github.com/huntapi/huntapi-mcp" },
    { label: "HuntAPI: Pricing", url: "https://www.huntapi.com/pricing" },
    { label: "HuntAPI: Privacy policy", url: "https://www.huntapi.com/privacy" },
  ],
  checkedAt: "2026-12-07",
};
