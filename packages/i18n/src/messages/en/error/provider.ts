import { defineMessages } from "../../../message";

export const messages = defineMessages("error.provider", {
  "error.provider.mcpConfig":
    "OpenBot could not register MCP servers in the Codex configuration. Check that your Codex config.toml is valid and writable, then restart OpenBot.",
  "error.provider.computerUseConfig":
    "OpenBot could not register Computer Use in the Codex configuration. Check that your Codex config.toml is valid and writable, then restart OpenBot. You can turn off Computer Use in the teammate settings to continue without it.",
  "error.provider.codexUnresponsive": "Codex stopped answering, so OpenBot ended its process.",
  "error.provider.acpUnresponsive": "{provider} did not answer in time, so OpenBot ended its process.",
  "error.provider.acpSignInLost": "{provider} lost its sign-in, so OpenBot ended its process. Send your message again.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} refused a message, so OpenBot ended its process. Send your message again.",
  "error.provider.acpServerLost": "{provider} lost its connection. Send your message again.",
  "error.provider.acpServerLostEnded": "{provider} lost its connection, so OpenBot ended its process.",
  "error.provider.acpSettingsTimedOut": "{provider} did not answer in time. Try again in a moment.",
  "error.provider.acpPlanUsedUp":
    "{provider} says that your plan is used up. Choose another model, or upgrade your {provider} plan.",
  "error.provider.acpMcpNotLoaded":
    "{provider} did not load OpenBot's tools, so this agent cannot use them or reach its teammates. A {provider} team policy can block local MCP servers. Ask your team admin to allow them, then try again.",
  "error.provider.acpToolsNotLoaded":
    "{provider} ran this message without OpenBot's tools, so the agent could not reach its teammates, use the browser or attach files. Try again.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} could not start the MCP server {name}, so the reply stopped. This server is in your own {provider} settings, not in OpenBot. Remove the server there or repair it, then start a new chat.",
  "error.provider.endpointsReadOnly":
    "The saved endpoints were written by a newer version of OpenBot, or the file cannot be read. Update OpenBot to change them.",
  "error.provider.endpointNoSecureStorage":
    "This computer has no secure storage, so an API key or a header cannot be saved. Remove them, or use an endpoint that needs no credentials.",
  "error.provider.endpointDuplicate":
    "An endpoint with this provider ID is already saved. Remove it first, or use another ID.",
  "error.provider.endpointNotSaved": "This endpoint is not saved. Refresh the list and try again.",
  "error.provider.endpointKeyForNewAddress":
    "The address has a new host or port. Enter the API key and the headers again, so the saved ones do not go to it.",
  "error.provider.endpointSecretUnreadable":
    "This computer cannot read the saved API key and headers. Enter the API key and the headers again, so that none of them is lost.",
  "error.provider.discoveryTimeout": "{host} did not answer in time.",
  "error.provider.discoveryUnreachable": "OpenBot could not connect to {host}.",
  "error.provider.discoveryRedirect": "{host} sent a redirect. Enter the final address of the server.",
  "error.provider.discoveryRefused": "{host} refused the request. Check the API key and the headers.",
  "error.provider.discoveryHttp": "{host} answered with HTTP {status}.",
  "error.provider.discoveryTooLarge": "The model list from {host} is too large.",
  "error.provider.discoveryInvalid": "{host} did not send an OpenAI-compatible model list.",
  "error.provider.detectionSettingsReadOnly":
    "The detection settings were written by a newer version of OpenBot, or the file cannot be read. Update OpenBot to change them.",
  "error.provider.detectionEntryInvalid":
    "An address must be an http:// or https:// URL with no password, and a folder must be an absolute path.",
  "error.provider.detectionEntriesTooMany": "There are too many addresses or folders.",
  "error.provider.credentialFileUnreadable": "The provider credential file is unreadable.",
  "error.provider.credentialFileTooLarge": "The provider credential file is too large.",
  "error.provider.environmentNameInvalid":
    "{name} is not a valid variable name. Use letters, digits and _, and do not start with a digit.",
  "error.provider.environmentNameReserved": "OpenBot sets {name} for this provider. Remove this variable.",
  "error.provider.environmentNameDuplicate": "{name} is in the list more than one time.",
  "error.provider.environmentValueTooLong": "The value of {name} is too long.",
  "error.provider.environmentTooMany": "A provider can have at most {limit} variables.",
  "error.provider.environmentSecretsTooLarge":
    "The sensitive values are too long together. Save shorter values or fewer of them.",
  "error.provider.archiveSpecialFile": "The runtime archive contains a link or special file.",
  "error.provider.archiveUnsafePath": "The runtime archive contains an unsafe path.",
  "error.provider.runtimeSpecialFile": "The runtime contains a link or special file.",
  "error.provider.codexArchivePath": "The Codex archive has an unexpected path.",
  "error.provider.codexVersionUnexpected": "Unexpected Codex runtime version.",
  "error.provider.claudeArchivePath": "The Claude archive has an unexpected path.",
  "error.provider.claudePackageMismatch": "The Claude package does not match the runtime catalog.",
  "error.provider.claudeChecksum": "Claude runtime checksum mismatch.",
  "error.provider.claudeLicenseChecksum": "Claude license checksum mismatch.",
  "error.provider.opencodeArchivePath": "The OpenCode archive has an unexpected path.",
  "error.provider.opencodePackageMismatch": "The OpenCode package does not match the runtime catalog.",
  "error.provider.opencodeChecksum": "OpenCode runtime checksum mismatch.",
  "error.provider.opencodeLicenseChecksum": "OpenCode license checksum mismatch.",
  "error.provider.grokChecksum": "Grok runtime checksum mismatch.",
  "error.provider.grokLicenseChecksum": "Grok license checksum mismatch.",
  "error.provider.grokNoticesChecksum": "Grok notices checksum mismatch.",
  "error.provider.bunArchivePath": "The Bun archive has an unexpected path.",
  "error.provider.bunPackageMismatch": "The Bun package does not match the runtime catalog.",
  "error.provider.bunChecksum": "Bun runtime checksum mismatch.",
  "error.provider.bunLicenseChecksum": "Bun license checksum mismatch.",
  "error.provider.bunxDamaged": "The Bun package manager runner is missing or damaged.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot could not reach the provider release sources. Check the connection and try again.",
  "error.provider.runtimesUnsupported": "Provider runtimes are not available on this platform.",
  "error.provider.closing": "OpenBot is closing.",
  "error.provider.removeWhileOn": "Turn the provider off before you remove its download.",
  "error.provider.removeWhileDownloading": "Wait for the download to end, then remove it.",
  "error.provider.removeIncomplete": "A program uses some files of this CLI. Close it, then try again.",
  "error.provider.removeDownloadsFailed": "Could not remove the CLI downloads of {providers}.",
  "error.provider.cliOverride": "Remove the explicit CLI path override before updating in OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "The runtime update did not complete.",
  "error.provider.downloadHttp": "Runtime download failed with HTTP {status}.",
  "error.provider.downloadNoData": "Runtime download returned no data.",
  "error.provider.downloadStalled":
    "The download stopped because no data arrived for one minute. Check the internet connection, then try again.",
  "error.provider.downloadUnreachable":
    "A runtime file did not download. Check the internet connection, then try again.",
  "error.provider.downloadSize": "The runtime download has an unexpected size.",
  "error.provider.downloadIntegrity": "The runtime download failed its integrity check.",
  "error.provider.runtimeReplacing": "The runtime could not be installed because another instance is replacing it.",
  "error.provider.runtimeFilesInUse":
    "The runtime could not be installed because another program has its files open. Close it and try again.",
  "error.provider.runtimeInstallFailed":
    "The download is complete, but OpenBot could not install the files. Antivirus software or another program can block them. Try again.",
  "error.provider.runtimeSetupFailed": "OpenBot could not finish the setup. Try again.",
  "error.provider.metadataHttp": "Runtime metadata download failed with HTTP {status}.",
  "error.provider.metadataIntegrity": "Runtime metadata failed its integrity check.",
  "error.provider.diskSpace": "There is not enough free disk space for this provider.",
  "error.provider.unexpectedVersion": "Provider runtime returned an unexpected version.",
  "error.provider.metadataNoData": "Runtime metadata download returned no data.",
  "error.provider.metadataTooLarge": "Runtime metadata is too large.",
  "error.provider.requestFailed": "OpenBot could not download {url}. {reason}",
  "error.provider.installRecordMismatch": "The runtime install record does not match.",
  "error.provider.runtimeChecksum": "Provider runtime checksum mismatch.",
  "error.provider.codexReleaseShape": "The Codex release has an unexpected shape.",
  "error.provider.codexReleaseNoDownload": "The Codex release has no verifiable download for this computer.",
  "error.provider.claudeReleaseShape": "The Claude release has an unexpected shape.",
  "error.provider.grokReleaseVersion": "The Grok release has an unexpected version.",
  "error.provider.blockedListShape": "The blocked version list has an unexpected shape.",
  "error.provider.releaseNoDownload": "The {name} release has no verifiable download.",
  "error.provider.releaseSizeUnknown": "The release download has no known size.",
  "error.provider.releaseMetadataNotObject": "The release metadata is not a JSON object.",
  "error.provider.releaseCheckHttp": "The release check failed with HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "The release metadata is too large.",
  "error.provider.idInvalid": "A provider ID must be lowercase letters, digits, `-` or `_`.",
  "error.provider.baseUrlInvalid": "The base URL is not a URL.",
  "error.provider.baseUrlProtocol": "The base URL must start with http:// or https://.",
  "error.provider.baseUrlCredentials":
    "The base URL must hold no username or password. Put the credential in a header.",
  "error.provider.modelsRequired": "At least one model is required.",
  "error.provider.modelsTooMany": "There are too many models.",
  "error.provider.modelIdCharacter": "A model ID has an unusable character.",
  "error.provider.modelIdDuplicate": "Two models have the same ID.",
  "error.provider.contextWindowInvalid":
    "A model's context window must be a whole number of tokens from {min} to {max}.",
  "error.provider.maxOutputInvalid": "A model's max output must be a whole number of tokens from {min} to {max}.",
  "error.provider.maxOutputAboveWindow": "A model's max output must be less than its context window.",
  "error.provider.reasoningEffortsInvalid": "A model's reasoning efforts are not valid.",
  "error.provider.inputsInvalid": "A model's input kinds are not valid.",
  "error.provider.headersTooMany": "There are too many headers.",
  "error.provider.headerNameCharacter": "A header name has a character HTTP does not allow.",
  "error.provider.headerNameTooLong": "A header name is too long.",
  "error.provider.headerNameDuplicate": "Two headers have the same name.",
  "error.provider.headerValueInvalid": "A header value is missing or too long.",
  "error.provider.headerValueMissing": "The header {name} needs a value.",
  "error.provider.apiKeyTooLong": "The API key is too long.",
  "error.provider.localOnly": "Providers can only be changed on the computer that runs the agents.",
  "error.provider.keyRequired": "A provider key is required.",
  "error.provider.keyTooLong": "The provider key is too long.",
  "error.provider.keyInvalidCharacters": "The provider key contains a space or a character that a key cannot contain.",
  "error.provider.noModel": "The selected provider has no available model.",
  "error.provider.noModelNamed": "{provider} has no model available.",
  "error.provider.acpModelsNotLoaded": "{provider} could not load its models. Send your message again.",
  "error.provider.acpNoModels": "ACP CLI did not advertise any ACP models. OpenBot will not guess a fallback model.",
  "error.provider.endpointRemoveBusy": "Wait for the active turn and queue to finish before you remove this endpoint.",
  "error.provider.codexOutdated": "Codex CLI {version} is too old. OpenBot requires 0.156.0 or newer.",
  "error.provider.codexNotStarted": "Codex CLI was found but could not be started.",
  "error.provider.codexNotStartedHint":
    "Codex CLI was found but could not be started. Run `codex --version` in a new terminal.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT was downloaded but could not be started. Download it again in OpenBot.",
  "error.provider.codexMissing": "ChatGPT is not downloaded. Download it in OpenBot to continue.",
  "error.provider.claudeOutdated": "Claude Code {version} is too old. OpenBot requires 2.1.232 or newer.",
  "error.provider.claudeNotStarted": "Claude CLI was found but could not be started.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI was found but could not be started. Run `claude --version` in a new terminal.",
  "error.provider.claudeManagedNotStarted":
    "Claude was downloaded but could not be started. Download it again in OpenBot.",
  "error.provider.claudeMissing": "Claude is not downloaded. Download it in OpenBot to continue.",
  "error.provider.grokOutdated": "Grok CLI {version} is too old. OpenBot requires 1.0.5 or newer.",
  "error.provider.grokNotStarted": "Grok CLI was found but could not be started.",
  "error.provider.grokNotStartedHint":
    "Grok CLI was found but could not be started. Run `grok --version` in a new terminal.",
  "error.provider.grokMissing": "Grok is not downloaded. Download it in OpenBot to continue.",
  "error.provider.opencodeNotStarted": "OpenCode could not start. Run `opencode --version` in a terminal.",
  "error.provider.opencodeMissing": "OpenCode is not downloaded. Download it in OpenBot to continue.",
  "error.provider.codexVersionUnreadable": "Unable to read the Codex CLI version.",
  "error.provider.claudeVersionUnreadable": "Unable to read the Claude CLI version.",
  "error.provider.grokVersionUnreadable": "Unable to read the Grok CLI version.",
  "error.provider.opencodeVersionUnreadable": "Unable to read the OpenCode CLI version.",
  "error.provider.bunVersionUnreadable": "Unable to read the Bun runtime version.",
  "error.provider.connectBeforeProfile": "Connect the selected provider before generating a profile.",
  "error.provider.cliNotReady": "{provider} CLI is not ready or signed in.",
  "error.provider.cliTimedOut": "{provider} did not answer in time. The computer may be busy. OpenBot will try again.",
  "error.provider.cliTimedOutRefresh":
    "{provider} did not answer in time. The computer may be busy. Refresh the providers to try again.",
  "error.provider.stoppedBeforeStart": "{provider} stopped before this message started. Send the message again.",
  "error.provider.sessionStartTimedOut":
    "{provider} did not open a new chat in time, so this message did not start. On the computer that runs OpenBot, open Providers, select {provider} and click Restart. Then try again.",
  "error.provider.sessionResumeTimedOut":
    "{provider} did not open this chat in time, so this message did not start. On the computer that runs OpenBot, open Providers, select {provider} and click Restart. Then try again.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} did not open this chat in time, so this message did not start. Send the message again.",
  "error.provider.serviceUnreachable":
    "{provider} cannot connect to its service. Check your internet connection. OpenBot will try again.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} cannot connect to its service. Check your internet connection, then refresh the providers.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} cannot connect to its service. Check your internet connection, then try again.",
  "error.provider.acpStartTimedOut": "{provider} did not finish starting within {seconds} s. The computer may be busy.",
  "error.provider.acpModelsTimedOut":
    "{provider} did not list its models within {seconds} s. The computer may be busy.",
  "error.provider.startStopped":
    "{provider} did not start several times in a row, so OpenBot stopped trying. Refresh the providers to try again.",
  "error.provider.startPaused":
    "{provider} did not start several times in a row. OpenBot tries again with the next message or routine. To try now, refresh the providers.",
  "error.provider.tempDiskSpace":
    "{provider} needs at least 1 GB of free disk space to start. Free up space, then refresh the providers.",
  "error.provider.noCodeSignIn": "{provider} cannot be signed in with a code.",
  "error.provider.codeLoginNoLink": "The provider did not show a sign-in link. Try again.",
  "error.provider.hostSignInEnded": "{provider} did not finish signing in. Try again.",
  "error.provider.codeLoginNotWaiting": "No sign-in is waiting for a code. Start the sign-in again.",
  "error.provider.codeLoginBadCode": "Paste the code that the sign-in page shows.",
  "error.provider.codeLoginRefused": "The provider did not accept the code. Start the sign-in again.",
  "error.provider.codeLoginUnsupported":
    "This server cannot sign in with a pasted code. Sign in on the server computer, in its browser.",
  "error.provider.claudeLoginNotSaved":
    "Claude could not save its sign-in on the Mac. Restart the Mac that runs OpenBot, then connect Claude again.",
  "error.provider.cliBusyRetry": "The {provider} CLI is working on a turn. Wait for it to finish, then try again.",
  "error.provider.cliSigningIn": "The {provider} CLI is signing in. Finish or cancel sign-in, then update.",
  "error.provider.cliBusyUpdate": "The {provider} CLI is working on a turn. Wait for it to finish, then update.",
  "error.provider.cliSelectFailed": "OpenBot could not select the installed managed CLI.",
  "error.provider.noAuthenticatedAccount": "{provider} did not return an authenticated account.",
  "error.provider.codexModelProvider":
    "Codex on this computer uses a different model provider, and that provider does not use a ChatGPT sign-in or an OpenAI API key. ChatGPT agents can use that provider now. To use your ChatGPT account, set the Codex model provider back to OpenAI.",
  "error.provider.signInExpired": "Your {provider} sign-in expired. Sign in again to continue.",
  "error.provider.cliActivateFailed": "OpenBot could not activate the managed CLI.",
  "error.provider.noMainlandChinaSignIn": "{provider} has no sign-in for mainland China.",
  "error.provider.cliNewVersionNotStarted": "The new version did not start.",
  "error.provider.cliBusyReconnect": "The {provider} CLI is working on a turn. Wait for it to finish, then reconnect.",
  "error.provider.cliBusySignOut": "The {provider} CLI is working on a turn. Wait for it to finish, then disconnect.",
  "error.provider.opencodeCredentialsRejected":
    "The model provider rejected the API key. Fix the OpenCode key in Settings, or the provider's key with `opencode auth login`. Then try again or choose another model.\n{detail}",
  "error.provider.opencodeAuthRequired":
    'OpenCode has no sign-in for the model provider "{provider}". Choose a model with the Free label, or connect the provider: paste an OpenCode Go key in the OpenCode settings, or run `opencode auth login` in a terminal. Then try again.',
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode has no sign-in for the provider of this model. Choose a model with the Free label, or connect the provider: paste an OpenCode Go key in the OpenCode settings, or run `opencode auth login` in a terminal. Then try again.",
  "error.provider.opencodeProviderRefused":
    'The model provider "{provider}" refused the request. OpenCode has a key for this provider, so the cause can be your network: some providers block VPNs, proxies or some countries. Turn off the VPN or use a different network, then try again. If the error continues, the key can be incorrect: run `opencode auth login` in a terminal and enter the key again.',
  "error.provider.opencodeProviderKeyRefused":
    'The model provider "{provider}" refused the API key that OpenCode has for it. Run `opencode auth login` in a terminal and enter the correct key for this provider. Then try again.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode refused this free model. Some free models are not available in every country. Choose a different model with the Free label, or paste an OpenCode Go key in the OpenCode settings and choose an OpenCode Go model.",
  "error.provider.customEndpointKeyRefused":
    'The endpoint "{provider}" refused its API key or headers. Enter them again in Server settings → Providers, then try again.',
  "error.provider.customEndpointAccessRefused":
    'The endpoint "{provider}" refused the request. Its API key or headers can be wrong, or its account cannot use this model. Check them in Server settings → Providers, or choose another model. Then try again.',
  "error.provider.customEndpointKeyMissing":
    'The endpoint "{provider}" needs an API key. Add the key in Server settings → Providers, then try again.',
  "error.provider.customEndpointEffortRefused":
    'The endpoint "{provider}" refused the reasoning effort of this model. In Server settings → Providers, edit "{provider}". Under Efforts, keep only the efforts that this model accepts, or select No reasoning. Then try again.',
  "error.provider.customEndpointNotFound":
    'OpenBot cannot find {host}, the address of the endpoint "{provider}". Check its Base URL in Server settings → Providers. If the address is correct, check the network connection of the computer that runs OpenBot. Then try again.\n{detail}',
  "error.provider.customEndpointRefused":
    'The endpoint "{provider}" at {host} did not accept the connection, or closed it. Make sure that its server runs and that a firewall or proxy does not block it. Then try again.\n{detail}',
  "error.provider.customEndpointCertificate":
    'The security certificate of the endpoint "{provider}" at {host} is not trusted on the computer that runs OpenBot. In Server settings → Providers, use an address with a trusted certificate, or add the certificate to that computer. Then try again.\n{detail}',
  "error.provider.customEndpointUnreachable":
    'OpenBot could not connect to the endpoint "{provider}" at {host}. Check its Base URL in Server settings → Providers, and the network connection of the computer that runs OpenBot. Then try again.\n{detail}',
  "error.provider.opencodeKeyExpired":
    "Your OpenCode API key expired. Create a new key in OpenCode Console, paste it in the OpenCode settings, then try again.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go refused your saved API key. The key may have expired. Create a new key in OpenCode Console, paste it in the OpenCode settings, then try again.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode did not use the key that you saved in OpenBot. It used a different OpenCode Go key that OpenCode keeps itself, and OpenCode Go refused that key. To remove that key, run `opencode auth logout opencode-go` in a terminal on the computer that runs the agent, and choose the key. Then try again.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go refused the request. A new API key does not fix this. Your OpenCode Go plan may not be active, or OpenCode Go may block your network: some services block VPNs, proxies or some countries. Make sure that your plan is active in OpenCode Console, or turn off the VPN, then try again. You can also choose a different model.",
  "error.provider.opencodeServiceFailure":
    "OpenCode could not complete this turn because its local service failed. Try again. If the error continues, reconnect OpenCode in Settings.",
  "error.provider.opencodeStorageFailure":
    "OpenCode could not save this turn in its own storage, so the turn stopped. Send your message again. If this occurs frequently, let fewer OpenCode agents work at the same time, and make sure that the disk has free space.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode stopped because an agent opened a file that is too large for it. This stopped the work of all OpenCode agents at the same time. Send your message again. Tell your agents not to open files that are larger than about 7 MB.",
  "error.provider.opencodeStillStarting": "OpenCode did not finish loading in time. OpenBot will try again.",
  "error.provider.opencodeRateLimited":
    "The model provider refused the request because of its rate limit. Wait a few minutes or choose another model, then try again.\n{detail}",
  "error.provider.opencodeBilling":
    "The model provider refused the request because of the account's billing. Waiting does not fix this. Add a payment method or funds in the provider account, or choose another model.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "OpenCode's model provider reported an invalid upload request. Choose another model and continue. Check saved routines before you create them again.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "This model cannot read a file or image in this chat. OpenBot started a new OpenCode session with the chat history. Send your message again without the file, or choose a model that can read files. If you added this model to a custom provider, clear Images at Accepts in its settings.",
  "error.provider.opencodeOutOfMemory":
    "The model server ran out of memory for this chat. Start a new chat, or load the model with a smaller context length and enter the same window in its OpenBot provider settings.",
  "error.provider.opencodeContextTooSmall":
    "This chat does not fit in the model's context window. In Ollama or LM Studio, load the model with a larger context length, and enter the same window in its OpenBot provider settings. Or choose a larger model.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "The model provider's plan accepts only {limit} tokens per minute. This message needs {requested} tokens, because it also contains the agent's instructions and tools. Waiting or a shorter message does not help. Choose another model, or a larger plan in the provider account.",
  "error.provider.opencodeFreeLimit":
    "The free OpenCode models reached their usage limit. All free models share this limit. To continue, paste an OpenCode Go key in the OpenCode settings, or choose a model from another provider.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "The free OpenCode models reached their usage limit. All free models share this limit, and it is not tied to an account. It resets in about {count} minute. To continue now, paste an OpenCode Go key in the OpenCode settings, or choose a model from another provider.",
    other:
      "The free OpenCode models reached their usage limit. All free models share this limit, and it is not tied to an account. It resets in about {count} minutes. To continue now, paste an OpenCode Go key in the OpenCode settings, or choose a model from another provider.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "The free OpenCode models reached their usage limit. All free models share this limit, and it is not tied to an account. It resets in about {count} hour. To continue now, paste an OpenCode Go key in the OpenCode settings, or choose a model from another provider.",
    other:
      "The free OpenCode models reached their usage limit. All free models share this limit, and it is not tied to an account. It resets in about {count} hours. To continue now, paste an OpenCode Go key in the OpenCode settings, or choose a model from another provider.",
  },
  "error.provider.opencodeProviderFailed":
    "The model provider failed on its side. Your connection is not the cause. Try again later or choose another model.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "This model is not available to you. Select a different model for this agent.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "The model's reply was cut off or was not valid. Send your message again, or choose another model.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "The model's reply was longer than its output limit three times, so the turn stopped. Choose a lower effort or another model, then send your message again.",
  "error.provider.opencodeOutputLimitEndpoint":
    "The model's reply was longer than its output limit three times, so the turn stopped. In Settings, open Custom provider, click Edit on this endpoint, and set a larger Max output for this model. Or choose a lower effort or another model.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode could not read the reasoning of this model at this effort. Select a lower effort or another model, then send your message again.",
  "error.provider.opencodeModelNotServed":
    "The model provider does not offer this model to your account now. Choose another model, then send your message again.",
  "error.provider.opencodeSafetyBlocked":
    "The model provider blocked this message because of its safety rules. Send your request again with different words. If it also blocks your next messages, start a new chat or choose another model.",
  "error.provider.opencodeNetwork":
    "OpenCode could not connect to the model provider. Check the network connection of the computer that runs OpenBot, then try again.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT is still preparing its local history after an earlier start. Wait a few minutes, then try again.",
  "error.provider.codexWorkspaceMissing":
    "{provider} did not accept the workspace that you selected. Sign in again and select your personal account or a different workspace.",
  "error.provider.codexThreadInUse":
    "Another Codex app has this chat open, such as the Codex desktop app, the Codex CLI or an IDE extension. Only one app at a time can write to a Codex chat. Close the chat in that app, then send your message again.",
  "error.provider.realtimeLimitZero":
    "Linux stopped the provider because OpenBot has a real-time CPU limit of 0. The limit comes from your system. Install and start rtkit (`rtkit-daemon`), run `systemctl --user restart xdg-desktop-portal`, then restart OpenBot. Restarting xdg-desktop-portal alone does not help while rtkit is missing.",
  "error.provider.cpuUnsupported": "The processor of this computer cannot run this provider. Use a different provider.",
  "error.provider.largeMemoryPages":
    "This provider cannot run on this Linux kernel, because the kernel uses memory pages larger than 4 KiB, as on Raspberry Pi 5 or Asahi Linux. Use a kernel with 4 KiB pages or a different provider.",
  "error.provider.ipv6Missing":
    "This provider needs IPv6, and IPv6 is off on this computer. Turn on IPv6, then try again. On WSL, remove ipv6.disable=1 from .wslconfig and run wsl --shutdown.",
  "error.provider.windowsBlocked":
    "Windows security settings, such as Smart App Control, stopped this provider from starting. Use a different provider.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode could not open its database because a newer OpenCode version changed it. Update OpenCode to version 2 or later, then try again.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok did not start because the allowed_models setting in its config does not include its default model. Add the default model to allowed_models, or remove allowed_models, then try again.",
  "error.provider.opencodeNoAnswer":
    "The OpenCode model ended the turn with no answer. Try again, or choose another model.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "The OpenCode model ended the turn after its reasoning, with no answer. Try again, or choose another model.",
  "error.provider.opencodeToolCallsAsText":
    "The OpenCode model wrote its actions as text and did not do them. Try again, or choose another model.",
  "error.provider.acpNoAnswer":
    "{provider} ended the turn with no answer. Send the message again, or start a new chat.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} received the results from its teammates, then ended the turn with no answer. Ask the agent to continue.",
  "error.provider.noAnswerAfterSteps":
    "{provider} did some steps, then ended the turn with no answer. Ask the agent what it did before you send the same request again.",
  "error.provider.stepsWithoutAnswer":
    "{provider} did some steps but did not answer. Ask the agent what it did before you try again.",
  "error.provider.acpRefusedNoReason": "{provider} stopped without an answer. Send the message again.",
  "error.provider.channelNoAnswer":
    "{provider} ended the turn with no answer. In the channel, click Continue to run the task again, or Reassign to give it to another member.",
  "error.provider.acpProcessStopped": "{provider} stopped before it answered. Send the message again.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} stopped before it answered. Send the message again. It wrote: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} stopped while this server was low on memory. Let fewer agents work at the same time, then send the message again.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} stopped while this server was low on memory. Let fewer agents work at the same time, then send the message again. A larger plan gives the server more memory.",
  "error.provider.chatgptPageFailed": "OpenBot could not open the ChatGPT connection page.",
  "error.provider.noneReady": "No agent provider is ready.",
  "error.provider.claudeTurnActive": "Wait for the active Claude turn before refreshing its context.",
  "error.provider.codexLoginRequired": "Codex requires a ChatGPT subscription login. Run `codex login`.",
  "error.provider.cliUpdateFailed": "OpenBot could not update the {provider} CLI. {reason}",
  "error.provider.tryAgain": "Try again.",
  "error.provider.noAgentProcess": "{provider} has no process running for this agent.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} stopped before the agent's process started.",
  "error.provider.archiveUnreadable": "The runtime archive cannot be read or uses an unsupported format.",
  "error.provider.antigravityMissing": "Gemini is not downloaded. Download it in OpenBot to continue.",
  "error.provider.antigravityNotStarted": "The Gemini server was found, but its version cannot be read.",
  "error.provider.antigravityOverrideInvalid":
    "The Gemini server in OPENBOT_ANTIGRAVITY_PATH is missing or is not executable. Correct the path or remove the variable, then restart OpenBot.",
  "error.provider.antigravityVersionUnreadable": "Unable to read the Gemini server version.",
  "error.provider.antigravitySignIn": "Sign in with Google to use Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Google has no free capacity for this Gemini model now. Your plan's quota is not the cause. Try again in a few minutes, or choose another model.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini refused the request because a rate limit or the plan's quota is reached. Wait a few minutes or choose another model, then try again.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google says a Gemini usage limit is reached. The limit can be for one model, so the usage page of your plan can show more left. Choose another Gemini model, or wait for the reset.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google stopped a group of models on your plan until the limit resets. Another Gemini model can have the same limit. Wait for the reset, or choose a model from a different provider.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini cannot use this model now. Choose another model, then try again.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Google's Gemini service did not complete the request. Try again in a few minutes.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google did not accept the Gemini sign-in for this request. Send your message again. If the error continues, reconnect Gemini in Settings.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini cannot read the input format of a tool from one of your apps, so this agent did not answer. In Marketplace, Apps, turn off one app at a time and send your message again, or choose a model from another provider.",
  "error.provider.antigravityRequestRejected":
    "Gemini refused this request. Choose another model, then send your message again. If it fails again, start a new chat.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini lost its connection to Google. Send your message again. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini refused this request and did not give the cause. An item in the chat history can cause this, such as an image that the agent opened. OpenBot started a new Gemini session with the chat history. Try again. If the error continues, choose another model.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini could not read the saved history of this chat. OpenBot started a new Gemini session with the chat history. Send your message again.",
  "error.provider.acpTurnStuck":
    "{provider} did not end its earlier turn, so it did not accept this message. OpenBot started a new {provider} session with the chat history. Send your message again.",
  "error.provider.antigravityLicenseRefused":
    "Google says that your account does not have a license to use this model. Choose another model, then send your message again.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google does not let Gemini work from the network location of the computer that runs this agent. Use Gemini on another computer, or choose another provider for this agent.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini stopped because of an error. Send your message again. If it stops again, choose another model or provider.",
  "error.provider.antigravityConnectionLost":
    "Gemini lost the connection to its agent and stopped. Send a message to continue.",
  "error.provider.grokServiceFailure":
    "The Grok service is busy or has an error. Try again in a few minutes, or choose another model.",
  "error.provider.grokConnectionFailed":
    "Grok cannot connect to its service. Check your internet connection, then send the message again.",
  "error.provider.grokRefused":
    "The Grok model refused this request. Change the request, or select a different model for this agent, then try again.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "On a Windows host, Gemini opens the Google page on the host itself. Connect Gemini on the host computer.",
  "error.provider.cursorArchivePath": "The Cursor archive has an unexpected file.",
  "error.provider.cursorChecksum": "Cursor runtime checksum mismatch.",
  "error.provider.cursorReleaseShape": "The Cursor release has an unexpected shape.",
  "error.provider.cursorMissing": "Cursor is not downloaded. Download it in OpenBot to continue.",
  "error.provider.cursorNotStarted": "The Cursor agent was found, but its version cannot be read.",
  "error.provider.cursorVersionUnreadable": "Unable to read the Cursor agent version.",
  "error.provider.cursorSignIn": "Sign in with Cursor or set CURSOR_API_KEY to use Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor could not connect to its server with your sign-in. Check your internet connection, then sign in to Cursor again.",
  "error.provider.copilotAccountRefused":
    "GitHub does not let this account use the Copilot CLI. Signing in again does not help. Ask the administrator of your GitHub organization to turn on the Copilot CLI policy, or check your Copilot plan.",
  "error.provider.cursorNoModels":
    "Cursor did not send its list of models. Select Connect to sign in to Cursor again. If this message stays, check that your Cursor plan includes models.",
  "error.provider.geminiNoModels":
    "Gemini did not send its list of models. Select Connect to sign in with Google again. If this message stays, check that your Google account can use Gemini.",
  "error.provider.clineArchivePath": "The Cline archive has an unexpected path.",
  "error.provider.clinePackageMismatch": "The Cline package does not match the runtime catalog.",
  "error.provider.clineChecksum": "Cline runtime checksum mismatch.",
  "error.provider.clineLicenseChecksum": "Cline license checksum mismatch.",
  "error.provider.clineMissing": "Cline is not downloaded. Download it in OpenBot to continue.",
  "error.provider.clineOutdated": "Cline CLI {version} is too old. OpenBot requires 3.0.68 or newer.",
  "error.provider.clineNotStarted": "Cline could not start. Run `cline --version` in a terminal.",
  "error.provider.clineVersionUnreadable": "Unable to read the Cline CLI version.",
  "error.provider.clineSignIn": "Sign in with Cline or set CLINE_API_KEY to use Cline.",
  "error.provider.kimiArchivePath": "The Kimi archive has an unexpected path.",
  "error.provider.kimiChecksum": "Kimi runtime checksum mismatch.",
  "error.provider.kimiLicenseChecksum": "Kimi license checksum mismatch.",
  "error.provider.kimiMissing": "Kimi is not downloaded. Download it in OpenBot to continue.",
  "error.provider.kimiOutdated": "Kimi CLI {version} is too old. OpenBot requires 1.52.0 or newer.",
  "error.provider.kimiNotStarted": "Kimi could not start. Run `kimi --version` in a terminal.",
  "error.provider.kimiVersionUnreadable": "Unable to read the Kimi CLI version.",
  "error.provider.kimiSignIn": "Sign in with Kimi Code to use Kimi.",
  "error.provider.devinSignIn": "Sign in with Devin to use Devin.",
  "error.provider.copilotSignIn": "Sign in with GitHub or set COPILOT_GITHUB_TOKEN to use GitHub Copilot.",
  "error.provider.mistralSignIn": "Sign in with Mistral or set MISTRAL_API_KEY to use Mistral.",
  "error.provider.hermesMissing": "Hermes Agent is not installed. Install it, then try again.",
  "error.provider.hermesNotStarted": "Hermes Agent could not start. Run `hermes --version` in a terminal.",
  "error.provider.hermesVersionUnreadable": "Unable to read the Hermes Agent version.",
  "error.provider.hermesSignIn": "Sign in with Nous Portal, or run `hermes setup` in a terminal, to use Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes could not finish this turn. If its reply gives a reason, do what it says. If not, an MCP server of this agent can be unavailable: check it in Marketplace, Apps, then send your message again.",
  "error.provider.hermesProviderFailed":
    "Hermes could not finish this turn because its model provider returned an error. Do what the provider's message below says, or select a different model for this agent, then send your message again.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes refused this message before it started. Send it again. If Hermes refuses each message, restart OpenBot on the computer that runs this agent.",
  "error.provider.hermesConnectionLost":
    "Hermes lost its connection during this message, so it does not know if the work finished. Check what the agent did before you send the message again.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes could not change to that model. Check the model and provider names in your message, or select a model for this agent in the model picker.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot could not use this model: the model did not accept its thinking setting. Select a different model for this agent, then send your message again.",
  "error.provider.copilotAnswerIncomplete":
    "The model stopped before its answer was complete. Send your message again, or select a different model for this agent.",
  "error.provider.usageLimitReached": "The account reached its usage limit.",
  "error.provider.claudeContextFull":
    "This chat became too long for Claude. OpenBot started a new Claude Code session with the chat history. Try again.",
  "error.provider.codexContextFull":
    "This chat became too long for {provider}. OpenBot started a new {provider} session with the recent chat history. Send your message again. If this message comes back, open the agent's settings and start a new chat.",
  "error.provider.codexContextRestarted":
    "This chat became too long for {provider}. OpenBot started a new {provider} session with the recent chat history and sent your message again.",
  "error.provider.claudeApiKeyNoCredit":
    "The credit balance of the Anthropic API key is too low. A Claude plan does not pay for requests with an API key. Add credit in the Anthropic Console, or sign in to Claude in Settings and select the Claude account in the agent's model menu.",
  "error.provider.claudeAccountNoCredit":
    "Your Claude account's credit balance is too low. Some requests, such as fast mode, use usage credits also when your Claude plan has usage left. Add usage credits in your Claude account, or select a different model in the agent's model menu.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code uses an Anthropic API key that is not valid, in place of your Claude plan. Remove the key from the Claude Code settings or the environment variables, then restart OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code sends requests to {host}, not to Anthropic: the Claude Code settings or the environment variables set this API address. {host} refused the request because of the account's balance, not because of your Claude plan. Add funds to your {host} account, or select a different model in the agent's model menu.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Claude's service blocked this request. This is usually a short problem on Claude's side, not a problem with your account. Send the message again in a few minutes.",
  "error.provider.foreignReasoning":
    "{provider} did not accept the earlier reasoning in this chat, because a different account or API key received it. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.blankHistoryText":
    "The model did not accept this chat, because its saved history has an empty message. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.codexHistoryItemMissing":
    "Codex could not continue this chat, because an item in its saved history is missing. OpenBot started a new Codex session with the chat history. Try again.",
  "error.provider.codexRequestRefused":
    "{provider} refused the request for this chat and did not give the cause. This can occur in a long chat with many images. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.codexSafetyBlocked":
    "{provider} blocked this message because of its safety rules: {reason} The agent does not see this message now, so it does not stop your next messages. Send your request again with different words.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} blocked this message because of its safety rules: {reason} If {provider} also blocks your next messages, start a new chat.",
  "error.provider.claudeSafetyBlocked":
    "{provider} blocked this message because of its safety rules. The agent does not see this message now, so it does not stop your next messages. Send your request again with different words.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} blocked this message because of its safety rules. If {provider} also blocks your next messages, start a new chat.",
  "error.provider.codexAudioRefused":
    "This model cannot listen to audio, so it did not accept the sound in this chat. OpenBot started a new Codex session with the chat history. To continue, send your request again and ask the agent to work without the sound. To check sound, select a model that can listen to audio in the agent's model menu.",
  "error.provider.codexAudioUnreadable":
    "The model could not read the sound in this chat. OpenBot started a new Codex session with the chat history. Try again. If you sent a sound file, send a different one.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex could not load the settings of your ChatGPT account, so the agent stopped. Try again. If it stops again, select Reconnect for ChatGPT in Server settings → Providers.",
  "error.provider.imageTooSmall":
    "The model did not accept an image in this chat because the image is too small. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.imageTooLarge":
    "The model did not accept an image in this chat because the image is too large. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.imageCountLimit":
    "The model did not accept this chat because the chat has too many images. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.imageCountLimitRepeated":
    "The model did not accept this chat again: it has too many images. One task opens more images than this model accepts, so a new session does not help. Select New chat and ask the agent to open fewer images in each step, or select a model that accepts more images.",
  "error.provider.imageUnreadable":
    "The model could not read an image in this chat. OpenBot started a new {provider} session with the chat history. Try again. If you sent an image, send a different one.",
  "error.provider.requestTooLarge":
    "This chat became too large to send to the model. Images in the chat often cause this. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.opencodeSessionRejected":
    "OpenCode refused the request and did not give the cause. This can occur in a long chat or after a model change. OpenBot started a new OpenCode session with the chat history. Try again. If the error continues, select a different model or a lower effort.",
  "error.provider.opencodeInputRefused":
    "The model refused the content of this chat and did not give the cause. A file in the chat, such as a PDF or an image, can cause this. OpenBot started a new OpenCode session with the chat history. Send your message again without the file, or select a different model.",
  "error.provider.opencodeCompactionFailed":
    "The model could not summarize this long chat to make room in its context window. OpenBot started a new OpenCode session with the chat history. Try again. If the error continues, select a stronger model.",
  "error.provider.museMcpStartupFault":
    "Muse could not start an MCP server and blocked MCP in this session. OpenBot started a new Muse session with the chat history. Try again. If the error continues, turn off Computer Use or the failed MCP server for this agent.",
  "error.provider.claudeSessionMissing":
    "Claude Code could not find the saved session of this chat. OpenBot started a new Claude Code session with the chat history. Try again.",
  "error.provider.claudeMcpHistoryRefused":
    "The model could not read an earlier tool call in this chat. OpenBot started a new Claude Code session with the chat history. Try again. If the error continues, select a different model.",
  "error.provider.opencodeSessionMissing":
    "OpenCode could not find the saved session of this chat. OpenBot started a new OpenCode session with the chat history. Try again.",
  "error.provider.sessionTurnLimit":
    "The model service allows only a set number of turns in one session, and this chat reached it. OpenBot started a new {provider} session with the chat history. Try again.",
  "error.provider.grokSignIn": "Run `grok login` or set XAI_API_KEY to use Grok.",
  "error.provider.acpSignInNoStart":
    "The provider did not start, so the sign-in could not begin. Try again, or restart OpenBot.",
  "error.provider.acpSignInTimedOut": "The sign-in timed out.",
  "error.provider.acpSignInStopped": "The sign-in stopped before it was complete.",
  "error.provider.geminiNoBrowserUseCode":
    "This computer has no browser for the Google sign-in. Choose Log in with code, open the link on any device, then paste the code.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini can show its sign-in page only on the computer that runs it. Choose Log in with code, open the link on any device, then paste the code.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini can show its sign-in page only on the computer that runs it. Choose Add account with code, open the link on any device, then paste the code.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini could not open the sign-in page. Install a browser and xdg-utils, then connect from a desktop session on this host. A server with no desktop cannot complete this sign-in.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini could not open the sign-in page in your browser. Check your default browser, then connect again.",
  "error.provider.acpSignInFailed": "The sign-in did not complete.",
  "error.provider.acpSignInFailedReason": "The sign-in did not complete: {reason}",
  "error.provider.acpSignInNetwork":
    "The sign-in could not reach the provider's server. Check the network connection and the DNS settings of the computer that runs OpenBot, then try again.",
  "error.provider.acpSignOutFailed": "The sign-out did not complete.",
  "error.provider.acpSignOutFailedReason": "The sign-out did not complete: {reason}",
  "error.provider.acpSignInMethodMissing":
    "This provider does not offer this sign-in on this computer. Update the provider, then try again.",
  "error.provider.httpsSignInLinkOnly": "Only HTTPS sign-in links can open in the browser.",
  "error.provider.geminiKeyRefused":
    "Gemini refused the saved API key. Replace or remove the key in Settings, then connect again.",
  "error.provider.geminiKeyRateLimited":
    "Gemini refused the request because your saved Gemini API key reached a rate limit or its quota. The key is used instead of your Google plan. Wait a few minutes or choose another model, then try again. To use your Google plan, remove the key in Settings.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Your saved Gemini API key has no quota for this model. The key is used instead of your Google plan. Choose another model, or remove the key in Settings to use your Google plan.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini cannot open the settings file of this account, so it cannot sign in. Remove this account and add it again.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini cannot open its settings file on this computer, so it cannot sign in. Quit the other apps that use Gemini, then quit and open OpenBot again.",
  "error.provider.geminiVerificationRequired":
    "Google must verify your account before Gemini can answer. Verify your Google account in a browser, then send your message again.",
  "error.provider.keyProviderRefused":
    "{provider} refused the saved API key. Replace or remove the key in Settings, then try again.",
  "error.provider.keyProviderNoBalance":
    "The {provider} account of the saved API key has no balance. Add credit to the account, then try again.",
  "error.provider.keyProviderLowCredit":
    "The {provider} account of the saved API key does not have enough credit for a reply from this model. Add credit to the account, or select a different model, then try again.",
  "error.provider.modelServiceRefused":
    "The model service refused the request. Select a different model, or check your access to this model at the service.",
  "error.provider.modelServiceRefusedReason":
    "The model service refused the request: {reason}. Select a different model, or check your access to this model at the service.",
  "error.provider.messageTooLarge": "OpenBot stopped {provider} because it sent a message larger than {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "An agent ID must be lowercase letters, digits or `-`, and cannot be the ID of a built-in provider.",
  "error.provider.customAgentEnvInvalid":
    "A variable name must be letters, digits or `_`, and not start with a digit. Use each name once, at most 16 names.",
  "error.provider.customAgentUsagePromptInvalid": "A usage command must be one line of at most 256 characters.",
  "error.provider.customAgentCommandInvalid":
    "The command must be a full path, a path that starts with ~/, or a command name with no spaces.",
  "error.provider.customAgentArgsInvalid": "An argument cannot contain a line break. Use at most 32 arguments.",
  "error.provider.customAgentWindowsScript":
    "A .cmd or .bat command can take only letters, numbers and - _ . , : = @ + / \\ in its arguments.",
  "error.provider.customAgentNotFound": "OpenBot cannot find {command}. Enter the full path of the command.",
  "error.provider.customAgentCheckTimedOut": "The agent did not answer in 20 seconds.",
  "error.provider.customAgentCheckStopped": "The agent stopped before it answered.",
  "error.provider.customAgentProtocolVersion": "The agent uses ACP version {version}. OpenBot uses version 1.",
  "error.provider.customAgentCheckFailed": "The agent did not answer as an ACP agent.",
  "error.provider.customAgentRemoveBusy":
    "Wait for the active turn and queue to finish before you remove this custom agent.",
  "error.provider.customAgentNone": "No custom agent is saved.",
  "error.provider.customAgentsUnavailable": "This server cannot change its custom agents. Update OpenBot on it.",
  "error.provider.customAgentMissing": "This custom agent is not saved now. Choose another model.",
  "error.provider.customAgentSignIn": "Sign in with the agent's own command, then try again.",
  "error.provider.customAgentsReadOnly":
    "The saved custom agents were written by a newer version of OpenBot, or the file cannot be read. Update OpenBot to change them.",
  "error.provider.customAgentNoSecureStorage":
    "This computer has no secure storage, so environment values cannot be saved. Remove them and try again.",
  "error.provider.customAgentNotSaved": "This custom agent is not saved. Refresh the list and try again.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. Workspace only blocks this. Try Full access.",
  "error.provider.customAgentModelsNotListed": "{agent} did not list its models. {reason}",
  "error.provider.customAgentTooMany": "You can save at most {count} custom agents.",
  "error.provider.customAgentEnvValueMissing": "Enter a value for {name}.",
  "error.provider.off": "{provider} is off in OpenBot. Turn it on in provider settings first.",
  "error.provider.inUse": "An agent uses {provider}. Change its model before you turn this provider off.",
  "error.provider.useBusy": "Wait for the provider check or sign-in to finish, then try again.",
  "error.provider.useSettingsReadOnly":
    "The saved provider settings cannot be read. Update OpenBot before you change them.",
  "error.provider.useChangeFailed": "OpenBot could not change the provider setting.",
  "error.provider.accountsUnsupported": "{provider} can hold one account only.",
  "error.provider.accountPoolUnsupported":
    "{provider} cannot share agents across accounts. Pick the account of each agent.",
  "error.provider.accountNeedsConnection": "Connect {provider} before you add another account.",
  "error.provider.usageResetUnsupported": "{provider} cannot reset usage limits.",
  "error.provider.signOutUnsupported": "OpenBot cannot disconnect the {provider} sign-in.",
  "error.provider.usageResetNotConnected": "Sign in to this {provider} account again before you reset its usage.",
  "error.provider.accountLimit": "{provider} can hold at most {limit} accounts.",
  "error.provider.accountNotFound": "This {provider} account is not on this computer. Refresh and try again.",
  "error.provider.accountAlreadyAdded": "This {provider} account is already connected.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google signed in with a {provider} account that is already connected. Google uses the account that is signed in to your web browser. To add another account, select Add account with code, then choose the account on the Google page.",
  "error.provider.accountDefault": "The first {provider} account cannot be removed.",
  "error.provider.accountUsesKey":
    "This {provider} account uses the saved API key and has no sign-in. Change the key in Server settings → Providers.",
  "error.provider.accountNeedsKey":
    "A {provider} account after the first uses an API key. Update OpenBot on this device, then try again.",
  "error.provider.accountKeyRefused": "{provider} did not accept this API key. Check the key, then try again.",
  "error.provider.accountKeyUnreachable":
    "OpenBot could not reach {provider} to check the API key. Check the internet connection, then try again.",
  "error.provider.accountKeySignedOut":
    "{provider} no longer accepts the API key of this account. Give the account a new key.",
  "error.provider.accountInUse": "An agent on this account is working. Try again when the agent stops.",
  "error.provider.accountsReadOnly":
    "The saved provider accounts cannot be read. Update OpenBot before you change them.",
  "error.provider.accountSignedOut": "This {provider} account is signed out. Sign in again.",
  "error.provider.sessionSettingUnavailable": "This setting is not available in the current provider session.",
  "error.provider.sessionSettingInvalid": "This value is not available for the setting.",
  "error.provider.sessionSettingsBusy": "Wait for the current turn to finish before changing a session setting.",
  "error.provider.sessionSettingsTimedOut": "The agent's session did not answer in time. Try again.",
  "error.provider.piOutdated": "Pi {version} is too old. Install Pi 1.1.0 or later for native RPC and MCP support.",
  "error.provider.nativeMissing": "The {provider} CLI is not installed. Download it in Settings.",
  "error.provider.nativeNotStarted":
    "OpenBot found the {provider} that you installed, but it did not start. Update or reinstall your {provider}, then try again.",
  "error.provider.nativeManagedNotStarted":
    "{provider} did not start on the computer that runs this server. Restart OpenBot on that computer. If it still does not start, choose Help > Report a problem.",
  "error.provider.nativeVersionUnreadable": "The {provider} CLI version could not be read.",
  "error.provider.piSessionBusy": "Wait for the current Pi turn to finish.",
  "error.provider.acpSessionBusy": "{provider} still finishes a stopped turn. Try again in a moment.",
  "error.provider.acpSettingsConflict": "{provider} changed this chat while OpenBot applied its settings. Try again.",
  "error.provider.acpSessionStale":
    "{provider} could not load the latest version of this chat. Send your message again.",
  "error.provider.acpModelNotOffered":
    "{provider} does not offer {model} now. Choose another model for this agent, then try again.",
  "error.provider.piStopped": "Pi is not running. Connect Pi and try again.",
  "error.provider.piStartTimeout": "{provider} took too long to start. Restart {provider} to try again.",
  "error.provider.piSessionMissing": "The Pi session file is not available on this computer.",
  "error.provider.piResumeCancelled": "Pi cancelled the session resume. Try again.",
  "error.provider.piSessionIdentity": "Pi returned a different session. The saved session was not replaced.",
  "error.provider.piExtensionFailed":
    "Pi stopped because it could not load an extension. Remove or update this extension, then try again. {detail}",
  "error.provider.piThreadStopped": "Pi stopped unexpectedly before it finished this turn. Send a message to continue.",
  "error.provider.piModelInvalid": "Select a Pi model that includes its provider.",
  "error.provider.piToolInvalid": "The tool returned an invalid result.",
  "error.provider.piSignIn": "Use /login in Pi on the host computer. Close Pi when sign-in is complete.",
  "error.provider.museBusy": "Muse session is busy.",
  "error.provider.museStopped": "Muse client is not running.",
  "error.provider.museUnexpectedProvider": "Muse returned an unexpected model provider.",
  "error.provider.museNoActiveTurn": "Muse has no active turn to steer.",
  "error.provider.museInvalidProtocol": "Muse returned an invalid protocol response.",
  "error.provider.museNotStarted": "Muse did not start.",
  "error.provider.museNativeWindows": "Muse requires a native executable on Windows.",
  "error.provider.museStartTimeout": "Muse initialization timed out.",
  "error.provider.museStartStopped": "Muse stopped during initialization.",
  "error.provider.museProtocolVersion": "Unsupported Muse protocol version.",
  "error.provider.museHistoryRequired": "Muse must retain session history.",
  "error.provider.museRequestUnsupported": "Unsupported Muse server request.",
  "error.provider.museConnectionFailed":
    "Muse connection failed. Resume the conversation to recover its saved history.",
  "error.provider.museChatStopped": "Muse stopped during this reply. Send your message again.",
  "error.provider.museUnknownSession": "Unknown Muse session.",
  "error.provider.museInvalidToolResult": "Invalid OpenBot tool result.",
  "error.provider.museMcpRequired": "Muse must support session MCP servers.",
  "error.provider.museSessionMismatch": "Muse returned a different session.",
  "error.provider.museCompactRejected": "Muse did not accept compaction.",
  "error.provider.museTurnMismatch": "Muse returned a different turn.",
  "error.provider.museHistoryMismatch": "Muse history crossed sessions.",
  "error.provider.museRecoveryFailed": "Muse could not recover the missing events.",
  "error.provider.museHistoryStalled": "Muse history cursor did not advance.",
  "error.provider.museApprovalUnavailable": "Muse did not offer this approval response.",
  "error.provider.museHistoryOwner": "Muse history belongs to another session.",
  "error.provider.museHistoryMissing": "Muse did not return session history.",
  "error.provider.museEmptyInput": "Muse needs text or an image.",
  "error.provider.museMethodUnsupported": "Muse does not support {method}.",
  "error.provider.museTurnFailed": "Muse turn failed.",
  "error.provider.museModelUnavailable":
    "Muse cannot use this model. Muse may not be available in the country where this agent runs, or this account has no access to the model. Choose another model, then try again.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse could not complete this request. Muse uses your saved Meta API key, not your sign-in. Replace the key, or remove it in Settings to use your sign-in.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse cannot generate a profile without access to external tools. Use another provider to generate the profile, then select Muse for the agent.",
  "error.provider.museAuthUnverified":
    "Muse authentication is not verified. Connect on the host computer, or set a Meta API key.",
  "error.provider.museSignIn": "Sign in to Muse on the host computer to continue.",
  "error.provider.inceptionSignIn": "Add an Inception API key to continue.",
  "error.provider.deepseekSignIn": "Add a DeepSeek API key to continue.",
  "error.provider.openrouterKeyLimit":
    "This request exceeds the spending limit for the saved OpenRouter API key. Check the limit on the Keys page in OpenRouter.",
  "error.provider.openrouterInFlightBudget":
    "Your active requests reached the temporary OpenRouter spending limit. Wait a moment, then try again.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter refused this request. In OpenRouter, check the API key limit under Keys and the balance under Credits. You can also try a less expensive model.",
  "error.provider.openrouterSignIn": "Add an OpenRouter API key to continue.",
  "error.provider.terminalLoginFailed":
    "The sign-in terminal could not open. Open the provider CLI on this host and sign in there, then refresh providers.",
  "error.provider.nativeArchiveInvalid": "The provider download does not contain a valid installation.",
  "error.provider.nativeChecksum": "The provider installation did not pass its integrity check.",
  "error.provider.registryUnavailable": "The ACP registry is not available. Try again.",
  "error.provider.registryInvalid": "The ACP registry returned invalid data.",
  "error.provider.registryMissing": "This agent is not in the ACP registry.",
  "error.provider.registryBusy": "An installation is already in progress for this agent.",
  "error.provider.registryCancelled": "The agent installation was cancelled.",
  "error.provider.registryPrerequisite": "Install {tool} on the host before you install this agent.",
  "error.provider.registryBindingChanged": "The custom agent changed during installation. Try again.",
  "error.provider.registryInstallFailed": "The agent installation failed. The previous installation is unchanged.",
  "error.provider.hermesInstallFailed": "Hermes Agent did not install. Try again, or use the install guide.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent needs git and curl. Install them, then try again.",
  "error.provider.registryRemoveBusy":
    "Wait for the agent installation and active ACP work to finish before you remove it.",
});
