### Fixed

- When several OpenCode chats ran at the same time, OpenCode could fail to save a reply and stop the turn. OpenBot now starts up to two OpenCode turns at a time and queues the rest, even when the server limit is Unlimited. A lower server limit still applies. Other providers keep their existing limits. For a joined server, update OpenBot on the server.
