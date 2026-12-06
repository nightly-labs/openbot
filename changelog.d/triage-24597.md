### Fixed

- When a provider error moves an agent to its backup model, the chat and the channel note now tell why, for example "Switched to Grok · Grok 4.6 after a provider error: The provider service was not available." Before, the chat said only "Provider error. Switched to …", and the reason was visible only in a short notice. A routine that waits for this switch now says that the provider had an error, not that the usage limit is reached. On a joined server, the server must also be on the new version.
