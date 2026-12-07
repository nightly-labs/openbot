import type { PluginGuide } from "./plugin-guide";

export const CAPTUREKIT_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Screenshots and PDFs",
      text: "The capture tool opens a web page in CaptureKit's browser and returns it as a PNG, JPEG or WebP image, or as a PDF. Use it for previews, visual checks after a release, reports and archives of a page.",
    },
    {
      title: "Read the content of a page",
      text: "The content tool returns the content of a page as HTML or Markdown, with its metadata and its links, in one request. The agent can then summarize the page, compare two versions or put the links in a table.",
    },
    {
      title: "Fetch raw HTML",
      text: "The website_crawler tool fetches the HTML of a page without rendering it. It is faster than a screenshot when the agent only needs the markup, for example to check the meta tags or the links of a page.",
    },
    {
      title: "Watch your credits",
      text: "The usage tool shows the usage and the credits that remain on your CaptureKit account.",
    },
  ],
  faq: [
    {
      question: "Is the CaptureKit MCP server official?",
      answer:
        "Yes. CaptureKit runs the MCP server at mcp.capturekit.dev and documents it in the CaptureKit docs. Its source is the capturekit-mcp repository in CaptureKit's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect CaptureKit?",
      answer:
        "Sign in to your CaptureKit account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does CaptureKit cost anything?",
      answer:
        "CaptureKit has a free plan with 100 credits and no credit card. Paid plans include more credits. Each tool that calls the API uses credits, and the usage tool tells the agent how many remain.",
    },
    {
      question: "What data does CaptureKit get?",
      answer:
        "CaptureKit gets the requests that the agent sends: the addresses of the pages and the capture options. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "CaptureKit: Model Context Protocol", url: "https://docs.capturekit.dev/mcp" },
    { label: "CaptureKit MCP server repository", url: "https://github.com/capturekitdev/capturekit-mcp" },
    { label: "CaptureKit: Pricing", url: "https://www.capturekit.dev/pricing" },
    { label: "CaptureKit: Privacy policy", url: "https://www.capturekit.dev/privacy" },
  ],
  checkedAt: "2026-12-07",
};
