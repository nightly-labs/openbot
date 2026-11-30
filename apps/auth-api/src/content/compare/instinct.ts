import { OPENBOT_LINKS } from "../../lib/landing-links";
import { type Comparison, OPENBOT_TEXT } from "./comparison";

export const INSTINCT_COMPARISON: Comparison = {
  rival: { name: "Instinct", mark: "instinct" },
  answer:
    "Choose OpenBot if you want a team of AI agents on your own computer, with conversations and working files stored on your own computer, the AI plans you already pay for, and agents that show you a draft before they send a message for you. The app is free for noncommercial use. Choose Instinct if you have an invite, and you want one assistant that you text or call, with no app to set up.",
  chooseOpenBot: [
    "Your mail, files and chats must stay on your own computer, not on a service's servers in the US.",
    "You want to approve a message or a payment before an agent makes it.",
    "You want ChatGPT, Claude, Gemini, Grok, Cursor, Cline, Muse Code and Pi agents in one team, or your own model.",
    "You want a free download for noncommercial use and access to the source code.",
  ],
  rivalPlans:
    "Instinct does not name the model it uses. Access is by invitation, and the service is currently free under its terms.",
  chooseRival: [
    "You have an invite, and you want an assistant with no app: you text it or call it.",
    "You want it to use a phone and a computer for you, as a person does.",
    "You want no computer of yours to stay on.",
  ],
  rows: [
    {
      icon: "cpu",
      topic: "Models and plans",
      openbot: OPENBOT_TEXT.models,
      rival:
        "Instinct names no model. Its privacy policy says that it shares data with third-party AI model providers.",
      better: "openbot",
    },
    {
      icon: "laptop",
      topic: "Where agents work",
      openbot: "On the computer that runs OpenBot.",
      rival:
        "On Instinct's service, which its terms say it operates in the United States. Instinct says that it can use a phone and a computer as people do.",
      better: "openbot",
    },
    {
      icon: "cloud",
      topic: "When your computer is off",
      openbot: OPENBOT_TEXT.offline,
      rival: "Instinct works on its own service, so no computer of yours must stay on.",
    },
    {
      icon: "phone",
      topic: "How you talk to it",
      openbot:
        "Apps for iPhone and Android connect from anywhere, over an encrypted connection between your devices, and the host stores your chats and files. Agents can also answer in Slack, Discord, Telegram and WhatsApp.",
      rival: "By text message, WhatsApp or a phone call. Instinct has no app of its own to talk to it.",
    },
    {
      icon: "refresh",
      topic: "Backup models",
      openbot: OPENBOT_TEXT.backupModels,
      rival: "Instinct names no model and states no backup model. You cannot choose a model.",
      better: "openbot",
    },
    {
      icon: "key",
      topic: "Logins and payments",
      openbot: OPENBOT_TEXT.logins,
      rival:
        "Instinct's Vault holds information you give it for tasks such as signing in and paying. Its privacy policy excludes Vault data from model training.",
      better: "openbot",
    },
    {
      icon: "lock",
      topic: "Your data",
      openbot: OPENBOT_TEXT.privacy,
      rival:
        "Instinct lets you opt out of future model training. Disconnecting an app leaves previously collected data in place. After you delete your account, deleting personal information can take up to 90 days, with exceptions.",
      better: "openbot",
    },
    {
      icon: "check",
      topic: "Who approves an action",
      openbot:
        "You do. An agent shows a draft and waits for your approval before it sends a message for you, unless you or a routine that you set up tells it to send. It asks you to confirm the item, price and total before a payment.",
      rival:
        "Under its terms, you appoint Instinct as your agent to make agreements and transactions for you, and they bind you as if you had made them. One tester said that it sent an email for her without checking first.",
      better: "openbot",
    },
    {
      icon: "users",
      topic: "Teams",
      openbot: OPENBOT_TEXT.teams,
      rival: "One personal assistant for each person.",
      better: "openbot",
    },
    {
      icon: "tag",
      topic: "Price and account",
      openbot:
        "Free for noncommercial use; commercial use needs a license. Your agents use the plans you already pay for.",
      rival:
        "Currently free by invitation. The terms say Instinct will notify users before any new fees become payable. You sign in with a phone number.",
    },
    {
      icon: "globe",
      topic: "Where you can use it",
      openbot: OPENBOT_TEXT.regions,
      rival:
        "By invite only, in private access. Instinct operates its service in the United States and names no countries. Only for people 18 and over.",
      better: "openbot",
    },
    {
      icon: "devices",
      topic: "Apps",
      openbot: OPENBOT_TEXT.apps,
      rival: "No app to install: you text or call Instinct, and you manage your account on the web.",
    },
    {
      icon: "code",
      topic: "Source code",
      openbot: "On GitHub, under the PolyForm Noncommercial License 1.0.0.",
      rival: "A closed service that runs only on Instinct's servers.",
      better: "openbot",
    },
  ],
  intro:
    "Instinct is a personal assistant that you text or call. It connects to your email, messaging apps and calendar, and to the screen, audio and location of your devices, and it acts for you: it books tables, cleans up an inbox and shops. It is in private access, by invite. OpenBot also gives you agents that do work for you. The difference is where they run, who holds your data, and who approves what they do. Instinct runs on its own service in the US, can train its models on your data, and its terms make the transactions it enters bind you. OpenBot runs a team of agents on your own computer, keeps your data there, and can show a draft for review or ask you to confirm a payment.",
  sections: [
    {
      title: "Models and the plans you pay for",
      openbot: OPENBOT_TEXT.plansSection,
      rival:
        "Instinct does not say which models it uses, and you cannot choose one. Its privacy policy names third-party AI model providers among the parties that get your data. Access is by invitation and is currently free. Its terms say that Instinct will notify users before any new fees become payable.",
      better: "openbot",
    },
    {
      title: "Where the work happens",
      openbot: OPENBOT_TEXT.workSection,
      rival:
        "Instinct works on its own service, which its terms say it operates in the United States, so no computer of yours must stay on. It connects to your email, messaging apps and calendar, and to the screen, audio and location of your devices. Instinct says that it can use a phone and a computer in the same way that people do.",
      better: "openbot",
    },
    {
      title: "Who approves what the agent does",
      openbot:
        "OpenBot agents show a draft before they send a message for you. They send it after you approve it, or when you or a routine that you set up tells them to send. Before a payment, an agent reads back the item, price and total and asks you to confirm. In agent settings, choose Workspace only, Ask first or Full access. The level and provider determine which actions require approval.",
      rival:
        "Instinct's terms authorize it to take the actions that it decides answer your request, and appoint it as your agent to enter into agreements, commitments or transactions for you. Those bind you as if you had entered into them yourself. Testers told TechCrunch that Instinct sent an email for one of them without checking first, and found a sign-up code in another's inbox to complete a booking.",
      better: "openbot",
    },
    {
      title: "Phones and remote access",
      openbot: OPENBOT_TEXT.phonesSection,
      rival:
        "You talk to Instinct by text message or WhatsApp, or you call it; there is no Instinct app to install. You sign in on the web with your phone number and a code, and you manage connected apps and your data there.",
    },
    {
      title: "How agents work as a team",
      openbot: OPENBOT_TEXT.teamSection,
      rival:
        "Instinct is one personal assistant for each person. It describes no teams of agents and no shared workspace.",
      better: "openbot",
    },
    {
      title: "Data and privacy",
      openbot: OPENBOT_TEXT.privacySection,
      rival:
        "Instinct's privacy policy says that it can use your information to train the AI models behind its products. You can opt out of future training. The policy excludes Vault and Google Workspace data from model training, and allows the use of data flagged for safety review. To delete data that Instinct already collected from an app, use the controls on the web. After account deletion, Instinct can take up to 90 days to delete personal information and may retain deidentified or legally permitted records.",
      better: "openbot",
    },
  ],
  faq: [
    {
      question: "Is OpenBot an alternative to Instinct?",
      answer:
        "Yes, if you want your agents and your data on your own computer. Both give you AI agents that do work for you. OpenBot runs a team of agents on your computer, with the AI plans you choose, and can show a draft for review or ask you to confirm a payment. Instinct is one assistant that you text or call, on its own service in the US.",
    },
    {
      question: "Is Instinct private?",
      answer:
        "Instinct connects to your email, messages and calendar, and to the screen, audio and location of your devices. Its privacy policy says that it can train its AI models on your information unless you opt out, that it shares data with third-party AI model providers, and that disconnecting an app does not delete the data it collected. OpenBot stores conversations and workspace files on the computer or server running it.",
    },
    {
      question: "Can Instinct act for me without asking?",
      answer:
        "Its terms authorize it to take actions for you and to enter into agreements and transactions that bind you as if you had made them. A tester said that it sent an email for her without checking first. OpenBot agents show a draft and wait for your approval before they send a message, unless you tell them to send, and confirm before a payment.",
    },
    {
      question: "How much does Instinct cost?",
      answer:
        "Instinct is currently free by invitation. Its terms say Instinct will notify users before any new fees become payable. OpenBot is free for noncommercial use, and it uses the AI plans you already pay for.",
    },
    {
      question: "Does Instinct run on my computer?",
      answer:
        "No. Instinct runs on its own service, which it operates in the United States, and you reach it by text message, WhatsApp or a phone call. OpenBot agents work on your computer, or on a hosted OpenBot server.",
    },
    {
      question: "Do agents keep working when my laptop is closed?",
      answer:
        "Yes, with both. Instinct works on its own service, so no computer of yours must stay on. OpenBot agents work on the computer or server that runs OpenBot: keep that computer on, or use a hosted OpenBot server, and connect from your laptop or phone.",
    },
    {
      question: "Is Instinct open source?",
      answer:
        "No. Instinct is a closed service. OpenBot's source code is on GitHub under the PolyForm Noncommercial License 1.0.0.",
    },
  ],
  sources: [
    { label: "OpenBot hosted servers", url: "https://openbot.run/guides/openbot-hosted-servers" },
    { label: "Instinct", url: "https://instinct.com/" },
    { label: "Instinct terms of service", url: "https://instinct.com/terms" },
    { label: "Instinct privacy policy", url: "https://instinct.com/privacy-policy" },
    { label: "Instinct sign-in", url: "https://app.instinct.com/" },
    {
      label: "TechCrunch: Instinct's AI assistant raises privacy and security concerns",
      url: "https://techcrunch.com/2026/08/24/instincts-powerful-ai-assistant-is-raising-privacy-and-security-concerns/",
    },
    { label: "OpenBot privacy notes", url: OPENBOT_LINKS.privacy },
    { label: "OpenBot source code", url: OPENBOT_LINKS.repository },
  ],
  checkedAt: "2026-11-29",
};
