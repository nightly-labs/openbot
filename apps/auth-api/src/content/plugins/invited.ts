import type { PluginGuide } from "./plugin-guide";

export const INVITED_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Start from what you shared",
      text: "The get_identity tool returns every fragment that you shared with the connection, each with its type, label, section and answer, and the time when the sharing ends. The private_fragments tool returns the same fragments, and can return only some types. All four tools only read.",
    },
    {
      title: "Find one fact",
      text: "The search_fragments tool returns up to 20 shared fragments that match a few keywords, best match first. The get_fragments tool returns the shared fragments of the types that you name, such as skill or dietaryPreferences.",
    },
    {
      title: "Write a CV or a bio",
      text: "The agent reads your skills, roles and links from your profile, so it can write a CV, a cover letter or a short bio without the same questions each time.",
    },
    {
      title: "Plan meals, workouts and outfits",
      text: "The agent reads the fragments for the task: your diet for a meal plan, or your sizes and style for outfit ideas. Health fragments, such as allergies, are shared only when you tick Health too.",
    },
  ],
  faq: [
    {
      question: "Is the Invited MCP server official?",
      answer:
        "Yes. Invited Labs runs the MCP server at invited.you/mcp. The invited-mcp repository in the invited-labs GitHub organization describes it, under the MIT license. The code of the server is not in that repository. The official MCP Registry lists it as you.invited/invited.",
    },
    {
      question: "How do I connect Invited?",
      answer:
        "Select Sign in, then log in to your Invited account in the browser. Invited asks you to choose which parts of your profile the agent can read, and for how long. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "How do I share more, or stop sharing?",
      answer:
        "Change it in Invited: in Activity, on the Assistants tab, choose the assistant and then Change sharing. Disconnect, in Connections, stops the assistant from reading your profile. A fact that you did not share is not in the answer, and each answer includes the steps to share more.",
    },
    {
      question: "Does Invited cost anything?",
      answer:
        "Yes. Invited has one plan: $9.99 a month or $99.99 a year, with tax added at checkout. It also has prices in pounds and euros. There is no free plan. The plan includes every assistant that you connect.",
    },
    {
      question: "What data does Invited get?",
      answer:
        "Invited gets the requests that the agent sends, such as the keywords of a search. It returns only the fragments that you shared with that connection. Invited keeps a log of each read, with the words that an assistant searched for, and shows the reads in Insights. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
    {
      question: "Is there a limit on calls?",
      answer:
        "Yes. The server takes 60 calls a minute for each connection and each account, and 1,200 calls a day for each account. Over a limit, it answers 429 with a Retry-After header.",
    },
  ],
  sources: [
    { label: "Invited", url: "https://invited.you" },
    { label: "Invited MCP server repository", url: "https://github.com/invited-labs/invited-mcp" },
    { label: "Invited: Pricing", url: "https://invited.you/pricing" },
    { label: "Invited: Privacy policy", url: "https://invited.you/legal/privacy" },
  ],
  checkedAt: "2026-12-08",
};
