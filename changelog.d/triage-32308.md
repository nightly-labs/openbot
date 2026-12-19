### Fixed

- A custom agent such as Doubao now continues in the same chat after it restarts and refuses its earlier session as "history-only". OpenBot starts a new session for the agent with a summary of the chat. Before, each message in that chat failed with "Internal error: Execution could not be confirmed stopped. This session is history-only." When the agent refuses a message, OpenBot now tells you to send it again. On a joined server, the server must also be on this version.
