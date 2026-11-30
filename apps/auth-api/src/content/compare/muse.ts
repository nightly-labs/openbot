import { OPENBOT_LINKS } from "../../lib/landing-links";
import { type Comparison, OPENBOT_TEXT } from "./comparison";

export const MUSE_COMPARISON: Comparison = {
  rival: { name: "Muse", mark: "muse" },
  answer:
    "For most people who want agents for their work, OpenBot is the better choice: your agents use the AI plans you already pay for, such as ChatGPT, Claude, Gemini or Grok, or your own model. They run on your own computer, and the app is free for noncommercial use. Choose Muse if you want one personal assistant from Meta that runs on Meta's cloud and helps with email and purchases.",
  chooseOpenBot: [
    "You already pay for ChatGPT, Claude, Gemini, Grok, Cursor, Cline or Muse Code, or you run your own model.",
    "Your files and chats must stay on your own computer, not on Meta's cloud.",
    "You want a team of agents that give work to each other, not one assistant.",
    "Muse has yet to launch where you live, or you want a desktop app for Windows or Linux.",
    "You want to use the app for free for noncommercial work and read its source code.",
  ],
  rivalPlans:
    "Meta uses its own models for Muse, including variants tuned for specific tasks. Muse is free with a weekly limit, with paid plans for higher limits.",
  chooseRival: [
    "You want a personal assistant for email and purchases, and no computer to keep on.",
    "You want to talk to it in WhatsApp, and later through Meta's AI glasses.",
    "You pay for no AI plan now and want to start free.",
  ],
  rows: [
    {
      icon: "cpu",
      topic: "Models and plans",
      openbot: OPENBOT_TEXT.models,
      rival:
        "Meta's own models, including variants tuned for specific tasks. Meta lists no way to bring your own model.",
      better: "openbot",
    },
    {
      icon: "laptop",
      topic: "Where agents work",
      openbot: "On the computer that runs OpenBot.",
      rival:
        "On a dedicated cloud computer that Meta hosts, the Muse Secure VM. With your permission, Muse for Mac can also use the apps on your Mac.",
      better: "openbot",
    },
    {
      icon: "cloud",
      topic: "When your computer is off",
      openbot: OPENBOT_TEXT.offline,
      rival: "Muse keeps working after you close the app. You keep no computer on.",
    },
    {
      icon: "phone",
      topic: "Remote access",
      openbot: OPENBOT_TEXT.remote,
      rival: "You reach Muse through its apps, the web and WhatsApp. Your data stays on your cloud computer at Meta.",
      better: "openbot",
    },
    {
      icon: "refresh",
      topic: "Backup models",
      openbot: OPENBOT_TEXT.backupModels,
      rival:
        "Meta uses its own models, including variants tuned for specific tasks. At the usage limit, upgrade or wait for the reset. Meta does not document a backup model you can configure.",
      better: "openbot",
    },
    {
      icon: "key",
      topic: "Logins and payments",
      openbot: OPENBOT_TEXT.logins,
      rival:
        "Muse keeps your logins in a store that the agent cannot read. At checkout, it makes a one-time card number, so the agent and the shop never see your card. You approve each purchase.",
    },
    {
      icon: "mic",
      topic: "Voice",
      openbot: OPENBOT_TEXT.voice,
      rival: "Meta is rolling out live voice conversations in Muse on mobile, the web and Mac.",
      better: "openbot",
    },
    {
      icon: "contact",
      topic: "Chat apps",
      openbot: OPENBOT_TEXT.chatApps,
      rival: "WhatsApp. Meta states no other chat app.",
    },
    {
      icon: "users",
      topic: "Teams",
      openbot:
        "Many agents, each with its own job. They give work to each other in shared channels, and coworkers can join one team host. Roles set which agents each member can view, chat with or manage.",
      rival: "One personal agent, with side chats for separate topics. Meta states no team or multi-agent features.",
      better: "openbot",
    },
    {
      icon: "lock",
      topic: "Your data",
      openbot: OPENBOT_TEXT.privacy,
      rival:
        "Your data and the sign-ins of connected services are on your cloud computer at Meta. By default, Meta can use your Muse conversations to train its AI models; you can turn this off.",
      better: "openbot",
    },
    {
      icon: "tag",
      topic: "Price and account",
      openbot:
        "Free for noncommercial use; commercial use needs a license. Your agents use the plans you already pay for.",
      rival:
        "Free with a weekly usage limit. Power costs $20 a month and Maximum $100 a month. An account is required. Availability depends on where you live.",
      better: "openbot",
    },
    {
      icon: "globe",
      topic: "Where you can use it",
      openbot: OPENBOT_TEXT.regions,
      rival: "Meta has launched Muse in the US, Canada, the UK, Australia and Singapore.",
      better: "openbot",
    },
    {
      icon: "devices",
      topic: "Apps",
      openbot: OPENBOT_TEXT.apps,
      rival:
        "iPhone, Android, Mac, the web and WhatsApp. Meta's AI glasses are next. A Windows or Linux app: not stated by Meta.",
    },
    {
      icon: "code",
      topic: "Source code",
      openbot: "On GitHub, under the PolyForm Noncommercial License 1.0.0.",
      rival: "Not stated by Meta.",
      better: "openbot",
    },
  ],
  intro:
    "Both products give you an AI agent that does the work, not only answers: it keeps a memory, works on long tasks and comes back to you. The difference is who the agent works for, where it runs, and which model does the thinking. Muse is one personal assistant on Meta's cloud. OpenBot is a team of agents on your own computer, with the AI plans you choose.",
  sections: [
    {
      title: "Models and the plans you pay for",
      openbot: OPENBOT_TEXT.plansSection,
      rival:
        "Meta uses its own models in Muse and has rolled out variants based on Muse Wonder for specific tasks. Meta lists no way to bring your own model. You pay Meta for use: Muse is free with a weekly limit, and the Power and Maximum plans give more Muse tokens each week. A plan that you already pay for at another AI company does not apply.",
      better: "openbot",
    },
    {
      title: "Where the work happens",
      openbot: OPENBOT_TEXT.workSection,
      rival:
        "Each Muse lives on its own cloud computer, the Muse Secure VM: a Linux computer with a browser and storage that Meta hosts. Your data and the sign-ins of the services you connect are kept there. Muse keeps working after you close the app. With your permission, Muse for Mac can also use the apps on your Mac.",
      better: "openbot",
    },
    {
      title: "Phones and remote access",
      openbot: OPENBOT_TEXT.phonesSection,
      rival:
        "Muse has apps for iPhone and Android, a web app, a Mac app, and a chat in WhatsApp. Meta says Muse comes to its AI glasses in the coming months. Muse itself and your data stay on your cloud computer at Meta.",
      better: "openbot",
    },
    {
      title: "One assistant or a team",
      openbot:
        "In OpenBot, each agent has a name, a job and its own workspace. A lead agent can give parts of a task to other agents in a shared channel. You follow their work and step in when a decision needs you. For a team of people, one computer runs the host and the others join it; the chats and files stay on the host. Roles set which agents each member can view, chat with or manage.",
      rival:
        "Muse is one personal agent for each person. Side chats keep separate topics apart. Meta describes no way to run several agents, to let agents work together, or to share an agent with coworkers.",
      better: "openbot",
    },
    {
      title: "Data and privacy",
      openbot: OPENBOT_TEXT.privacySection,
      rival:
        "Muse keeps your data on your cloud computer at Meta. A separate agent, Sentinel, must approve each action through a connected service and all network traffic, and Muse asks you before sensitive actions such as an email or a purchase. By default, Meta can use your conversations to train its models; you can turn this off in Settings. Meta says it does not give Muse conversations or VM data to its ad systems. A Confidential VM that stops Meta from reading the data in your VM is planned for later in 2026.",
      better: "openbot",
    },
  ],
  faq: [
    {
      question: "Is OpenBot an alternative to Meta's Muse?",
      answer:
        "Yes, if you want your agents on your own computer. Both give you AI agents that do the work and remember it. OpenBot runs a team of agents on your computer with the AI plans you choose. Muse is one personal agent on a cloud computer that Meta hosts, with Meta's own model.",
    },
    {
      question: "Why choose OpenBot over Muse?",
      answer:
        "Your agents use the AI plans you already pay for, such as ChatGPT, Claude, Gemini or Grok, or your own model. OpenBot keeps your workspaces, chats and files on your own computer, it runs a team of agents instead of one, and it has desktop apps for macOS, Windows and Linux with no country limit. The app is free for noncommercial use, and its source code is on GitHub. Muse is the better fit when you want a personal assistant with no computer to keep on.",
    },
    {
      question: "Can I use my ChatGPT, Claude or Gemini subscription with OpenBot?",
      answer: OPENBOT_TEXT.plansFaq,
    },
    {
      question: "Can OpenBot run Muse?",
      answer:
        "OpenBot runs Muse Code, Meta's coding agent, as the provider of an agent. Sign in with your Meta account or save a Meta API key, and the agent uses Meta's Muse Spark models next to your other agents. The Muse app, Meta's personal agent on this page, is a separate product, and OpenBot does not run it.",
    },
    {
      question: "Which model does Muse use?",
      answer:
        "The Muse app uses Meta's models, including variants based on Muse Wonder for specific tasks. Meta also released Muse Spark Open as a separate model with downloadable weights.",
    },
    {
      question: "Does Muse run on my computer?",
      answer:
        "Muse lives on a dedicated cloud computer that Meta hosts, the Muse Secure VM. With your permission, Muse for Mac can also use the apps on your Mac. Meta does not state a Windows or Linux app.",
    },
    {
      question: "Does Meta train its models on my Muse chats?",
      answer:
        "By default, Meta can use your Muse conversations to train and improve its AI models. You can turn this off in the Muse settings. Meta says it does not give Muse conversations or VM data to its ad systems. OpenBot keeps your chats on your computer, and only the provider you choose gets the requests your agents send.",
    },
    {
      question: "Do my chats leave my computer with OpenBot?",
      answer: OPENBOT_TEXT.privacySection,
    },
    {
      question: "Do agents keep working when my laptop is closed?",
      answer:
        "Yes, with both. With OpenBot, run it on a desktop or a server that stays on, or on a hosted OpenBot server, and connect from your laptop or phone. Only that computer must stay on. Muse keeps working on its cloud computer after you close the app.",
    },
    {
      question: "Can I use Muse in Europe?",
      answer:
        "Yes in the UK, where Meta launched Muse in November 2026. Availability varies by country. OpenBot has no country limit: it runs on your computer in any country. Each AI provider sets its own regional availability.",
    },
    {
      question: "How much do OpenBot and Muse cost?",
      answer:
        "OpenBot is free for noncommercial use, and commercial use needs a separate license. Each provider tool uses its own plan or API key. Muse is free with a weekly usage limit. The Power plan costs $20 a month for 500 million Muse tokens a week, and the Maximum plan costs $100 a month for 3 billion.",
    },
  ],
  sources: [
    { label: "OpenBot hosted servers", url: "https://openbot.run/guides/openbot-hosted-servers" },
    { label: "Meta: Introducing Muse", url: "https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/" },
    {
      label: "Meta: Security and safety for AI agents, our approach with Muse",
      url: "https://research.meta.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse",
    },
    { label: "Meta: Introducing Muse Spark 1.3", url: "https://research.meta.ai/blog/introducing-muse-spark-1-3" },
    {
      label: "Meta: Everything we announced at Connect 2026",
      url: "https://www.meta.com/blog/meta-connect-2026-everything-we-announced/",
    },
    { label: "Muse for Small Business", url: "https://muse.ai/business" },
    { label: "Muse subscription plans", url: "https://www.meta.com/help/subscriptions/1021145227643680/" },
    { label: "Muse side chats", url: "https://www.meta.com/help/artificial-intelligence/1331373868832401/" },
    { label: "Muse Privacy Policy", url: "https://muse.ai/privacy" },
    { label: "Muse Terms", url: "https://muse.ai/terms" },
    { label: "Muse product page", url: "https://ai.meta.com/muse/" },
    { label: "Meta: Muse Spark Open", url: "https://research.meta.ai/blog/muse-spark-open" },
    {
      label: "Meta: specialized models for Muse",
      url: "https://research.meta.ai/blog/specialized-models-for-muse-and-metaai",
    },
    {
      label: "Meta: voice in Muse",
      url: "https://about.fb.com/news/2026/11/introducing-muse-ai-voice-expressive-avatars/",
    },
    { label: "Meta: Muse announcements by country", url: "https://about.fb.com/news/tag/muse/" },
    {
      label: "Meta: Muse in Singapore",
      url: "https://about.fb.com/news/2026/10/muse-is-now-available-in-singapore-the-worlds-first-personal-ai-agent-built-for-everyone/",
    },
    {
      label: "Meta: Muse in the UK",
      url: "https://about.fb.com/news/2026/11/muse-now-available-in-the-uk-muse-does-the-work-you-stay-in-control/",
    },
    { label: "OpenBot privacy notes", url: OPENBOT_LINKS.privacy },
    { label: "OpenBot source code", url: OPENBOT_LINKS.repository },
  ],
  checkedAt: "2026-11-29",
};
