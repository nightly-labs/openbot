import { OPENBOT_LINKS } from "../../lib/landing-links";
import { type Comparison, OPENBOT_TEXT } from "./comparison";

const DEVIN_DOCS = "https://docs.devin.ai";

export const DEVIN_COMPARISON: Comparison = {
  rival: { name: "Devin", mark: "devin" },
  answer:
    "Choose OpenBot if you want coding agents on your own computer that use the AI plans you already pay for, such as ChatGPT, Claude, Gemini or Grok. The app is free for noncommercial use. Choose Devin if you want an autonomous software engineer that works in Cognition's cloud, with no computer of yours on, and starts from Slack, GitHub, Linear or Jira.",
  chooseOpenBot: [
    "You already pay for ChatGPT, Claude, Gemini, Grok, Cursor, Cline or Muse Code, and want your agents to use that plan.",
    "Your code and chats must stay on your own computer, not in Cognition's cloud.",
    "You want no app vendor to keep your code or train models on it.",
    "You want native apps for iPhone and Android, or a free download for noncommercial use.",
  ],
  rivalPlans:
    "Devin chooses from models by Anthropic, OpenAI, Google, Cognition and open-source labs, and you pay Devin for use: Free with a light quota, Pro $20 a month, Max $200 a month. It does not take your own API keys, but on Pro, Max and Teams a personal ChatGPT plan can pay for its GPT models.",
  chooseRival: [
    "You want agents in cloud virtual machines that keep working while your laptop is closed.",
    "You want Slack, GitHub or Linear integration, or your Enterprise plan includes Microsoft Teams or Jira.",
    "You want many Devin sessions in parallel, each in its own virtual machine.",
  ],
  rows: [
    {
      icon: "cpu",
      topic: "Models and plans",
      openbot: OPENBOT_TEXT.models,
      rival:
        "Models from Anthropic, OpenAI, Google, Cognition and open-source labs, paid through your Devin plan. No own API keys, but a personal ChatGPT plan can pay for GPT models on Pro, Max and Teams. On paid plans, Devin Desktop can also run agents such as Codex CLI or Gemini CLI, billed by their provider.",
      better: "openbot",
    },
    {
      icon: "laptop",
      topic: "Where agents work",
      openbot: "On the computer that runs OpenBot.",
      rival:
        "In virtual machines in Cognition's cloud, or on your computer with Devin Desktop or the Devin CLI. The agent's planning always runs in Cognition's cloud.",
    },
    {
      icon: "cloud",
      topic: "When your computer is off",
      openbot: OPENBOT_TEXT.offline,
      rival:
        "Devin Cloud keeps working when you close your laptop. Automations start sessions on a schedule or from events.",
    },
    {
      icon: "phone",
      topic: "Remote access",
      openbot: OPENBOT_TEXT.remote,
      rival:
        "Install the web app from your phone browser. You can start sessions from Slack, Linear or GitHub. The Microsoft Teams and Jira integrations require Enterprise.",
    },
    {
      icon: "refresh",
      topic: "Backup models",
      openbot: OPENBOT_TEXT.backupModels,
      rival:
        "You choose from Anthropic, OpenAI, Google, Cognition and open models, and the Adaptive router picks one for each task. Cognition describes no move when a provider is down. When your ChatGPT plan reaches its limit, a cloud session pauses.",
      better: "openbot",
    },
    {
      icon: "key",
      topic: "Logins and payments",
      openbot: OPENBOT_TEXT.logins,
      rival:
        "You save a username and password, site cookies or 2FA codes as encrypted Secrets, and Devin types them in its browser. You can take over its browser for CAPTCHAs and 2FA. Cognition names no password manager and no payment cards.",
      better: "openbot",
    },
    {
      icon: "mic",
      topic: "Voice",
      openbot: OPENBOT_TEXT.voice,
      rival:
        "Voice calls in the web app, on a live speech model, and you can interrupt Devin while it talks. Cognition does not say where it processes speech.",
    },
    {
      icon: "contact",
      topic: "Chat apps",
      openbot: OPENBOT_TEXT.chatApps,
      rival:
        "Start sessions in Slack, or in Microsoft Teams with Enterprise. You can also message Devin Bots on the web or in Slack, or reach them by text or voice where available.",
    },
    {
      icon: "users",
      topic: "Teams",
      openbot: OPENBOT_TEXT.teams,
      rival:
        "Devin can split work across parallel cloud sessions. Teams supports up to 100 users and lets each member run two Free-mode sessions at once.",
    },
    {
      icon: "lock",
      topic: "Your data",
      openbot: OPENBOT_TEXT.privacy,
      rival:
        "Code and sessions are processed in Cognition's cloud. By default, Cognition can use your data for model training; only paid plans can opt out.",
      better: "openbot",
    },
    {
      icon: "tag",
      topic: "Price and account",
      openbot:
        "Free for noncommercial use; commercial use needs a license. Your agents use the plans you already pay for.",
      rival:
        "Free with a light quota. Pro is $20 a month, Max is $200 a month and Teams is $80 a month in shared on-demand credits for up to 100 users. You need a Devin account.",
      better: "openbot",
    },
    {
      icon: "globe",
      topic: "Where you can use it",
      openbot: OPENBOT_TEXT.regions,
      rival:
        "Cognition lists no countries; its terms exclude countries under a US embargo. Devin works in Cognition's cloud, and Cognition names no EU data region.",
    },
    {
      icon: "devices",
      topic: "Apps",
      openbot: OPENBOT_TEXT.apps,
      rival:
        "Devin Desktop and the Devin CLI for macOS, Windows and Linux, a web app, and plugins for JetBrains IDEs. No native mobile app is listed.",
    },
    {
      icon: "code",
      topic: "Source code",
      openbot: "On GitHub, under the PolyForm Noncommercial License 1.0.0.",
      rival: "Proprietary. Cognition's terms prohibit reverse engineering.",
      better: "openbot",
    },
  ],
  intro:
    "Devin is Cognition's autonomous AI software engineer: it can write, run and test code, and open the pull request. In 2025 Cognition acquired Windsurf, and in June 2026 Windsurf became Devin Desktop. Devin now has four parts: Devin Cloud, Devin Desktop, the Devin CLI and Devin Review. OpenBot's agents are coding agents too. The difference is where they run and whose plan pays for them. Devin works mainly in Cognition's cloud, paid through a Devin plan. OpenBot runs a team of agents on your own computer, with the AI plans you choose.",
  sections: [
    {
      title: "Models and the plans you pay for",
      openbot: OPENBOT_TEXT.plansSection,
      rival:
        "Devin supports the latest models from Anthropic, OpenAI, Google and Cognition, and open-source models such as DeepSeek, Kimi and GLM. You choose a model in Devin Desktop and the CLI, and a mode in Devin Cloud. Cognition's own SWE-2 model is post-trained from Kimi K3. Devin does not take your own API keys: you pay through your Devin plan, and extra use is billed at API prices. On Pro, Max and Teams, you can sign in with a personal ChatGPT Go, Plus or Pro plan, and it pays for the GPT models; other models stay on your Devin quota. On Pro, Max and Teams, Devin Desktop can also run third-party agents such as Codex CLI, Claude Agent, OpenCode and Gemini CLI; their provider bills you directly.",
      better: "openbot",
    },
    {
      title: "Where the work happens",
      openbot: OPENBOT_TEXT.workSection,
      rival:
        "Devin Cloud works in virtual machines in Cognition's cloud, and it keeps working when you close your laptop. Automations start sessions from a schedule, Slack, GitHub, Linear or a webhook. Devin Desktop and the Devin CLI run on your own computer. With Outposts, commands can run on machines that you operate. In every case, the agent's planning and inference run in Cognition's cloud; Enterprise can have a dedicated deployment.",
    },
    {
      title: "Phones and remote access",
      openbot: OPENBOT_TEXT.phonesSection,
      rival:
        "Install Devin's web app from your phone browser. Start cloud sessions from Slack, Linear, GitHub or the Devin API. Microsoft Teams and Jira integrations require Enterprise.",
    },
    {
      title: "How agents work as a team",
      openbot: OPENBOT_TEXT.teamSection,
      rival:
        "Devin Bots are always-on agents with their own identity, memory and permissions. They can break up work and run sessions in parallel. Bots are available on Max, Teams and Enterprise. Teams supports up to 100 users and includes SAML and OIDC single sign-on.",
    },
    {
      title: "Data and privacy",
      openbot: OPENBOT_TEXT.privacySection,
      rival:
        "Devin processes your code and sessions in Cognition's cloud on AWS, and keeps the data for as long as you are a customer. By default, Cognition can use your data for model training; on a paid plan you can opt out, and on Enterprise it trains only with your written consent. Cognition is SOC 2 Type II certified. A deployment in your own cloud is only for Enterprise.",
      better: "openbot",
    },
  ],
  faq: [
    {
      question: "Is OpenBot an alternative to Devin?",
      answer:
        "Yes, if you want your coding agents on your own computer. Both give you agents that write, run and test code. OpenBot runs a team of agents on your computer with the AI plans you choose. Devin is an autonomous software engineer that works mainly in Cognition's cloud, paid through a Devin plan.",
    },
    {
      question: "Why choose OpenBot over Devin?",
      answer:
        "Your agents use the AI plans you already pay for, such as ChatGPT, Claude, Gemini or Grok, or your own model. OpenBot keeps your code, chats and files on your own computer, and OpenBot does not train models on them. It has native apps for iPhone and Android. The app is free for noncommercial use, and its source code is on GitHub. Devin is the better fit when you want agents in the cloud that start from Slack, GitHub or Jira.",
    },
    {
      question: "Can I use my ChatGPT, Claude or Gemini subscription with OpenBot?",
      answer: OPENBOT_TEXT.plansFaq,
    },
    {
      question: "Can I use my own API key or plan with Devin?",
      answer:
        "Not an API key: Cognition says Devin does not support third-party API keys. A plan, yes: on Pro, Max and Teams, a personal ChatGPT Go, Plus or Pro plan can pay for GPT models, and other models use your Devin quota. Also on Pro, Max and Teams, Devin Desktop can run third-party agents such as Codex CLI or Gemini CLI, and those providers bill you directly.",
    },
    {
      question: "Is Devin Desktop the same as Windsurf?",
      answer:
        "Yes. Cognition acquired Windsurf in 2025, and in June 2026 it launched the next version of Windsurf as Devin Desktop. Its Devin Local agent replaces Cascade. Devin Local runs on your computer, but its model still runs in Cognition's cloud.",
    },
    {
      question: "Does Devin train on my code?",
      answer:
        "It can. Cognition's terms say that it may use customer data for model training, and that customers on a paid plan can opt out. On Enterprise, Cognition trains only with your written consent. OpenBot does not train models; your provider's own terms apply to the requests you send it.",
    },
    {
      question: "Do agents keep working when my laptop is closed?",
      answer:
        "Yes, with both. Devin Cloud works in Cognition's cloud, so no computer of yours must stay on. OpenBot agents work on the computer or server that runs OpenBot: keep that computer on, or use a hosted OpenBot server, and connect from your laptop or phone.",
    },
    {
      question: "How much do OpenBot and Devin cost?",
      answer:
        "OpenBot is free for noncommercial use, and commercial use needs a separate license. Devin has a free plan with a light quota. Pro costs $20 a month and Max costs $200 a month. Teams costs $80 a month in shared on-demand credits for up to 100 users.",
    },
  ],
  sources: [
    { label: "OpenBot hosted servers", url: "https://openbot.run/guides/openbot-hosted-servers" },
    { label: "Devin", url: "https://devin.ai" },
    { label: "Devin pricing", url: "https://devin.ai/pricing" },
    { label: "Devin Cloud", url: "https://devin.ai/cloud" },
    { label: "Devin download", url: "https://devin.ai/download" },
    { label: "Windsurf is now Devin Desktop", url: "https://devin.ai/blog/windsurf-is-now-devin-desktop" },
    { label: "Windsurf's next chapter", url: "https://devin.ai/blog/windsurfs-next-chapter" },
    { label: "Devin Cloud in your terminal", url: "https://devin.ai/blog/devin-cloud-in-your-terminal" },
    { label: "Introducing Devin 2.2", url: "https://cognition.com/blog/introducing-devin-2-2" },
    { label: "SWE-2", url: "https://cognition.com/blog/swe-2" },
    { label: "Introducing Devin", url: `${DEVIN_DOCS}/get-started/devin-intro` },
    { label: "Devin CLI", url: `${DEVIN_DOCS}/work-with-devin/devin-cli` },
    { label: "Devin CLI models", url: `${DEVIN_DOCS}/cli/models` },
    { label: "Devin Desktop getting started", url: `${DEVIN_DOCS}/desktop/getting-started` },
    { label: "Devin Desktop third-party agents", url: `${DEVIN_DOCS}/desktop/acp` },
    { label: "Devin advanced capabilities", url: `${DEVIN_DOCS}/work-with-devin/advanced-capabilities` },
    { label: "Devin automations", url: `${DEVIN_DOCS}/product-guides/automations` },
    { label: "Devin Outposts", url: `${DEVIN_DOCS}/cloud/outposts/overview` },
    { label: "Devin integrations", url: `${DEVIN_DOCS}/integrations/overview` },
    { label: "Devin release notes", url: `${DEVIN_DOCS}/release-notes/overview` },
    { label: "Devin enterprise deployment", url: `${DEVIN_DOCS}/enterprise/deployment/overview` },
    { label: "Security at Cognition", url: `${DEVIN_DOCS}/admin/security` },
    {
      label: "Devin enterprise security",
      url: `${DEVIN_DOCS}/enterprise/security-access/security/enterprise-security`,
    },
    { label: "Devin self-serve plans", url: `${DEVIN_DOCS}/admin/billing/self-serve` },
    { label: "Cognition platform terms", url: "https://cognition.com/legal/platform-terms-of-service" },
    { label: "Cognition Trust Center", url: "https://trust.cognition.ai" },
    { label: "Devin Adaptive", url: "https://docs.devin.ai/cli/adaptive" },
    { label: "Devin with your ChatGPT plan", url: "https://docs.devin.ai/admin/billing/chatgpt" },
    { label: "Devin secrets and site cookies", url: "https://docs.devin.ai/product-guides/secrets" },
    { label: "Devin voice mode", url: "https://docs.devin.ai/work-with-devin/voice-mode" },
    { label: "OpenBot privacy notes", url: OPENBOT_LINKS.privacy },
    { label: "OpenBot source code", url: OPENBOT_LINKS.repository },
  ],
  checkedAt: "2026-11-29",
};
