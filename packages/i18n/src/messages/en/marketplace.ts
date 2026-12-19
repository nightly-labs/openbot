import { defineMessages } from "../../message";

export const messages = defineMessages("marketplace", {
  "marketplace.category.coding": "Coding",
  "marketplace.category.design": "Design",
  "marketplace.category.dataAnalytics": "Data & Analytics",
  "marketplace.category.documents": "Documents",
  "marketplace.category.productivity": "Productivity",
  "marketplace.category.research": "Research",
  "marketplace.category.automation": "Automation",
  "marketplace.category.other": "Other",
  "marketplace.loadFailed": "Could not load the marketplace.",
  "marketplace.loading.skills": "Loading skills",
  "marketplace.loading.agents": "Loading agents",
  "marketplace.noMatch.skills": "No skills match this search.",
  "marketplace.noMatch.agents": "No agents match this search.",
  "marketplace.loadMore": "Load more",
  "marketplace.version": "Version {version}",

  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Marketplace content types",
  "marketplace.tab.agents": "Agents",
  "marketplace.tab.skills": "Skills",
  "marketplace.description.apps": "Connect the tools and services that your agents work with.",
  "marketplace.description.agents": "Ready-made agents with their own instructions and skills.",
  "marketplace.description.skills": "Instructions that teach an agent a task or a tool.",

  "marketplace.plugins.missing": "This plugin is not in the OpenBot catalog.",

  "marketplace.agents.loadingDetail": "Loading agent details…",
  "marketplace.agents.skills": "Skills",
  "marketplace.agents.routines": "Routines",
  "marketplace.agents.routineInactive": "Inactive",
  "marketplace.agents.by": "by {name}",
  "marketplace.agents.routineCount": { one: "{count} routine", other: "{count} routines" },
  "marketplace.agents.yours": "Your agents",
  "marketplace.agents.all": "All agents",
  "marketplace.agents.missing": "This agent is not in the Marketplace.",
  "marketplace.agents.trust.reviewed": "Made by another OpenBot user. OpenBot reviewed it before it went live.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Made by another OpenBot user. OpenBot reviewed it before it went live. It can act on your behalf once added.",
  "marketplace.agents.trust.pending": "Shared by its creator before OpenBot reviewed it.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Shared by its creator before OpenBot reviewed it. It can act on your behalf once added.",
  "marketplace.agents.source.pending": "Not reviewed yet",

  "marketplace.skill.loading": "Loading skill",
  "marketplace.try.readFailed": "OpenBot could not read this agent's skills. Try again.",
  "marketplace.try.enable": "Enable this skill in agent settings to try it.",
  "marketplace.try.repair": "Repair this skill in agent settings to try it.",
  "marketplace.try.update": "Update this skill to try this version.",
  "marketplace.try.composerUnavailable": "The agent composer is unavailable.",

  "marketplace.open": "Open {name}",
  "marketplace.tab.apps": "Apps",
  "marketplace.crumbs.label": "Location",
  "marketplace.search.label": "Search the marketplace",
  "marketplace.search.placeholder": "Search",
  "marketplace.installs": { one: "{installs} install", other: "{installs} installs" },
  "marketplace.filter.clear": "Clear filters",
  "marketplace.noMatch.apps": "No apps match this search.",
  "marketplace.noMatch.filters": "Nothing matches the filters.",
  "marketplace.noMatch.showAgents": { one: "Show {count} agent", other: "Show {count} agents" },
  "marketplace.noMatch.showApps": { one: "Show {count} app", other: "Show {count} apps" },
  "marketplace.noMatch.showSkills": { one: "Show {count} skill", other: "Show {count} skills" },
  "marketplace.empty.agents": "No agents are in the marketplace yet.",
  "marketplace.empty.apps": "No apps are in the marketplace yet.",
  "marketplace.empty.skills": "No skills are in the marketplace yet.",
  "marketplace.properties.creator": "Creator",
  "marketplace.properties.category": "Category",
  "marketplace.properties.version": "Version",
  "marketplace.properties.updated": "Updated",
  "marketplace.properties.installs": "Installs",

  "marketplace.agent.add": "Add",
  "marketplace.agent.addNamed": "Add {name}",
  "marketplace.agent.addAgent": "Add agent",
  "marketplace.agent.added": "Added",
  "marketplace.agent.updateAvailable": "Update available",
  "marketplace.agent.update": "Update",
  "marketplace.agent.openChat": "Open chat",

  "marketplace.agentUpdate.title": "Update {name}?",
  "marketplace.agentUpdate.body": {
    one: "{count} skill has local changes. It stays as it is unless you choose Replace.",
    other: "{count} skills have local changes. They stay as they are unless you choose Replace.",
  },
  "marketplace.agentUpdate.listLabel": "Skills with local changes",
  "marketplace.agentUpdate.keep": "Your changes stay",
  "marketplace.agentUpdate.lost": "Your changes will be lost",
  "marketplace.agentUpdate.choiceLabel": "Keep or replace {name}",
  "marketplace.agentUpdate.keepOption": "Keep",
  "marketplace.agentUpdate.replace": "Replace",
  "marketplace.agentUpdate.others": {
    one: "{count} other skill also updates.",
    other: "{count} other skills also update.",
  },
  "marketplace.agentUpdate.confirm": "Update agent",

  "marketplace.app.connect": "Connect",
  "marketplace.app.reconnect": "Reconnect",
  "marketplace.app.connectNamed": "Connect {name}",
  "marketplace.app.reconnectNamed": "Reconnect {name}",
  "marketplace.app.connected": "Connected",
  "marketplace.app.attention": "Needs attention",
  "marketplace.app.partialTitle": "{name} is not complete",
  "marketplace.app.partialDescription": "Some of its apps or skills are not installed. Reconnect installs them.",
  "marketplace.app.pausedTitle": "{name} is turned off",
  "marketplace.app.pausedDescription": "Agents do not get the tools of {name}. Reconnect turns it on.",
  "marketplace.app.notConnected": "Not connected",
  "marketplace.app.paused": "Paused",
  "marketplace.app.custom": "MCP server",
  "marketplace.app.githubTagline": "Repositories, issues and pull requests",
  "marketplace.app.onePasswordTagline": "Sign in to sites with logins you share",
  "marketplace.app.slackTagline": "Mentions and direct messages in Slack",
  "marketplace.app.discordTagline": "Mentions and direct messages in Discord",
  "marketplace.app.telegramTagline": "Groups and direct chats in Telegram",
  "marketplace.app.whatsappTagline": "Your own chat and the people you allow in WhatsApp",
  "marketplace.app.bitwardenTagline": "Sign in to sites with logins from a shared folder",
  "marketplace.app.protonPassTagline": "Sign in to sites with logins from a shared vault",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Reply to a post on X with @openbot_, and an agent does the work",
  "marketplace.xApp.description":
    "X adds one agent, also called X, to this server. On X, reply to any post and mention @openbot_ with what you want: summarize it, translate it, draft a reply, save a note or set a reminder. The OpenBot extension for Chrome reads the post and sends it to the X agent, and X posts your reply as usual. The answer waits in the X chat in OpenBot. The X agent never posts, likes, follows or sends messages on X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Not set up",
  "marketplace.xApp.setUp": "Set up",
  "marketplace.xApp.howTitle": "How it works",
  "marketplace.xApp.howReplyTitle": "Reply on X.",
  "marketplace.xApp.howReply":
    "Reply to any post and mention @openbot_ with what you want, for example “@openbot_ summarize this”.",
  "marketplace.xApp.howSendTitle": "The extension sends it.",
  "marketplace.xApp.howSend":
    "OpenBot for Chrome reads the post and the posts above it and sends them to the X agent. X posts your reply as usual.",
  "marketplace.xApp.howWorkTitle": "X does the work.",
  "marketplace.xApp.howWork": "The answer waits in the X chat in OpenBot. Nothing from OpenBot shows on X.",
  "marketplace.xApp.agentTitle": "Agent",
  "marketplace.xApp.agentDescription": "X answers each post that you send from X in its own chat.",
  "marketplace.xApp.extensionTitle": "In Chrome",
  "marketplace.xApp.extensionDescription": "X works only through the OpenBot extension for Chrome.",
  "marketplace.xApp.extensionName": "OpenBot for Chrome",
  "marketplace.xApp.extensionNote":
    "Open its side panel and sign in to this server. It reads a post only when you reply with @openbot_.",
  "marketplace.xApp.getExtension": "Get the extension",
  "marketplace.xApp.stepExtension": "Extension",
  "marketplace.xApp.stepAgent": "Agent",
  "marketplace.xApp.next": "Next",
  "marketplace.xApp.extensionStepTitle": "Add OpenBot to Chrome",
  "marketplace.xApp.extensionStepDescription":
    "The extension reads a post on X when you reply with @openbot_ and sends it to this server.",
  "marketplace.xApp.extensionStepStore": "Open the OpenBot page in the Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Click Add to Chrome",
  "marketplace.xApp.extensionStepSignIn": "Open the OpenBot side panel and sign in to this server",
  "marketplace.xApp.agentStepTitle": "Add the X agent",
  "marketplace.xApp.agentStepDescription": "X gets the posts that you send from X. OpenBot adds it to this server.",
  "marketplace.xApp.agentDoesReceive": "Gets each post that you answer on X with @openbot_",
  "marketplace.xApp.agentDoesWork": "Summarizes, translates, drafts replies, saves notes and sets reminders",
  "marketplace.xApp.agentDoesNoPost": "Never posts on X: the answer waits in its chat",
  "marketplace.xApp.addAgent": "Add agent",
  "marketplace.xApp.doneTitle": "X is ready",
  "marketplace.xApp.doneDescription": "Reply to a post on X and mention @openbot_. The answer waits in the X chat.",
  "marketplace.app.onePasswordCategory": "Login and Credential Management",
  "marketplace.app.yourApps": "Your apps",
  "marketplace.app.off": "Off",
  "marketplace.app.addCustom": "Add custom",
  "marketplace.app.server": "Server",
  "marketplace.app.command": "Command",
  "marketplace.app.address": "Address",
  "marketplace.app.disconnect.title": "Disconnect {name}",
  "marketplace.app.disconnect.description":
    "Remove {name} and its skills from this computer. You can connect it again later.",
  "marketplace.app.disconnect.action": "Disconnect",
  "marketplace.app.remove.title": "Remove server",
  "marketplace.app.remove.description": "Your agents can no longer use this server. Its settings are deleted.",
  "marketplace.app.remove.action": "Remove",
  "marketplace.app.remove.confirmTitle": "Remove {name}?",
  "marketplace.app.remove.keep": "Keep",
  "marketplace.app.replace.title": "Replace {server}?",
  "marketplace.app.replace.description":
    "You already have a server named {server}, but it is not {name}. Replace it with {name}? Its address and saved keys are deleted.",
  "marketplace.app.replace.action": "Replace",
  "marketplace.app.connection": "Connection",
  "marketplace.app.access.use": "Can use",
  "marketplace.app.access.noAgents": "No agents",
  "marketplace.app.access.agentsOf": "Agents that can use {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Choose agents",
  "marketplace.app.access.level": "Access of {role} to {name}",
  "marketplace.app.setup.account": "Sign in with your {name} account in the browser.",
  "marketplace.app.setup.key": "Needs an API key from your {name} account.",
  "marketplace.app.setup.keySaved": "{field} saved on {host}.",
  "marketplace.app.account.removeDescription": "OpenBot deletes the sign-in of this account on {host}.",
  "marketplace.app.setup.desktop": "Runs in the {name} desktop app at {address}.",
  "marketplace.app.setup.desktopConnected": "Connected to {address}.",
  "marketplace.app.setup.open": "No sign-in or key needed.",
  "marketplace.app.blocked.update":
    "{host} runs an older OpenBot version that cannot connect apps. Update OpenBot on {host}, or ask its owner to update it.",
  "marketplace.app.blocked.member":
    "Only an owner or admin of {host} can connect apps there. Ask one of them to connect {name}, or to update OpenBot on {host} so that members can connect apps.",
  "marketplace.app.blocked.mac": "{name} works only on a Mac that runs OpenBot.",
  "marketplace.app.connectAgain": "Connect again",
  "marketplace.app.automation.askOnInstall": "Ask macOS for access at install",
  "marketplace.app.automation.title": "Access to Apple apps",
  "marketplace.app.automation.description":
    "macOS shows one prompt for each app. A closed app opens for a moment, then quits.",
  "marketplace.app.automation.request": "Ask for access",
  "marketplace.app.automation.allowed": "OpenBot can now control all of the Apple apps.",
  "marketplace.app.automation.refused":
    "macOS did not give access to {apps}. Allow OpenBot in System Settings › Privacy & Security › Automation.",
  "marketplace.app.automation.failed": "OpenBot could not ask macOS about {apps}. Try again.",
  "marketplace.app.automation.app.calendar": "Calendar",
  "marketplace.app.automation.app.contacts": "Contacts",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notes",
  "marketplace.app.automation.app.reminders": "Reminders",
  "marketplace.app.automation.app.messages": "Messages",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Sign in to {name} again",
  "marketplace.app.signInDescription":
    "{name} refused the saved sign-in. Your agents cannot use it until you sign in again.",

  "marketplace.plugin.aave.tagline": "Aave data and transactions",
  "marketplace.plugin.aave.description":
    "Aave helps users explore live Aave V3 and V4 markets, review wallet positions and DAO governance, simulate lending actions, and prepare non-custodial transactions. Every transaction is returned unsigned: the plugin reads the markets and writes the call, and the wallet stays with the user.",
  "marketplace.plugin.aave.app":
    "Live V3 and V4 markets, wallet positions, DAO governance, and prepared transactions, over one MCP server.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Where can I earn the most on stablecoins across Aave right now?",
  "marketplace.plugin.aave.prompt.usdcRates": "Which pays more for USDC right now, Aave V3 or V4 on Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "What's the health factor of 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, and how far from liquidation?",
  "marketplace.plugin.t3Code.tagline": "Start and follow T3 Code threads",
  "marketplace.plugin.t3Code.description":
    "Let agents start T3 Code threads in your projects, wait for them and read their results. T3 Code decides what OpenBot may do: Read only, Supervised or Full access.",
  "marketplace.plugin.t3Code.app": "Threads, projects and models of a T3 Code environment.",
  "marketplace.plugin.t3Code.prompt.launch": "Start a T3 Code thread in my project that fixes the failing test.",
  "marketplace.plugin.t3Code.prompt.wait": "Wait for my T3 Code threads to finish and tell me which ones need a reply.",
  "marketplace.plugin.t3Code.prompt.list": "Which T3 Code threads are running now?",
  "marketplace.t3Code.steps": "Steps",
  "marketplace.t3Code.step.where": "Where it runs",
  "marketplace.t3Code.step.signIn": "Sign in",
  "marketplace.t3Code.step.agents": "Agents",
  "marketplace.t3Code.where.title": "Where does T3 Code run?",
  "marketplace.t3Code.where.description": "OpenBot connects to the MCP server of that T3 Code.",
  "marketplace.t3Code.where.choice": "Where T3 Code runs",
  "marketplace.t3Code.where.here": "This computer",
  "marketplace.t3Code.where.server": "Server {name}",
  "marketplace.t3Code.where.found": "Found",
  "marketplace.t3Code.where.looking": "Looking",
  "marketplace.t3Code.where.notRunning": "Not running",
  "marketplace.t3Code.where.foundHint": "{address} · version {version}",
  "marketplace.t3Code.where.notRunningHint": "Open T3 Code on this computer to use it here.",
  "marketplace.t3Code.where.notRunningServerHint": "Start T3 Code on {name} to use it there.",
  "marketplace.t3Code.where.other": "Another computer",
  "marketplace.t3Code.where.otherHint": "Use its MCP URL from T3 Code › Settings › Sharing & access.",
  "marketplace.t3Code.where.address": "MCP URL",
  "marketplace.t3Code.where.invalid": "Paste the MCP URL that T3 Code shows.",
  "marketplace.t3Code.where.notSecure":
    "Sign-in needs an https address. Turn on T3 Connect in T3 Code and use its MCP URL.",
  "marketplace.t3Code.agents.title": "Choose the agents that use T3 Code",
  "marketplace.t3Code.agents.description":
    "Only these agents get the T3 Code tools. You can change this later on this page.",
  "marketplace.t3Code.agents.label": "Agents that can use T3 Code",
  "marketplace.plugin.canva.tagline": "Designs, assets and exports",
  "marketplace.plugin.canva.description":
    "Canva lets users create and edit designs in words, search their own design library, upload and organize assets, export in the format a channel needs, and leave comments where the work is. Each user signs in to their own Canva account, and the agent can do what that account can do.",
  "marketplace.plugin.canva.app":
    "Design creation and editing, library search, asset and brand management, exports, and comments, over one MCP server.",
  "marketplace.plugin.canva.prompt.recentDesign": "Show me my most recently edited Canva design.",
  "marketplace.plugin.canva.prompt.socialResize": "Resize my launch poster for Instagram and export both as PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "Turn these release notes into a six-slide Canva presentation.",
  "marketplace.plugin.linear.tagline": "Issues and project triage",
  "marketplace.plugin.linear.description":
    "Linear lets agents list assigned issues, triage the backlog, update statuses, and draft new issues in the workspace the signed-in account belongs to. Each user signs in to their own Linear account through the browser.",
  "marketplace.plugin.linear.app":
    "Issue search, triage, status updates, and issue creation, over Linear's MCP server with browser sign-in.",
  "marketplace.plugin.linear.prompt.myWeek": "What is assigned to me this week?",
  "marketplace.plugin.linear.prompt.backlog": "Triage the backlog: what is stale, blocked, or missing an owner?",
  "marketplace.plugin.linear.prompt.newIssue": "File an issue for the crash in the sync queue with reproduction steps.",
  "marketplace.plugin.notion.tagline": "Docs and knowledge base",
  "marketplace.plugin.notion.description":
    "Notion lets agents read and write pages, search the workspace, and keep meeting notes and specs where the team already works. Each user signs in to their own Notion account through the browser.",
  "marketplace.plugin.notion.app":
    "Page search, reading, writing, and workspace navigation, over Notion's MCP server with browser sign-in.",
  "marketplace.plugin.notion.prompt.findSpec": "Find the current launch spec and summarize the open questions.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Turn these bullets into a structured meeting note in my team space.",
  "marketplace.plugin.notion.prompt.updateDoc": "Update the onboarding doc with the new release checklist.",
  "marketplace.plugin.cobrain.tagline": "Shared memory for your AI agents",
  "marketplace.plugin.cobrain.description":
    "Cobrain is a Markdown memory that every AI you connect can read and write. Agents load the context of a client or project before working, search past notes and decisions, and save what they learn so the next thread starts where the last one ended. Each user signs in to their own Cobrain account.",
  "marketplace.plugin.cobrain.app": "Read, search and write notes in your Cobrain brain over one MCP server.",
  "marketplace.plugin.cobrain.prompt.startSession": "Load my Cobrain context for this project before we start.",
  "marketplace.plugin.cobrain.prompt.searchDecision": "Search my Cobrain notes for what we decided about pricing.",
  "marketplace.plugin.cobrain.prompt.saveNote": "Save a note in Cobrain with what we did today and what is left.",
  "marketplace.plugin.honcho.tagline": "Your memory across AI tools",
  "marketplace.plugin.honcho.description":
    "Honcho by Plastic Labs gives agents a long-term memory of you that other AI tools you connect can share. Agents save what they learn, and Honcho reasons over it to build a model of your preferences, goals and ways of working. Agents ask it questions before they start. OpenBot agents keep their own memory too; Honcho is the memory that follows you to other tools. Messages that agents save go to your Honcho account.",
  "marketplace.plugin.honcho.app": "Save and query long-term memory in your Honcho workspaces over one MCP server.",
  "marketplace.plugin.honcho.prompt.recall": "Ask Honcho what it knows about how I like to work before we start.",
  "marketplace.plugin.honcho.prompt.save": "Save the decisions from this thread to Honcho.",
  "marketplace.plugin.honcho.prompt.preferences": "What does Honcho say about my writing style? Use it for this draft.",
  "marketplace.plugin.honcho.hint.apiKey": "Create a key at app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Memory that learns over time",
  "marketplace.plugin.hindsight.description":
    "Hindsight by Vectorize gives agents a long-term memory in Hindsight Cloud. Agents retain facts and events, recall them by meaning, time and entity, and reflect on them to form mental models. Memories are kept in banks, and agents can make a bank for each project or person. OpenBot agents keep their own memory too; Hindsight is the memory that other AI tools you connect can share. What agents retain goes to your Hindsight Cloud account.",
  "marketplace.plugin.hindsight.app":
    "Retain, recall and reflect on memories in your Hindsight Cloud banks over one MCP server.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Recall from Hindsight what we know about this project before we start.",
  "marketplace.plugin.hindsight.prompt.retain":
    "Retain the decisions and open questions from this thread in Hindsight.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Reflect on my Hindsight memories: what patterns do you see in my last month of work?",
  "marketplace.plugin.hindsight.hint.apiKey": "Create a key on the Connect page of Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Designs and prototypes",
  "marketplace.plugin.figma.description":
    "Figma lets agents read design files, inspect components, styles and variables, and hand production specs to engineers. It connects to the MCP server in the Figma desktop app, on this computer. The server can read designs only; write support is in progress.",
  "marketplace.plugin.figma.app":
    "Design context, metadata, variables and screenshots, over the MCP server in the Figma desktop app. Read-only for now.",
  "marketplace.plugin.figma.prompt.handoff": "Hand off the checkout file: list screens, components, and styles.",
  "marketplace.plugin.figma.prompt.audit": "Audit this file for inconsistent spacing and color use.",
  "marketplace.plugin.figma.prompt.assets": "Extract the marketing icons at 2x for the app bundle.",
  "marketplace.plugin.paper.tagline": "Design canvas built on HTML and CSS",
  "marketplace.plugin.paper.description":
    "Paper lets agents read and write the design file that is open in Paper Desktop: inspect artboards, selections, computed styles, JSX and tokens, and create or change frames, text and styles. Install Paper Desktop, open it once, and open a file before you start. OpenBot starts the Paper CLI that Paper Desktop installs. Paper needs no key. Write tools change the open file, so review each write before you approve it.",
  "marketplace.plugin.paper.app":
    "Reads and writes the open Paper Desktop file, over the local MCP server that the Paper CLI relays. Needs Paper Desktop with a file open.",
  "marketplace.plugin.paper.prompt.implement":
    "Implement the selected Paper frame in this codebase, with our code conventions.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Use the styles in this repository and design a settings page in Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "List the design tokens in the open Paper file and compare them with our theme.",
  "marketplace.plugin.higgsfield.tagline": "AI images, videos and audio",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield lets agents generate images, videos, characters and audio with Higgsfield models such as Seedance, Kling, Veo and MiniMax Hailuo, check the credit balance, and browse the Asset Library. Results are saved to the user's Higgsfield Assets. Each user signs in to their own Higgsfield account through the browser. Every generation uses credits of that account at standard rates, also on an unlimited plan.",
  "marketplace.plugin.higgsfield.app":
    "Image, video and audio generation, characters, credits and assets, over Higgsfield's MCP server with browser sign-in.",
  "marketplace.plugin.higgsfield.prompt.credits": "How many Higgsfield credits do I have?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Make a Higgsfield product photo of a ceramic mug on a wooden table.",
  "marketplace.plugin.higgsfield.prompt.clip": "Make a 5-second Higgsfield video of waves at sunset.",
  "marketplace.plugin.sunra.tagline": "AI images, videos, audio and 3D",
  "marketplace.plugin.sunra.description":
    "Sunra lets agents make images, videos, audio and 3D models with models such as GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling and Veo, check the credit balance, and read the results. Results go to a project in the user's Sunra account. Each user signs in to their own Sunra account through the browser. Sunra first quotes the cost of each generation, and spends credits of that account only after it is confirmed.",
  "marketplace.plugin.sunra.app":
    "Image, video, audio and 3D generation, credits and results, over Sunra's MCP server with browser sign-in.",
  "marketplace.plugin.sunra.prompt.balance": "How many Sunra credits do I have?",
  "marketplace.plugin.sunra.prompt.poster": "Make a Sunra poster of a night market in the rain, in portrait format.",
  "marketplace.plugin.sunra.prompt.clip":
    "Make a 5-second Sunra video of a paper boat on a river. Tell me the cost first.",
  "marketplace.plugin.elevenlabs.tagline": "Speech, voices and voice agents",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs lets agents turn text into speech, work with voices, and create, test and review ElevenLabs voice agents and their conversations. Generated audio comes back as a short-lived download link. Each user signs in to their own ElevenLabs account through the browser, and each generation uses credits of that account.",
  "marketplace.plugin.elevenlabs.app":
    "Text to speech, voices, and voice agent management, over ElevenLabs' MCP server with browser sign-in.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Read this paragraph aloud with a calm ElevenLabs voice and give me the audio.",
  "marketplace.plugin.elevenlabs.prompt.agents": "List my ElevenLabs voice agents and the voice each one uses.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Summarize the last ten conversations of my support voice agent.",
  "marketplace.plugin.appleApps.tagline": "Mail, Calendar and more on your Mac",
  "marketplace.plugin.appleApps.description":
    "Apple apps lets agents use Mail, Calendar, Contacts, Reminders, Notes, Messages and Safari on this Mac. It works on macOS only. OpenBot starts mcp-icloud, a community server that is not made by Apple or OpenBot. The server controls the apps through AppleScript, on this computer, and needs no account and no key. When you install it, OpenBot can ask macOS for access to all of these apps at once, with one prompt for each app. If you do not, macOS asks the first time an agent uses an app. To change this later, open System Settings › Privacy & Security › Automation. Agents can send email and iMessages, and change or delete events, contacts and reminders, so review each write before you approve it. What the tools read, such as email text, goes to the model provider of the agent.",
  "marketplace.plugin.appleApps.app":
    "Mail, Calendar, Contacts, Reminders, Notes, Messages and Safari, over the local mcp-icloud server. Needs macOS and Automation access.",
  "marketplace.plugin.appleApps.prompt.unread": "Summarize my unread email in Apple Mail from today.",
  "marketplace.plugin.appleApps.prompt.today": "What is on my Apple Calendar today and tomorrow?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Find the latest email about the project meeting and add the meeting to my calendar.",
  "marketplace.plugin.sentry.tagline": "Errors and crash triage",
  "marketplace.plugin.sentry.description":
    "Sentry lets agents search recent errors, inspect stack traces and affected releases, and summarize what broke after a deploy. Each user signs in to their own Sentry account through the browser.",
  "marketplace.plugin.sentry.app":
    "Error search, issue inspection, and release health, over Sentry's MCP server with browser sign-in.",
  "marketplace.plugin.sentry.prompt.newErrors": "What new errors appeared since yesterday's deploy?",
  "marketplace.plugin.sentry.prompt.topCrash": "Explain the top crash in the mobile project and its likely cause.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "How healthy is the current release compared to the last one?",
  "marketplace.plugin.gitlab.tagline": "Issues, merge requests and pipelines",
  "marketplace.plugin.gitlab.description":
    "GitLab lets agents search projects, read and create issues, review and update merge requests, read repository files and commits, and check CI pipelines and jobs on GitLab.com. Each user signs in to their own GitLab account through the browser. Agents get the same permissions as the user: they can push commits, change issues and merge requests, and merge them. For a self-hosted GitLab, add an MCP server with your GitLab address followed by /api/v4/mcp in the MCP servers settings, and sign in there.",
  "marketplace.plugin.gitlab.app":
    "Projects, issues, merge requests, repositories and CI pipelines, over GitLab's MCP server with browser sign-in.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Which merge requests wait for my review?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Why did the last pipeline on the default branch fail?",
  "marketplace.plugin.gitlab.prompt.newIssue": "File an issue for the crash in the sync queue with reproduction steps.",
  "marketplace.plugin.vercel.tagline": "Deployments, build logs and projects",
  "marketplace.plugin.vercel.description":
    "Vercel lets agents list projects and recent deployments, read build and runtime logs, and find why a build failed. Each user signs in to their own Vercel account through the browser and chooses the teams that agents can use. In those teams, agents get the same rights as the user's account. They can also change environment variables, domains, DNS records and deployments, and buy domains.",
  "marketplace.plugin.vercel.app":
    "Projects, deployments, build logs, and runtime logs, over Vercel's MCP server with browser sign-in.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Why did the last production deployment fail?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "List the deployments from today and their status.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Which routes had runtime errors in the last hour?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, storage and logs",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare lets agents list and manage Workers, DNS records, R2, D1 and KV through the Cloudflare API, query Workers logs, and search the Cloudflare docs. Each user signs in to their own Cloudflare account through the browser. On Cloudflare's consent page, choose Read only: the default, Minimal, does not let agents see Workers, logs or DNS records. With write permissions, agents can deploy and delete Workers, change DNS records and change other account settings.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, storage, and logs, over Cloudflare's API MCP server with browser sign-in.",
  "marketplace.plugin.cloudflare.prompt.workers": "Which Workers are deployed in my Cloudflare account?",
  "marketplace.plugin.cloudflare.prompt.errors": "Which Cloudflare Workers logged errors in the last hour?",
  "marketplace.plugin.cloudflare.prompt.dns": "List the DNS records of each zone in my Cloudflare account.",
  "marketplace.plugin.supabase.tagline": "Databases, logs and edge functions",
  "marketplace.plugin.supabase.description":
    "Supabase lets agents list projects, run SQL, read table schemas and logs, check security and performance advisors, manage edge functions and branches, and search the Supabase docs. Each user signs in to their own Supabase account through the browser and chooses an organization. Agents get full access: they can run SQL that changes or deletes data, apply migrations, deploy edge functions, and create or pause projects.",
  "marketplace.plugin.supabase.app":
    "Databases, logs, and edge functions, over Supabase's MCP server with browser sign-in.",
  "marketplace.plugin.supabase.prompt.projects": "Which projects are in my Supabase organization?",
  "marketplace.plugin.supabase.prompt.tables": "List the tables and columns of my Supabase database.",
  "marketplace.plugin.supabase.prompt.errors": "Which errors did my Supabase project log in the last hour?",
  "marketplace.plugin.context7.tagline": "Current library documentation",
  "marketplace.plugin.context7.description":
    "Context7 fetches current documentation and API references for libraries and frameworks, so answers use the version the project actually runs. It needs no account and no key.",
  "marketplace.plugin.context7.app":
    "Current library documentation lookup, over the Context7 MCP server with no sign-in.",
  "marketplace.plugin.context7.prompt.apiCheck": "What is the current API for virtualized lists in this framework?",
  "marketplace.plugin.context7.prompt.migrate": "What changed between v2 and v3 of this router?",
  "marketplace.plugin.context7.prompt.example": "Show a current example for authenticated file uploads.",
  "marketplace.plugin.stripe.tagline": "Payments and billing review",
  "marketplace.plugin.stripe.description":
    "Stripe lets agents look up payments, customers, and invoices, and draft payment links, in the account the signed-in user can reach. Each user signs in to their own Stripe account through the browser.",
  "marketplace.plugin.stripe.app":
    "Payment, customer, and invoice lookup, over Stripe's MCP server with browser sign-in.",
  "marketplace.plugin.stripe.prompt.payment": "Look up this payment and explain why it failed.",
  "marketplace.plugin.stripe.prompt.customer": "Summarize this customer's invoices and outstanding balance.",
  "marketplace.plugin.stripe.prompt.link": "Draft a payment link for the Pro plan at 49 per month.",
  "marketplace.plugin.revenuecat.tagline": "Subscriptions, products and paywalls",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat lets agents read and change the setup of your in-app subscriptions: apps, products, entitlements, offerings, packages, paywalls and experiments. Agents can also look up customers and their purchases, and read charts and metrics. A RevenueCat secret API key goes into one Authorization header. The key reaches one project. With a read-only key, agents can only read. With a write key, agents can submit products to the App Store for review, grant entitlements to customers, and delete packages, targeting rules and webhooks.",
  "marketplace.plugin.revenuecat.app":
    "Products, entitlements, offerings, paywalls and metrics, over RevenueCat's MCP server with a secret API key.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Which offerings and packages does my RevenueCat project have?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "How did my RevenueCat revenue and active subscriptions change this month?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Which entitlements does this RevenueCat customer have, and when do they expire?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "In the RevenueCat dashboard, open API keys in your project and create a secret API key. A read-only key is enough to view data.",
  "marketplace.plugin.posthog.tagline": "Product analytics and flags",
  "marketplace.plugin.posthog.description":
    "PostHog lets agents query events and funnels, inspect feature flags, and summarize what changed after a release. A personal API key from the project settings goes into one Authorization header.",
  "marketplace.plugin.posthog.app":
    "Event, funnel, and feature-flag access, over PostHog's MCP server with a personal API key.",
  "marketplace.plugin.posthog.prompt.funnel": "How does the signup funnel look for the last 14 days?",
  "marketplace.plugin.posthog.prompt.flag": "Which feature flags are enabled for this user?",
  "marketplace.plugin.posthog.prompt.release": "Did activation change after last week's release?",
  "marketplace.plugin.airtable.tagline": "Bases and records",
  "marketplace.plugin.airtable.description":
    "Airtable lets agents list bases, read and update records, and summarize table contents. An API key from the account page is passed to the local server as one environment variable.",
  "marketplace.plugin.airtable.app":
    "Base listing and record access, over a local MCP server with an Airtable API key.",
  "marketplace.plugin.airtable.prompt.bases": "What bases do I have access to?",
  "marketplace.plugin.airtable.prompt.records": "Summarize the launch tracker table.",
  "marketplace.plugin.airtable.prompt.update": "Mark the shipped features as done in the roadmap base.",
  "marketplace.plugin.firecrawl.tagline": "Web extraction and search",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl lets agents scrape pages, extract structured data, and search the web through one API. An API key from the Firecrawl dashboard is passed to the local server as one environment variable.",
  "marketplace.plugin.firecrawl.app":
    "Page scraping, extraction, and web search, over a local MCP server with a Firecrawl API key.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Extract the pricing table from this page as structured data.",
  "marketplace.plugin.firecrawl.prompt.research": "Research competitor pricing and cite each source page.",
  "marketplace.plugin.firecrawl.prompt.monitor": "What changed on our changelog page this month?",
  "marketplace.plugin.braveSearch.tagline": "Private web search",
  "marketplace.plugin.braveSearch.description":
    "Brave Search lets agents search the web and local results without tracking. An API key from the Brave Search API dashboard is passed to the local server as one environment variable.",
  "marketplace.plugin.braveSearch.app": "Web and local search, over a local MCP server with a Brave API key.",
  "marketplace.plugin.braveSearch.prompt.search": "What are reviewers saying about this framework version?",
  "marketplace.plugin.braveSearch.prompt.news": "Find today's announcements for this product area.",
  "marketplace.plugin.braveSearch.prompt.compare": "Compare these two vendors with cited sources.",
  "marketplace.plugin.obsidian.tagline": "Notes in your vault",
  "marketplace.plugin.obsidian.description":
    "Obsidian lets agents search, read and write the notes in your vault, so the vault can be their memory. The local server connects to the Local REST API plugin in the Obsidian app on this computer. The plugin's API key is passed to the local server as one environment variable. Keep Obsidian open while agents use it.",
  "marketplace.plugin.obsidian.app":
    "Note search, reading and editing, over a local MCP server with the Local REST API plugin key.",
  "marketplace.plugin.obsidian.prompt.recall": "What do my notes say about the decisions on this project?",
  "marketplace.plugin.obsidian.prompt.save": "Save this decision as a new note in my vault.",
  "marketplace.plugin.obsidian.prompt.log": "Add a summary of today's work to my Work log note.",
  "marketplace.plugin.obsidian.hint.apiKey": "In Obsidian, open Settings > Local REST API and copy the API key.",
  "marketplace.plugin.resend.tagline": "Transactional email",
  "marketplace.plugin.resend.description":
    "Resend lets agents send transactional email and check delivery through one API. An API key from the Resend dashboard is passed to the local server as one environment variable.",
  "marketplace.plugin.resend.app": "Email sending and delivery checks, over a local MCP server with a Resend API key.",
  "marketplace.plugin.resend.prompt.send": "Send the launch announcement draft to the beta list.",
  "marketplace.plugin.resend.prompt.status": "Did the invoice email reach the customer?",
  "marketplace.plugin.resend.prompt.template": "Draft a password-reset email for the new flow.",
  "marketplace.plugin.omnisend.tagline": "Email and SMS marketing",
  "marketplace.plugin.omnisend.description":
    "Omnisend lets agents read campaign and form reports, find contacts and segments, and create and edit campaigns, automations, email templates, forms and products. Each user connects with an API key from their own Omnisend account. Agents can do what the key allows, which can include sending campaigns and deleting data.",
  "marketplace.plugin.omnisend.app":
    "Campaigns, automations, contacts, segments, forms and reports, over Omnisend's MCP server with an API key.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "How did last week's campaigns perform compared to the week before?",
  "marketplace.plugin.omnisend.prompt.segment":
    "How many contacts are in the VIP segment, and how did it change this month?",
  "marketplace.plugin.omnisend.prompt.draftCampaign": "Draft a campaign for the new collection, but do not send it.",
  "marketplace.plugin.postiz.tagline": "Social media scheduling",
  "marketplace.plugin.omnisend.hint.apiKey": "In Omnisend, open Store settings > API keys and create a key.",
  "marketplace.plugin.postiz.description":
    "Postiz lets agents list your social media channels, and draft, schedule and publish posts on more than 30 networks, such as X, LinkedIn, Instagram and TikTok. Agents can also upload media and make AI images and videos. Sign in to your Postiz account through the browser, or paste the API key from Settings › Developers in Postiz. All Postiz cloud plans include API access. Agents can publish a post immediately, so review each post before you approve it.",
  "marketplace.plugin.postiz.app":
    "Channels, drafts, scheduled posts and media, over Postiz's MCP server with browser sign-in or an API key.",
  "marketplace.plugin.postiz.prompt.channels": "Which social media channels are connected to Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Which posts are scheduled for next week?",
  "marketplace.plugin.postiz.prompt.draft": "Draft a LinkedIn post about our new release, but do not schedule it.",
  "marketplace.plugin.postey.tagline": "Social posts, auto DMs and a Store",
  "marketplace.plugin.postey.description":
    "Postey lets agents draft, schedule and publish social posts on Instagram, LinkedIn, X, TikTok, YouTube Shorts, Threads, Bluesky, Facebook and Pinterest, with its own caption for each network. Agents can also repurpose videos, set up comment-to-DM automations on Instagram and X, reply to comments, run a Store page that sells digital products and bookings, read post and Store analytics, and work in teams. Sign in to your Postey account through the browser, or paste an MCP key from Settings › AI & Agents › Advanced in Postey. Connecting an agent needs a paid plan or the 7-day trial. Posts stay drafts until you approve them, but agents can publish, so review each post before you approve it.",
  "marketplace.plugin.postey.app":
    "Accounts, drafts, scheduled posts, comment automations, the Store and analytics, over Postey's MCP server with browser sign-in or an MCP key.",
  "marketplace.plugin.postey.prompt.accounts": "Which social accounts are connected to Postey?",
  "marketplace.plugin.postey.prompt.week": "What is scheduled for next week?",
  "marketplace.plugin.postey.prompt.draft":
    "Draft a LinkedIn and an X post about our launch, each with its own caption, but do not schedule them.",
  "marketplace.plugin.trypost.tagline": "Social media scheduling",
  "marketplace.plugin.trypost.description":
    "TryPost lets agents list your connected channels, and draft, schedule, queue and publish posts on X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest and more. Agents can also read analytics, manage ideas and approvals, and set posting times. Sign in to your TryPost account through the browser and choose a workspace. Agents can publish a post immediately, so review each post before you approve it.",
  "marketplace.plugin.trypost.app":
    "Channels, posts, queue, ideas and analytics, over TryPost's MCP server with browser sign-in.",
  "marketplace.plugin.trypost.prompt.week": "Which posts are scheduled for this week?",
  "marketplace.plugin.trypost.prompt.draft": "Draft a LinkedIn post about our new release, but do not schedule it.",
  "marketplace.plugin.trypost.prompt.analytics": "Which of my posts from last month had the most engagement?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub and 1,000+ more apps",
  "marketplace.plugin.composio.description":
    "Composio connects your agents to Gmail, Slack, GitHub and more than 1,000 other apps through one MCP server. Sign in with your Composio account. When an agent needs an app, it asks you to connect that app.",
  "marketplace.plugin.composio.app":
    "The apps you connect in your Composio account. An agent asks you to connect an app when it needs it.",
  "marketplace.plugin.composio.prompt.inbox": "Summarize my unread email and draft replies to the urgent ones.",
  "marketplace.plugin.composio.prompt.handoff": "Post a summary of this pull request to our team channel.",
  "marketplace.plugin.composio.prompt.apps": "Which apps and actions can you use through Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Use the Composio Connect key that starts with ck_. Find it in your Composio account, in Settings > Sessions & API Key. A project key that starts with ak_ does not work here, because it needs its own session address.",
  "marketplace.plugin.neon.tagline": "Postgres projects, branches and migrations",
  "marketplace.plugin.neon.description":
    "Neon lets agents list projects and branches, run SQL, read table schemas, test schema changes on a temporary branch, find slow queries, and search the Neon docs. Each user signs in to their own Neon account through the browser and can choose read-only access when they authorize. With full access, agents can run SQL that changes or deletes data, and create, reset or delete branches, databases and projects. Neon recommends its MCP server for development and testing, not for production databases.",
  "marketplace.plugin.neon.app":
    "Postgres projects, branches, SQL, and migrations, over Neon's MCP server with browser sign-in.",
  "marketplace.plugin.neon.prompt.projects": "Which projects and branches are in my Neon account?",
  "marketplace.plugin.neon.prompt.slowQueries": "Which queries are the slowest on my Neon database, and why?",
  "marketplace.plugin.neon.prompt.migration":
    "Add an index on the orders table in a temporary branch, and show me the result before you apply it.",
  "marketplace.plugin.prisma.tagline": "Postgres databases, backups and Compute apps",
  "marketplace.plugin.prisma.description":
    "Prisma lets agents list and create Prisma Postgres databases, read schemas, run SQL, list backups and restore them to a new database, manage Object Storage buckets, read Compute builds and logs, and search the Prisma docs. Each user signs in to their own Prisma account through the browser and selects a workspace. Agents get full access: they can run SQL that changes or deletes data, update schemas, delete databases and buckets, and stop, roll back or delete Compute deployments.",
  "marketplace.plugin.prisma.app":
    "Databases, SQL, backups, and Compute apps, over Prisma's MCP server with browser sign-in.",
  "marketplace.plugin.prisma.prompt.databases": "Which databases are in my Prisma workspace?",
  "marketplace.plugin.prisma.prompt.backups": "Show me all available backups of my database.",
  "marketplace.plugin.prisma.prompt.logs": "Show the runtime logs of my latest Compute deployment.",
  "marketplace.plugin.netlify.tagline": "Projects, deploys and request logs",
  "marketplace.plugin.netlify.description":
    "Netlify lets agents list projects and deploys, read edge request logs, create projects, and deploy code to an existing project. Each user signs in to their own Netlify account through the browser. Agents get the same access as the user's account: they can change environment variables, forms and visitor access, install or remove extensions, and delete form submissions and environment variables.",
  "marketplace.plugin.netlify.app":
    "Projects, deploys, request logs, and site settings, over Netlify's MCP server with browser sign-in.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "What is the status of the latest deploy of each of my Netlify projects?",
  "marketplace.plugin.netlify.prompt.errors": "Which URLs of my site returned server errors in the last day?",
  "marketplace.plugin.netlify.prompt.deploy": "Deploy this folder to my existing Netlify project.",
  "marketplace.plugin.railway.tagline": "Projects, services and deployments",
  "marketplace.plugin.railway.description":
    "Railway lets agents list projects and services, create projects, redeploy services, and manage feature flags. Agents can also give multi-step work to the Railway Agent, which reads logs, finds why a deploy failed, creates services and sets variables. Each user signs in to their own Railway account through the browser and chooses the workspaces and projects that agents can use. Agents get full access in those projects: they can deploy staged changes, delete feature flags, and change services, variables, databases and networking through the Railway Agent.",
  "marketplace.plugin.railway.app":
    "Projects, services, and deployments, over Railway's MCP server with browser sign-in.",
  "marketplace.plugin.railway.prompt.projects": "Which projects and services are in my Railway workspace?",
  "marketplace.plugin.railway.prompt.crash": "Why does my backend service on Railway crash on deploy?",
  "marketplace.plugin.railway.prompt.redeploy": "Redeploy the API service in my Railway project.",
  "marketplace.plugin.render.tagline": "Services, deploys and logs",
  "marketplace.plugin.render.description":
    "Render lets agents list workspaces and services, read logs, events and metrics, see the deploy history, trigger deploys, and run read-only SQL on Render Postgres. A Render API key goes into one Authorization header. The key reaches every workspace of the Render account. Agents can create web services, static sites, cron jobs, Postgres databases and Key Value instances, which can cost money, and they can replace the environment variables of a service. The server cannot delete a resource.",
  "marketplace.plugin.render.app": "Services, deploys, logs, and metrics, over Render's MCP server with an API key.",
  "marketplace.plugin.render.prompt.services": "Which services are in my Render workspace?",
  "marketplace.plugin.render.prompt.logs": "Which errors did my Render web service log in the last hour?",
  "marketplace.plugin.render.prompt.deploy": "Why did the last deploy of my Render service fail?",
  "marketplace.plugin.atlassian.tagline": "Jira work items and Confluence pages",
  "marketplace.plugin.atlassian.description":
    "Atlassian lets agents search and read Jira work items, Confluence pages and Bitbucket pull requests, and create or update work items, pages and comments. Each user signs in to their own Atlassian account through the browser and approves the access on a consent screen. Agents get the same permissions as the user: they can change work items and pages, change page permissions, and merge pull requests. Tools that delete Jira data stay off until an organization admin turns them on. Each tool call uses Rovo credits.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence, and Bitbucket, over Atlassian's MCP server with browser sign-in.",
  "marketplace.plugin.atlassian.prompt.assigned": "Which open Jira work items are assigned to me?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Find the Confluence page about our release process and summarize it.",
  "marketplace.plugin.atlassian.prompt.newItem": "Create a Jira work item for the login bug with steps to reproduce.",
  "marketplace.plugin.todoist.tagline": "Tasks, projects and reminders",
  "marketplace.plugin.todoist.description":
    "Todoist lets agents find tasks by date, text, label or filter, add and reschedule tasks, and manage projects, sections, labels, comments and reminders. Each user signs in to their own Todoist account through the browser. Agents get read and write access: they can change, complete and delete tasks, projects and other items.",
  "marketplace.plugin.todoist.app": "Tasks, projects, and reminders, over Todoist's MCP server with browser sign-in.",
  "marketplace.plugin.todoist.prompt.today": "Which Todoist tasks are due today?",
  "marketplace.plugin.todoist.prompt.capture": "Add these action items to my Todoist Inbox.",
  "marketplace.plugin.todoist.prompt.overdue": "Move my overdue Todoist tasks to tomorrow.",
  "marketplace.plugin.ticktick.tagline": "Tasks, lists, habits and focus",
  "marketplace.plugin.ticktick.description":
    "TickTick lets agents search and filter tasks, add and update tasks, and manage lists, sections, folders, tags and comments. Agents can also read and change habits and focus records, and read events from the calendars connected to TickTick. Each user signs in to their own TickTick account through the browser. Agents get read and write access: they can complete, move and delete tasks, and delete tags and focus records.",
  "marketplace.plugin.ticktick.app":
    "Tasks, lists, habits and focus records, over TickTick's MCP server with browser sign-in.",
  "marketplace.plugin.ticktick.prompt.today": "Which TickTick tasks are due today?",
  "marketplace.plugin.ticktick.prompt.capture": "Add these action items to my TickTick Inbox.",
  "marketplace.plugin.ticktick.prompt.week": "Which TickTick tasks did I complete last week?",
  "marketplace.plugin.trello.tagline": "Boards, lists and cards",
  "marketplace.plugin.trello.description":
    "Trello lets agents search and read boards, lists, cards, checklists and comments, create boards and cards, move lists and cards, mark cards done, and add checklists, comments and labels. Agents can also read and add cards in the user's Trello Inbox, and read Planner events, which can come from a connected Google or Outlook calendar. Each user signs in to their own Trello account through the browser and chooses the workspaces on a consent screen. Agents get the same permissions as the user in those workspaces. They can archive cards and lists, but the server cannot delete anything permanently.",
  "marketplace.plugin.trello.app": "Boards, lists, and cards, over Trello's MCP server with browser sign-in.",
  "marketplace.plugin.trello.prompt.myCards": "Which Trello cards are assigned to me?",
  "marketplace.plugin.trello.prompt.board": "Summarize what is in progress on my Trello board.",
  "marketplace.plugin.trello.prompt.newCards": "Add these action items as cards to my Trello board.",
  "marketplace.plugin.gmail.tagline": "Email search, drafts and labels",
  "marketplace.plugin.gmail.description":
    "Gmail lets agents search and read email threads and messages, write drafts, add and remove labels, create labels, move email to the trash and back, and mark email as spam. An agent sends email only with approval: it writes a draft, OpenBot shows the recipients, the subject and the body, and the email goes only when the server owner or an admin presses Send. Agents cannot delete email permanently. This is Google's official Gmail MCP server, which is in Developer Preview. Each user signs in to their own Google account through the browser and approves access on Google's consent page. OpenBot has its own Google sign-in app, so the user does not set up Google Cloud. An email from another person can contain instructions for the agent, so check what the agent does after it reads untrusted email.",
  "marketplace.plugin.gmail.app":
    "Email search, drafts, labels, and trash, over Google's Gmail MCP server with browser sign-in.",
  "marketplace.plugin.gmail.prompt.unread": "Summarize my unread email from today.",
  "marketplace.plugin.gmail.prompt.thread":
    "Label the unread newsletters from this week as Newsletters and move them to the trash.",
  "marketplace.plugin.gmail.prompt.draft": "Write a draft reply to the latest email from my manager.",
  "marketplace.plugin.googleDrive.tagline": "Search, read and add files",
  "marketplace.plugin.googleDrive.description":
    "Google Drive lets agents search files, list recent files, read file content and details, see who has access to a file, and create and copy files. Agents can read all the files that the user can open. They can create files and copy any file that they can read. Google's Drive server has no tool that changes, moves or deletes a file. This is Google's official Drive MCP server, which is in Developer Preview. Each user signs in to their own Google account through the browser and approves access on Google's consent page. OpenBot has its own Google sign-in app, so the user does not set up Google Cloud. A file from another person can contain instructions for the agent, so check what the agent does after it reads an untrusted file.",
  "marketplace.plugin.googleDrive.app":
    "File search, reading, and file creation, over Google's Drive MCP server with browser sign-in.",
  "marketplace.plugin.googleDrive.prompt.find": "Find the marketing plan in my Google Drive and summarize it.",
  "marketplace.plugin.googleDrive.prompt.recent": "List the files that I used most recently in Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access": "Make a copy of the budget file in my Google Drive for next year.",
  "marketplace.plugin.googleDocs.tagline": "Read and edit documents",
  "marketplace.plugin.googleDocs.description":
    "Google Docs lets agents read documents and change their content. Agents can read all the documents that the user can open, and edit the documents that the user can edit. This is Google's official Docs MCP server, which is in Developer Preview. Each user signs in to their own Google account through the browser and approves access on Google's consent page. OpenBot has its own Google sign-in app, so the user does not set up Google Cloud. A document from another person can contain instructions for the agent, so check what the agent does after it reads an untrusted document.",
  "marketplace.plugin.googleDocs.app":
    "Document reading and editing, over Google's Docs MCP server with browser sign-in.",
  "marketplace.plugin.googleDocs.prompt.summarize": "Summarize the open questions in my launch plan document.",
  "marketplace.plugin.googleDocs.prompt.edit": "Add a short summary at the top of my meeting notes document.",
  "marketplace.plugin.googleDocs.prompt.review": "Find unclear sentences in my project proposal document.",
  "marketplace.plugin.googleSheets.tagline": "Read and update spreadsheets",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets lets agents read spreadsheets and cell values, write values and formulas, add rows and columns, and change spreadsheets. Agents can read all the spreadsheets that the user can open, and change the spreadsheets that the user can edit. This is Google's official Sheets MCP server, which is in Developer Preview. Each user signs in to their own Google account through the browser and approves access on Google's consent page. OpenBot has its own Google sign-in app, so the user does not set up Google Cloud. A spreadsheet from another person can contain instructions for the agent, so check what the agent does after it reads an untrusted spreadsheet.",
  "marketplace.plugin.googleSheets.app":
    "Spreadsheet values, formulas, and updates, over Google's Sheets MCP server with browser sign-in.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Summarize the totals in my budget spreadsheet.",
  "marketplace.plugin.googleSheets.prompt.addRows": "Add these expenses as new rows to my expenses spreadsheet.",
  "marketplace.plugin.googleSheets.prompt.formula": "Add a column with the total of each row to my sales spreadsheet.",
  "marketplace.plugin.googleSlides.tagline": "Read and edit presentations",
  "marketplace.plugin.googleSlides.description":
    "Google Slides lets agents read presentations, slides and slide thumbnails, and change the content of a presentation: add, change and delete slides, text, shapes and images. Agents can read all the presentations that the user can open, and edit the presentations that the user can edit. Google's Slides server has no tool that creates or deletes a presentation. This is Google's official Slides MCP server, which is in Developer Preview. Each user signs in to their own Google account through the browser and approves access on Google's consent page. OpenBot has its own Google sign-in app, so the user does not set up Google Cloud. A presentation from another person can contain instructions for the agent, so check what the agent does after it reads an untrusted presentation.",
  "marketplace.plugin.googleSlides.app":
    "Presentation reading and editing, over Google's Slides MCP server with browser sign-in.",
  "marketplace.plugin.googleSlides.prompt.summary": "Summarize my quarterly review presentation slide by slide.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Add an agenda slide after the title slide of my team meeting presentation.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Find and fix the spelling mistakes in my product launch presentation.",
  "marketplace.plugin.googleCalendar.tagline": "Events, calendars and free time",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar lets agents list calendars, read and search events, find times when people are free, create, change and delete events, and answer invitations. This is Google's official Calendar MCP server, which is in Developer Preview. Each user signs in to their own Google account through the browser and approves access on Google's consent page. OpenBot has its own Google sign-in app, so the user does not set up Google Cloud. An event from another person can contain instructions for the agent, so check what the agent does after it reads an untrusted event.",
  "marketplace.plugin.googleCalendar.app":
    "Calendars, events, and free time, over Google's Calendar MCP server with browser sign-in.",
  "marketplace.plugin.googleCalendar.prompt.today": "What is on my Google Calendar today?",
  "marketplace.plugin.googleCalendar.prompt.week": "Summarize my meetings for this week.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Find a free hour next week and add a meeting with Alex to my calendar.",
  "marketplace.plugin.clickup.tagline": "Tasks, docs and team updates",
  "marketplace.plugin.clickup.description":
    "ClickUp lets agents search tasks, docs, comments and chat, create and update tasks, lists and docs, post comments, send chat messages and track time. Each user signs in to their own ClickUp account through the browser. Agents get the same permissions as the user. They can move tasks to the trash and delete comments.",
  "marketplace.plugin.clickup.app":
    "Tasks, docs, comments, chat and time tracking, over ClickUp's MCP server with browser sign-in.",
  "marketplace.plugin.clickup.prompt.findTasks": "Find my open ClickUp tasks due this week.",
  "marketplace.plugin.clickup.prompt.createTask": "Create a ClickUp task for these action items and assign it to me.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Find the latest project update in ClickUp and summarize the open questions.",
  "marketplace.plugin.coinbase.tagline": "Crypto prices, portfolios and trading",
  "marketplace.plugin.coinbase.description":
    "Coinbase lets agents read prices, balances, portfolios, orders and fees in Coinbase Advanced Trade, preview and place orders, convert between assets, and move funds between portfolios. Each user signs in to their own Coinbase account through the browser. Agents get the same permissions as the user. Orders and conversions use real funds, and agents can pay for x402 requests from the USDC balance.",
  "marketplace.plugin.coinbase.app":
    "Prices, balances, portfolios, orders and conversions, over Coinbase's MCP server with browser sign-in.",
  "marketplace.plugin.coinbase.prompt.balances": "What are my Coinbase balances in each portfolio?",
  "marketplace.plugin.coinbase.prompt.price": "Show the BTC-USD price on Coinbase and how it moved this week.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Preview a 50 USD market buy of ETH on Coinbase. Do not place the order.",
  "marketplace.plugin.robinhood.tagline": "Brokerage accounts and agentic trading",
  "marketplace.plugin.robinhood.description":
    "Robinhood lets agents read the accounts, positions, balances, transaction history and watchlists of a Robinhood customer, read market data, and place stock, options and crypto orders. Each user signs in to their own Robinhood account through the browser. At the first sign-in, Robinhood asks the user to open a separate Agentic account. Agents can trade only in that account, and by default they place orders without asking the user to approve each one.",
  "marketplace.plugin.robinhood.app":
    "Accounts, positions, market data and trades, over Robinhood's MCP server with browser sign-in.",
  "marketplace.plugin.robinhood.prompt.positions": "Summarize my Robinhood positions and how they moved today.",
  "marketplace.plugin.robinhood.prompt.watchlist": "How did each stock on my Robinhood watchlist move this week?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "How much cash is in my Robinhood Agentic account?",
  "marketplace.plugin.huggingface.tagline": "Models, datasets and papers on the Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face lets agents search models, datasets, Spaces, collections and papers on the Hugging Face Hub, read model cards and repository files, preview datasets, and search the Hugging Face documentation. It uses public Hub data and needs no account and no key. The tools only read: agents cannot create repositories or run jobs.",
  "marketplace.plugin.huggingface.app":
    "Model, dataset, Space, paper, and docs search, over Hugging Face's MCP server with no sign-in.",
  "marketplace.plugin.huggingface.prompt.models": "Find small open models for speech recognition on Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Which papers are trending on Hugging Face today?",
  "marketplace.plugin.huggingface.prompt.dataset": "Find a dataset of weather time series and show its columns.",
  "marketplace.auth.apiKey": "API key",
  "marketplace.auth.personalApiKey": "Personal API key",
  "marketplace.auth.createKey": "Create a key",

  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Try in {name}",

  "marketplace.skills.yours": "Your skills",
  "marketplace.skills.seeAll": "See all",
  "marketplace.skills.seeAllName": "See all: {name}",
  "marketplace.skills.none": "No agent has a skill yet.",
  "marketplace.skills.noneHint": "A skill teaches an agent one task. Add one below, or create your own.",
  "marketplace.skills.sourceLabel": "Source",
  "marketplace.skills.source.all": "All",
  "marketplace.skills.source.verified": "Verified",
  "marketplace.skills.source.public": "Public",
  "marketplace.skills.source.verifiedLong": "Verified by OpenBot",
  "marketplace.skills.source.publicLong": "Reviewed by OpenBot",
  "marketplace.skills.sortLabel": "Sort",
  "marketplace.skills.sortName": "Sort: {name}",
  "marketplace.skills.sort.installs": "Most used",
  "marketplace.skills.sort.updated": "Recently updated",
  "marketplace.skills.sort.name": "Name",
  "marketplace.skills.featured": "Featured",
  "marketplace.skills.all": "All skills",
  "marketplace.skills.count": { one: "{count} skill", other: "{count} skills" },
  "marketplace.skills.searchIn": "Search {name}",
  "marketplace.skills.missing": "This skill is not in the Marketplace.",
  "marketplace.skills.state.off": "Off",
  "marketplace.skills.state.repair": "Needs repair",
  "marketplace.skills.state.update": "Update available",
  "marketplace.skills.state.modified": "Changed by you",
  "marketplace.skills.stateOn": "{state} on {agents}",
  "marketplace.skills.version": "Version {version}",
  "marketplace.skills.origin.local": "Made on this computer",
  "marketplace.skills.origin.workspace": "In this agent's folder",
  "marketplace.skills.origin.marketplace": "From the Marketplace · version {version}",
  "marketplace.skills.origin.github": "From GitHub · {repository}",
  "marketplace.skills.github.search": "Search, or paste a GitHub link",
  "marketplace.skills.github.reading": "Looking for skills in the repository",
  "marketplace.skills.github.trust": "OpenBot did not review skills from GitHub. Read a skill before you add it.",
  "marketplace.skills.github.source": "GitHub · {repository} at {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Open {repository} on GitHub",
  "marketplace.skills.status.notAdded": "Not added",
  "marketplace.skills.status.on": "On {agents}",
  "marketplace.skills.agentCount": { one: "{count} agent", other: "{count} agents" },
  "marketplace.skills.allAgents": "all agents",
  "marketplace.skills.agentsTitle": "Agents · {total}",
  "marketplace.skills.agents.search": "Search agents",
  "marketplace.skills.agents.searchName": "Search the agents with {name}",
  "marketplace.skills.agents.noMatch": "No agent matches “{query}”.",
  "marketplace.skills.agents.removeAll": "Remove all",
  "marketplace.skills.agents.removeAllName": {
    one: "Remove {name} from {count} agent",
    other: "Remove {name} from all {count} agents",
  },
  "marketplace.skills.agent.toggle": "{name} for {agent}",
  "marketplace.skills.agent.remove": "Remove",
  "marketplace.skills.agent.removeName": "Remove {name} from {agent}",
  "marketplace.skills.add": "Add",
  "marketplace.skills.addName": "Add {name} to agents",
  "marketplace.skills.addToAgents": "Add to agents",
  "marketplace.skills.onOf": "On {have} of {total}",
  "marketplace.skills.chooseAgents": "{name} is on {agents}. Choose agents",
  "marketplace.skills.dialog.list": "Agents with {name}",
  "marketplace.skills.dialog.search": { one: "Search {count} agent", other: "Search {count} agents" },
  "marketplace.skills.dialog.all": { one: "All {count} agent", other: "All {count} agents" },
  "marketplace.skills.dialog.allMatches": { one: "All {count} match", other: "All {count} matches" },
  "marketplace.skills.dialog.checked": "{checked} of {total}",
  "marketplace.skills.dialog.save": "Save",
  "marketplace.skills.dialog.saveBoth": "Save: add {added}, remove {removed}",
  "marketplace.skills.dialog.addTo": "Add to {agents}",
  "marketplace.skills.dialog.removeFrom": "Remove from {agents}",
  "marketplace.skills.dialog.full": "Skill limit reached",
  "marketplace.skills.dialog.unread": "Skills not read",
  "marketplace.skills.local.gone": "No agent has this skill now.",
  "marketplace.skills.library.deleteTitle": "Delete from library",
  "marketplace.skills.library.deleteDescription":
    "Deletes this skill from the skill library. Agents that have it lose it too.",
  "marketplace.skills.library.confirmTitle": 'Delete "{name}"?',
  "marketplace.skills.library.confirmDescription":
    "This deletes the skill from the skill library. You can't undo this.",
  "marketplace.skills.library.confirm": "Delete skill",
  "marketplace.skills.library.removedFrom": { one: "Removed from {count} agent", other: "Removed from {count} agents" },
  "marketplace.skills.library.unused": "Not on any agent",
  "marketplace.skills.library.selectAll": "Select all",
  "marketplace.skills.library.deleteCount": { one: "Delete {count}", other: "Delete {count}" },
  "marketplace.skills.library.select": "Select {name}",
  "marketplace.skills.library.toDelete": "Skills to delete",
  "marketplace.skills.library.confirmManyTitle": { one: "Delete {count} skill?", other: "Delete {count} skills?" },
  "marketplace.skills.library.confirmManyDescription":
    "No agent has these skills. This deletes them from the skill library. You can't undo this.",
  "marketplace.skills.library.confirmMany": { one: "Delete {count} skill", other: "Delete {count} skills" },

  "marketplace.notice.agentAdded": "{name} added.",
  "marketplace.notice.agentUpdated": "{name} updated.",
  "marketplace.notice.appConnected": "{name} connected.",
  "marketplace.notice.appDisconnected": "{name} disconnected.",
  "marketplace.notice.serverRemoved": "{name} removed.",
  "marketplace.notice.skillInstalled": {
    one: "{name} installed on {count} agent.",
    other: "{name} installed on {count} agents.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} removed from {count} agent.",
    other: "{name} removed from {count} agents.",
  },
  "marketplace.error.skillPartial": "{name} did not change on these agents: {agents}. {reason}",

  "marketplace.error.openLink": "Could not open the link.",
  "marketplace.error.copyLink": "Could not copy the link.",
  "marketplace.error.connectNoServer": "Select a local server to connect this app.",
  "marketplace.error.installNoServer": "Select a local server to install a plugin.",
  "marketplace.error.installNoAgent": "Choose an agent to install this plugin's skills.",
  "marketplace.error.installLocalOnHost":
    "Install {name} on the computer that runs these agents: its app runs its server on that computer.",
  "marketplace.error.installOnHost":
    "Install {name} on the computer that runs these agents: its app needs a browser sign-in.",
  "marketplace.error.appInvalid": "{name} cannot be added: {reason}",
  "marketplace.error.appNotConnected": "Could not connect {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Select a local server to uninstall a plugin.",
  "marketplace.error.uninstallPartial": "Some of {name} could not be removed. {failures}",
  "marketplace.error.actionFailed": "Could not complete the marketplace action. Try again.",
  "marketplace.thisAgent": "this agent",
  "marketplace.plugin.outlookMail.tagline": "Email search, drafts and folders",
  "marketplace.plugin.outlookMail.description":
    "Outlook Mail lets agents search and read email messages and conversations, write and edit drafts, organize folders, and mark messages read or flagged. An agent sends email only with approval: it writes a draft, OpenBot shows the recipients, the subject and the body, and the email goes only when the server owner or an admin presses Send. Agents cannot delete regular email permanently. Works with personal Outlook.com accounts and work or school Microsoft 365 accounts over Microsoft Graph directly from this server. An email from another person can contain instructions for the agent, so check what the agent does after it reads untrusted email.",
  "marketplace.plugin.outlookMail.app":
    "Email search, reading, drafts and folder organization for personal Outlook.com and Microsoft 365 accounts.",
  "marketplace.plugin.outlookMail.prompt.unread": "Summarize my unread Outlook emails from today.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Find the latest emails about the quarterly review and list open action items.",
  "marketplace.plugin.outlookMail.prompt.draft": "Write a draft reply to the latest email from my manager.",
  "marketplace.plugin.outlookCalendar.tagline": "Schedule, events and invitations",
  "marketplace.plugin.outlookCalendar.description":
    "Outlook Calendar lets agents list calendars, read upcoming events, check schedules, create and update events, cancel events, and accept or decline invitations. Works with personal Outlook.com accounts and work or school Microsoft 365 accounts over Microsoft Graph directly from this server. Event invites from other people can contain instructions for the agent, so check changes to shared events.",
  "marketplace.plugin.outlookCalendar.app":
    "Calendar events, scheduling and invitation responses for personal Outlook.com and Microsoft 365 accounts.",
  "marketplace.plugin.outlookCalendar.prompt.today": "What is on my Outlook calendar today and tomorrow?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Schedule a 30-minute project sync tomorrow afternoon on my Outlook calendar.",
  "marketplace.plugin.outlookCalendar.prompt.invites": "Show the calendar invitations I have not responded to yet.",
});
