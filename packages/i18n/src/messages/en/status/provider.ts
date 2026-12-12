import { defineMessages } from "../../../message";

export const messages = defineMessages("status.provider", {
  "status.provider.downloadStopped": "Download stopped. Try again.",
  "status.provider.downloadFailed": "Download failed. Try again.",
  "status.provider.updateWaiting": "The update starts when the current turn ends.",
  "status.provider.confirmContinue": "Continue",
  "status.provider.confirmCancel": "Cancel",
  "status.provider.retryUnreachable": "{provider} cannot connect to its server. Retry {attempt} of {maxAttempts}.",
  "status.provider.retryServerError":
    "The {provider} server is busy or has an error. Retry {attempt} of {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider} cannot connect to its server and tries again.",
  "status.provider.retryServerErrorAgain": "The {provider} server is busy or has an error. {provider} tries again.",
  "status.provider.retryEmptyAnswer": "The model sent {provider} an empty reply. Retry {attempt} of {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain": "The model sent {provider} an empty reply. {provider} tries again.",
  "status.provider.modelRetryUnreachable":
    "{provider} cannot connect to the model provider. It tries again: attempt {attempt}.",
  "status.provider.modelRetryServerError":
    "The model provider is busy or has an error. {provider} tries again: attempt {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "The model server ran out of memory for this chat. {provider} tries again: attempt {attempt}. A new chat needs less memory.",
  "status.provider.modelRetryRateLimited":
    "The model provider limits the number of requests. {provider} tries again: attempt {attempt}.",
  "status.provider.endpointRetryNotFound":
    'OpenBot cannot find {host}, the address of "{provider}". It tries again: attempt {attempt}.',
  "status.provider.endpointRetryRefused":
    '"{provider}" at {host} does not accept the connection. OpenBot tries again: attempt {attempt}.',
  "status.provider.endpointRetryCertificate":
    'The security certificate of "{provider}" at {host} is not trusted. OpenBot tries again: attempt {attempt}.',
  "status.provider.endpointRetryUnreachable":
    'OpenBot cannot connect to "{provider}" at {host}. It tries again: attempt {attempt}.',
  "status.provider.modelRetryRecovered": "The model provider answers again.",
  "status.provider.modelAttemptRetried": "The model stopped before it finished. {provider} tried again.",
  "status.provider.retryRecovered": "{provider} gets answers from its server again.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude answered at the standard speed. Fast mode with a Claude subscription uses usage credits. Turn them on in your Claude account.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude answered at the standard speed. Your Claude plan does not include fast mode.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude answered at the standard speed. Fast mode works only with an Anthropic API key or a Claude subscription, not with Bedrock, Vertex, Foundry or a gateway.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude answered at the standard speed. This model cannot use fast mode on your account.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude answered at the standard speed. Fast mode is turned off in the Claude Code settings or by your organization.",
  "status.provider.claudeFastModeUnavailable":
    "Claude answered at the standard speed. Claude Code could not use fast mode for this turn.",
  "status.provider.claudeOwnApiKey":
    "Claude Code is set to use an Anthropic API key. Anthropic bills each request to the key's API credit, not to your Claude plan. To use your plan, remove the key from the Claude Code settings or the environment variables, then restart OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot removes this account when the running turns end. Its agents then use other accounts.",
});
