import { defineMessages } from "../../../message";

export const messages = defineMessages("error.agent", {
  "error.agent.followUpsChange": "Could not change Proactivity. Check your access and try again.",
  "error.agent.followUpsStale": "Proactivity changed on another device. Load it again.",
  "error.agent.followUpsRead": "Could not load Proactivity.",
  "error.agent.historyUnavailable":
    "History is unavailable for this request. Read recent history again, or use channel_history for channel work.",
  "error.agent.historyArgumentsInvalid":
    "Incorrect history arguments: {detail} Correct the arguments and try again. openbot.tool_describe gives the schema.",
  "error.agent.browserArgumentsInvalid":
    "Incorrect browser arguments for {tool}: {detail} {hint}Correct the arguments and try again. openbot.tool_describe gives the schema.",
  "error.agent.browserArgumentsInvalidUser":
    "The agent used invalid browser arguments. It will correct the call and continue.",
  "error.agent.browserArgumentsHintUrlWithoutTab":
    "To open a new page, call open with url only. To load a URL in an existing tab, call list_tabs, then navigate with tabId and url. ",
  "error.agent.toolRequestInvalid":
    "Invalid tool discovery arguments. Use the declared schema and an original qualified tool name.",
  "error.agent.toolCallArgumentsNotObject":
    "The tool did not run. In tool_call, arguments must be a JSON object, not text. Send the call again with arguments as an object.",
  "error.agent.toolCallDiscoveryTool":
    "The tool did not run. tool_call cannot run openbot.tool_search or openbot.tool_describe. Call them directly, with the same arguments.",
  "error.agent.toolCallEnvelopeKeys":
    "The tool did not run. tool_call takes only name and arguments. Put the arguments of the tool in arguments, as an object, and send the call again.",
  "error.agent.toolCallMissingName":
    "The tool did not run. The tool_call has no name. Put the qualified name that tool_search gives in name, such as openbot.history_read, and send the call again.",
  "error.agent.toolCallUnknownTool":
    "The tool did not run. tool_call found no tool with this name. Use the exact qualified name that tool_search gives, such as openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "The tool did not run. tool_call found no tool with this name. The qualified name is possibly {name}. If it is, send the call again with that name.",
  "error.agent.toolCallNullValue":
    "The tool did not run. {name} needs an object or a list at {paths}, but each of these list items arrived as null. Send the call again and give each of these items as a string that holds its JSON.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe found no OpenBot tool named {names}. It describes only the OpenBot and browser tools that openbot.tool_search lists, not MCP tools.",
  "error.agent.toolDescribeDiscoveryNames":
    "Call {names} directly. tool_describe does not describe the discovery tools.",
  "error.agent.routineScheduleArgumentsInvalid":
    "The routine schedule is invalid: {detail} Correct the schedule and try again. openbot.tool_describe gives the schema.",
  "error.agent.approvalWhileDeleting": "Cannot grant approval while the agent is being deleted.",
  "error.agent.accessLocalOnly": "Agent access can only be changed on the computer that runs the agent.",
  "error.agent.duplicateCleanupFailed": "Agent duplication failed and the incomplete copy could not be removed.",
  "error.agent.commitEffectsFailed": "The transaction committed, but its saved effects failed.",
  "error.agent.settingsLocalOnly": "Agent settings can only be changed on the computer that runs the agent.",
  "error.agent.skillsLocalOnly": "Skills can only be changed on the computer that runs the agent.",
  "error.agent.addLocalOnly": "Agents can only be added on the computer that runs them.",
  "error.agent.joinedServerUpdate": "An agent on a joined server cannot be updated from here.",
  "error.agent.searchQueryRequired": "A search query is required.",
  "error.agent.searchTimedOut": "The search took too long. Use more specific words and try again.",
  "error.agent.searchBusy": "Too many searches run now. Try again soon.",
  "error.agent.messageTooLong": "Message is too long.",
  "error.agent.messageOrAttachmentRequired": "A message or attachment is required.",
  "error.agent.promptAnswersTooLong": "Prompt answers are too long.",
  "error.agent.gone": "This agent no longer exists.",
  "error.agent.instructionsTooLarge": "The instructions file is too large to open here. Shorten it in a text editor.",
  "error.agent.instructionsOutside":
    "The instructions file links to a place outside the agent's workspace, so OpenBot does not open it.",
  "error.agent.instructionsReadFailed": "Could not read the instructions file.",
  "error.agent.instructionsSaveFailed": "Could not save the instructions file.",
  "error.agent.profileGenerationBusy": "Profile generation is busy. Try again shortly.",
  "error.agent.instructionsHiddenSecrets":
    "The instructions contain secrets that scripts cannot see. Change them in the agent's settings in OpenBot.",
  "error.agent.instructionsChanged":
    "The agent changed the instructions file. Your last change was not saved. Make it again.",
  "error.agent.initialMessageRequired": "Initial message is required.",
  "error.agent.initialMessageTooLong": "Initial message is too long.",
  "error.agent.setupCleanupFailed": "Agent setup failed and the incomplete agent could not be removed.",
  "error.agent.modelUnavailable": "The selected agent model is unavailable.",
  "error.agent.modelProviderNotConnected":
    'The selected agent model "{model}" is unavailable: {provider} is not connected.',
  "error.agent.modelProviderFailed":
    'The selected agent model "{model}" is unavailable. {provider} has an error: {detail}',
  "error.agent.modelProviderFailedCheck":
    'The selected agent model "{model}" is unavailable. Check {provider} in Server settings > Providers, then try again. Last error: {detail}',
  "error.agent.modelProviderSignInRequired":
    'The selected agent model "{model}" is unavailable: {provider} needs sign-in. Sign in to {provider}, then try again.',
  "error.agent.modelProviderNotInstalled":
    'The selected agent model "{model}" is unavailable: {provider} is not installed.',
  "error.agent.modelProviderOutdated": 'The selected agent model "{model}" is unavailable: {provider} needs an update.',
  "error.agent.modelListEmpty":
    'The selected agent model "{model}" is unavailable: {provider} listed no models. Last error: {detail}',
  "error.agent.modelListEmptyNoError":
    'The selected agent model "{model}" is unavailable: {provider} listed no models.',
  "error.agent.modelNotInProviderList":
    'The selected agent model "{model}" is unavailable: {provider} does not list it.',
  "error.agent.modelVariantNotListed":
    'The selected agent model "{model}" is unavailable: {provider} does not list it. Use one of these values that {provider} lists for this model: {models}.',
  "error.agent.modelProviderMismatch": "The selected model does not belong to that provider.",
  "error.agent.modelNotListed": 'Model "{model}" is not available. Available models: {models}.',
  "error.agent.providerNotListed":
    "No {provider} model is available now. Call list_models to see the available models.",
  "error.agent.providerNotReady": "{provider} cannot run now: {reason} The user fixes it in {settings}.",
  "error.agent.providerOff": "{provider} is turned off. The user turns it on in {settings}.",
  "error.agent.creatorModelNotListed":
    'Your model "{model}" is not in the model list now, so the new agent cannot start on it. Try again in a few seconds, or set provider and model to a model that list_models shows.',
  "error.agent.reasoningEffortUnsupported":
    'Model "{model}" does not support reasoning effort "{effort}". Supported efforts: {efforts}.',
  "error.agent.reasoningEffortNotConfigurable":
    'Model "{model}" has no reasoning effort setting, so you cannot change its effort.',
  "error.agent.noStartingModelInSettings":
    "{provider} has no model available, and no other signed-in provider has one. Sign in to a provider, or change the default provider in Server settings → Providers.",
  "error.agent.noStartingModel":
    "{provider} has no model available, and no other signed-in provider has one. Sign in to a provider, or change the default provider in Providers & permissions.",
  "error.agent.waitBeforeProviderChange": "Wait for the active turn and queue to finish before changing provider.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Tasks of this agent are running. Wait for them to finish, or stop them, before changing provider.",
  "error.agent.waitBeforeClearContext": "Wait for the active turn and queue to finish before starting a new chat.",
  "error.agent.waitBeforeCompactContext": "Wait for the active turn and queue to finish before compacting the context.",
  "error.agent.waitBeforeDeleteHistory": "Wait for the active turn and queue to finish before deleting the history.",
  "error.agent.compactContextUnavailable": "This agent cannot compact its context now.",
  "error.agent.unknown": "Unknown agent: {id}",
  "error.agent.onlyUserWidensSettings":
    "Only the user can give an agent Full access or turn Computer Use on. Ask the user to change it in the agent's settings.",
  "error.agent.queuedMessageCreateFailed": "Unable to create queued message.",
  "error.agent.messageUnavailable": "The message is no longer available.",
  "error.agent.hostLimit": "A host can have up to {limit} agents.",
  "error.agent.changedWhileDuplicating": "The agent changed while it was being duplicated. Try again.",
  "error.agent.duplicatedAgentGone": "The duplicated agent no longer exists.",
  "error.agent.stateCorrupt": "Agent state is corrupt or from a newer OpenBot version; refusing to overwrite it.",
  "error.agent.oldRoleField": "Stored agent profiles use the old role field; update the data before starting OpenBot.",
  "error.agent.duplicateIds": "Agent state contains duplicate agent ids; refusing to overwrite it.",
  "error.agent.copyNameFailed": "OpenBot could not create a unique agent copy name.",
  "error.agent.endpointRemoved": "The endpoint this agent used was removed. Choose another model for it.",
  "error.agent.turnStalled":
    "{provider} stopped responding, so OpenBot ended this turn. Send the message again, or choose another model.",
  "error.agent.stepStalled":
    'The step "{detail}" showed no progress for a long time, so OpenBot ended this turn. Send the message again.',
  "error.agent.promptCancelled": "{provider} cancelled this message before it started. Send the message again.",
  "error.agent.toolLoopStopped":
    "{provider} repeated a failed step many times, so OpenBot stopped this turn. Send the message again, or choose another model.",
  "error.agent.repeatedStepStopped":
    "{provider} repeated the same step many times, so OpenBot stopped this turn. Send the message again, or choose another model.",
  "error.agent.answerCutOff":
    "The agent stopped before it finished its answer, so the answer is not complete. Send the message again.",
  "error.agent.compactionConnectionLost":
    "The connection stopped while the agent compacted its context, so the task stopped. Check your internet connection, then send a message to continue.",
  "error.agent.compactionConnectionLostAddress":
    "The connection stopped while the agent compacted its context, so the task stopped. Check your internet connection. Also make sure that {variable} under Variables in the {provider} settings is the API address of your model service, which often ends in /v1. Then send a message.",
  "error.agent.compactionLoopStopped":
    "{provider} compacted the context again and again, and each time it stayed too full to continue, so OpenBot stopped this turn. Choose a model with a larger context window. If you or the agent changed when {provider} compacts, undo that change.",
  "error.agent.compactionLoopFreshSession":
    "{provider} compacted the context again and again, and each time it stayed too full to continue, so OpenBot stopped this turn. Your next message starts a fresh {provider} session in this chat. The agent can forget some details of its earlier work, so repeat what is important.",
  "error.agent.compactionRepeatStopped":
    "{provider} had to shorten this chat again and again in one turn, because a file or a tool result does not fit in the model's context window. OpenBot stopped this turn. Ask the agent to read a smaller part of the file, or choose a model with a larger context window.",
  "error.agent.selectedGone": "The selected agent no longer exists.",
  "error.agent.profileEndpointsChanged": "The custom endpoints changed while this was generating. Try again.",
  "error.agent.profileInvalid": "The provider returned an invalid profile. Try revising your prompt.",
  "error.agent.profileSectionUnavailable":
    "The generated section is unavailable. Try again or choose a section manually.",
  "error.agent.profileTimedOut": "Profile generation timed out. Try again.",
  "error.agent.profileDisconnected": "The provider disconnected while generating the profile.",
  "error.agent.profileToolUse": "The provider attempted to use a tool. Try revising your prompt.",
  "error.agent.profileFailed": "The provider could not generate a profile. Try again.",
  "error.agent.profileTooLarge": "The generated profile is too large. Try a shorter prompt.",
  "error.agent.profileNotStarted": "The provider could not start profile generation.",
  "error.agent.deletionBusy": "Agent deletion is already in progress.",
  "error.agent.stopBeforeDelete": "Stop the agent and cancel its queued messages before deleting it.",
  "error.agent.deleteIncomplete": "The agent data could not be removed completely. Retry deleting the agent.",
  "error.agent.deleteFolderInUse":
    "Work of another agent still uses this agent's folder. Delete this agent again when that work ends, or after you restart OpenBot.",
  "error.agent.deleteFolderLocked":
    "Another program still uses this agent's folder, for example a program that the agent started. Close that program or restart the computer that this agent runs on, then delete the agent again.",
  "error.agent.deleteFolderNoPermission":
    "OpenBot does not have permission to remove some files in this agent's folder. Ask the administrator of the computer that this agent runs on to remove them, then delete the agent again.",
  "error.agent.deleteWhenFolderFree":
    "Work of another agent still uses this agent's folder. OpenBot deletes this agent when that work ends.",
  "error.agent.duplicationBusy": "This agent is already being duplicated.",
  "error.agent.waitBeforeDuplicate": "Wait for the agent to finish and clear its queue before duplicating it.",
  "error.agent.saveOtherAgent": "This save belongs to another agent.",
  "error.agent.savedGone": "The saved agent no longer exists.",
  "error.agent.storedProfileUnreadable":
    'A stored agent profile has an unreadable "{field}" value; update the data before starting OpenBot.',
  "error.agent.storedProfileUnreadableId":
    'Stored agent profile {id} has an unreadable "{field}" value; update the data before starting OpenBot.',
  "error.agent.queueEditRejected": "Queue edit rejected: {reason}",
  "error.agent.computerUseLocalOnly": "Computer Use can only be changed on the computer that runs the agent.",
  "error.agent.automationLocalOnly": "Local scripts can only be allowed on the computer that runs the agent.",
  "error.agent.newChatLocalOnly": "Only the computer that runs the agent can let it start new chats.",
  "error.agent.quickAcknowledgementLocalOnly": "Only the computer that runs the agent can change this setting.",
  "error.agent.sideQuestionBusy": "Too many side questions are running. Try again shortly.",
  "error.agent.sideQuestionFailed": "The agent could not answer the side question. Try again.",
  "error.agent.webSearchSignIn": "Web search needs a Codex sign-in with a ChatGPT account.",
  "error.agent.webSearchBusy": "Too many searches and side questions are running. Try again shortly.",
  "error.agent.webSearchFailed": "The web search did not finish. Try again.",
  "error.agent.busyMessageModeLocalOnly":
    "What messages do while the agent works can only be set on the computer that runs the agent.",
  "error.agent.backupModelsLocalOnly": "Backup models can only be set on the computer that runs the agent.",
  "error.agent.backupModelsAtLimit":
    "No backup model can take over now: each one reached its usage limit or failed a short time ago. Models of one account can share one limit. To continue now, add a backup model from another provider or another account, or wait for the reset.",
  "error.agent.backupModelsWorkspaceOnly":
    "No backup model can take over now: on Windows and Linux, the backup models of this agent do not work with Workspace only. To continue now, change Permissions to Full access in the agent settings, add a backup model from Claude or ChatGPT, or wait for the reset.",
  "error.agent.taskLimitLocalOnly": "The task limit can only be set on the computer that runs the agent.",
  "error.agent.localScriptsOff": "This agent does not allow local scripts.",
  "error.agent.localScriptsRateLimited":
    "Local scripts sent this agent {limit} message or routine requests in the last hour. Try again later.",
  "error.agent.automationOff": "This agent does not allow local scripts to run its routines.",
  "error.agent.automationPayloadTooLong": "The payload is longer than {limit} characters.",
  "error.agent.automationRateLimited":
    "Local scripts ran this agent's routines {limit} times in the last hour. Try again later.",
  "error.agent.workspaceOnlyMacOnly":
    "Workspace only is available for this provider on macOS only. Choose Full access in the agent settings.",
  "error.agent.lowMemory":
    "This server is low on memory. Your message waits in the queue and starts when memory is free. A larger plan gives the server more memory.",
  "error.agent.lowMemoryServer":
    "This server is low on memory. Your message waits in the queue and starts when memory is free.",
  "error.agent.workspaceOnlyToolMissing":
    "Workspace only needs {tool}, which OpenBot did not find. Install it, or choose Full access in the agent settings.",
  "error.agent.codexSandboxUnavailable":
    "Workspace only needs the Codex sandbox, which Codex cannot start on this computer, so the agent's commands fail. Choose Ask first or Full access in the agent settings.",
  "error.agent.codexSandboxLinkRefused":
    "Workspace only cannot use one of this agent's folders, because its path goes through a link that a Workspace only agent can change. Remove that link, or choose Ask first or Full access in the agent settings.",
  "error.agent.claudeSandboxUnavailable":
    "Workspace only needs the Claude sandbox, which Claude cannot start on this computer: {reason}. Choose Full access or another provider in the agent settings.",
  "error.agent.claudeNoSandbox":
    "Claude cannot use a sandbox on this computer, so Workspace only does not work for it. Choose Full access or another provider in the agent settings.",
  "error.agent.claudeSandboxBlocked":
    "Workspace only needs the Claude sandbox, which Claude cannot start on this computer, so the agent's commands fail. Choose Full access or another provider in the agent settings.",
  "error.agent.screenCaptureOff":
    "Screen capture is off for this agent. The user can turn on Computer Use in the agent settings.",
  "error.agent.screenCaptureUnavailable": "Screen capture is not available on this computer.",
  "error.agent.screenCaptureShared":
    "Screen capture does not work in a Slack, Discord or Telegram conversation, because other people get its files.",
  "error.agent.screenCaptureDeclined": "The user did not allow this screen capture. Nothing was captured.",
  "error.agent.creditMediaDeclined": "The user did not allow this generation. No credits were spent.",
  "error.agent.creditMediaNotSaved": "The file was made, but OpenBot could not save it in the chat.",
  "error.agent.mcpServerDeclined": "The user did not allow this MCP server change. Nothing changed.",
  "error.agent.mcpToolDeclined": "The user did not allow this MCP tool call. The tool did not run.",
  "error.agent.mcpServerNotSaved": "The MCP server did not answer, so it was not saved. {error}",
  "error.agent.mcpServerKeysMove":
    "The MCP server {name} holds keys for its current server. Ask the user to change its address, command, arguments or transport in Marketplace, Apps, {name}.",
  "error.agent.mcpServerHeadersNeedHttp":
    "The MCP server {name} runs a local command, so it takes no headers. Ask the user to enter its keys in Marketplace, Apps, {name}.",
  "error.agent.mcpServerHeadersNeedPerson":
    "Only the user of this OpenBot, in a chat with you, can give the keys of the MCP server {name}. Ask the user to enter them in Marketplace, Apps, {name}.",
  "error.agent.mcpServerBuiltIn":
    "{name} is part of OpenBot, so the MCP tools cannot test, turn on or off, or remove it. The user controls it on the computer that runs OpenBot: the GitHub connection in Marketplace, Apps, GitHub, and Computer Use in Settings, Computer Use.",
  "error.agent.mcpServerUnknown": "No MCP server is named {name}. Call list_mcp_servers for the names.",
  "error.agent.screenCaptureWindowMissing":
    "That window is not open now. Call list_capture_sources to get the current window ids.",
  "error.agent.screenCaptureDisplayMissing":
    "That display is not connected now. Call list_capture_sources to get the current display ids.",
  "error.agent.screenCaptureRegionOutside":
    "The region is not inside one display. Use desktop points inside the bounds of one display from list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot does not have the Screen Recording permission. Ask the user to open System Settings > Privacy & Security > Screen & System Audio Recording, turn on OpenBot, then quit and open OpenBot again.",
  "error.agent.screenCaptureListPermission":
    "OpenBot does not have the Screen Recording permission yet, so it cannot list the windows. To capture a display, call capture_screen with target screen. The user approves the capture first, and then macOS can ask the user for the permission.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows gave an empty image. Ask the user to unlock the computer and close protected content. A policy of the organization can also stop screen capture.",
  "error.agent.screenCaptureFailed": "The screen capture failed. Try again.",
  "error.agent.screenCaptureDenied":
    "Your desktop did not allow OpenBot to take a screenshot. Allow screenshots for OpenBot in the privacy settings of your desktop, then try again.",
  "error.agent.terminalNoAgent": "The folder of this agent is not on this computer.",
  "error.agent.terminalFailed": "The terminal could not start.",
  "error.agent.retryUnavailable": "This turn cannot be retried now.",
  "error.agent.retryModelUnavailable": "This model is not available for this agent now.",
  "error.agent.memorySourceAccount": "Sign in to the memory app for this agent first.",
});
