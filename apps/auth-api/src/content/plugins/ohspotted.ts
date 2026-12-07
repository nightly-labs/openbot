import type { PluginGuide } from "./plugin-guide";

export const OHSPOTTED_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Build a list of accounts",
      text: "The add_target tool adds the public LinkedIn page of a company, or a single job post, to your list. The first look takes the starting picture; signals are the changes found after it. The list_targets tool shows the list with each page's state and latest signal, and tells whether a page is already on it. The remove_target tool takes a page off the list.",
    },
    {
      title: "Spot hiring signals",
      text: "On a company page, OhSpotted reports new and closed job openings and a real change in the team size the page shows. A burst of openings in one team stands out because every signal keeps its date. On a job post, it reports when the post closes or changes status.",
    },
    {
      title: "Prepare account reviews",
      text: "The get_signals tool returns the signals found on every page of the list, newest first, and list_target_signals the signals of one page; get_target returns one page with its latest signal. The mark_signals_seen tool marks everything read so far as seen.",
    },
    {
      title: "Pause or mute a page",
      text: "The update_target tool pauses a page, which is then not read and costs nothing, or mutes it, which keeps its signals out of the daily email.",
    },
    {
      title: "Your plan",
      text: "The get_usage tool shows the plan, the credits left, how many pages are followed and how many the plan allows.",
    },
  ],
  faq: [
    {
      question: "Is the OhSpotted MCP server official?",
      answer:
        "Yes. OhSpotted runs the MCP server on its own site and documents it on its MCP page. Its source is the ohspotted-mcp repository in OhSpotted's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect OhSpotted?",
      answer:
        "Sign in to your OhSpotted account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does OhSpotted cost anything?",
      answer:
        "The free plan gives 120 credits a month for up to 2 pages and needs no credit card. A daily look costs 3 credits for a company page and 1 for a job post, and a look that fails costs nothing. The Spotter plan is $59 a month before tax, with 3,000 credits a month and up to 200 pages, and credit packs start at $15 for 500 credits. The get_usage tool shows the plan and the credits left.",
    },
    {
      question: "What data does OhSpotted get?",
      answer:
        "OhSpotted gets the requests that the agent sends: the LinkedIn addresses to follow and your page settings. It reads only public LinkedIn pages, connects to no LinkedIn account and keeps your list with the signals found on it. A company or a person can ask OhSpotted to remove a page on its opt-out page, and the page is then never read again. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
    {
      question: "Is OhSpotted part of LinkedIn?",
      answer:
        "No. OhSpotted is an independent service that reads public LinkedIn pages. It is not affiliated with or endorsed by LinkedIn.",
    },
  ],
  sources: [
    { label: "OhSpotted: MCP server", url: "https://www.ohspotted.com/mcp" },
    { label: "OhSpotted MCP server repository", url: "https://github.com/ohspotted/ohspotted-mcp" },
    { label: "OhSpotted: Pricing", url: "https://www.ohspotted.com/pricing" },
    { label: "OhSpotted: LinkedIn hiring signals", url: "https://www.ohspotted.com/linkedin-hiring-signals" },
    { label: "OhSpotted: Remove a page", url: "https://www.ohspotted.com/opt-out" },
    { label: "OhSpotted: Privacy policy", url: "https://www.ohspotted.com/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
