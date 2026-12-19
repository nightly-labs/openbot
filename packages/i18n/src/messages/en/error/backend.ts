import { defineMessages } from "../../../message";

export const messages = defineMessages("error.backend", {
  "error.backend.eventsUnavailable": "Events are not available on this host.",
  "error.backend.databaseIntegrity": "OpenBot database failed its integrity check.",
  "error.backend.creditsHoldAdminOnly": "Only an owner or admin of this server can let agents use credits.",
  "error.backend.creditsHoldShort": "There are not enough credits yet.",
  "error.backend.creditsHoldAgentsOff":
    "Agents on this server cannot use credits. Ask an owner or admin of the server to turn it on.",
  "error.backend.webhookRouteLimit": "A host can have at most {limit} webhook routines.",
  "error.backend.webhookSettingsInvalid": "Check the webhook settings and try again.",
  "error.backend.webhookSenderSecretInvalid":
    "Paste the complete signing secret from the sender. It has 16 to 1024 characters and no spaces.",
  "error.backend.webhookRouteUnavailable":
    "The public webhook route is not ready. Check the host connection and try again.",
  "error.backend.webhookTestUnavailable":
    "The host cannot take the test event now. Make sure it is signed in, then try again.",
  "error.backend.webhookTestFailed": "The test event did not reach the routine. Try again.",
  "error.backend.browserViewRemoteOnly": "A live browser view is only for a remote host.",
  "error.backend.browserViewUnsupported": "This remote host does not support a live browser view.",
  "error.backend.browserViewLimit": "Too many browser views are open on this host.",
  "error.backend.browserViewEnded": "The live view of this page ended.",
  "error.backend.browserViewFailed": "The live view of this page failed.",
  "error.backend.windowTemporarilyUnavailable": "The OpenBot window is temporarily unavailable.",
  "error.backend.windowUnavailable": "The OpenBot window is unavailable.",
  "error.backend.sunshineApiHttp": "Sunshine API failed with HTTP {status}.",
  "error.backend.sunshinePortsUnavailable": "Could not reserve a free Sunshine port family for Remote Desktop.",
  "error.backend.moonlightPortsUnavailable": "Could not reserve a free Moonlight WebRTC port range for Remote Desktop.",
  "error.backend.iceServerNoPort": "The Remote Desktop ICE server did not get a port.",
  "error.backend.remoteDesktopStoppedWhileStarting": "The remote desktop runtime was stopped while it started.",
  "error.backend.sunshineNotStarted": "Sunshine did not start on a reserved port family.",
  "error.backend.moonlightNoHost": "Moonlight has no paired local host.",
  "error.backend.sunshineNoDesktop": "Sunshine did not publish the Desktop application.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine returned ambiguous local pairing requests.",
  "error.backend.sunshineNoPairingRequest": "Sunshine did not receive the expected local pairing request.",
  "error.backend.moonlightPairingHttp": "Moonlight pairing failed with HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "Moonlight rejected Sunshine pairing.",
  "error.backend.moonlightNoPin": "Moonlight did not return a pairing PIN.",
  "error.backend.moonlightPairingIncomplete": "Moonlight pairing did not complete.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web is not an OpenBot embedded build.",
  "error.backend.moonlightEmptyResponse": "Moonlight returned an empty response.",
  "error.backend.remoteDesktopTimeout": "Remote desktop request timed out.",
  "error.backend.moonlightApiHttp": "Moonlight API failed with HTTP {status}.",
  "error.backend.sunshineExited": "Sunshine exited before its HTTPS API on port {port} became ready.",
  "error.backend.sunshineNoAnswer": "Sunshine did not answer.",
  "error.backend.sunshineTlsUnexpected": "Sunshine returned an unexpected TLS certificate.",
  "error.backend.moonlightWebExited": "Moonlight Web exited before {url} became ready.",
  "error.backend.moonlightWebNotReady": "Moonlight Web did not become ready.",
  "error.backend.channelDeleteUnsupported": "Channel deletion is not supported by this server.",
  "error.backend.browserNavigateUnsupported":
    "This remote host does not support address-bar navigation in an existing tab.",
  "error.backend.browserUserControlBusy": "This browser tab waits for a secret. Answer the secret request first.",
  "error.backend.browserTeachBusy": "Another person controls this browser tab. Try again when they finish.",
  "error.backend.browserTeachUnavailable": "This browser tab has no agent that can learn a task.",
  "error.backend.browserTeachUnsupported": "This remote host does not support the recording of a task.",
  "error.backend.browserUserControlUnsupported": "This remote host does not support taking control of a browser tab.",
  "error.backend.browserSignInUnsupported": "This remote host cannot take a sign-in from this computer.",
  "error.backend.browserSignInOpenFailed": "OpenBot could not open the sign-in window.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot could not load the page in the sign-in window. Check the internet connection, then open the sign-in window again.",
  "error.backend.browserSignInReadFailed": "OpenBot could not read the sign-in from the window.",
  "error.backend.browserSignInSitePrompt":
    "This site asks for its own username and password. OpenBot cannot send that kind of sign-in from this computer.",
  "error.backend.browserStopUnsupported": "This remote host cannot stop a page load.",
  "error.backend.browserLocationFailed": "Could not set the location for the page.",
  "error.backend.browserPermissionsUnsupported": "This remote host cannot answer location requests.",
  "error.backend.browserLocationRequired": "Send the location of the device to allow the request.",
  "error.backend.browserHttpSignInInactive": "This site no longer asks for a sign-in. Reload the page to try again.",
  "error.backend.browserHttpSignInUnsupported": "This remote host cannot take a site sign-in.",
  "error.backend.browserElementNotesUnavailable": "Notes on page elements are not available on this tab or host.",
  "error.backend.sharedDataLocalOnly": "Shared data is managed on the computer that runs these agents.",
  "error.backend.browserUrlProtocol": "Only HTTP(S) browser URLs are allowed.",
  "error.backend.sunshineNotReady": "Sunshine did not become ready.",
  "error.backend.sunshineNotReadyReason": "Sunshine did not become ready. {reason}",
  "error.backend.channelLeadModelUnavailable": "The channel lead model is unavailable.",
  "error.backend.contextCompactionIneffective":
    "Compaction does not make this chat smaller: after two compactions it still uses {percent}% of the model's context window, so OpenBot stops compacting it. Tools and instructions use most of the window. Turn off the MCP servers or computer use that this agent does not need, or select a model with a larger window. Then start a new chat.",
  "error.backend.contextCompactionStopped":
    "Two compactions of this chat failed in a row, so OpenBot stops compacting it automatically. Each try sends the whole chat to the model and uses your plan limit. Select Compact now to try again, or start a new chat.",
  "error.backend.contextCompactionRetrying":
    "The provider could not compact this chat and tries again. New messages in this chat wait until the compaction ends. If it does not end soon, OpenBot stops it and sends your messages.",
  "error.backend.contextCompactionFailed":
    "Compacting this chat failed. The chat did not change. Messages that wait go to the agent now.",
  "error.backend.contextCompactionTimedOut":
    "Compacting this chat timed out, so OpenBot stopped it. The chat did not change. Messages that wait go to the agent now.",
  "error.backend.providerModelAtCapacity":
    "The model is at capacity. The provider tries again in a few minutes. To continue now, stop the turn and choose a different model.",
  "error.backend.providerRetrying":
    "The provider failed this request {attempts} times and tries again. If the agent does not continue, stop the turn.",
  "error.backend.providerRetryingLargeContext":
    "The provider failed this request {attempts} times and tries again. This chat uses {percent}% of the model's context window. If the agent does not continue, stop the turn: OpenBot then compacts the chat before the next message.",
  "error.backend.sharedDataUnavailable": "Shared data is unavailable.",
  "error.backend.shuttingDown": "OpenBot is shutting down.",
  "error.backend.channelUnconfirmedStart":
    "The channel has an unconfirmed assignment start. Check its outcome before deleting it.",
  "error.backend.channelNotFound": "Channel not found.",
  "error.backend.channelMemberUnavailable": "A channel member is unavailable.",
  "error.backend.channelInstructionsTooLong":
    "Shorten the instructions to 2,000 characters. Longer instructions are not saved.",
  "error.backend.channelWaitBeforeNewConversation":
    "Wait until the work in this channel stops, then start a new conversation.",
  "error.backend.channelWaitBeforeCompact": "Wait until the work in this channel stops, then compact it.",
  "error.backend.channelWaitBeforeDeleteHistory": "Wait until the work in this channel stops, then delete its history.",
  "error.backend.channelCompactUnavailable":
    "No member of this channel can compact its context now. A member must answer in the channel first, and its provider must support compaction.",
  "error.backend.channelCompactNoSession":
    "The members of this channel have no conversation to compact yet. Compact it after a member answers in the channel.",
  "error.backend.channelCompactNotSupported":
    "No member of this channel can compact on request. Members that support it compact their context automatically when it is almost full.",
  "error.backend.channelCompactProviderUnavailable":
    "The provider of the channel members does not work now. Refresh the providers, then compact the channel again.",
  "error.backend.channelArchived": "Restore this channel before sending messages or changing tasks.",
  "error.backend.channelArchiveRunning": "Stop the running work in this channel, then delete it.",
  "error.backend.channelReferenceUnavailable": "The referenced channel message is unavailable.",
  "error.backend.channelTaskNotFound": "Channel task not found.",
  "error.backend.channelTaskComplete": "This task is already complete.",
  "error.backend.channelTaskNotStopped": "Only a stopped or failed task can be cancelled.",
  "error.backend.channelSelectAgent": "Select an agent.",
  "error.backend.channelLeadRequired": "Choose an available channel lead or assign this task to a member.",
  "error.backend.channelRoutingTooLong":
    "This request exceeds the routing context limit. Select a member or send a shorter request.",
  "error.backend.channelTaskMemberRequired": "Choose a member for this task.",
  "error.backend.channelTaskStopped": "Stopped. Continue or reassign this task.",
  "error.backend.channelSteerUnconfirmed":
    "The agent did not confirm that it got your new message. Check its last reply, then continue or reassign this task.",
  "error.backend.channelRoutingUnreadable": "The lead could not route this message. Reassign it to a member.",
  "error.backend.channelRoutingFailed": "Routing failed. Choose a member or try again.",
  "error.backend.channelLeadTimedOut": "The channel lead did not answer in time. Choose a member or try again.",
  "error.backend.channelLeadFailed": "The channel lead could not route this message. Choose a member or try again.",
  "error.backend.channelLeadBusy": "The lead's model is busy now. Try again in a few minutes, or choose a member.",
  "error.backend.channelLeadOffline": "The lead's model lost its connection. Try again, or choose a member.",
  "error.backend.channelLeadSignIn": "The lead's provider sign-in expired. Sign in again, or choose a member.",
  "error.backend.channelLeadModelGone":
    "The lead's model is not available. Choose another model for the lead, or choose a member.",
  "error.backend.channelLeadRefused":
    "The lead's model refused this request. Choose a member, or choose another model for the lead.",
  "error.backend.channelLeadNotPermitted":
    "The lead's provider refused access for this account. Check the account, or choose a member.",
  "error.backend.channelLeadBilling":
    "The lead's account has no credit, or its plan does not include this model. Check the plan, or choose a member.",
  "error.backend.channelLeadUsageLimit":
    "The lead's model reached its usage limit. Choose a member, or choose another model for the lead.",
  "error.backend.channelLeadBlocked":
    "The lead's provider blocked this request. Change the request, or choose a member.",
  "error.backend.channelLeadNoAnswer": "The lead's model gave no answer. Try again, or choose a member.",
  "error.backend.channelLeadProviderError":
    "The lead's provider had an error. Try again in a few minutes, or choose a member.",
  "error.backend.channelLeadStopped": "The lead's model stopped before it answered. Try again, or choose a member.",
  "error.backend.channelRequestMemberRequired": "Choose a member for this request.",
  "error.backend.channelDeliveryNotCreated": "Channel delivery was not created.",
  "error.backend.channelAssignmentStopped": "This channel assignment has been stopped or replaced.",
  "error.backend.channelAssigneeUnavailable": "The assigned agent is unavailable.",
  "error.backend.channelAssigneeRemoved": "The assigned member was removed.",
  "error.backend.channelAssigneeReassign": "The assigned member is unavailable. Reassign this task.",
  "error.backend.channelAssignmentChanged": "This channel assignment has changed.",
  "error.backend.channelMemberRequired": "Select an available member of this channel.",
  "error.backend.memoryEssentialBudget":
    "The essential memories exceed the prompt limit. Set an entry to search when needed, then try again.",
  "error.backend.memorySelectionConflict": "The memory changed. Reload it and try again.",
  "error.backend.memorySelectionUserControlled": "The user controls this memory selection. Keep the user's choice.",
  "error.backend.memorySearchQuery": "Enter one or more search words, up to 256 characters.",
  "error.backend.memoryOperationFailed": "The memory operation failed. Try again.",
  "error.backend.memoryGone": "This memory no longer exists.",
  "error.backend.routineGone": "This routine no longer exists.",
  "error.backend.routineCheckScriptInvalid":
    "The check script must be the name of a file in the agent's scripts folder.",
  "error.backend.routineRunGone": "This routine run no longer exists.",
  "error.backend.routineRunFailedNoReason":
    "The run stopped with an error, but no reason came with it. Open the run to see what the agent did.",
  "error.backend.turnNotStarted": "The provider did not start this turn.",
  "error.backend.turnStartUnconfirmed":
    "{provider} did not confirm in time that it started this message. OpenBot does not send it again, so the work does not run twice. OpenBot waits up to 5 minutes for the agent to start.",
  "error.backend.turnStartAbandoned": "The agent did not start this message in 5 minutes. Send the message again.",
  "error.backend.routineResultConnectionOff": "This messaging connection is off or removed. Choose another place.",
  "error.backend.routineResultNoDelivery": "This run has no answer to send again.",
  "error.backend.channelMemoryLimit": "A channel can have up to {limit} memories.",
  "error.backend.channelRoutineLimit": "A channel can have at most {limit} routines.",
  "error.backend.agentRoutineLimit": "An agent can have at most {limit} routines.",
  "error.backend.agentMemoryLimit": "An agent can have up to {limit} memories.",
  "error.backend.agentMemoryLimitReached":
    "You have {saved} of {limit} memories. To make room, update one memory by memoryId with the combined text of two related memories, then forget the other one, or forget a memory that is no longer true. Then try again.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "You have {saved} of {limit} memories. When this memory is saved, your least recently used memory moves to the archive. search_memories also finds archived memories and restores them.",
  "error.backend.agentMemoryArchiveFull":
    "This agent has {limit} memories, and none of them can move to the archive. Delete or archive a memory first.",
  "error.backend.agentMemoryLimitExceeded":
    "You have {saved} memories, and the limit is {limit}. The user set the limit below the number of saved memories. Do not forget memories to make room. Tell the user that this memory was not saved.",
  "error.backend.channelHistoryArriving": "A shared message is still arriving. Resume when it is complete.",
  "error.backend.channelHistoryLeadRequired": "Choose a channel lead to prepare the shared history.",
  "error.backend.channelHistoryInvalid": "The history summary is invalid. Resume to try again.",
  "error.backend.channelContextTooLong":
    "This assignment exceeds the shared context limit. Send a shorter request or reassign it.",
  "error.backend.draftAttachmentLimit": "Keep at most {limit} draft attachments.",
  "error.backend.recipientRequired": "At least one recipient is required.",
  "error.backend.recipientLimit": "A message can have at most {limit} recipients.",
  "error.backend.attachmentDraftGone": "An attached file is no longer available. Remove it and attach it again.",
  "error.backend.attachmentInQueueEdit": "An attachment belongs to a queue edit.",
  "error.backend.messageEmpty": "Message cannot be empty.",
  "error.backend.attachLimit": "Attach at most {limit} files.",
  "error.backend.queuedMessageNotFound": "Queued message was not found.",
  "error.backend.cancelQueuedOnly": "Only queued messages can be cancelled.",
  "error.backend.messageBeingEdited": "This message is being edited. Save or cancel the edit first.",
  "error.backend.queuedMessageUnavailable": "This queued message is no longer available.",
  "error.backend.editedOnOtherDevice": "This message is being edited on another device.",
  "error.backend.editUnavailable": "This edit is no longer available.",
  "error.backend.attachmentInOtherEdit": "An attachment belongs to another edit.",
  "error.backend.messageBeingSaved": "This message is being saved. Try again after it finishes.",
  "error.backend.editQueuedOnly": "Only queued messages can be edited.",
  "error.backend.attachmentNotInMessage": "An attachment does not belong to the queued message.",
  "error.backend.queueOrderStale": "Queue order is stale. Refresh the queue and try again.",
  "error.backend.fileGone": "The file does not exist or is already deleted.",
  "error.backend.managedAttachmentChanged": "Managed attachment is missing or has changed: {name}",
  "error.backend.mailboxStateCorrupt":
    "Mailbox state is corrupt or from a newer OpenBot version; refusing to overwrite it.",
  "error.backend.recipientDeleting": "The recipient is being deleted. Retry after deletion finishes.",
  "error.backend.recipientHidden": "This agent is hidden. Restore it to send messages.",
  "error.backend.agentIdUnknown": "No agent has the id {id}. Get the ids from openbot.list_agents, then try again.",
  "error.backend.agentIdNear":
    "No agent has the id {id}. Agent {name} has the id {nearId}, which is almost the same. If you mean that agent, try again with its id.",
  "error.backend.replyReferenceUnknown":
    "replyToMessageId {id} names no message. Use the Message ID of the message that you answer, or leave replyToMessageId out.",
  "error.backend.replyReferenceRequests": "Messages from these recipients in this turn: {ids}.",
  "error.backend.attachBetween": "Attach between 1 and {limit} files.",
  "error.backend.attachmentNotFile": "Attachment is not a file: {path}",
  "error.backend.generatedImageTooLarge": "Generated image exceeds the 100 MB limit.",
  "error.backend.generatedVideoTooLarge": "Generated video exceeds the 100 MB limit.",
  "error.backend.videoGenerationFailed": "Video generation failed.",
  "error.backend.videoGenerationNoVideo": "Video generation did not return a video.",
  "error.backend.videoGenerationInterrupted": "Video generation was interrupted.",
  "error.backend.grokVideoNoQuota": "Your Grok account cannot make videos. Generate the video with credits instead.",
  "error.backend.attachmentNotRegularFile": "Only regular files can be attached: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot could not copy {name}.",
  "error.backend.routineNameRequired": "A routine name is required.",
  "error.backend.routineNameTooLong": "The routine name is too long.",
  "error.backend.routineInstructionRequired": "A routine instruction is required.",
  "error.backend.routineInstructionTooLong": "The routine instruction is too long.",
  "error.backend.routineScheduleInvalid": "The routine schedule is invalid.",
  "error.backend.routineIntervalTooShort":
    "Routine intervals must be at least {minutes} minutes. Use {minutes} minutes or more, or a daily, weekly, or cron schedule.",
  "error.backend.routineIntervalTooShortFixed":
    "Routine intervals must be at least {minutes} minutes. Use {minutes} minutes or more, or a fixed time.",
  "error.backend.routineCronTooOften": "Custom schedules must run no more often than every {minutes} minutes.",
  "error.backend.routineAnchorInvalid": "The routine interval anchor is invalid.",
  "error.backend.routineNoOccurrence": "The schedule has no occurrence within the next five years.",
  "error.backend.routineOncePassed": "The time of this one-time routine is in the past. Choose a later date or time.",
  "error.backend.routineTimezoneInvalid": "The routine timezone is invalid.",
  "error.backend.routineCronFields": "Custom schedules must use five cron fields.",
  "error.backend.routineCronValueInvalid": "The cron {field} value is invalid.",
  "error.backend.routineCronFieldEmpty": "The cron {field} field is empty.",
  "error.backend.routineDeletionBusy": "Another routine deletion is already in progress for this agent.",
  "error.backend.routineWaitForAgent": "Wait until the agent operation finishes before running a routine.",
  "error.backend.routineRunStarting": "This routine run is still starting. Try again after its turn starts.",
  "error.backend.routineRunNoSession":
    "OpenBot cannot interrupt the active routine run because its provider session is unavailable.",
  "error.backend.interruptSelf": "An agent cannot interrupt itself.",
  "error.backend.interruptOtherWork":
    "This agent works on a task that your message did not start. Only the user or the sender of that task can stop it.",
  "error.backend.interruptSharedWork":
    "This agent's turn works on your message and also on a message from the user or another agent. Only the user can stop it, with Stop agent in that agent's chat.",
  "error.backend.interruptStarting": "This agent is still starting a turn. Try again after the turn starts.",
  "error.backend.interruptNoSession":
    "OpenBot cannot interrupt this agent because its provider session is unavailable.",
  "error.backend.memoryTextRequired": "Memory text is required.",
  "error.backend.memoryTextTooLong": "Memory text is too long.",
  "error.backend.mcpServerGone": "This MCP server no longer exists.",
  "error.backend.routineFlowLinkGone": "This connection no longer exists.",
  "error.backend.routineFlowSameAgent": "An agent cannot hand work to itself.",
  "error.backend.routineFlowIntoOwner":
    "The routine starts with its own agent, so that agent cannot take work from another one.",
  "error.backend.routineFlowNotOnPath": "This agent is not part of the routine yet. Connect it to the routine first.",
  "error.backend.routineFlowDuplicate": "These agents are already connected in this routine.",
  "error.backend.routineFlowCycle": "This connection would make a loop.",
  "error.backend.routineFlowLinkLimit": "A routine can have at most {limit} connections.",
  "error.backend.agentWaitLimit":
    "This agent already has {count} open waits. Close a wait with openbot.close_wait before you open another one.",
  "error.backend.agentWaitGone": "This wait is not open. The agent closed it, or someone cancelled it.",
  "error.backend.agentWaitNoRequest": "A wait needs a message to continue. This turn has no message.",
  "error.backend.agentWaitOwnChatOnly":
    "Open a wait in your own chat or in a side thread. A channel or messaging conversation cannot wait.",
  "error.backend.agentWaitNoteRequired": "Give a short note that says what the wait is for.",
  "error.backend.agentWaitRoutineGone": "This agent has no routine with this id.",
  "error.backend.agentWaitNoRoutine":
    "Only a run of one of your routines wakes a wait, and you have no routine. Create one with openbot.create_routine, then open the wait.",
  "error.backend.markUnreadRemoteUnsupported":
    "Marking a message unread is only available for agents on this computer.",
  "error.backend.messageDeleteUnsupported": "Deleting messages is not supported by this server.",
  "error.backend.messageDeleteNotFound": "This message is not in the chat.",
  "error.backend.messageDeleteBusy": "This message is part of a running turn. Delete it when the turn ends.",
  "error.backend.messageDeleteForbidden": "You can delete only the messages that you sent.",
  "error.backend.messagePinNotFound": "The message to pin is not in this chat.",
  "error.backend.messagePinLimit": "This chat has 50 pinned messages. Unpin one before you pin another.",
  "error.backend.routineFlowHandoffFailed": "The routine could not pass the work on to this agent.",
  "error.backend.mcpServerLimit": "OpenBot keeps up to {limit} MCP servers.",
  "error.backend.mcpServerNameTaken": "An MCP server named {name} already exists.",
  "error.backend.mcpServerInvalid": "OpenBot cannot save this MCP server configuration.",
  "error.backend.mcpHeaderNameInvalid":
    "Header names cannot contain spaces or symbols such as : ( ) /. Use a name such as Authorization, and put the key or token in Value.",
  "error.backend.mcpServerNoAnswer": "The server did not answer in {seconds} seconds.",
  "error.backend.mcpServerNoAnswerWithOutput": "The server did not answer in {seconds} seconds. It wrote: {detail}",
  "error.backend.mcpSignInNotAccepted": "The server did not accept that sign-in.",
  "error.backend.mcpSignInGrantRefused":
    "The server did not accept the sign-in. Sign in again. If the problem continues, make sure that your account is on the same site or region as this app.",
  "error.backend.mcpSignInAccountRefused":
    "The server refused the account that you signed in with. Check that this account can use the service. To use another account, sign out, then sign in again.",
  "error.backend.mcpSignInClientRefused":
    "The sign-in server did not accept OpenBot when it completed the sign-in. Sign in again: OpenBot registers with the server again.",
  "error.backend.googleSignInNeedsAccount":
    "Sign in to your OpenBot account first. OpenBot needs it to complete a Google sign-in.",
  "error.backend.googleSignInUnavailable": "OpenBot could not complete the Google sign-in. Try again later.",
  "error.backend.googleMcpDailyLimit":
    "{service} reached today's OpenBot limit for this Google account. It works again tomorrow.",
  "error.backend.googleMcpLimited": "Google limited {service} use for now. Try again later.",
  "error.backend.googleAppsLimitReached":
    "{service} stopped: this server used its monthly credit limit for Google apps. An owner or admin can change the limit in Server Settings > Google apps.",
  "error.backend.googleAppsNoCredits":
    "{service} stopped: this server does not have sufficient credits for more Google app calls. An owner or admin can buy credits in Server Settings > Google apps.",
  "error.backend.googleAppsCreditsUnavailable": "OpenBot cannot get credits for {service} calls now. Try again later.",
  "error.backend.googleAppsMonthlyLimit":
    "This server has no paid Google app calls left this month. Add credits, then try again.",
  "error.backend.mcpSignInAppRefused":
    "The sign-in server did not accept the sign-in app of this server. Check the client ID and the client secret of the sign-in app, then sign in again.",
  "error.backend.mcpSignInAppSecretMissing":
    "The sign-in server needs a client secret. Enter the client secret in the sign-in app of this server, then sign in again.",
  "error.backend.mcpCommandNotFound": "Command not found: {command}",
  "error.backend.mcpProviderLimit":
    "This agent can use only a limited number of MCP servers. To use this server, turn off an MCP server that the agent does not need.",
  "error.backend.mcpRegistrationRefused":
    "The sign-in server does not accept OpenBot as an app yet. Your account is not the cause. Use another way to connect, such as a local MCP server.",
  "error.backend.mcpRegistrationUnavailable":
    "The sign-in server cannot register OpenBot as an app. Your account is not the cause. To connect, save this server in Marketplace, Apps, then add a sign-in app to it.",
  "error.backend.mcpSignInAppNeeded":
    "The sign-in server cannot register OpenBot as an app. Your account is not the cause. To connect, open this server in Marketplace, Apps, click Test connection, then add a sign-in app.",
  "error.backend.mcpSignInAbandonedGeneric": "The sign-in was abandoned.",
  "error.backend.mcpSignInForgotten": "The MCP sign-in was forgotten while it was running.",
  "error.backend.mcpSignInAbandoned": "The MCP sign-in was abandoned.",
  "error.backend.mcpSignInNoBrowser": "This MCP sign-in cannot open a browser.",
  "error.backend.mcpSignInNotWebPage": "The sign-in address is not a web page.",
  "error.backend.mcpSignInRequired": "This server asks you to sign in. Choose Sign in to continue in your browser.",
  "error.backend.mcpSignInOnHost": "This server asks for a sign-in. Sign in to it in OpenBot on the host computer.",
  "error.backend.mcpSignInNeedsHttps":
    "This server asks for a sign-in, and OpenBot signs in only over https. Change the URL to {url}.",
  "error.backend.mcpSignInOtherAddress":
    "This server signs in only at {url}. Change the URL to this address, then sign in again.",
  "error.backend.mcpSignInCancelled": "The sign-in was cancelled.",
  "error.backend.mcpSignInTimedOut": "The sign-in was not finished in the browser.",
  "error.backend.mcpSignInRefused": "The sign-in page refused access. Sign in again.",
  "error.backend.mcpSignInResponseTimedOut": "The sign-in response did not arrive in time.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot could not read the sign-in information of this server. Check the server address and try again.",
  "error.backend.mcpSignInAnswerUnreadable":
    "The sign-in server sent an answer that OpenBot cannot read. If the service gives you an API key or a token, add it to the settings of this server, then test the connection again.",
  "error.backend.mcpServerExited":
    "The server stopped before it answered. Run the command in a terminal to see its error.",
  "error.backend.mcpServerExitedWithOutput": "The server stopped before it answered. It wrote: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "The server did not start, because its download failed. Check the internet connection, then try again.",
  "error.backend.mcpServerFailedToStart": "The server did not start: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot could not start the MCP server {name}, because its program is not installed on the computer that runs OpenBot. Install the app that gives {name} on that computer, or turn {name} off in Marketplace, Apps.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider} cannot use the MCP server {name}, because its tool {tool} has an input format that {provider} does not support. {provider} agents work without {name}. Agents with other providers can still use it.",
  "error.backend.mcpServerToolCheckPending":
    "{provider} agents do not use the MCP server {name} in this chat, because {name} did not send its tool list in time. A later chat can use {name} when OpenBot has checked its tools.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} stopped waiting before the server started, so its agents do not get the tools of this server.",
  "error.backend.mcpServerStoppedDuringCall": "The MCP server stopped before it answered this call.",
  "error.backend.mcpToolSchemaRefused":
    "Its tool {tool} has an input format that this provider cannot read. Agents on other providers still get the server.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} could not use the MCP server {name}, because the server asks for a sign-in. Open {name} in Marketplace, Apps, and choose Sign in.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} could not use the MCP server {name}, because the server asks for a key. Open {name} in Marketplace, Apps, choose Edit, and enter the correct key under Headers.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} could not start the MCP server {name}. Open {name} in Marketplace, Apps, and choose Test connection to see the cause.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} could not start the MCP server {name}. Its tools are not available to {provider}. {provider} starts the server itself, so the connection test in OpenBot can pass. Start a new chat to try again.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} could not start the MCP server {name}, because the server did not answer in time. Start a new chat to try again.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} could not start the MCP server {name}, because the server is not available now. Wait a few minutes, then start a new chat to try again.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} could not reach the MCP server {name}. Open {name} in Marketplace, Apps, and make sure that its address is correct and that the server is running. Then start a new chat to try again.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "{provider} could not start the MCP server {name}, because OpenBot could not find its program. Start a new chat to try again. If it still does not start, open {name} in Marketplace, Apps, choose Edit, and check its command.",
  "error.backend.mcpServerNameConflictForProvider":
    "{provider} cannot use the MCP server {name}, because another MCP server has the same name for {provider}. Open {name} in Marketplace, Apps, choose Edit, and give it a different name.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "{provider} cannot start the MCP server {name}, because {provider} cannot start a server in a working directory. Agents with other providers can still use {name}.",
  "error.backend.mcpServerOverLimitForProvider":
    "{provider} agents do not get the MCP server {name}, because they can use only a limited number of MCP servers. To use {name}, turn off an MCP server that the agents do not need.",
  "error.backend.mcpServerConnectionForProvider":
    "{provider} could not use the MCP server {name}, because OpenBot could not prepare its connection. Restart OpenBot, then try again.",
  "error.backend.githubToolsNotStarted":
    "{provider} could not get the GitHub tools, because GitHub did not answer. Open GitHub in Marketplace, Apps, and connect it again if it asks you to. Then start a new chat to try again.",
  "error.backend.computerUseNotStarted":
    "{provider} could not start Computer Use, so agents cannot use other apps now. Start a new chat to try again. If it fails again, restart OpenBot and check the setup in Settings, Computer Use.",
  "error.backend.mcpAppReconnect":
    "{name} on ChatGPT asks you to sign in again. Reconnect {name} on ChatGPT, then ask the agent again.",
  "error.backend.mcpAppAutoReview":
    "This ChatGPT app does not run when the agent has Ask first or Full access. The app needs the automatic approval review of Codex, which OpenBot does not support yet. You can try Workspace only for Access in the agent settings, then ask the agent again.",
  "error.backend.mcpServerSignInPage":
    "The MCP server {name} asked you to sign in on a web page. OpenBot does not open this page for a server, so it declined. Open {name} in Marketplace, Apps, and sign in, then ask the agent again.",
  "error.backend.mcpServerRequestDeclined":
    "The MCP server {name} asked for something that OpenBot cannot show, so OpenBot declined it.",
  "error.backend.mcpRequestDeclined":
    "An MCP server asked for something that OpenBot cannot show, so OpenBot declined it.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot could not start its local sign-in connection for this server. Restart OpenBot, then try again.",
  "error.backend.mcpOAuthSignInNeeded":
    "The sign-in to this MCP server has ended. The user must sign in to it again in OpenBot.",
  "error.backend.mcpOAuthRequestRefused":
    "The MCP server refused this request, but the sign-in to it is still active. Possibly the account cannot use this tool, or the sign-in did not give all the necessary access. The user can examine the plan and the access of the account at the service, or sign in to the server again in OpenBot and allow all the access that it asks for.",
  "error.backend.mcpOAuthScopeNeeded":
    "The MCP server needs more access for this request than the sign-in gives. The sign-in is kept for the other tools. The user must sign in to the server again in OpenBot and allow the access that it asks for.",
  "error.backend.mcpApprovalDeclined":
    "The user did not approve this action in OpenBot, so the app did not do it. Do not try it again unless the user asks for it.",
  "error.backend.mcpApprovalClosed":
    "The approval for this action closed before the user answered, so the app did not do it. Ask the user before you try it again.",
  "error.backend.mcpApprovalNobodyAnswers":
    "This app asks for the user's approval for this action, but nobody can answer an approval in this conversation, for example in a chat-app conversation, or when OpenBot cannot tell which chat made the call. The app did not do it. Ask the user to do it in an OpenBot chat, or in the app itself.",
  "error.backend.mcpApprovalUnavailable":
    "This app asks for the user's approval for this action, but this agent cannot show the approval yet. Nothing was changed. The user can do this action in the app itself, for example on its web page.",
  "error.backend.mcpServerUnreachable": "OpenBot could not reach the server. Check the URL and your network.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot does not trust the security certificate of this server. Make sure that the computer that runs OpenBot trusts it. If you trusted it after OpenBot started, quit OpenBot on that computer and open it again.",
  "error.backend.mcpLocalServerOff":
    "No server answers at {address} on this computer. Start the server, or turn it on in the app that runs it, then try again.",
  "error.backend.mcpServerBlocked":
    "This computer blocked the connection to the server. Check your firewall or security software, then try again.",
  "error.backend.mcpServerIncompatible":
    "Something answered at this address, but not as an MCP server over Streamable HTTP. Check the URL, and update the app that runs the server.",
  "error.backend.mcpServerKeyNotAccepted": "The server did not accept the API key. Check the key, then try again.",
  "error.backend.mcpRemoteBridge":
    "{reason} This command runs the mcp-remote bridge. Choose Streamable HTTP with the URL {url} instead, and OpenBot signs you in.",
  "error.backend.oauthNotHttps": "The OAuth endpoint {origin} is not https, so the credentials were not sent.",
  "error.backend.oauthTooManyRedirects": "The OAuth endpoint redirected too many times.",
  "error.backend.oauthRedirectOrigin":
    "The OAuth endpoint redirected to {origin}, so the credentials were not forwarded.",
  "error.backend.oauthTimedOut": "No answer came from the OAuth endpoint {origin} in time.",
  "error.backend.oauthResponseTooLarge": "The OAuth endpoint {origin} sent a response that is too large.",
  "error.backend.oauthResponseUnreadable": "The response of the OAuth endpoint {origin} could not be read.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "The OAuth endpoint {origin} is on a private network, but the MCP server is public, so the credentials were not sent.",
  "error.backend.sidebarSectionLimit": "A server can have up to {limit} sidebar sections.",
  "error.backend.sectionNameRequired": "Section name is required.",
  "error.backend.sectionNameTooLong": "Section name is too long.",
  "error.backend.sidebarFolderTooDeep": "Folders can go only three levels deep.",
  "error.backend.sidebarFolderMoveInvalid": "This folder cannot move there.",
  "error.backend.libraryFolderName": "A folder name must have 1 to {limit} characters.",
  "error.backend.libraryFolderLimit": "A server can have up to {limit} Library folders.",
  "error.backend.libraryFolderFileLimit": "Too many files are in Library folders.",
  "error.backend.libraryFolderTooDeep": "Library folders can go only {limit} levels deep.",
  "error.backend.libraryFolderGone": "The folder does not exist or is already deleted.",
  "error.backend.libraryFolderOtherAgent": "A file can go only into a folder of its agent.",
  "error.backend.libraryFolderMoveInvalid": "This folder cannot go there.",
  "error.backend.dashboardCardLimit": "The Dashboard can hold only {limit} cards.",
  "error.backend.dashboardCardGone": "The card does not exist or is already removed.",
  "error.backend.customWidgetLimit": "This server can hold only {limit} Home Screen widgets.",
  "error.backend.customWidgetGone": "The widget does not exist or is already removed.",
  "error.backend.customWidgetPictureGone": "The widget picture does not exist or is already replaced.",
  "error.backend.dashboardCardSize": "The card cannot have this size.",
  "error.backend.dashboardChart": "The chart on the card is not valid.",
  "error.backend.dashboardContent": "The card title or content is empty or too long.",
  "error.backend.dashboardRefresh": "The automatic update needs a command and an interval from 10 seconds to 1 day.",
  "error.backend.dashboardPageLimit": "The Dashboard can hold only {limit} pages.",
  "error.backend.dashboardPageGone": "The page does not exist or is already removed.",
  "error.backend.dashboardPagePublishUnavailable": "Sign in to OpenBot to publish a page.",
  "error.backend.dashboardPageContent":
    "The page title or text is empty or too long, or its sources or routine are not valid.",
  "error.backend.dashboardPageMasked":
    "OpenBot hides secrets when it shows a page, and it would hide part of the {field} text at line {line}, character {column}. A saved password, PIN or key can be part of a word or a colour there, or a field there can have a secret name such as key. Change that part, then write the page again.",
  "error.backend.workflowFolderLimit": "A server can have up to {limit} workflow folders.",
  "error.backend.workflowFolderPlacementLimit": "Too many workflows are in folders.",
  "error.backend.sectionNameDuplicate": "Section names must be unique.",
  "error.backend.directMessageRequired": "Write a message first.",
  "error.backend.directMessageTooLong": "A direct message can have up to {limit} characters.",
  "error.backend.directMessageSelf": "You cannot send a direct message to yourself.",
  "error.backend.readBoundaryUnavailable": "The read boundary is no longer available.",
  "error.backend.sharedFileOutside": "Shared file must be inside the shared directory.",
  "error.backend.sharedPathIsFolder": "Shared path is a folder, not a file.",
  "error.backend.pathIsFolder":
    "This link points to a folder, not a file. Ask the agent for a link to a file in the folder.",
  "error.backend.spreadsheetTooLarge": "This workbook is too large to edit here. Open it in another app.",
  "error.backend.spreadsheetSheetMissing": "This sheet is no longer in the workbook. Open the file again.",
  "error.backend.spreadsheetEditFailed": "OpenBot could not change this workbook.",
  "error.backend.sharedPathNotFile": "Shared path is not a file.",
  "error.backend.workspaceFileOutside": "Workspace file must be inside the agent workspace.",
  "error.backend.workspacePathNotFile": "Workspace path is not a file.",
  "error.backend.workspacePathNotDirectory": "Workspace path is not a folder.",
  "error.backend.workspacePathMissing": "Nothing exists at {path} in the agent workspace {root}.",
  "error.backend.workspacePathMissingForMember": "Nothing exists at {path} in the agent workspace.",
  "error.backend.useChannelTaskControls": "Use the channel task controls for this assignment.",
  "error.backend.editFinished": "This edit has already finished.",
  "error.backend.editCancelled": "This edit was cancelled, so the message keeps its original text.",
  "error.backend.editSaved": "This edit was already saved.",
  "error.backend.editSavedDifferent":
    "This edit was already saved with different contents. Your changes were not saved.",
  "error.backend.useChannelTaskControlsWork": "Use the channel task controls for channel work.",
  "error.backend.steerTurnChanged": "The active turn changed before this message could be steered.",
  "error.backend.steerUnsupported": "This provider cannot steer a running turn. Your message stays in the queue.",
  "error.backend.steerRoutineRun":
    "A routine is running now. Your message stays in the queue and starts after the routine.",
  "error.backend.steerQueuedOnly": "Only queued messages can be steered.",
  "error.backend.promptInactive": "This prompt is no longer active.",
  "error.backend.promptAnswerMismatch": "A prompt answer does not match an active question.",
  "error.backend.uiBlockAnswerInvalid": "This answer does not fit the agent's block.",
  "error.backend.uiBlockActionNotAllowed": "Only the server owner or an admin can choose this action.",
  "error.backend.approvalInactive": "This approval is no longer active.",
  "error.backend.approvalOwnerOnly": "Only the server owner can approve this action.",
  "error.backend.feedbackNeedsPhone":
    "Only the OpenBot phone app can send this report, because it adds the phone's version and support log. Open this chat on the phone. If you see this message there, update the phone app.",
  "error.backend.takeoverInactive": "This browser takeover is no longer active.",
  "error.backend.authSubmitting": "Authentication submission is already in progress.",
  "error.backend.apiKeyListFailed": "OpenBot could not read the saved API keys.",
  "error.backend.apiKeySaveFailed": "OpenBot could not save the API key. Try again.",
  "error.backend.apiKeySaving": "The API key is already being saved.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot could not read the API key. Enter a key of 8,000 characters or less, and select who can use it.",
  "error.backend.vaultItemSaving": "The Vault item is already being saved.",
  "error.backend.authRequestInactive": "This secure authentication request is no longer active.",
  "error.backend.secureAuthUnavailable": "Secure authentication is unavailable.",
  "error.backend.browserUrlRequired": "A browser URL is required.",
  "error.backend.browserUrlTooLong": "The browser URL is too long.",
  "error.backend.browserTabLimit": "The browser can have up to {limit} open tabs.",
  "error.backend.browserProfileMissing":
    "The browser profile of this agent no longer exists. Choose another profile in the agent settings.",
  "error.backend.browserProfileNotFound": "This browser profile no longer exists.",
  "error.backend.browserProfileNameTaken": "A browser profile with this name already exists.",
  "error.backend.browserSessionInUse": "A tab still uses this browser session. Try again.",
  "error.backend.browserProfileLimit": "You can have up to {limit} browser profiles.",
  "error.backend.browserProxyNotFound": "This proxy no longer exists.",
  "error.backend.browserProxyAddressInvalid":
    "Type a proxy address such as socks5://host:1080 or http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "You can have up to {limit} proxies.",
  "error.backend.browserProxyTaken": "A proxy with this address already exists.",
  "error.backend.browserProxyChanged": "This proxy changed after you opened it. Look at it again, then try again.",
  "error.backend.browserProxyUnreachable": "The proxy {name} does not answer, so the page did not open.",
  "error.backend.browserProxySignInRefused": "The proxy {name} refused the sign-in, so the page did not open.",
  "error.backend.browserSystemProxyFailed":
    "The proxy in the settings of the computer that runs OpenBot does not answer or refused the connection, so the page did not open. Check the proxy settings of that computer.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "The site or the proxy in the settings of the computer that runs OpenBot closed the connection with no answer, so the page did not open. If no site opens, check the proxy settings of that computer.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "The site or the proxy of this browser profile closed the connection with no answer, so the page did not open. If no site opens, check the proxy of the profile.",
  "error.backend.browserProxyComputerUnreachable":
    "The computer that this profile uses does not answer, so the page did not open.",
  "error.backend.browserProxyMemberComputerOffline":
    "{name}'s computer is offline, so the page did not open. Open OpenBot on that computer. An owner or admin can also change the proxy of this browser profile to Automatic.",
  "error.backend.browserProxyComputerOffline":
    "The computer that this profile uses is offline, so the page did not open. Open OpenBot on that computer. An owner or admin can also change the proxy of this browser profile to Automatic.",
  "error.backend.browserProxyComputerSiteNotFound":
    "The computer that this profile uses cannot find this site, so the page did not open. Check the address. If no site opens, check the internet connection of that computer.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "This site does not answer the computer that this profile uses, so the page did not open. Try again later. If no site opens, check the internet connection of that computer.",
  "error.backend.browserProxyComputerLocalAddress":
    "The computer that this profile uses opens only public sites. It does not open addresses on a local network, so the page did not open.",
  "error.backend.browserCertificateUntrusted":
    "The security certificate of this site is not trusted, so the page did not open.",
  "error.backend.browserLowMemory":
    "This server is low on memory, so the browser cannot open another tab. Close a tab, or wait for other agents to finish.",
  "error.backend.browserNoMemory":
    "This server is almost out of memory, so the browser cannot open a tab now. Wait for other agents to finish, then try again.",
  "error.backend.browserOpenFailed": "Unable to open {url}: {reason}",
  "error.backend.popupSecureInput":
    "Popups are blocked during secure input. Finish or cancel secure input, then retry from the page.",
  "error.backend.popupUnsupportedType":
    "This popup type is not supported. Use a normal link or sign-in button on the page.",
  "error.backend.popupUnsupportedAddress":
    "This popup uses an unsupported address. Use an HTTP or HTTPS sign-in option on the page.",
  "error.backend.popupTabLimit": "The browser tab limit was reached. Close a tab, then retry from the page.",
  "error.backend.popupLoadFailed": "The popup could not load. Retry sign-in from the original page.",
  "error.backend.browserTabNotFound": "Browser tab not found.",
  "error.backend.authActive": "Authentication is already active.",
  "error.backend.authWebPageRequired": "Secure authentication requires HTTP or HTTPS.",
  "error.backend.authDigitsRange": "Authentication codes require 4–12 digits.",
  "error.backend.authExpired": "Authentication request expired.",
  "error.backend.authDigitsRequired": "Enter the requested number of digits.",
  "error.backend.browserViewProtected": "Browser view is protected during authentication.",
  "error.backend.browserPreviewPageChanged": "The browser page changed during the preview. Try again.",
  "error.backend.browserInputProtected": "Browser input is protected during authentication.",
  "error.backend.browserClickMoved":
    "Nothing was clicked. The page moved the target when the pointer came near, and the press went to {element}. Take a fresh snapshot.",
  "error.backend.browserTypingFocusMoved":
    "The page moved focus away from the target before typing. Nothing was typed. Take a fresh snapshot.",
  "error.backend.browserTypingFocusMovedWhileTyping":
    "The page moved focus away before all the text was typed. Only the first part of the text is in the field. Take a fresh snapshot and check the field before you type again.",
  "error.backend.browserTypingSubmitSkipped":
    "The text is in the field, but the page moved focus away, so Enter was not sent. Do not type the text again. Take a fresh snapshot.",
  "error.backend.mcpServerHttpCredentials": "The server answered {status}. Check the API key or other credentials.",
  "error.backend.mcpServerHttpUrl":
    "The server answered {status}. Check the URL. The link may be wrong, expired, or deleted.",
  "error.backend.mcpServerTemporaryFailure": "{host} has a problem now. Try again in a few minutes.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} blocks connections from the network of the computer that runs OpenBot. Signing in again does not help. Try again later, or use a different network.",
  "error.backend.mcpServerBearerKey":
    "This server takes an API key, not a sign-in. Under Headers, set the key to Authorization and the value to Bearer, a space, and your API key.",
  "error.backend.mcpSignInAppUrl": "The sign-in app needs a valid server URL.",
  "error.backend.mcpSignInAppClientId": "Enter the client ID of the sign-in app.",
  "error.backend.mcpSignInAppIssuerChanged":
    "The sign-in server of this MCP server changed, so OpenBot did not send it the sign-in app. If the change is correct, remove the sign-in app and add it again.",
  "error.backend.mcpSignInAppNoServer": "Save this MCP server as a URL server before you add a sign-in app.",
  "error.backend.mcpSignInAppUnavailable": "This computer cannot keep a sign-in app.",
  "error.backend.taskMoveRefused": "Only a message that you sent to this agent alone can run as a task.",
  "error.backend.taskNotFound": "This task is not available.",
  "error.backend.taskClosed": "This task is closed. Open it again to send a message.",
  "error.backend.taskStillRunning": "This task still runs. Wait until it stops, then close it.",
  "error.backend.threadNotFound": "This thread is not available.",
  "error.backend.threadStillRunning": "This thread still runs. Stop it, then try again.",
  "error.backend.threadArchived": "This thread is archived. Restore it to send a message.",
  "error.backend.threadTitleRequired": "Give the thread a short title.",
  "error.backend.threadOpenLimitReached":
    "This agent has {count} open threads. Archive a thread, then start or restore another one.",
  "error.backend.threadRemoteUnsupported": "Threads are only available for agents on this computer.",
  "error.backend.branchSourceBusy": "Stop the current turn before you branch this chat.",
  "error.backend.branchMessageNotFound": "You can branch only from a finished answer of the agent.",
  "error.backend.branchRemoteUnsupported": "Branches are only available for agents on this computer.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "To remove this report, ask the agent to remove it.",
  "error.backend.threadMoveRefused": "Only a message that you sent to this agent alone can run in a new thread.",
  "error.backend.taskTitleRequired": "Give the task a short title.",
  "error.backend.taskToolInvalid": "Give the task a title of at most 120 characters and a brief that says what to do.",
  "error.backend.taskControlInvalid": "Give the taskId of a task that you started. A message also needs text.",
  "error.backend.taskOwnChatOnly":
    "Start a task only from your own chat. A channel, a messaging conversation or another task cannot start one.",
  "error.backend.taskUnfinishedLimit":
    "This agent already has {count} unfinished tasks. Start another task when one of them ends.",
  "error.backend.taskOpenLimitReached":
    "This agent has {count} open tasks. Close a task, then start or open another one.",
  "error.backend.taskRemoteUnsupported": "Tasks are only available for agents on this computer.",
  "error.backend.taskMessageFailed": "OpenBot could not send the message to the task. Try again later.",
  "error.backend.taskStartFailed": "OpenBot could not start the task. Do the work in this turn instead.",
  "error.backend.uiBlockActionRunning": "OpenBot is still doing this. Wait until it is done.",
  "error.backend.gmailDraftChanged":
    "The draft changed after OpenBot showed it, so it was not sent. Ask the agent to show it again.",
  "error.backend.gmailSendFailed": "Gmail did not send the draft: {reason}",
  "error.backend.outlookSendFailed": "Outlook did not send the draft: {reason}",
  "error.backend.memorySourceSignedOut":
    "{name} is not signed in for this agent. Ask the user to sign in again in your settings.",
  "error.backend.memorySourceUnavailable":
    "{name} is not available for this agent. Ask the user to reconnect it in your settings.",
  "error.backend.webhookDomainInvalid": "Enter a domain name, for example hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot could not reach https://{domain}. Check the DNS record and the TLS certificate, then try again.",
  "error.backend.webhookDomainNotForwarded":
    "{domain} does not send webhook requests unchanged to hooks.openbot.run. Check the proxy, then try again.",
  "error.backend.dashboardPageChanged": "The Dashboard page changed. Review it and try again.",
});
