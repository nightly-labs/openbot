import type { PluginGuide } from "./plugin-guide";

export const CAPACITIES_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Search and read a space",
      text: "The capacities-search tool finds objects by title, and by meaning when AI search is available for the space. The capacities-fetch tool reads one object by its ID or URL, or a daily note by date, and returns its properties, tags, collections, blocks and revision. The capacities-list-objects, capacities-list-links and capacities-list-tags tools list objects by type, collection, tag or date range, inspect backlinks and outgoing links, and find tags.",
    },
    {
      title: "Inspect object types and templates",
      text: "The capacities-list-object-types tool lists the object types and collections in the connected space. Before creating or editing typed objects, the capacities-get-object-type tool reads the property definitions, allowed label options and templates of one object type.",
    },
    {
      title: "Create and update objects",
      text: "The capacities-create-objects tool creates up to 20 objects of one type with properties, Markdown content and an optional template. The capacities-update-object tool updates properties, replaces text, or inserts, updates and deletes blocks by ID, and checks ifRevision so an agent does not overwrite concurrent edits.",
    },
    {
      title: "Capture to daily notes, upload files and trash objects",
      text: "The capacities-save-to-daily-note tool appends Markdown to today's daily note or a named date. The capacities-upload-file tool saves an image, PDF, audio file or web page from a public URL as an object and can embed it in a note. The capacities-delete-object tool moves an object to the trash, where you can restore it in Capacities for 30 days.",
    },
  ],
  faq: [
    {
      question: "Is the Capacities MCP server official?",
      answer:
        "Yes. Capacities hosts the remote MCP server at api.capacities.io/mcp over Streamable HTTP and documents its tools, limits and OAuth 2.1 flow at docs.capacities.io/developer/model-context-protocol.",
    },
    {
      question: "How do I connect Capacities?",
      answer:
        "Sign in to your Capacities account in the browser, select one space, and approve the permissions. OpenBot signs in itself with OAuth 2.1 PKCE, keeps the tokens in encrypted storage, and adds the Authorization header. The plugin catalog holds no secret.",
    },
    {
      question: "Which Capacities plan do I need?",
      answer:
        "The Capacities MCP server needs a Capacities Pro plan. Object creation and file uploads also share a quota of 10,000 created objects with the Capacities API, which grows by 500 objects each month.",
    },
    {
      question: "Can I connect more than one space?",
      answer:
        "Each Capacities MCP connection works on the one space that you select at sign-in. You can move that connection to another space in Capacities under Settings > AI Assistant > AI Chat Connectors, or add another account in OpenBot for a second space.",
    },
    {
      question: "What data does Capacities get?",
      answer:
        "Capacities gets the tool requests that the agent sends for your connected space. Your OpenBot workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    {
      label: "Capacities: Model Context Protocol",
      url: "https://docs.capacities.io/developer/model-context-protocol",
    },
    { label: "Capacities: API reference", url: "https://docs.capacities.io/developer/api" },
    { label: "Capacities: Pricing", url: "https://capacities.io/pricing" },
    { label: "Capacities: Privacy policy", url: "https://capacities.io/privacy-policy" },
  ],
  checkedAt: "2026-12-07",
};
