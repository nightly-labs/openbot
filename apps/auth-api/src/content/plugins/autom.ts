import type { PluginGuide } from "./plugin-guide";

export const AUTOM_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Search the web",
      text: "The google_search tool returns the organic results of a Google search, with the title, link and snippet of each result, page by page. The google_search_light tool is a faster and cheaper search that returns only the organic results. The bing_search, brave_search, duckduckgo_search and yahoo_search tools search the other engines, and the search tool tries one engine after another until it gets results.",
    },
    {
      title: "News, images and videos",
      text: "The google_news tool finds recent articles about a subject. The google_images, google_videos, brave_images and brave_videos tools return image and video results with their sources, so the agent can collect references for a report.",
    },
    {
      title: "Places, products and jobs",
      text: "The google_maps tool returns places with their address, website and phone number. The google_shopping tool returns product offers with prices, ratings and merchants. The google_jobs tool returns job listings with the title, company and location.",
    },
    {
      title: "AI Mode and autocomplete",
      text: "The google_search_ai tool asks Google AI Mode and returns its answer with the references. The google_search_autocomplete tool returns the suggestions that Google shows for a query, which helps with keyword research.",
    },
    {
      title: "Search from another country",
      text: "The finder_google_countries, finder_google_languages and finder_google_locations tools look up the codes that a search takes, so the agent can compare the results of one query in two countries or two cities. These three tools are free.",
    },
  ],
  faq: [
    {
      question: "Is the Autom MCP server official?",
      answer:
        "Yes. Autom runs the MCP server at mcp.autom.dev and documents it in the Autom docs. Its source is the autom-mcp repository in Autom's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect Autom?",
      answer:
        "Sign in to your Autom account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does Autom cost anything?",
      answer:
        "A new account gets 1,000 free requests, with no credit card. After that, you buy credits in packs, and one request costs one credit on every engine. Only successful requests use credits. The usage tool tells the agent how many credits remain.",
    },
    {
      question: "What data does Autom get?",
      answer:
        "Autom gets the requests that the agent sends: the search queries and their country, language and location. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "Autom: Model Context Protocol", url: "https://docs.autom.dev/mcp" },
    { label: "Autom MCP server repository", url: "https://github.com/automdev/autom-mcp" },
    { label: "Autom: Pricing", url: "https://www.autom.dev/pricing" },
    { label: "Autom: Privacy policy", url: "https://www.autom.dev/privacy" },
  ],
  checkedAt: "2026-12-07",
};
