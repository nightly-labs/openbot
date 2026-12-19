import { defineMessages } from "../../../message";

export const messages = defineMessages("error.workflow", {
  "error.workflow.missing": "This workflow no longer exists.",
  "error.workflow.versionMissing": "This version of the workflow no longer exists.",
  "error.workflow.annotation": "Text, notes and shapes cannot have connections.",
  "error.workflow.port": "A step cannot take this type of input.",
  "error.workflow.unknownValue": "This OpenBot does not know a setting of a step. Update OpenBot, then try again.",
  "error.workflow.branch": "Only a condition can have yes and no connections.",
  "error.workflow.conditionBranch": "Each connection from a condition must be yes or no.",
  "error.workflow.duplicateEdge": "These two steps already have this connection.",
  "error.workflow.serverTooOld": "This server does not support workflows. Update OpenBot on the computer that runs it.",
  "error.workflow.newerSteps": "This workflow has steps from a newer OpenBot. Update OpenBot to change it.",
  "error.workflow.nodeUnsupported": "This version of OpenBot cannot run image, file and message steps yet.",
  "error.workflow.approvalAlone": "An approval step cannot run alone. Run the workflow, or run it from this step.",
  "error.workflow.interrupted": "OpenBot stopped while this step ran. Run it again.",
  "error.workflow.agentMissing": "Choose an agent for this step.",
  "error.workflow.handoffFailed": "OpenBot could not send this step to its agent.",
  "error.workflow.agentStepEnded": "The agent's message for this step was removed before it answered.",
  "error.workflow.agentStepStopped": "The agent stopped before it answered this step. Run the step again.",
  "error.workflow.conditionUnclear": "The model did not answer yes or no.",
  "error.workflow.answerInvalid":
    "The answer did not have the fields that this step asks for: {fields}. Run the step again.",
  "error.workflow.answerSetup":
    "The answer fields of this workflow have a problem here: {fields}. Correct the workflow, then run the step again.",
  "error.workflow.answerSourceEnded":
    "These fields have no value, because the step that gives them did not finish: {fields}. Run that step again first.",
  "error.workflow.runInputInvalid":
    "The run input does not fit the answer fields of the trigger: {fields}. Send one JSON object with these fields.",
  "error.workflow.sourceNotDone":
    "A step before this one failed or stopped the last time it ran. Run that step again first.",
  "error.workflow.checkInvalid": "The check of this step is not valid. Correct it, then run the step again.",
  "error.workflow.modelFailed": "The model could not answer. Run the step again.",
  "error.workflow.modelTimedOut":
    "The model did not answer in time. Choose a lower effort or a faster model for this step, then run it again.",
  "error.workflow.modelToolUse":
    "The model tried to use a tool, but this step can only answer with text. Run the step again, or choose a different model for it.",
  "error.workflow.modelImageUnsupported":
    "The model of this step cannot read pictures. Choose a model that can, or remove the picture connection.",
  "error.workflow.modelImageType":
    "A model step can read only PNG, JPEG, GIF and WebP pictures. Connect a picture of one of these types.",
  "error.workflow.modelUnavailable": "The model of this step is not available. Choose a different model for this step.",
  "error.workflow.providerBusy": "The provider is busy. Wait a few minutes, then run the step again.",
  "error.workflow.providerOffline":
    "OpenBot could not reach the provider. Check the internet connection, then run the step again.",
  "error.workflow.providerBilling":
    "The account has no credit, or its plan does not include this model. Check the plan, or choose a different model.",
  "error.workflow.modelRefused": "The provider does not permit this model for this account. Choose a different model.",
  "error.workflow.modelRefusedReason":
    'Choose a different model. The provider does not permit this model for this account: "{reason}"',
  "error.workflow.contentBlocked":
    "The provider blocked the input. Change the input or the prompt, then run the step again.",
  "error.workflow.inputTooLong": "The input is too long for this model. Make it shorter, or choose a different model.",
  "error.workflow.requestRefused": "The provider did not accept this step. Choose a different model.",
  "error.workflow.requestRefusedReason": 'Choose a different model. The provider did not accept this step: "{reason}"',
  "error.workflow.providerRefused": 'Choose a different model, or run the step again. The provider said: "{reason}"',
  "error.workflow.modelBusy": "Another model request is running. Run the step again soon.",
  "error.workflow.mediaFailed": "The model could not make the image or video. Run the step again.",
  "error.workflow.mediaNotMade": "The model did not make the image or video. It said: {answer}",
  "error.workflow.pictureMissing": "The picture is no longer on the server. Send it again.",
  "error.workflow.pictureType": "Use a PNG, JPEG or WebP picture.",
  "error.workflow.assetType":
    "Use a PNG, JPEG or WebP picture, an MP4 or MOV video, or an MP3, M4A, WAV, AAC, OGG or FLAC audio file.",
  "error.workflow.mediaInputMissing": "A picture from a step before this one is not available. Run that step again.",
  "error.workflow.mediaEmptyRequest":
    "Write a description, or run the steps before this one so that a text or a picture comes in.",
  "error.workflow.mediaInputNotImage":
    "This step takes only pictures, not videos. Remove the connection from the video.",
  "error.workflow.mediaInputTooLarge":
    "A picture for this step is too large. Use pictures of 7 MB or less each, and 14 MB or less together.",
  "error.workflow.mediaInputType":
    "This model takes only PNG, JPEG and WebP pictures. Connect a picture of one of these types.",
  "error.workflow.creditMediaPictureRequired":
    "This model needs a picture. Connect a picture step to this step, then run it again.",
  "error.workflow.creditMediaPromptRequired":
    "This model needs a description. Write one in this step, or connect a text step to it.",
  "error.workflow.mediaInputNotClip":
    "This input takes only videos and audio files. Remove the connection from the file.",
  "error.workflow.stepMissing": "This step no longer exists.",
  "error.workflow.nodeMissing": "This step is not in the workflow.",
  "error.workflow.runMissing": "This run no longer exists.",
  "error.workflow.queuedMissing": "This queued event no longer exists.",
  "error.workflow.githubItemBusy":
    "A run for this issue or pull request is still open. This event starts when that run ends.",
  "error.workflow.notRetryable": "Only a step that failed or stopped can run again.",
  "error.workflow.noDecision": "This step does not wait for a decision.",
  "error.workflow.outputPlaceMissing": "Choose a messaging place for this output.",
  "error.workflow.outputChannelMissing": "Choose a channel for this output.",
  "error.workflow.outputChannelFailed": "OpenBot could not post the result in the channel. Run the step again.",
  "error.workflow.discordNoMessage":
    "This output acts on the Discord message that started the run. Start the run from a Discord mention, or choose Post in channel.",
  "error.workflow.slackNoMessage":
    "This output acts on the Slack message that started the run. Start the run from a Slack mention, or choose Post in channel.",
  "error.workflow.telegramNoMessage":
    "This output acts on the Telegram message that started the run. Start the run from a Telegram mention, or choose Post in chat.",
  "error.workflow.emailNoMessage":
    "This output replies to the email that started the run. Start the run from a new email in this mailbox, or choose New email.",
  "error.workflow.emailNoRecipient": "Add an address in To.",
  "error.workflow.emailNoSubject": "Add a subject for the email.",
  "error.workflow.emailMailboxGone": "The mailbox of this output is removed. Choose a mailbox again.",
  "error.workflow.emailOff": "OpenBot cannot connect to the mailbox now. Check the mailbox in Email, then try again.",
  "error.workflow.emailRefused": "The mail server refused the email. Check the addresses and the size of the email.",
  "error.workflow.emailUncertain":
    "The email stopped on its way. It can be sent. Look in the Sent folder before you try again.",
  "error.workflow.emailDisabled":
    "Email is off on this server. An owner or admin can turn it on in the server settings.",
  "error.workflow.outputConnectionOff":
    "The messaging connection of this output is off or removed. Choose a place again.",
  "error.workflow.outputNotRunning": "The messaging connection does not run now. Try again when it runs.",
  "error.workflow.outputRefused": "The place refused the post. Make sure that OpenBot can post there.",
  "error.workflow.outputUncertain":
    "The post stopped on its way. Part of it can be in the place. Look there before you try again.",
  "error.workflow.tooLarge": "This workflow is too large to save. Remove some drawings or long texts, then try again.",
  "error.workflow.tooLargeToSend":
    "This workflow is too large to send to another computer. Open it on the computer that runs the server.",
  "error.workflow.webhookMissing": "This step is not a webhook trigger. Save the workflow, then try again.",
  "error.workflow.githubActionMissing": "Choose what this output does on GitHub.",
  "error.workflow.githubRepositoryMissing": "Choose a repository for this output.",
  "error.workflow.githubItemMissing":
    "This output has no issue or pull request. Start the run from a GitHub event, or put the number in its input.",
  "error.workflow.githubItemOtherRepository":
    "The GitHub event is from {eventRepository}, but this output is set to {repository}. Set its repository to “Same as trigger”, or put the number in its input.",
  "error.workflow.githubPullRequestOnly": "This action works only on pull requests.",
  "error.workflow.githubTextMissing": "This output has no text to send. Connect a step that writes it.",
  "error.workflow.githubEventText":
    "This output cannot send the raw event of the trigger. Put an agent between the trigger and this output.",
  "error.workflow.githubChoiceMissing": "Choose the labels or the person for this output.",
  "error.workflow.githubChoseNothing": "The model chose no label or person of this repository.",
  "error.workflow.githubNotConnected": "Connect GitHub on the computer that runs this workflow.",
  "error.workflow.githubNoAccess":
    "The OpenBot GitHub App cannot see this repository or item. Open GitHub and give it access.",
  "error.workflow.githubNoWrite":
    "The OpenBot GitHub App cannot change this repository. Open GitHub and give it access.",
  "error.workflow.githubLocked": "This conversation is locked on GitHub.",
  "error.workflow.githubRefused": "GitHub refused the change: {detail}",
  "error.workflow.githubUnreachable": "OpenBot could not reach GitHub. Run the step again.",
  "error.workflow.githubUncertain":
    "The change stopped on its way. It can be on GitHub. Look there before you run the step again.",
  "error.workflow.githubNoEvent": "GitHub has no issue or pull request that this trigger starts on.",
  "error.workflow.sunraSignIn": "Sign in to Sunra in Apps to use Sunra models.",
  "error.workflow.sunraNoCredits":
    "Your Sunra account does not have sufficient credits. Add credits at sunra.ai/pricing, then run the step again.",
  "error.workflow.sunraNeedsPlan":
    "This Sunra model needs a Sunra plan. Get a plan at sunra.ai/pricing, or select a different model.",
  "error.workflow.sunraTeamInputs":
    "Sunra uses input pictures only with a Personal account. Select your Personal account in Sunra, or remove the picture connections.",
  "error.workflow.sunraFailed": "Sunra could not make the file: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra did not finish the file in time. Look in the OpenBot project on sunra.ai before you run the step again.",
  "error.workflow.higgsfieldSignIn": "Sign in to Higgsfield in Apps to use Higgsfield models.",
  "error.workflow.higgsfieldNoCredits":
    "Your Higgsfield account does not have sufficient credits. Add credits at higgsfield.ai/pricing, then run the step again.",
  "error.workflow.higgsfieldNeedsPlan":
    "This Higgsfield model needs a Higgsfield plan. Get a plan at higgsfield.ai/pricing, or select a different model.",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield did not make the file because its content check stopped it. Change the prompt or the input pictures, then run the step again.",
  "error.workflow.higgsfieldFailed": "Higgsfield could not make the file: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield did not finish the file in time. Look in your history on higgsfield.ai before you run the step again.",
});
