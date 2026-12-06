### Fixed

- An OpenCode agent now starts a message or a workflow step when OpenCode does not finish reading its chat after a background task. OpenBot opens the chat again and sends the message. Before, the message or the step failed after 5 minutes with "OpenCode did not open this chat in time, so this message did not start. Send the message again.", and only a second try worked. This also applies to servers.
