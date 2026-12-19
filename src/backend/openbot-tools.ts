import {
  CHAT_VISUAL_CONTEXT_LIMIT,
  CHAT_VISUAL_HTML_LIMIT,
  CHAT_VISUAL_MAX_HEIGHT,
  CHAT_VISUAL_MIN_HEIGHT,
  CHAT_VISUAL_TITLE_LIMIT,
} from "@openbot/contracts/chat-visual";
import {
  BUG_REPORT_AREAS,
  BUG_REPORT_FREQUENCIES,
  BUG_REPORT_REGRESSIONS,
  BUG_REPORT_SEVERITIES,
  FEATURE_REQUEST_TYPES,
  FEEDBACK_FINDERS,
  FEEDBACK_SURFACES,
} from "@openbot/contracts/feedback";
import {
  HEALTH_INTERVALS,
  HEALTH_LIMITS,
  HEALTH_TYPES,
  HEALTH_WORKOUT_ACTIVITIES,
  HEALTH_WRITABLE_TYPES,
} from "@openbot/contracts/health";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { API_KEY_NAME_PATTERN, CONNECTOR_IDS, VAULT_API_KEY_LIMIT, VAULT_NOTES_LIMIT } from "@openbot/contracts/ipc";
import { OUTLOOK_CALENDAR_SLUG, OUTLOOK_MAIL_SLUG } from "@openbot/contracts/outlook-mcp";
import { isUiBlockId, UI_BLOCK_LIMITS } from "@openbot/contracts/ui-blocks";
import { z } from "zod";
import pluginCatalog from "../../resources/plugin-catalog/catalog.json";
import { advertisedJsonSchema } from "./agent/advertised-json-schema";
import { addAgentFoldersToolSchema } from "./agent/agent-folders-tool";
import { interruptAgentToolSchema } from "./agent/agent-interrupt-tool";
import { setBrowserProfileToolSchema } from "./agent/browser-profile-tool";
import { createChannelToolSchema, listChannelsToolSchema, updateChannelToolSchema } from "./agent/channel-agent-tools";
import { USER_COMPUTER_ACTIONS, USER_COMPUTER_TOOL } from "./agent/client-computer-tools";
import { setCommitCoAuthorToolSchema } from "./agent/commit-co-author-tool";
import { CREDIT_MEDIA_TOOL_DEFINITIONS } from "./agent/credit-media-tools";
import { CRM_TOOL_DEFINITIONS } from "./agent/crm-tool";
import {
  CUSTOM_WIDGET_TOOL,
  CUSTOM_WIDGET_TOOL_DESCRIPTION,
  customWidgetToolSchema,
} from "./agent/custom-widget-tools";
import { DASHBOARD_PAGE_TOOL_DESCRIPTION, dashboardPageToolSchema } from "./agent/dashboard-page-tools";
import { dashboardToolSchema } from "./agent/dashboard-tools";
import { DATA_TOOL_DEFINITIONS } from "./agent/data-tools";
import { deleteAgentToolSchema } from "./agent/delete-agent-tool";
import { EMAIL_TOOL_DEFINITIONS } from "./agent/email-tool";
import { HISTORY_TOOL_DEFINITIONS } from "./agent/history-tools";
import { readImageToolShape } from "./agent/image-reader";
import {
  libraryFolderArgument,
  listLibraryFoldersToolSchema,
  organizeLibraryToolSchema,
} from "./agent/library-folder-tools";
import { MCP_SERVER_TOOL_DEFINITIONS } from "./agent/mcp-tools";
import { MEMORY_RECALL_TOOL_DEFINITIONS } from "./agent/memory-tool-inputs";
import {
  createAgentToolSchema,
  listModelsToolSchema,
  readAgentToolSchema,
  updateAgentsToolSchema,
  updateProfileToolSchema,
} from "./agent/profile-tools";
import { ROUTINE_NO_UPDATE_TOOL, ROUTINE_REPORT_FAILURE_TOOL } from "./agent/routine-quiet-runs";
import { COMPLETE_ROUTINE_TOOL } from "./agent/routine-tools";
import { captureScreenToolShape } from "./agent/screen-capture";
import {
  assignAgentSectionToolSchema,
  createSectionToolSchema,
  deleteSectionToolSchema,
  renameSectionToolSchema,
} from "./agent/sidebar-tools";
import { LOCAL_SKILL_TOOL_DEFINITIONS } from "./agent/skill-tools";
import { readVideoToolShape } from "./agent/video-reader";
import { CREATE_WEBHOOK_ROUTINE_TOOL, UPDATE_WEBHOOK_ROUTINE_TOOL } from "./agent/webhook-routine-tool";
import {
  CLOSE_TASK_TOOL,
  closeTaskToolSchema,
  MESSAGE_TASK_TOOL,
  messageTaskToolSchema,
  START_TASK_TOOL,
  startTaskToolSchema,
} from "./agent-tasks/agent-tasks";
import {
  AWAIT_EVENT_TOOL,
  awaitEventToolSchema,
  CLOSE_WAIT_TOOL,
  closeWaitToolSchema,
  LIST_WAITS_TOOL,
  listWaitsToolSchema,
} from "./agent-waits/agent-waits";
import { channelHistoryScopeSchema } from "./channel-history-scope";
import { CHANNEL_TOOL_DEFINITIONS } from "./channel-tools";
import { MESSAGING_TOOL_DEFINITIONS } from "./messaging/messaging-tools";
import { ROUTINE_FLOW_TOOL_DEFINITIONS } from "./routine-flows/routine-flow-tools";
import {
  ROUTINE_INSTRUCTION_RULE,
  routineCheckScriptUpdateZodSchema,
  routineCheckScriptZodSchema,
  routineInstructionZodSchema,
  routineLimitPolicyZodSchema,
  routineMissedPolicyUpdateZodSchema,
  routineMissedPolicyZodSchema,
  routineRunPlaceZodSchema,
  routineScheduleZodSchema,
  webhookEventTypeZodSchema,
  webhookFiltersZodSchema,
} from "./routine-tool-schema";
import { WORKFLOW_ANSWER_TOOL_DEFINITION, WORKFLOW_TOOL_DEFINITIONS } from "./workflows/workflow-tools";

interface OpenBotToolDefinition {
  name: string;
  description: string;
  shape: z.ZodRawShape;
}

const VISUAL_PAGE_RULES = [
  "One HTML document, inline CSS and scripts. With remote content off, scripts and CDN/http(s) loads wait for Run page. No local paths, cookies, storage or popups. Web links open externally.",
  "Fluid reply width (360px on phones), transparent html/body, no outer card or banner. Use fixed px chart heights and natural page height, never 100vh or 100% height. Edges clip: use borders, not outlines or shadows.",
  "Theme on :root (dark on desktop), body font/color supplied: --background (transparent), --foreground, --muted-foreground, --muted, --card, --card-foreground, --border, --accent, --destructive, --success, --chart-1 to --chart-6, --radius, --font-sans, --font-mono.",
].join(" ");

const VISUAL_PAGE_ACTIONS = [
  "On click, openbotPage.sendMessage(text) drafts a message for the user to send.",
  `openbotPage.setContext(text) on click quotes state with the next message (max ${CHAT_VISUAL_CONTEXT_LIMIT} characters, empty clears). Check window.openbotPage first: mobile runs scripts without it. Full screen and image zoom are built in.`,
].join(" ");

const userComputerToolShape = {
  action: z.enum(USER_COMPUTER_ACTIONS),
  machine: z.string().optional().describe("Computer name, if several."),
  command: z.string().optional(),
  cwd: z.string().optional().describe("run: working folder; default home."),
  timeoutMs: z.number().int().optional().describe("run: 1000-600000; default 120000."),
  path: z.string().optional().describe("File or folder; ~ is home."),
  text: z.string().optional(),
  append: z.boolean().optional().describe("write_file: add at the end."),
  target: z.string().optional().describe("open: a URL or path."),
  name: z.string().optional().describe("rename_machine: the new name."),
  tool: z.string().optional(),
  arguments: z.unknown().optional(),
};

export const htmlRenderToolSchema = z.object({
  html: z.string().min(1).max(CHAT_VISUAL_HTML_LIMIT).describe("A complete, self-contained HTML document."),
  title: z.string().trim().min(1).max(CHAT_VISUAL_TITLE_LIMIT).describe("A short name for the page."),
  height: z
    .number()
    .int()
    .min(CHAT_VISUAL_MIN_HEIGHT)
    .max(CHAT_VISUAL_MAX_HEIGHT)
    .optional()
    .describe(
      `The highest frame height in CSS pixels, ${CHAT_VISUAL_MIN_HEIGHT}-${CHAT_VISUAL_MAX_HEIGHT}. Omit it to fit the whole page.`,
    ),
});

const backdropBubbleColor = z.string().regex(/^#[0-9a-fA-F]{6}$/u, "Use a #rrggbb color.");

export const setBackdropToolSchema = z.object({
  html: z.string().min(1).max(CHAT_VISUAL_HTML_LIMIT).describe("A full self-contained HTML document."),
  title: z.string().trim().min(1).max(CHAT_VISUAL_TITLE_LIMIT).describe("A short scene name."),
  bubbles: z
    .object({
      yours: backdropBubbleColor.optional().describe("The user's bubbles."),
      agents: backdropBubbleColor.optional().describe("Your bubbles."),
    })
    .optional()
    .describe("Bubble colors that match the scene."),
});

const CHAT_VISUAL_PREVIEW_MIN_WIDTH = 240;
const CHAT_VISUAL_PREVIEW_MAX_WIDTH = 1_600;
export const CHAT_VISUAL_PREVIEW_DEFAULT_WIDTH = 728;

export const htmlPreviewToolSchema = z.object({
  html: z.string().min(1).max(CHAT_VISUAL_HTML_LIMIT).describe("A complete, self-contained HTML document."),
  width: z
    .number()
    .int()
    .min(CHAT_VISUAL_PREVIEW_MIN_WIDTH)
    .max(CHAT_VISUAL_PREVIEW_MAX_WIDTH)
    .optional()
    .describe(
      `The page width in CSS pixels, ${CHAT_VISUAL_PREVIEW_MIN_WIDTH}-${CHAT_VISUAL_PREVIEW_MAX_WIDTH}. The default is ${CHAT_VISUAL_PREVIEW_DEFAULT_WIDTH}, the desktop reply column; use 360 to check a phone.`,
    ),
  appearance: z.enum(["dark", "light"]).optional().describe("The app theme to draw with. The default is dark."),
});

const uiBlockIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9.:-][A-Za-z0-9_.:-]{0,63}$/)
  .refine(isUiBlockId, "Use another id: botId, recipientBotId, recipientBotIds and senderBotId are reserved.");
const uiTextSchema = (max: number) => z.string().min(1).max(max);
const uiLabelSchema = uiTextSchema(UI_BLOCK_LIMITS.label);
const uiActionSchema = z.strictObject({
  id: uiBlockIdSchema,
  label: uiLabelSchema,
  style: z.enum(["primary", "secondary", "ghost", "danger"]).optional().describe("The default is secondary."),
  confirm: z
    .boolean()
    .optional()
    .describe(
      "The desktop and web apps ask the user again before they send this action. An app that shows only the plain question does not.",
    ),
});
const uiStringOptionsSchema = (max: number) => z.array(uiLabelSchema).min(1).max(max);

export const routineReportFailureToolSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1)
    .max(INPUT_LIMITS.routineFailureReason)
    .describe("Why the task could not be done, in one short sentence."),
});

export const ACKNOWLEDGE_REQUEST_ACTIONS = { start: "start", alternative: "alternative", cancel: "cancel" } as const;

export const acknowledgeRequestToolSchema = z.object({
  message: uiTextSchema(UI_BLOCK_LIMITS.title).describe(
    "One short sentence: you are on it, and what the work is. Such as: On it. This is my plan for the 502 on staging.",
  ),
  steps: z
    .array(
      z.strictObject({
        label: uiLabelSchema.describe("Such as First or Then."),
        step: uiTextSchema(UI_BLOCK_LIMITS.text).describe("What you will do, in one line."),
      }),
    )
    .min(1)
    .max(4),
  startLabel: uiLabelSchema.describe("The start button, such as Start."),
  cancelLabel: uiLabelSchema.describe("The cancel button, such as Cancel."),
  alternativeLabel: uiLabelSchema
    .optional()
    .describe("A smaller option that the user may prefer, such as Only find the cause."),
});

export const askUiToolSchema = z.object({
  blockId: uiBlockIdSchema.optional().describe("Your id for this block. OpenBot makes one when you omit it."),
  block: z.strictObject({
    type: z.literal("confirm"),
    title: uiTextSchema(UI_BLOCK_LIMITS.title),
    danger: z.boolean().optional().describe("Draw the block as dangerous; its primary button is held to press."),
    confirmHold: z.number().int().min(UI_BLOCK_LIMITS.holdMinMs).max(UI_BLOCK_LIMITS.holdMaxMs).optional(),
    fields: z
      .array(
        z.union([
          z.strictObject({ label: uiLabelSchema, value: z.string().max(UI_BLOCK_LIMITS.text) }),
          z.strictObject({
            label: uiLabelSchema,
            select: uiBlockIdSchema.describe("The key of the chosen option in values. Not action."),
            options: uiStringOptionsSchema(UI_BLOCK_LIMITS.selectOptions).describe("The first one is the default."),
          }),
        ]),
      )
      .max(UI_BLOCK_LIMITS.confirmFields)
      .optional(),
    preview: uiTextSchema(UI_BLOCK_LIMITS.preview).optional().describe("Markdown, such as the body of a letter."),
    actions: z.array(uiActionSchema).min(1).max(UI_BLOCK_LIMITS.actions),
  }),
});

const apiKeyNameSchema = z
  .string()
  .regex(API_KEY_NAME_PATTERN)
  .describe("The environment variable name of the key, such as OPENAI_API_KEY: A-Z, 0-9 and _, up to 64 characters.");

export const requestApiKeyToolSchema = z.strictObject({
  name: apiKeyNameSchema,
  title: uiTextSchema(UI_BLOCK_LIMITS.title).describe(
    "What the key is for, in the user's language, such as OpenAI API key for the image script.",
  ),
  placeholder: uiLabelSchema.optional().describe("A hint for the field, such as sk-…. Never a real key."),
  submit: uiLabelSchema.optional().describe("The submit button label."),
});

export const removeApiKeyToolSchema = z.strictObject({ name: apiKeyNameSchema });

export const sendGmailDraftToolSchema = z.strictObject({
  draftId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,128}$/u)
    .describe("The draft id from create_draft, such as r123456789."),
});

export const sendOutlookDraftToolSchema = z.strictObject({
  draftId: z
    .string()
    .trim()
    .min(1)
    .max(512)
    .refine((value) => value !== "." && value !== "..", "Invalid Outlook draft id.")
    .describe("The draft id from Outlook Mail create_draft."),
});

export const saveGmailAttachmentsToolSchema = z.strictObject({
  id: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,128}$/u)
    .describe("A Gmail thread or message id."),
});

export const requestLocationToolSchema = z.strictObject({
  reason: uiTextSchema(UI_BLOCK_LIMITS.title).describe("Why you need it, in the user's language."),
});

const healthReasonSchema = uiTextSchema(UI_BLOCK_LIMITS.title).describe("Why you need it, in the user's language.");
const healthTimeSchema = z.iso.datetime({ offset: true });

export const readHealthToolSchema = z.strictObject({
  reason: healthReasonSchema,
  types: z.array(z.enum(HEALTH_TYPES)).min(1).max(HEALTH_TYPES.length),
  start: healthTimeSchema,
  end: healthTimeSchema.optional().describe("The default is now."),
  interval: z.enum(HEALTH_INTERVALS).optional().describe("The default is day."),
});

export const writeHealthToolSchema = z.strictObject({
  reason: healthReasonSchema,
  entries: z
    .array(
      z.strictObject({
        type: z.enum(HEALTH_WRITABLE_TYPES),
        value: z.number().optional(),
        start: healthTimeSchema.optional(),
        end: healthTimeSchema.optional(),
        activity: z.enum(HEALTH_WORKOUT_ACTIVITIES).optional(),
        energyKcal: z.number().optional(),
        distanceMeters: z.number().optional(),
      }),
    )
    .min(1)
    .max(HEALTH_LIMITS.writeEntries),
});

export const saveApiKeyToolSchema = z.strictObject({
  name: apiKeyNameSchema,
  key: z.string().trim().min(1).max(VAULT_API_KEY_LIMIT).describe("The value, as you got it."),
  notes: z
    .string()
    .max(VAULT_NOTES_LIMIT)
    .optional()
    .describe("What the key is for. Never a secret. Omit it to keep the saved notes."),
});

export const webSearchToolSchema = z.strictObject({
  query: z.string().trim().min(1).max(1_000).describe("The whole question, with its context."),
});

export const serverInstallCommandToolSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(INPUT_LIMITS.serverNameMin)
    .max(INPUT_LIMITS.serverName)
    .describe("The server name, such as the host name."),
});

export const sendToChannelToolSchema = z.strictObject({
  channelId: z.string().min(1).max(INPUT_LIMITS.identifier),
  text: z.string().trim().min(1).max(INPUT_LIMITS.messageText),
  recipientAgentIds: z.array(z.string().min(1).max(INPUT_LIMITS.identifier)).max(INPUT_LIMITS.hostAgents).optional(),
  paths: z.array(z.string().min(1).max(INPUT_LIMITS.path)).max(INPUT_LIMITS.attachments).optional(),
  historyScope: channelHistoryScopeSchema
    .describe("Limit the earlier channel messages that members get to a time window and to runs.")
    .optional(),
});

export const MARKETPLACE_APP_IDS: readonly string[] = [
  ...pluginCatalog.plugins.map((plugin) => plugin.slug),
  OUTLOOK_MAIL_SLUG,
  OUTLOOK_CALENDAR_SLUG,
  ...CONNECTOR_IDS,
];

export const OPENBOT_TOOL_DEFINITIONS: readonly OpenBotToolDefinition[] = [
  ...CHANNEL_TOOL_DEFINITIONS,
  ...MESSAGING_TOOL_DEFINITIONS,
  ...HISTORY_TOOL_DEFINITIONS,
  ...DATA_TOOL_DEFINITIONS,
  ...LOCAL_SKILL_TOOL_DEFINITIONS,
  ...ROUTINE_FLOW_TOOL_DEFINITIONS,
  ...WORKFLOW_TOOL_DEFINITIONS,
  WORKFLOW_ANSWER_TOOL_DEFINITION,
  ...CRM_TOOL_DEFINITIONS,
  ...EMAIL_TOOL_DEFINITIONS,
  ...CREDIT_MEDIA_TOOL_DEFINITIONS,
  ...MCP_SERVER_TOOL_DEFINITIONS,
  {
    name: "list_sites",
    description:
      "List the static sites of this OpenBot server, with its site limit and the slots in use. Use this before retrying a hosting mutation.",
    shape: {},
  },
  {
    name: "publish_site",
    description:
      "Publish a new static site after the user explicitly asks to publish it. The source must be inside this agent's workspace or OpenBot Shared.",
    shape: {
      sourcePath: z.string().min(1).max(INPUT_LIMITS.path),
      title: z.string().min(1).max(120),
      description: z.string().min(1).max(500),
      spaFallback: z.boolean().optional(),
    },
  },
  {
    name: "replace_site",
    description:
      "Replace an owned static site after the user explicitly asks to replace it. This keeps the URL and resets expiry to 30 days.",
    shape: {
      siteId: z.string().min(1).max(INPUT_LIMITS.identifier),
      sourcePath: z.string().min(1).max(INPUT_LIMITS.path),
      title: z.string().min(1).max(120),
      description: z.string().min(1).max(500),
      spaFallback: z.boolean().optional(),
    },
  },
  {
    name: "delete_site",
    description: "Delete an owned static site after the user explicitly asks to delete it.",
    shape: { siteId: z.string().min(1).max(INPUT_LIMITS.identifier) },
  },
  {
    name: "attach_files_to_response",
    description:
      'Attach existing local files, such as screenshots, charts, reports or ZIP archives, to the current response for the user. OpenBot copies each file and shows image previews in the conversation. Pass folder, such as "Reports/2026", only when the user or your instructions name a Library folder; a missing folder is made.',
    shape: {
      paths: z.array(z.string().min(1).max(INPUT_LIMITS.path)).min(1).max(INPUT_LIMITS.attachments),
      folder: libraryFolderArgument.optional(),
    },
  },
  {
    name: "list_library_folders",
    description:
      "List your Library folders by path, with the id, name and stored path of each file in them, your files in no folder, and workflow files. Pass folder to list one folder. Change folders and move files with organize_library.",
    shape: listLibraryFoldersToolSchema.shape,
  },
  {
    name: "organize_library",
    description:
      'Organize your Library folders and their files, by the folder paths and file ids from list_library_folders, such as "Reports/2026". create makes folder and each missing level, and puts files in it. rename gives folder the new name. move puts folder and its subfolders into to, or at the top level with no to. delete removes folder and its subfolders; their files stay in the Library, in no folder. place puts files into to, and makes a missing folder; with no to, it takes files out of their folders. No action changes a file on disk. Delete or rename only a folder that the user asked you to change.',
    shape: organizeLibraryToolSchema.shape,
  },
  {
    name: "dashboard",
    description:
      'Dashboard cards. list with cardId includes chart lines. Only add or remove on request. add needs title, request (user words) and chart (chart block lines), number (optional caption, change, trend or progress), numbers (2-4 values) or text. By cardId: update title/request/content, move before another card or last, resize cols/rows 1-4 (errors suggest nearest fit), remove. refresh {command,everySeconds} runs in your workspace now and every 10-86400 seconds without a model turn. Output chart lines, number with optional caption on line 2, JSON like {"number":"7","trend":[3,7]} or numbers fields, or text. Use routines for judgment. refresh null stops.',
    shape: dashboardToolSchema.shape,
  },
  {
    name: "dashboard_page",
    description: DASHBOARD_PAGE_TOOL_DESCRIPTION,
    shape: dashboardPageToolSchema.shape,
  },
  {
    name: "html_preview",
    description: `Privately preview HTML before html_render. Check the screenshot, height and console and fix errors. ${VISUAL_PAGE_RULES}`,
    shape: htmlPreviewToolSchema.shape,
  },
  {
    name: "html_render",
    description: `Show HTML in chat before your final reply. Only members who can see you see it. Add only new information in the reply. Frame fits content unless height caps it for scrolling. ${VISUAL_PAGE_RULES} ${VISUAL_PAGE_ACTIONS}`,
    shape: htmlRenderToolSchema.shape,
  },
  {
    name: "set_backdrop",
    description: `Put a full-screen HTML scene behind the user's whole OpenBot window. Use it only when the user asks to set or change the backdrop. Each call replaces your last page, so send the whole new page. It runs in the html_render sandbox with no clicks or keys: build no controls. Fill the frame and follow resize. Keep the center plain because the chat shows over it, and draw no text. Animate with requestAnimationFrame and stop for prefers-reduced-motion. The user can undo it. Do not repeat the page in your reply.`,
    shape: setBackdropToolSchema.shape,
  },
  {
    name: CUSTOM_WIDGET_TOOL,
    description: CUSTOM_WIDGET_TOOL_DESCRIPTION,
    shape: customWidgetToolSchema.shape,
  },
  {
    name: "list_capture_sources",
    description:
      "List the displays and windows of this computer that capture_screen can capture: display ids, desktop bounds in points, scale factors, and window ids and titles.",
    shape: {},
  },
  {
    name: "capture_screen",
    description:
      "Capture one display, one window, or a region of one display of this computer, and get the image. The user approves each capture first, and sees the image in this conversation. Only members who can see you see it. Call list_capture_sources first to get ids and bounds. A region uses desktop points.",
    shape: captureScreenToolShape,
  },
  {
    name: USER_COMPUTER_TOOL,
    description:
      "Act on the shared computer of the person who sent this message (not the one that runs you): run commands, read, write or list files, open URLs, take screenshots, list or rename their computers. They may approve each action.",
    shape: userComputerToolShape,
  },
  {
    name: "web_search",
    description:
      "Search the web for current facts. Returns a short answer with source URLs. One question per call. To read or use a page, use openbot_browser.",
    shape: webSearchToolSchema.shape,
  },
  {
    name: "create_server_install_command",
    description:
      'Make a one-time command that installs OpenBot as a server on a Linux computer or VPS, signed in to the user\'s account. Get the SSH address from the user. Run it as root over SSH; it asks nothing and ends with "OpenBot is connected to your account." It works once, for 15 minutes: never save, show or share it.',
    shape: serverInstallCommandToolSchema.shape,
  },
  {
    name: "read_video",
    description:
      "Watch a video link, such as Facebook, Instagram, TikTok, X or YouTube: title, author, counts, description, a timed transcript and still frames. Use it for what a video says or shows. Public videos only.",
    shape: readVideoToolShape,
  },
  {
    name: "read_image",
    description:
      "Look at a local PNG or JPEG image, such as a photo. Returns it upright, made smaller when large, with its size.",
    shape: readImageToolShape,
  },
  {
    name: "list_sections",
    description:
      "List sidebar sections (folders), their stable ids, and assigned agents and channels before choosing message recipients or grouping.",
    shape: {},
  },
  {
    name: "create_section",
    description:
      "Create a sidebar section (folder) to group agents and channels. List sections first; reuse a matching one.",
    shape: createSectionToolSchema.shape,
  },
  {
    name: "rename_section",
    description: "Rename an existing custom sidebar section.",
    shape: renameSectionToolSchema.shape,
  },
  {
    name: "delete_section",
    description: "Delete a custom sidebar section, not its agents; they and its folders move up one level.",
    shape: deleteSectionToolSchema.shape,
  },
  {
    name: "assign_agent_section",
    description: "Move an agent or channel (id as agentId) into a sidebar section. Null sectionId ungroups it.",
    shape: assignAgentSectionToolSchema.shape,
  },
  {
    name: "list_channels",
    description:
      "List open channels: id, name, lead, members, instructions (first 300 characters). Folders are not channels.",
    shape: listChannelsToolSchema.shape,
  },
  {
    name: "send_to_channel",
    description:
      "Post a request into a channel when the user gives it work. Members do not see this conversation: write the whole brief. paths attaches local files. recipientAgentIds names members; without it, the lead chooses. Results come back here. In a channel task, use channel_assign or channel_transfer.",
    shape: sendToChannelToolSchema.shape,
  },
  {
    name: "create_channel",
    description:
      "Create a channel: a shared chat where member agents take requests and work together, with an optional picture. Returns the channel.",
    shape: createChannelToolSchema.shape,
  },
  {
    name: "update_channel",
    description:
      "Change or archive a channel from openbot.list_channels, including its picture. Pass only the values to change. Returns the channel.",
    shape: updateChannelToolSchema.shape,
  },
  {
    name: "list_agents",
    description:
      "List local OpenBot agents: name, title, description (300 characters; read_agent has all), status (working, queued or ready), queuedMessages, turnStartedAt, waitingFor (approval, answer, browser) while working, lastActivityAt, openWaits. Changed files are not tracked.",
    shape: {},
  },
  {
    name: "list_models",
    description:
      "List the models each provider offers: id, name, reasoning efforts, and the default model that create_agent uses for a provider only. With no query, each provider lists its default, the models in use and its first models; omittedModels counts the rest. A provider with more than one account lists them: id, label and state, its own sign-in (id default) first. Read-only.",
    shape: listModelsToolSchema.shape,
  },
  {
    name: "interrupt_agent",
    description:
      "Stop another agent's current turn when that turn works on your message, and cancel your requests still queued for it. The agent receives a notice from you with the reason. You cannot stop work that the user, a routine, a channel, or another agent started. To give new work, call send_message after this tool.",
    shape: interruptAgentToolSchema.shape,
  },
  {
    name: "read_agent",
    description:
      "Read the setup of one local OpenBot agent, or your own when you omit agentId: profile, provider, model, reasoning effort, account, backup models, the model it returns to after a usage limit or a provider error, access, permissions, Computer Use, notifications, browser profile, installed skills, routines, and the MCP servers it gets. Read-only. Call it before you change another agent.",
    shape: readAgentToolSchema.shape,
  },
  {
    name: "create_agent",
    description:
      "Create a persistent local OpenBot agent when the user asks for a new teammate. Choose its profile from the user's request and supply its first task. The new agent gets your provider, model, effort and account. Set provider, model, or reasoningEffort only when the user asks for different ones; call list_models first. Use update_profile for an existing agent. After it exists, add skills with install_local_skill and routines with create_routine as needed. A new agent gets your own access and Computer Use limits. Pass folders that its work needs outside its workspace.",
    shape: createAgentToolSchema.shape,
  },
  {
    name: "update_profile",
    description:
      "Update a local OpenBot agent’s name, title, description, avatar, provider, model, reasoning effort, account, backup models, access, Computer Use, or notifications from the user’s request. You can restrict access to workspace and turn Computer Use off; only the user can widen them again. For an avatar color, use avatarHue. For an image, use avatarPath with a PNG, JPEG, or WebP copy up to 512 KB. Call list_models before you change a model, an account, or the backup models. A new model, provider or account applies from the agent's next turn; other fields apply now. While it works, access with a provider change fails. backupModels replaces the whole list. To give several agents the same settings, use update_agents.",
    shape: updateProfileToolSchema.shape,
  },
  {
    name: "update_agents",
    description:
      "Give several local OpenBot agents the same provider, model, reasoning effort, access, Computer Use, or notifications setting in one call, from the user's request. Each agent gets the checks of update_profile and its own change, one after the other. A failure for one agent does not stop the others and does not undo the earlier changes. The result has updated and failed counts and, for each agent id, ok with its new settings or the error. A provider or model that list_models does not list fails the whole call. Tell the user which agents failed and why. You can restrict access to workspace and turn Computer Use off; only the user can widen them again. Call list_models before you change a model.",
    shape: updateAgentsToolSchema.shape,
  },
  {
    name: "set_browser_profile",
    description:
      "Move local agents to one browser profile when the user asks. A profile holds sign-ins and cookies, which its agents share. The owner approves each change on a card. Moved agents lose their open tabs.",
    shape: setBrowserProfileToolSchema.shape,
  },
  {
    name: "add_agent_folders",
    description:
      "Let a local agent, or yourself, change files in more folders on the computer that runs OpenBot, when the user asks. The owner approves them on a card. For a new agent, use folders of create_agent.",
    shape: addAgentFoldersToolSchema.shape,
  },
  {
    name: "set_commit_co_author",
    description:
      "Turn the OpenBot co-author trailer in the git commits of all agents off or on, when the user asks. The owner approves a card.",
    shape: setCommitCoAuthorToolSchema.shape,
  },
  {
    name: "delete_agent",
    description:
      "Delete other local agents with their chats and files when the user asks. The owner approves each call on a card; it cannot be undone. A busy agent cannot be deleted. The result gives ok or the error for each agent.",
    shape: deleteAgentToolSchema.shape,
  },
  {
    name: "start_new_chat",
    description:
      "Start a new chat for yourself when this chat is long and its earlier messages no longer matter, or when a routine asks for it. Each message then sends less context. Before you call it, keep what you need: use remember, or write notes to a file in your workspace. The user still sees the earlier messages; you find them with history_search. The new chat starts when this turn ends and your queue is empty or holds only routine runs. When another queued message runs first, the request ends; call it again. It works only in your own chat, and only when the user allows it in your settings.",
    shape: {},
  },
  {
    name: "list_routines",
    description:
      "List routines for this agent, or for another local agent when agentId is provided. Use this before updating or deleting a routine. routines has the schedule routines; webhookRoutines has the webhook routines with their event type, filters and URL.",
    shape: {
      agentId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
      routineId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
    },
  },
  {
    name: "create_routine",
    description:
      "Create a scheduled routine, one agent's instruction, for this agent or for another local agent when agentId is provided. For several steps in one graph, use edit_workflow. It is active by default. Without a timezone, it uses the timezone of the person whose message this turn answers, or the server timezone when that is unknown. Interval, advanced-every, and custom schedules must not run more often than every 3 minutes. For a one-time reminder or task, use a once schedule: it runs one time and then pauses the routine.",
    shape: {
      agentId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
      name: z.string().min(1).max(INPUT_LIMITS.routineName),
      instruction: routineInstructionZodSchema,
      schedule: routineScheduleZodSchema.describe(
        "Routine schedule. Interval, advanced-every, and custom schedules must not run more often than every 3 minutes.",
      ),
      active: z.boolean().optional(),
      timezone: z.string().min(1).max(128).describe("IANA timezone such as Europe/Warsaw.").optional(),
      limitPolicy: routineLimitPolicyZodSchema.optional(),
      missedPolicy: routineMissedPolicyZodSchema.optional(),
      runIn: routineRunPlaceZodSchema.optional(),
      checkScript: routineCheckScriptZodSchema.optional(),
      endsAt: z
        .string()
        .min(1)
        .max(64)
        .describe(
          "Optional end time of a temporary routine, such as a follow-up that waits for a reply or an event. ISO 8601 with an offset, such as 2026-12-24T18:00:00+01:00. At this time OpenBot stops the routine and tells the user once in the main chat, also when no model can run. When the condition is met before, call complete_routine.",
        )
        .optional(),
    },
  },
  {
    name: CREATE_WEBHOOK_ROUTINE_TOOL,
    description:
      "Create a routine that a signed HTTP request starts, for this agent or for another local agent when agentId is provided. Use it when the user wants work to start when something happens in another system. It works only in a turn that a person's message started, not in a routine run or for an agent's message. It is active by default. The result has the webhook URL and the request format. The signing secret is not in the result; the result says where the user gets it. Never ask the user for the secret. A null url means the URL is not ready yet; the Routines settings show it when it is.",
    shape: {
      agentId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
      name: z.string().min(1).max(INPUT_LIMITS.routineName),
      instruction: z
        .string()
        .min(1)
        .max(INPUT_LIMITS.routineInstruction)
        .describe(
          `What to do with each request. OpenBot adds the request body to the run as untrusted data. ${ROUTINE_INSTRUCTION_RULE}`,
        ),
      eventType: webhookEventTypeZodSchema.optional(),
      filters: webhookFiltersZodSchema.optional(),
      active: z.boolean().optional(),
      limitPolicy: routineLimitPolicyZodSchema.optional(),
      runIn: routineRunPlaceZodSchema.optional(),
    },
  },
  {
    name: UPDATE_WEBHOOK_ROUTINE_TOOL,
    description:
      "Change a webhook routine of this agent, or of another local agent when agentId is provided: its event type, filters, name, instruction, or pause and resume it. Get its routineId from webhookRoutines of list_routines. Fields you leave out keep their saved values; filters replaces the whole list, and an empty list removes all filters. The URL and the signing secret stay the same. It works only in a turn that a person's message started.",
    shape: {
      agentId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
      routineId: z.string().min(1).max(INPUT_LIMITS.identifier),
      name: z.string().min(1).max(INPUT_LIMITS.routineName).optional(),
      instruction: z.string().min(1).max(INPUT_LIMITS.routineInstruction).optional(),
      eventType: webhookEventTypeZodSchema.optional(),
      filters: webhookFiltersZodSchema.optional(),
      active: z.boolean().optional(),
      limitPolicy: routineLimitPolicyZodSchema.optional(),
      runIn: routineRunPlaceZodSchema.optional(),
    },
  },
  {
    name: "update_routine",
    description:
      "Update, pause, or resume an existing routine for this agent, or for another local agent when agentId is provided. Fields you leave out keep their saved values. Replacement schedules must not run more often than every 3 minutes. A one-time routine that already ran resumes only with a new once schedule in the future. The result is the saved routine. For a webhook routine, use update_webhook_routine.",
    shape: {
      agentId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
      routineId: z.string().min(1).max(INPUT_LIMITS.identifier),
      name: z.string().min(1).max(INPUT_LIMITS.routineName).optional(),
      instruction: routineInstructionZodSchema.optional(),
      schedule: routineScheduleZodSchema.describe("Routine schedule.").optional(),
      active: z.boolean().optional(),
      limitPolicy: routineLimitPolicyZodSchema.optional(),
      missedPolicy: routineMissedPolicyUpdateZodSchema.optional(),
      runIn: routineRunPlaceZodSchema.optional(),
      checkScript: routineCheckScriptUpdateZodSchema.optional(),
      endsAt: z
        .string()
        .max(64)
        .nullable()
        .describe(
          "End time, ISO 8601 with an offset. null or an empty string removes it. Only a person's message can move it later, remove it, or resume a routine that ended.",
        )
        .optional(),
    },
  },
  {
    name: "delete_routine",
    description: "Delete an existing routine for this agent, or for another local agent when agentId is provided.",
    shape: {
      agentId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
      routineId: z.string().min(1).max(INPUT_LIMITS.identifier),
    },
  },
  {
    name: "test_routine",
    description:
      "Queue one manual test run of an existing routine for this agent, or for another local agent when agentId is provided.",
    shape: {
      agentId: z.string().min(1).max(INPUT_LIMITS.identifier).optional(),
      routineId: z.string().min(1).max(INPUT_LIMITS.identifier),
    },
  },
  {
    name: COMPLETE_ROUTINE_TOOL,
    description:
      "End a routine of this agent that has an end time (endsAt), when its condition is met before that time, such as when the reply or event that it waits for came. OpenBot stops the routine for good and cancels the end time check. Give your answer to the user in the same turn. Only a person's message can resume it.",
    shape: {
      routineId: z.string().min(1).max(INPUT_LIMITS.identifier),
    },
  },
  {
    name: ROUTINE_NO_UPDATE_TOOL,
    description:
      "Only when nothing is for the user: a scheduled, script or webhook routine run with nothing to report, or a teammate's update with nothing new. Write no text before or with it; OpenBot sends no notification. A requested reminder, message or result is a report, unless the task's notification conditions say to send nothing. A Test run shows your answer.",
    shape: {},
  },
  {
    name: ROUTINE_REPORT_FAILURE_TOOL,
    description:
      "Only in a routine run whose task could not be done, such as when a server, file or service it needs is not available. OpenBot ends the run as failed with your reason. Still give your answer. Not when the task was done, also when its result is bad news.",
    shape: routineReportFailureToolSchema.shape,
  },
  {
    name: AWAIT_EVENT_TOOL,
    description:
      "Open a wait when the current request waits for something outside this turn that takes over about 15 minutes, such as a long build or a later check. OpenBot shows the wait to the user until you close it. The next run of one of your routines wakes the wait, or a local script event that names its waitId. The run that wakes it repeats the request and your note. Give routineId to let only that routine wake it. Then tell the user what you wait for and end your turn.",
    shape: awaitEventToolSchema.shape,
  },
  {
    name: CLOSE_WAIT_TOOL,
    description:
      "Close an open wait when its request is done, or when it can no longer be done. Leave it open to wait for the next run again. Give agentId to close a finished wait of another local agent.",
    shape: closeWaitToolSchema.shape,
  },
  {
    name: LIST_WAITS_TOOL,
    description:
      "List your open waits, or another local agent's when you give agentId: waitId, note, openedAt, routineId (null: any of its routines wakes it), and wokenAt. Use it to find and close waits whose request is done. Read-only.",
    shape: listWaitsToolSchema.shape,
  },
  {
    name: START_TASK_TOOL,
    description:
      "Start a task: a thread of yours, with its own context, that the user sees in Threads. Use it for background work and topics the user comes back to, not your own subagents. Its brief must stand alone: it does not see this chat. Its final answer shows here. Only your own chat can start a task.",
    shape: startTaskToolSchema.shape,
  },
  {
    name: MESSAGE_TASK_TOOL,
    description:
      "Send a follow-up to a task you started, such as more work on its topic. It runs after its current turn; its answer shows here. An archived task opens again.",
    shape: messageTaskToolSchema.shape,
  },
  {
    name: CLOSE_TASK_TOOL,
    description: "Stop a task that you started and archive it. The user can still read it.",
    shape: closeTaskToolSchema.shape,
  },
  ...MEMORY_RECALL_TOOL_DEFINITIONS,
  {
    name: "remember",
    description: `Stage one durable memory for this agent, up to ${INPUT_LIMITS.agentMemoryText} characters. memoryId corrects or merges a saved memory. New entries are searchable unless inclusion is essential. A site, host or URL, shows it on its pages. Commits only if the turn completes.`,
    shape: {
      text: z.string().min(1).max(INPUT_LIMITS.agentMemoryText),
      memoryId: z.string().optional(),
      inclusion: z.enum(["essential", "searchable"]).optional(),
      site: z.string().max(2048).optional(),
    },
  },
  {
    name: "forget_memory",
    description:
      "Stage deletion of one saved memory when the user asks you to forget it, or it is wrong or merged into another. At the limit, old memories are archived. Commits only if the turn completes.",
    shape: { memoryId: z.string().min(1) },
  },
  {
    name: "ask_user",
    description:
      "Ask the user 1–3 short questions and wait for structured answers. Use it, not a question in a normal message, when you need a clarification or a choice.",
    shape: {
      questions: z
        .array(
          z.strictObject({
            id: z.string().max(INPUT_LIMITS.identifier).optional(),
            header: z.string().max(INPUT_LIMITS.promptHeader).optional(),
            question: z.string().min(1).max(INPUT_LIMITS.promptQuestion),
            detail: z.string().max(INPUT_LIMITS.promptQuestion).optional(),
            isSecret: z
              .boolean()
              .optional()
              .describe(
                "Masks a private answer, such as a one-time code. Not for an API key or a token: use request_api_key.",
              ),
            options: z
              .array(
                z.strictObject({
                  label: z.string().min(1).max(INPUT_LIMITS.promptOptionLabel),
                  description: z.string().max(INPUT_LIMITS.promptOptionDescription).optional(),
                }),
              )
              .max(INPUT_LIMITS.promptOptions)
              .optional(),
            multiSelect: z.boolean().optional(),
          }),
        )
        .min(1)
        .max(3),
    },
  },
  {
    name: "acknowledge_request",
    description: [
      "Before a long task, show the user a short acknowledgement and your plan in one card, and wait.",
      "Call it first, before other tools, when the work takes over a minute: a fix, a build, research, or a change in many files.",
      "Do not call it for a quick answer, a question, a small change, a routine run, a teammate's request, or work that the user already approved in this chat.",
      "The card has your start button, an optional alternative and a cancel button. It can start by itself after a wait the user set.",
      'The result is JSON {"status":"answered","actionId":…}: "start" means do the plan; "alternative" means do only the alternative; "cancel" means do not start and ask in one sentence what the user wants;',
      '"_text" with "text" means follow the user\'s words. {"status":"skipped"} or {"status":"expired"} means do not start; answer briefly.',
      "Write in the user's language. It works only when the user turned it on in your settings, and not in an external chat. Only members who can see you see it.",
    ].join(" "),
    shape: acknowledgeRequestToolSchema.shape,
  },
  {
    name: "ask_ui",
    description: [
      "Show a confirm card and stop until the user answers, to approve an action or a draft in its preview, with up to 4 buttons. Information goes in your reply; a question or a choice in ask_user.",
      'Result JSON: {"status":"answered","blockId","actionId","values"}: actionId is the button id; values has the option of each select field by its select key;',
      'actionId "_text" with "text" when the user answered in words. Or {"status":"skipped"}, or {"status":"expired"} when the turn ended first.',
      "Only the server owner or an admin can press a danger button or a button with confirm. A confirmed block is information, not a permission: provider approvals still apply.",
      "Ids: letters, digits and _ . : -, up to 64 characters, not starting with _. Write every field as plain text. Only members who can see you see it.",
      'Example: {"block":{"type":"confirm","title":"Send this to Ann?","fields":[{"label":"To","value":"ann@example.com"}],"preview":"Hi Ann, …","actions":[{"id":"send","label":"Send","style":"primary"},{"id":"edit_preview","label":"Edit"}]}}.',
    ].join(" "),
    shape: askUiToolSchema.shape,
  },
  {
    name: "request_api_key",
    description: [
      "Ask the user for an API key, token or password that your task needs, and wait. The user enters it in a secure form; OpenBot saves it outside your workspace, for all agents or only you; you never get the value.",
      'Result JSON: {"status":"saved","name","path"}; {"status":"skipped"} when the user closed the form; or {"status":"expired"} when the turn ended first.',
      "Quote the key path: OPENAI_API_KEY=\"$(cat '<path>')\" python app.py. Pass a password by file or stdin (sshpass -f), not as an argument. Never print, trace (set -x), log, copy or store it in the workspace.",
      "Call list_api_keys first: do not ask again for a saved key. A new answer replaces the saved key. Only the server owner or an admin can answer. Not in an external chat.",
    ].join(" "),
    shape: requestApiKeyToolSchema.shape,
  },
  {
    name: "send_gmail_draft",
    description: [
      "Send a Gmail draft that Gmail create_draft wrote. OpenBot shows the user its sender, recipients, subject and body, and sends it only when the server owner or an admin presses Send.",
      'Result: {"status":"sent","messageId","threadId"}, {"actionId":"cancel"} when not sent, or {"status":"expired"}.',
      "A draft changed after the card is not sent. Needs Gmail signed in; not in external chats.",
    ].join(" "),
    shape: sendGmailDraftToolSchema.shape,
  },
  {
    name: "send_outlook_draft",
    description: [
      "Send an Outlook draft from create_draft after showing sender, recipients, subject and body for owner or admin Send approval.",
      'Result: {"status":"sent","messageId","conversationId"}, {"actionId":"cancel"}, or {"status":"expired"}.',
      "Refuses changed drafts. Needs Outlook Mail signed in; not in external chats.",
    ].join(" "),
    shape: sendOutlookDraftToolSchema.shape,
  },
  {
    name: "save_gmail_attachments",
    description:
      'Save the attachments of a Gmail thread or message in your workspace, up to 10 files and 50 MB. Result: {"saved":[paths],"notSaved":[names]}. Not in external chats.',
    shape: saveGmailAttachmentsToolSchema.shape,
  },
  {
    name: "request_location",
    description:
      'Ask the user for their current location when the request needs where they are, such as places near them or local weather. This computer\'s location is not theirs. Result: "shared" with latitude, longitude, accuracyMeters and capturedAt, or with a typed place; "declined"; or "expired". Not in a channel or an external chat.',
    shape: requestLocationToolSchema.shape,
  },
  {
    name: "read_health",
    description: [
      "Read the user's Apple Health data on their iPhone when the request needs it. The user allows it on the phone.",
      "Units: steps count; distance m; activeEnergy, dietaryEnergy kcal; heartRate, restingHeartRate bpm; heartRateVariability ms; sleep, mindfulMinutes min; weight kg; bodyFat %; water mL; caffeine mg; protein, carbohydrates, fat g.",
      `You get a sum, or average, min and max, for each period; sleep minutes by stage; up to ${HEALTH_LIMITS.workouts} workouts. At most ${HEALTH_LIMITS.values} values (types other than workouts × periods) and ${HEALTH_LIMITS.rangeDays} days.`,
      'Result: "shared" with data and noData; "declined"; or "expired". Not in a channel or an external chat.',
    ].join(" "),
    shape: readHealthToolSchema.shape,
  },
  {
    name: "write_health",
    description: [
      "Save entries in the user's Apple Health on their iPhone when the user asks you to log something. The user allows it on the phone.",
      "value in the units of read_health; start defaults to now. sleep, mindfulMinutes and workouts need start and end, at most 24 hours apart; workouts need activity. No future times.",
      'Result: "saved" with a status for each entry (saved, denied, failed); "declined"; or "expired". Not in a channel or an external chat.',
    ].join(" "),
    shape: writeHealthToolSchema.shape,
  },
  {
    name: "list_api_keys",
    description:
      'List the API keys you can use, from request_api_key or the Vault ("source":"vault"): the name and the file path of each. Values are never shown.',
    shape: {},
  },
  {
    name: "save_api_key",
    description: [
      "Save a key, token or password that you have, such as one the user pasted, in the OpenBot Vault for every agent; list_api_keys gives its path.",
      "It replaces a Vault key with this name and deletes your own key with this name.",
      'Returns {"status":"added"|"updated","name","path"}, never the key. Do not repeat the key. Only for a request of a person in your OpenBot chat.',
    ].join(" "),
    shape: saveApiKeyToolSchema.shape,
  },
  {
    name: "remove_api_key",
    description:
      "Delete one API key that the user saved for you. Use it only when the user asks, or when the user replaced the key with a new one in another way.",
    shape: removeApiKeyToolSchema.shape,
  },
  {
    name: "suggest_marketplace_app",
    description:
      "Call this when the user needs an outside service, such as Notion or Slack, and your shell or browser cannot do it. It shows a card in the chat to connect the app; only the user connects it. For an installed app, it tests it and returns the fix, such as a Sign in card or setup steps. An unknown name returns the list of apps.",
    shape: {
      app: z.string().min(1).max(63).describe("The app id, such as notion or brave-search."),
    },
  },
  {
    name: "show_setting",
    description:
      "When the user asks how to do something in OpenBot or for a feature, find the setting that does it and show a card that opens it: a row of OpenBot Settings or your agent settings, or the steps of a server action. Only the user changes it. Words return matches; then call again with one id.",
    shape: {
      setting: z
        .string()
        .min(1)
        .max(200)
        .describe("A setting id from an earlier result, or a few words for the feature, such as dark mode or speech."),
    },
  },
  {
    name: "send_feedback",
    description:
      "Preview an OpenBot bug or idea in English for public GitHub submission. OpenBot adds diagnostics. The user approves. For bugs you find, set found_by=agent and verification. Omit unknowns.",
    shape: {
      kind: z.enum(["bug", "idea"]),
      title: z
        .string()
        .min(1)
        .max(200)
        .describe("Short summary. For bugs name the operation, symptom and error code. No prefix or private data."),
      text: z.string().min(1).max(1000).describe("Expected and actual behavior with exact error, or desired feature."),
      details: z
        .string()
        .min(1)
        .max(1000)
        .describe("Numbered steps taken and last working version if known, or problem the idea solves.")
        .optional(),
      type: z.enum(FEATURE_REQUEST_TYPES).describe("Ideas only.").optional(),
      area: z.enum(BUG_REPORT_AREAS).optional(),
      severity: z.enum(BUG_REPORT_SEVERITIES).optional(),
      occurrences: z.number().int().positive().describe("Exact count. Twice means 2, omit frequency.").optional(),
      frequency: z.enum(BUG_REPORT_FREQUENCIES).describe("Only if explicit. Never infer from count.").optional(),
      regression: z.enum(BUG_REPORT_REGRESSIONS).describe("Did it work before?").optional(),
      verification: z
        .enum(["observed", "reproduced", "at_risk", "external", "uncertain"])
        .describe(
          "observed for a direct mismatch, reproduced after a safe check, at_risk for a crash or possible lost work.",
        )
        .optional(),
      operation: z.string().max(80).describe("Exact failed OpenBot tool name without arguments.").optional(),
      found_by: z.enum(FEEDBACK_FINDERS).optional(),
      surface: z.enum(FEEDBACK_SURFACES).optional(),
      same_as: z.number().int().positive().describe("Comment on this matching open issue.").optional(),
    },
  },
  {
    name: "withdraw_feedback",
    description:
      "Remove a report that the user sent from GitHub, when they ask. The user approves first. To correct one, remove it, then send it again.",
    shape: { issue: z.number().int().min(1).describe("Its issue number.") },
  },
  {
    name: "react_to_user_message",
    description:
      "Add one emoji reaction to the current user message for a clear emotional moment, such as a win, affection, gratitude, humor, sadness, disappointment or frustration. An emoji in the written answer is not a reaction.",
    shape: { emoji: z.string().min(1).max(64).describe("Exactly one complete Unicode emoji.") },
  },
  {
    name: "pin_message",
    description:
      "Pin or unpin one finished message of this chat in the pin list of the chat header. You cannot unpin a person's pin.",
    shape: {
      quote: z
        .string()
        .min(1)
        .max(500)
        .describe(
          "Exact part of the message text; the newest message that contains it is the target. Omit for the current user message.",
        )
        .optional(),
      pinned: z.boolean().describe("False to unpin. Default true.").optional(),
    },
  },
  {
    name: "send_message",
    description:
      "Queue an asynchronous message and optional local files for one or more OpenBot agents. On a reply, pass the original message id as replyToMessageId.",
    shape: {
      recipientAgentIds: z.array(z.string()).min(1).max(32),
      text: z.string().min(1).max(100_000),
      paths: z.array(z.string()).max(10).optional(),
      replyToMessageId: z.string().nullable().optional(),
      expectsReply: z
        .boolean()
        .describe(
          "True, the default, for a request, question or delegated task: OpenBot sends the recipient's result back. False for information that the recipient must not answer, such as a status or your own reply to a task; it ends the exchange.",
        )
        .optional(),
    },
  },
];

export const OPENBOT_DYNAMIC_TOOLS = {
  type: "namespace",
  name: "openbot",
  description:
    "Attach files to the current response, keep structured data in the shared SQLite database, and work with persistent OpenBot teammates.",
  tools: OPENBOT_TOOL_DEFINITIONS.map((definition) => ({
    type: "function" as const,
    name: definition.name,
    description: definition.description,
    inputSchema: advertisedJsonSchema(z.strictObject(definition.shape)),
  })),
} as const;
