import { OPENBOT_LINKS } from "../../lib/landing-links";
import { type Comparison, OPENBOT_TEXT } from "./comparison";

const GROK_BOT_DOCS = "https://docs.x.ai/grok-bot";

export const GROK_BOT_COMPARISON: Comparison = {
  rival: { name: "Grok Bot", mark: "grok-bot" },
  answer:
    "Choose OpenBot to run agents on a computer or server you choose and connect providers such as ChatGPT, Claude, Gemini or Grok. Choose Grok Bot if you want managed cloud computers for Bots and the usage included in an eligible X Subscription.",
  chooseOpenBot: [
    "You already pay for ChatGPT, Claude, Gemini, Grok, Cursor, Cline or Muse Code, or you run your own model.",
    "Your files and chats must stay on your own computer.",
    "You want to reach your agents from your phone while they work on your own computer or server.",
    "You want a free download for noncommercial use.",
    "You want to read the source code.",
  ],
  rivalPlans:
    "Grok Bot picks a model for each task. It is included with X Subscription Premium, Super and Ultra. Eligible existing paid Cursor and SuperGrok subscriptions continue to work.",
  chooseRival: [
    "You do not want to keep a computer on for your agents.",
    "You have an eligible X Subscription, paid Cursor plan or SuperGrok subscription.",
    "You want an iPad app.",
  ],
  rows: [
    {
      icon: "cpu",
      topic: "Models and plans",
      openbot: OPENBOT_TEXT.models,
      rival: "Grok Bot picks a model for each task.",
      better: "openbot",
    },
    {
      icon: "laptop",
      topic: "Where agents work",
      openbot: "On the computer that runs OpenBot.",
      rival:
        "On a cloud computer that Cursor hosts, in the United States. With approval, it can also run tasks on your own computer.",
      better: "openbot",
    },
    {
      icon: "cloud",
      topic: "When your computer is off",
      openbot: OPENBOT_TEXT.offline,
      rival: "Cloud work continues when you close the app or your laptop. You keep no computer on.",
    },
    {
      icon: "phone",
      topic: "Remote access",
      openbot: OPENBOT_TEXT.remote,
      rival: "The apps connect to the cloud computer that Cursor hosts, where your Bots and their files are.",
      better: "openbot",
    },
    {
      icon: "refresh",
      topic: "Backup models",
      openbot: OPENBOT_TEXT.backupModels,
      rival:
        "Grok Bot picks the model. Usage draws from the plan's shared allowance. The X Subscription offers additional usage credits.",
      better: "openbot",
    },
    {
      icon: "key",
      topic: "Logins and payments",
      openbot: OPENBOT_TEXT.logins,
      rival:
        "Grok Bot can use saved logins and cards from Vault, supported password managers such as 1Password, and Secure Forms. Personal Vault entries are not available to Team Bots.",
      better: "openbot",
    },
    {
      icon: "mic",
      topic: "Voice",
      openbot: OPENBOT_TEXT.voice,
      rival:
        "Dictate messages, or start a live voice chat on desktop and mobile. A Bot can reply with a voice memo. xAI does not say where it processes speech.",
    },
    {
      icon: "contact",
      topic: "Chat apps",
      openbot: OPENBOT_TEXT.chatApps,
      rival:
        "Team Bots work in Slack and Microsoft Teams. You can also talk to your Bots in X Chat or tag @bot on X. WhatsApp Business is listed as a connector.",
    },
    {
      icon: "users",
      topic: "Teams",
      openbot:
        "One computer runs a team host and coworkers join it. Agents give work to each other in shared channels. Roles set which agents each member can view, chat with or manage.",
      rival:
        "Group chats with two to six Bots, and messages from Bot to Bot. On the Teams plan, every member gets Bots.",
    },
    {
      icon: "lock",
      topic: "Your data",
      openbot: OPENBOT_TEXT.privacy,
      rival: "Needs cloud data storage. With Privacy Mode on, customer data is not used for training.",
      better: "openbot",
    },
    {
      icon: "tag",
      topic: "Price and account",
      openbot:
        "Free for noncommercial use; commercial use needs a license. Your agents use the plans you already pay for.",
      rival:
        "Included with X Subscription Premium ($30 a month), Super ($100) and Ultra ($200). Eligible existing paid Cursor and SuperGrok plans still work.",
      better: "openbot",
    },
    {
      icon: "globe",
      topic: "Where you can use it",
      openbot: OPENBOT_TEXT.regions,
      rival:
        "xAI publishes no list of countries for Grok Bot. Its cloud computers run in the United States. The desktop app is in more than 20 languages.",
    },
    {
      icon: "devices",
      topic: "Apps",
      openbot: OPENBOT_TEXT.apps,
      rival: "macOS, Windows and Linux, and mobile apps for iPhone, iPad and Android.",
    },
    {
      icon: "code",
      topic: "Source code",
      openbot: "On GitHub, under the PolyForm Noncommercial License 1.0.0.",
      rival: "Not stated by xAI.",
      better: "openbot",
    },
  ],
  intro:
    "Both products give you AI agents that stay: each one has a name, a job and its own conversation, and you come back to it as the work grows. In both, agents can pass work to each other, so you do not relay every message yourself. The difference is where that work runs, and how much of it you control.",
  sections: [
    {
      title: "Models and the plans you pay for",
      openbot: OPENBOT_TEXT.plansSection,
      rival:
        "Grok Bot picks the model. New subscribers can get it with X Subscription Premium, Super or Ultra. Bot activity uses the plan's shared weekly usage allowance. Existing eligible Cursor and SuperGrok plans can continue.",
      better: "openbot",
    },
    {
      title: "Where the work happens",
      openbot: OPENBOT_TEXT.workSection,
      rival:
        "Grok Bot works from a persistent cloud computer that Cursor hosts. One computer belongs to each account, and all of its Bots share it: files, browser sessions and signed-in accounts. Closing the app or your laptop does not stop cloud work.",
      better: "openbot",
    },
    {
      title: "Phones and remote access",
      openbot: OPENBOT_TEXT.phonesSection,
      rival:
        "Grok Bot has apps for iPhone, iPad and Android. Your Bots work on the cloud computer that Cursor hosts, so there is no computer of your own to keep on. Their files, browser sessions and signed-in accounts are on that cloud computer.",
      better: "openbot",
    },
    {
      title: "How agents work as a team",
      openbot:
        "In OpenBot, a lead agent can give parts of a task to other agents in a shared channel. You follow their work and step in when a decision needs you. For a team of people, one computer runs the host and the others join it; the chats and files stay on the host. Roles set which agents each member can view, chat with or manage.",
      rival:
        "Grok Bot puts two to six Bots in a group chat, and one Bot can send a message to another that it answers later. Because the Bots of an account share one computer, a login or file there is available to every Bot. On the Teams plan, every member has Bots of their own.",
    },
    {
      title: "Data and privacy",
      openbot: OPENBOT_TEXT.privacySection,
      rival:
        "Grok Bot stores data on cloud computers in the United States. xAI says customer data is not used for training when Privacy Mode is on. Connector tokens are stored separately from the Bot computer.",
      better: "openbot",
    },
  ],
  faq: [
    {
      question: "Is OpenBot an alternative to Grok Bot?",
      answer:
        "Yes, if you want your agents on your own computer. Both give you persistent AI agents that work as a team. OpenBot runs them on your computer with the provider tools you choose. Grok Bot runs them on a cloud computer that Cursor hosts.",
    },
    {
      question: "Why choose OpenBot over Grok Bot?",
      answer:
        "Your agents use the AI plans you already pay for, such as ChatGPT, Claude, Gemini or Grok, or your own model. OpenBot keeps your workspaces, chats and files on your own computer. The app is free for noncommercial use, and its source code is on GitHub. You can reach your agents from your phone too. Grok Bot is the better fit only when you do not want to keep any computer on for your agents.",
    },
    {
      question: "Can I use my ChatGPT, Claude or Gemini subscription with OpenBot?",
      answer: OPENBOT_TEXT.plansFaq,
    },
    {
      question: "Can I use my own model with OpenBot?",
      answer:
        "Yes. Through OpenCode, an agent can use any OpenAI-compatible server, also a model that runs on your own computer. You add the address of the server, and an API key if it needs one.",
    },
    {
      question: "Can OpenBot use Grok models?",
      answer:
        "Yes. OpenBot can run Grok CLI as the provider of an agent, next to Codex, Claude Code, Gemini, Cursor CLI, Cline, OpenCode, Pi and Muse Code. Grok CLI then sends that agent's requests to xAI.",
    },
    {
      question: "Does Grok Bot run on my computer?",
      answer:
        "Grok Bot works from a persistent cloud computer. Through the desktop app, it can also open files and run tasks on your own computer when the settings allow it. By default, it asks before each task.",
    },
    {
      question: "Do my chats leave my computer with OpenBot?",
      answer: OPENBOT_TEXT.privacySection,
    },
    {
      question: "Do agents keep working when my laptop is closed?",
      answer:
        "Yes, with both. With OpenBot, run it on a desktop or a server that stays on, or on a hosted OpenBot server, and connect from your laptop or phone. Only that computer must stay on. With Grok Bot, closing the app or your laptop does not stop cloud work.",
    },
    {
      question: "Does OpenBot have a mobile app?",
      answer:
        "Yes. The OpenBot apps for iPhone and Android connect to the computer that runs your agents, over an encrypted connection. That computer must stay on, and remote access needs an OpenBot account. Your chats and files stay on that computer.",
    },
    {
      question: "How much do OpenBot and Grok Bot cost?",
      answer:
        "OpenBot is free for noncommercial use, and commercial use needs a separate license. Each provider tool uses its own plan or API key. Grok Bot is included with X Subscription Premium, Super and Ultra, or with eligible existing paid Cursor and SuperGrok plans.",
    },
  ],
  sources: [
    { label: "OpenBot hosted servers", url: "https://openbot.run/guides/openbot-hosted-servers" },
    { label: "Grok Bot overview", url: `${GROK_BOT_DOCS}/overview` },
    { label: "Get started with Grok Bot", url: `${GROK_BOT_DOCS}/get-started` },
    { label: "Grok Bot computer and apps", url: `${GROK_BOT_DOCS}/computer-and-apps` },
    { label: "Grok Bot chat and collaboration", url: `${GROK_BOT_DOCS}/chat-and-collaboration` },
    { label: "Grok Bot for teams and enterprises", url: `${GROK_BOT_DOCS}/teams-and-enterprises` },
    { label: "Grok Bot settings and languages", url: `${GROK_BOT_DOCS}/settings-and-notifications` },
    { label: "Grok Bot security", url: `${GROK_BOT_DOCS}/security` },
    { label: "X Subscription plans and pricing", url: "https://docs.x.ai/x-subscription/pricing" },
    { label: "Grok Bot on mobile", url: "https://docs.x.ai/grok-bot/mobile" },
    { label: "Grok Bot Team Bots", url: "https://docs.x.ai/grok-bot/team-bots" },
    { label: "Grok Bot tag on X", url: "https://docs.x.ai/grok-bot/tag-on-x" },
    { label: "Grok Bot Vault", url: "https://docs.x.ai/grok-bot/vault" },
    { label: "Grok Bot in Microsoft Teams", url: "https://docs.x.ai/grok-bot/microsoft-teams" },
    { label: "OpenBot privacy notes", url: OPENBOT_LINKS.privacy },
    { label: "OpenBot source code", url: OPENBOT_LINKS.repository },
  ],
  checkedAt: "2026-11-29",
};
